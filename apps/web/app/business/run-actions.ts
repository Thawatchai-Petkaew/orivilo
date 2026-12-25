"use server";

import {
  atBoundary,
  BusinessError,
  businessService,
  Denied,
  type Ended,
  type ErrorCode,
  failureFields,
  LIMITS,
  requestIdOf,
  type Route,
  runService,
  UUID_FORM,
} from "@orivilo/auth";
import { MissingEnvError } from "@orivilo/db";
import {
  type BusinessView,
  RUN_STEP_IDS,
  type RunStepId,
  stepOffered,
} from "@orivilo/intent-engine";
import { headers } from "next/headers";
import { after } from "next/server";
import { z } from "zod";
import { accessDeps, auth } from "../../server/auth";
import { limiter, subjectFromHeaders } from "../../server/rate-limit";
import { mayRead } from "../../server/read-access";
import { runClaimedStep } from "../../server/run-step";
import type { ActionFailure, Failed, Outcome } from "../directions/actions";
import { viewOfOpened } from "./data";

/**
 * The actions of the run after the form (ORV-368 tech notes sections 3 and 4). `runStep` claims one
 * step and answers at once; the step's door and its end run after the answer, so a person's save
 * does not wait behind a picture. `setRun` stops the run or lets it go on, and `readRun` says how
 * many events the run has, so a page knows when to read its data again. The workspace is the
 * session's active one, never a value from the page, and nothing but closed words reaches a line.
 */

/** The `satisfies` makes a new reason without a code fail `pnpm typecheck`. */
const CODE_OF = {
  "signed-out": "UNAUTHENTICATED",
  forbidden: "FORBIDDEN",
  "workspace-not-found": "NOT_FOUND",
  "not-found": "NOT_FOUND",
  "invalid-input": "INVALID_INPUT",
  "not-configured": "INTERNAL_ERROR",
  failed: "INTERNAL_ERROR",
} satisfies Partial<Record<Failed["error"], ErrorCode>>;

/** `Denied` maps by its status alone; a new status without a row fails `pnpm typecheck`. */
const ERROR_OF_DENIED = {
  401: "signed-out",
  403: "forbidden",
  404: "workspace-not-found",
} as const satisfies Record<Denied["status"], keyof typeof CODE_OF>;

const projectId = z.string().regex(UUID_FORM);
const stepInput = z
  .object({
    projectId,
    step: z.enum(RUN_STEP_IDS),
    by: z.enum(["run", "person"]),
    /** `view.run.events` of the page that asks. */
    seen: z.number().int().nonnegative(),
  })
  .strict();
const setInput = z
  .object({
    projectId,
    to: z.enum(["on", "stopped"]),
    /** The offer's press only: the steps whose cost the offer showed. */
    offered: z.array(z.enum(RUN_STEP_IDS)).min(1).max(RUN_STEP_IDS.length).optional(),
  })
  .strict()
  .refine((set) => set.offered === undefined || set.to === "on");
const readInput = z.object({ projectId }).strict();

type Session = NonNullable<Awaited<ReturnType<ReturnType<typeof auth>["api"]["getSession"]>>>;
type Caller = { h: Headers; workspaceId: string };

/**
 * The shared door of the three actions: the session, the approved list, then for an action that may
 * write the `write` limit (with no session, the `signed-out` limit by address), then `work`. A store
 * that cannot count fails closed.
 */
async function door<T>(
  route: Route,
  counted: "write" | "none",
  work: (
    caller: Caller,
    refused: (error: keyof typeof CODE_OF) => Ended<ActionFailure>,
  ) => Promise<Ended<T | ActionFailure>>,
): Promise<T | ActionFailure> {
  const h = await headers();
  const requestId = requestIdOf(h);
  const fail = (error: keyof typeof CODE_OF, code: ErrorCode = CODE_OF[error]): Failed => ({
    ok: false,
    error,
    ...failureFields(code, requestId),
  });
  const refused = (error: keyof typeof CODE_OF): Ended<ActionFailure> => ({
    value: fail(error),
    ending: { level: "info", outcome: "refused", reason: error },
  });

  return atBoundary<T | ActionFailure>({ requestId, route }, async () => {
    try {
      const session: Session | null = await auth().api.getSession({ headers: h });
      if (session && !mayRead(session.user.email)) return refused("forbidden");
      if (counted === "write") {
        const consumed = session
          ? await limiter().consume(LIMITS.write, { user: session.user.id })
          : await limiter().consume(LIMITS["signed-out"], { ip: subjectFromHeaders(h) });
        if (!consumed.ok) {
          if (consumed.reason === "unavailable") {
            return {
              value: fail("failed", "SERVICE_UNAVAILABLE"),
              ending: { level: "error", outcome: "unavailable", reason: "rate-limit" },
            };
          }
          return {
            value: {
              ok: false,
              error: "rate-limited",
              ...failureFields("RATE_LIMITED", requestId),
              retryAfter: consumed.retryAfter,
            },
            ending: { level: "warn", outcome: "limited", reason: "rate-limited" },
          };
        }
      }
      if (!session) return refused("signed-out");
      return await work({ h, workspaceId: session.session.activeOrganizationId ?? "" }, refused);
    } catch (error) {
      if (error instanceof Denied) return refused(ERROR_OF_DENIED[error.status]);
      // One body for another workspace's project and an unknown id (security rule 9).
      if (error instanceof BusinessError && error.reason === "not-found") {
        return refused("not-found");
      }
      if (error instanceof MissingEnvError) {
        return {
          value: fail("not-configured"),
          ending: { level: "error", outcome: "failed", reason: "not-configured" },
        };
      }
      if (error instanceof BusinessError) {
        return {
          value: fail("failed"),
          ending: { level: "error", outcome: "failed", reason: "failed" },
        };
      }
      return {
        value: fail("failed"),
        ending: {
          level: "error",
          outcome: "failed",
          reason: "unexpected",
          errorName: error instanceof Error ? error.name : "unknown",
        },
      };
    }
  });
}

