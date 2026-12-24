"use server";

import {
  atBoundary,
  BusinessError,
  businessService,
  Denied,
  type Ended,
  type Ending,
  type ErrorCode,
  failureFields,
  LIMITS,
  logoService,
  requestIdOf,
  UUID_FORM,
} from "@orivilo/auth";
import { MissingEnvError } from "@orivilo/db";
import { logoFrameOf, toBusinessView } from "@orivilo/intent-engine";
import { headers } from "next/headers";
import { z } from "zod";
import { accessDeps, auth } from "../../server/auth";
import { drawRound } from "../../server/logo-round";
import { limiter, subjectFromHeaders } from "../../server/rate-limit";
import { mayRead } from "../../server/read-access";
import type { Failed, Outcome, RateLimited } from "../directions/actions";

/**
 * The logo draft actions of a business project (ORV-339 `logo-round-1` and `logo-pick-1`, tech
 * notes sections 6.2 and 6.3, ORV-340). Nothing a person can reach imports this file until slice S3
 * (`logo-exposure-1`). `drawLogoDrafts` runs steps 1 to 4 here (the session, the approved list, the
 * input, the project and the frame) and steps 5 to 12 in `server/logo-round.ts`; `pickLogoDraft`
 * saves one pick and calls no model. Every refusal comes before anything is counted, except where
 * `logo-round-1` says the unit stays consumed. The name, core idea, ids, storage keys and prompts
 * never reach a line or an answer: the boundary line carries closed words only.
 */

/** A store that counts or caps could not answer: the caller fails closed (`logo-round-1` steps 7 and 8). */
export type LogoUnavailable = {
  ok: false;
  error: "unavailable";
  code: "SERVICE_UNAVAILABLE";
  requestId: string;
  retryable: true;
};

export type LogoRoundAnswer = {
  roundId: string;
  /** The draft ids of the images that came back, in variation order. */
  draftIds: string[];
  returned: number;
  /** `drawn` (4), `partial` (1 to 3) or `failed` (0, a stored round). */
  status: "drawn" | "partial" | "failed";
};

export type LogoDrawn = Outcome<LogoRoundAnswer> | LogoUnavailable;
export type LogoPicked = Outcome<{ pickId: string }> | LogoUnavailable;

/** The `satisfies` makes a new reason without a code fail `pnpm typecheck`. */
const CODE_OF = {
  "signed-out": "UNAUTHENTICATED",
  forbidden: "FORBIDDEN",
  "workspace-not-found": "NOT_FOUND",
  "not-found": "NOT_FOUND",
  "invalid-input": "INVALID_INPUT",
  "not-configured": "INTERNAL_ERROR",
  "ai-not-configured": "INTERNAL_ERROR",
  "ai-failed": "INTERNAL_ERROR",
  failed: "INTERNAL_ERROR",
} satisfies Partial<Record<Failed["error"], ErrorCode>>;

/** `Denied` maps by its status alone; a new status without a row fails `pnpm typecheck`. */
const ERROR_OF_DENIED = {
  401: "signed-out",
  403: "forbidden",
  404: "workspace-not-found",
} as const satisfies Record<Denied["status"], keyof typeof CODE_OF>;

// Each id is a UUID before any query, `withWorkspace` call, unit or `fetch` (`logo-ids-1`).
const uuid = z.string().regex(UUID_FORM);
const drawSchema = z.object({ projectId: uuid }).strict();
const pickSchema = z.object({ projectId: uuid, draftId: uuid }).strict();

const errorNameOf = (error: unknown) => (error instanceof Error ? error.name : "unknown");