const OK = { level: "info", outcome: "ok" } as const;

/**
 * Whether the step may be claimed on what the board shows (`run-steps-1`). The run takes the step
 * the view names as next and no other. A person's press takes what the view offers now and nothing
 * else: a `draft` or `draw` control, or `again` (`stepOffered`).
 */
const mayClaim = (view: BusinessView, step: RunStepId, by: "run" | "person"): boolean =>
  by === "run" ? view.run?.next === step : stepOffered(view, step);

/** Whether the view offers exactly the steps the person was shown, in any order. */
const sameOffer = (view: BusinessView, shown: readonly RunStepId[]): boolean => {
  const now = view.run?.offer?.steps ?? [];
  const asked = new Set(shown);
  return now.length === asked.size && now.every((step) => asked.has(step));
};

type Stepped = Outcome<{ status: "started" | "not-now" }>;

/** Claims one step of the run and starts it after the answer. A refused claim calls no door. */
export async function runStep(input: unknown): Promise<Stepped> {
  return door<Stepped>("business/runStep", "write", async ({ h, workspaceId }, refused) => {
    const request = stepInput.safeParse(input);
    if (!request.success) return refused("invalid-input");
    const { projectId, step, by, seen } = request.data;
    const opened = await businessService(accessDeps()).open(h, workspaceId, projectId);
    const view = viewOfOpened(opened);
    const notNow: Ended<Stepped> = {
      value: { ok: true, value: { status: "not-now" } },
      ending: OK,
    };
    // A press on an old view pays for nothing (review S1). The claim compares the same number again
    // under the project's lock, so no event lands between this view and the claim.
    if (view.run?.events !== seen || !mayClaim(view, step, by)) return notNow;
    const claim = await runService(accessDeps()).claim(h, workspaceId, request.data);
    if (claim.status !== "claimed") return notNow;
    // Within the page's `maxDuration`, past the answer (Next.js `after`).
    after(() => runClaimedStep(h, workspaceId, { projectId, step, claimId: claim.claimId }));
    return { value: { ok: true, value: { status: "started" } }, ending: OK };
  });
}

type Switched = Outcome<{ to: "on" | "stopped" } | { status: "not-now" }>;

/**
 * "Stop" and "go on", and the offer of an older project: at most one event on the newest answers.
 * The offer's press is taken only while the view still offers the same steps and no event has landed
 * since; else it writes nothing and answers `not-now`, so it never lifts a stop (review SEC-3).
 */
export async function setRun(input: unknown): Promise<Switched> {
  return door<Switched>("business/setRun", "write", async ({ h, workspaceId }, refused) => {
    const request = setInput.safeParse(input);
    if (!request.success) return refused("invalid-input");
    const { projectId, to, offered } = request.data;
    const notNow: Ended<Switched> = {
      value: { ok: true, value: { status: "not-now" } },
      ending: OK,
    };
    let offer: { add: RunStepId[]; seen: number } | undefined;
    if (offered !== undefined) {
      const opened = await businessService(accessDeps()).open(h, workspaceId, projectId);
      const view = viewOfOpened(opened);
      if (!sameOffer(view, offered) || view.run === undefined) return notNow;
      // Compared again under the project's lock, so no stop lands between this view and the write.
      offer = { add: offered, seen: view.run.events };
    }
    const done = await runService(accessDeps()).set(h, workspaceId, { projectId, to, ...offer });
    if (done.status !== "set") return notNow;
    return { value: { ok: true, value: { to } }, ending: OK };
  });
}

type Read = { ok: true; events: number } | ActionFailure;

/** The number of events of the run, the one `view.run.events` holds. No limit, nothing written. */
export async function readRun(input: unknown): Promise<Read> {
  return door<Read>("business/readRun", "none", async ({ h, workspaceId }, refused) => {
    const request = readInput.safeParse(input);
    if (!request.success) return refused("invalid-input");
    const { events } = await runService(accessDeps()).read(h, workspaceId, request.data);
    return { value: { ok: true, events }, ending: OK };
  });
}