/** What one entry's answers and endings are made of, so both actions word a stop the same way. */
function wording(requestId: string) {
  const fail = (error: keyof typeof CODE_OF, code: ErrorCode = CODE_OF[error]): Failed => ({
    ok: false,
    error,
    ...failureFields(code, requestId),
  });
  const refused = (error: keyof typeof CODE_OF): Ended<Failed> => ({
    value: fail(error),
    ending: { level: "info", outcome: "refused", reason: error },
  });
  /** The answer of a call that could not run, with the line `ending` says; nothing was counted. */
  const notRun = (ending: Ending): Ended<LogoUnavailable> => ({
    value: { ok: false, error: "unavailable", ...failureFields("SERVICE_UNAVAILABLE", requestId) },
    ending,
  });
  const unavailable = (reason: "rate-limit" | "spend-cap"): Ended<LogoUnavailable> =>
    notRun({ level: "error", outcome: "unavailable", reason });
  const limited = (retryAfter: number, reason: RateLimited["error"]): Ended<RateLimited> => ({
    value: { ok: false, error: reason, ...failureFields("RATE_LIMITED", requestId), retryAfter },
    ending: { level: "warn", outcome: "limited", reason },
  });
  return { fail, refused, unavailable, notRun, limited };
}

/** The `signed-out` limit by address for a call with no session, as every action does. */
async function signedOut(
  h: Headers,
  requestId: string,
): Promise<Ended<Failed | RateLimited | LogoUnavailable>> {
  const say = wording(requestId);
  try {
    const counted = await limiter().consume(LIMITS["signed-out"], { ip: subjectFromHeaders(h) });
    if (!counted.ok) {
      return counted.reason === "unavailable"
        ? say.unavailable("rate-limit")
        : say.limited(counted.retryAfter, "rate-limited");
    }
  } catch {
    return say.unavailable("rate-limit");
  }
  return say.refused("signed-out");
}

/**
 * Draws one round of four logo drafts for a project (`logo-round-1`) and answers the round's id, the
 * draft ids and how many came back. The order is fixed and no call goes to the model before the
 * checks have passed: session, approved list, input, project, frame (this file), then the key and
 * Storage settings, estimate, limit, spend cap, requests, writes, save and usage records
 * (`server/logo-round.ts`).
 */
export async function drawLogoDrafts(input: unknown): Promise<LogoDrawn> {
  const h = await headers();
  const requestId = requestIdOf(h);
  const say = wording(requestId);

  return atBoundary<LogoDrawn>({ requestId, route: "business/drawLogoDrafts" }, async () => {
    try {
      // 1. The session, read on the server.
      const session = await auth().api.getSession({ headers: h });
      if (!session) return signedOut(h, requestId);
      // 2. The approved list, before anything is parsed, opened or counted; then the input.
      if (!mayRead(session.user.email)) return say.refused("forbidden");
      const request = drawSchema.safeParse(input);
      if (!request.success) return say.refused("invalid-input");

      // 3. The project, through `withWorkspace`, in the session's active workspace.
      const workspaceId = session.session.activeOrganizationId ?? "";
      let opened: Awaited<ReturnType<ReturnType<typeof businessService>["open"]>>;
      try {
        opened = await businessService(accessDeps()).open(h, workspaceId, request.data.projectId);
      } catch (error) {
        if (error instanceof BusinessError) {
          // One body for another workspace's project and an unknown id (security rule 9).
          if (error.reason === "not-found") return say.refused("not-found");
          // The project could not be opened: no unit was consumed, so the person is told the draw
          // is unavailable and never that the round counted (`logo-round-1`, "The counted line").
          return say.notRun({ level: "error", outcome: "failed", reason: "failed" });
        }
        throw error;
      }

      // 4. The frame, from the board's view only. A waiting frame is refused, nothing counted.
      const frame = logoFrameOf(
        toBusinessView({
          project: {
            id: opened.project.id,
            name: opened.project.name,
            createdAt: opened.savedAt.toISOString(),
          },
          intake: opened.intake,
          reading: opened.reading,
          positioning: opened.positioning,
          brandDraft: opened.brandDraft,
          foundation: opened.foundation,
        }),
      );
      if (frame.status !== "ready") return say.refused("invalid-input");

      // 5 to 12. The key, the estimate, the limit, the cap, the round, the writes and the save.
      const drawn = await drawRound(h, workspaceId, session.user.id, opened.project.id, frame);
      if ("saved" in drawn) {
        const { roundId, draftIds, returned } = drawn.saved;
        const status = returned === 4 ? "drawn" : returned === 0 ? "failed" : "partial";
        return {
          value: { ok: true, value: { roundId, draftIds, returned, status } },
          ending:
            status === "failed"
              ? { level: "warn", outcome: "failed", reason: "ai-failed" }
              : { level: "info", outcome: "ok" },
        };
      }
      switch (drawn.reason) {
        case "ai-rate-limited":
          return say.limited(drawn.retryAfter ?? 0, "ai-rate-limited");
        case "ai-spend-cap":
          return {
            value: {
              ok: false,
              error: "ai-spend-cap",
              ...failureFields("AI_SPEND_CAP", requestId),
            },
            ending: { level: "warn", outcome: "limited", reason: "ai-spend-cap" },
          };
        case "unavailable":
          return say.unavailable(drawn.store ?? "rate-limit");
        case "ai-not-configured":
        case "ai-failed":
        case "failed":
          return {
            value: say.fail(drawn.reason),
            ending: { level: "error", outcome: "failed", reason: drawn.reason },
          };
      }
    } catch (error) {
      if (error instanceof Denied) return say.refused(ERROR_OF_DENIED[error.status]);
      if (error instanceof MissingEnvError) {
        return {
          value: say.fail("not-configured"),
          ending: { level: "error", outcome: "failed", reason: "not-configured" },
        };
      }
      // `drawRound` never throws, so what reaches here ran before step 7: nothing was counted.
      return say.notRun({
        level: "error",
        outcome: "failed",
        reason: "unexpected",
        errorName: errorNameOf(error),
      });
    }
  });
}

/**
 * Saves one pick of a draft of the project (`logo-pick-1`): the session, the approved list, one
 * `write` unit, the input, then one transaction. No model is called, and a draft of another project,
 * another workspace's draft and an unknown id are the one 404 body.
 */
export async function pickLogoDraft(input: unknown): Promise<LogoPicked> {
  const h = await headers();
  const requestId = requestIdOf(h);
  const say = wording(requestId);

  return atBoundary<LogoPicked>({ requestId, route: "business/pickLogoDraft" }, async () => {
    try {
      // 1. The session, read on the server.
      const session = await auth().api.getSession({ headers: h });
      if (!session) return signedOut(h, requestId);
      // 2. The approved list.
      if (!mayRead(session.user.email)) return say.refused("forbidden");
      // 3. The `write` limit. A store that cannot count fails closed.
      try {
        const counted = await limiter().consume(LIMITS.write, { user: session.user.id });
        if (!counted.ok) {
          return counted.reason === "unavailable"
            ? say.unavailable("rate-limit")
            : say.limited(counted.retryAfter, "rate-limited");
        }
      } catch {
        return say.unavailable("rate-limit");
      }
      // 4. The input, then the pick in the session's active workspace.
      const request = pickSchema.safeParse(input);
      if (!request.success) return say.refused("invalid-input");
      try {
        const { pickId } = await logoService(accessDeps()).pick(
          h,
          session.session.activeOrganizationId ?? "",
          request.data,
        );
        return {
          value: { ok: true, value: { pickId } },
          ending: { level: "info", outcome: "ok" },
        };
      } catch (error) {
        if (error instanceof BusinessError) {
          if (error.reason === "not-found") return say.refused("not-found");
          if (error.reason === "invalid-input") return say.refused("invalid-input");
          return {
            value: say.fail("failed"),
            ending: { level: "error", outcome: "failed", reason: "failed" },
          };
        }
        throw error;
      }
    } catch (error) {
      if (error instanceof Denied) return say.refused(ERROR_OF_DENIED[error.status]);
      if (error instanceof MissingEnvError) {
        return {
          value: say.fail("not-configured"),
          ending: { level: "error", outcome: "failed", reason: "not-configured" },
        };
      }
      return {
        value: say.fail("failed"),
        ending: {
          level: "error",
          outcome: "failed",
          reason: "unexpected",
          errorName: errorNameOf(error),
        },
      };
    }
  });
}
