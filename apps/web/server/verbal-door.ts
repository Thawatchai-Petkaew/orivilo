import "server-only";
import {
  atBoundary,
  BusinessError,
  businessService,
  Denied,
  type Ended,
  type ErrorCode,
  failureFields,
  LIMITS,
  logStep,
  type OpenedProject,
  requestIdOf,
  verbalDraftService,
} from "@orivilo/auth";
import { MissingEnvError } from "@orivilo/db";
import {
  type StoredVerbalDraft,
  verbalBasisNow,
  verbalDraftFits,
  verbalDraftMoved,
  verbalNameNow,
  type VerbalOn,
  type VerbalSources,
} from "@orivilo/intent-engine";
import { headers } from "next/headers";
import { z } from "zod";
import { accessDeps, auth } from "./auth";
import { draftSourcesOf } from "./draft-sources";
import { limiter, subjectFromHeaders } from "./rate-limit";
import { mayRead } from "./read-access";
import { draftVerbalFromAnswers } from "./verbal-draft";
import type { Failed, Outcome } from "../app/directions/actions";

/**
 * `draftVerbal`, the door of the verbal draft (ORV-376 tech notes section 8): it drafts the words of
 * the brand for a project in up to four parts, saves them once and answers the draft's id. The order
 * is that of `draftColors`: session, approved list, input check, project read, preconditions
 * (`verbal-chain-1`), then the key, the `ai-read` limit, the spend cap, one call, the usage record
 * and the save. What is sent is read from the database and never taken from the caller. Nothing is
 * stored when the call is stopped. No answer, name, statement, id or key reaches a log line or a
 * refusal. The run's `verbal` step is what calls it, after its claim (`run-step.ts`).
 *
 * No server action (ORV-368 SEC-5): it pays for a model call without the claim that stops paying
 * twice, so no client may reach it (`run-doors.test.ts`).
 */

/** The `satisfies` makes a new reason without a code fail `pnpm typecheck`. */
const CODE_OF = {
  "signed-out": "UNAUTHENTICATED",
  forbidden: "FORBIDDEN",
  "workspace-not-found": "NOT_FOUND",
  "not-found": "NOT_FOUND",
  "invalid-input": "INVALID_INPUT",
  "not-configured": "INTERNAL_ERROR",
  "ai-not-configured": "INTERNAL_ERROR",
  "ai-failed": "UPSTREAM_FAILED",
  failed: "INTERNAL_ERROR",
} satisfies Partial<Record<Failed["error"], ErrorCode>>;

/** `Denied` maps by its status alone; a new status without a row fails `pnpm typecheck`. */
const ERROR_OF_DENIED = {
  401: "signed-out",
  403: "forbidden",
  404: "workspace-not-found",
} as const satisfies Record<Denied["status"], keyof typeof CODE_OF>;

/** Step 3 of the draft door: the project the draft is for, and nothing else. */
const draftRequestSchema = z
  .object({
    projectId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i),
  })
  .strict();

type Drafting = Outcome<{ draftId: string }>;

/** What the words would rest on now, and each source with its status (tech notes section 2). */
function nowOf(opened: OpenedProject) {
  const { newest, basis: colour, sources, known } = draftSourcesOf(opened);
  const { name } = opened.project;
  return {
    basis: verbalBasisNow(opened.intake, name, colour.positioning, newest, opened.brandDraft),
    sources: { name: verbalNameNow(newest, name), ...sources } satisfies VerbalSources,
    askable: known.personality && known.coreIdea,
  };
}

/** The stored draft when it rests on what holds now, else null. */
function currentDraft(draft: StoredVerbalDraft | null, basis: VerbalOn): StoredVerbalDraft | null {
  return draft !== null && !verbalDraftMoved(draft, basis) ? draft : null;
}

const answered = (draftId: string): Ended<Drafting> => ({
  value: { ok: true, value: { draftId } },
  ending: { level: "info", outcome: "ok" },
});

export async function draftVerbal(input: unknown): Promise<Drafting> {
  const h = await headers();
  const requestId = requestIdOf(h);
  const fail = (error: keyof typeof CODE_OF, code: ErrorCode = CODE_OF[error]): Failed => ({
    ok: false,
    error,
    ...failureFields(code, requestId),
  });
  const refused = (error: keyof typeof CODE_OF): Ended<Drafting> => ({
    value: fail(error),
    ending: { level: "info", outcome: "refused", reason: error },
  });
  const started = performance.now();
  /** The one step line of steps 6 to 9, with a word from a closed list. */
  const line = (outcome: Parameters<typeof logStep<"verbal-draft">>[0]["outcome"]) =>
    logStep({
      step: "verbal-draft",
      outcome,
      level: outcome === "drafted" ? "info" : "warn",
      ...(outcome === "limited" ? { limit: "ai-read" } : {}),
      durationMs: performance.now() - started,
    });

  return atBoundary({ requestId, route: "business/draftVerbal" }, async () => {
    try {
      // 1. The session, read on the server.
      const session = await auth().api.getSession({ headers: h });
      // 2. The approved list, before anything is counted, parsed or opened.
      if (session && !mayRead(session.user.email)) return refused("forbidden");
      if (!session) {
        // No session: the `signed-out` limit by address is counted, as `createProject` does.
        const counted = await limiter().consume(LIMITS["signed-out"], {
          ip: subjectFromHeaders(h),
        });
        if (!counted.ok) {
          if (counted.reason === "unavailable") {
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
              retryAfter: counted.retryAfter,
            },
            ending: { level: "warn", outcome: "limited", reason: "rate-limited" },
          };
        }
        return refused("signed-out");
      }

      // 3. The input check. Nothing is read or counted on a refusal.
      const request = draftRequestSchema.safeParse(input);
      if (!request.success) return refused("invalid-input");

      // 4. The project and its newest intake, in the session's active workspace.
      const workspaceId = session.session.activeOrganizationId ?? "";
      const service = businessService(accessDeps());
      let opened: Awaited<ReturnType<typeof service.open>>;
      try {
        opened = await service.open(h, workspaceId, request.data.projectId);
      } catch (error) {
        if (error instanceof BusinessError) {
          // One body for another workspace's project and an unknown id (security rule 9).
          if (error.reason === "not-found") return refused("not-found");
          return {
            value: fail("failed"),
            ending: { level: "error", outcome: "failed", reason: "failed" },
          };
        }
        throw error;
      }

      // 5. Preconditions (`verbal-chain-1`). One verbal draft per basis: a stored one that rests on
      // what is now is answered again, and another basis makes a new one. One that cannot be read is
      // not none: it holds the unique key, so a new draft would be paid for and never saved. A
      // missing name or positioning never stops it. No limit is counted for any of these.
      if (opened.verbalDraftUnreadable) {
        return {
          value: fail("failed"),
          ending: { level: "error", outcome: "failed", reason: "failed" },
        };
      }
      const { basis, sources, askable } = nowOf(opened);
      const stored = currentDraft(opened.verbalDraft, basis);
      if (stored) return answered(stored.id);
      if (!askable) return refused("invalid-input");
      // What the record would hold is measured before the call, so none is paid for and then refused.
      if (!verbalDraftFits(sources)) return refused("invalid-input");

      // 6 to 8. The `ai-read` limit, the spend cap and the one model call.
      const drafted = await draftVerbalFromAnswers(
        h,
        workspaceId,
        session.user.id,
        opened,
        sources,
      );
      if (!("record" in drafted)) {
        line(drafted.outcome);
        if (drafted.reason === "ai-rate-limited") {
          return {
            value: {
              ok: false,
              error: "ai-rate-limited",
              ...failureFields("RATE_LIMITED", requestId),
              retryAfter: drafted.retryAfter ?? 0,
            },
            ending: { level: "warn", outcome: "limited", reason: "ai-rate-limited" },
          };
        }
        if (drafted.reason === "ai-spend-cap") {
          return {
            value: {
              ok: false,
              error: "ai-spend-cap",
              ...failureFields("AI_SPEND_CAP", requestId),
            },
            ending: { level: "warn", outcome: "limited", reason: "ai-spend-cap" },
          };
        }
        if (drafted.unavailable) {
          return {
            value: fail("ai-failed", "SERVICE_UNAVAILABLE"),
            ending: { level: "error", outcome: "unavailable", reason: drafted.unavailable },
          };
        }
        return {
          value: fail(drafted.reason),
          ending: { level: "error", outcome: "failed", reason: drafted.reason },
        };
      }

      // 9. The save is a second transaction: step 4 committed before the call began. A save that
      // fails reads the project again: a second request that won the unique has stored its draft,
      // which is the one answered; with none there the save failed.
      try {
        const { draftId } = await verbalDraftService(accessDeps()).save(
          h,
          workspaceId,
          drafted.record,
        );
        line("drafted");
        return answered(draftId);
      } catch {
        try {
          const again = await service.open(h, workspaceId, request.data.projectId);
          // Only a draft of this basis: the one of an older basis is not what was just paid for.
          const won = currentDraft(again.verbalDraft, basis);
          if (won) {
            line("drafted");
            return answered(won.id);
          }
        } catch {
          // Reading it again failed too: the save failed.
        }
        line("save-failed");
        return {
          value: fail("failed"),
          ending: { level: "error", outcome: "failed", reason: "failed" },
        };
      }
    } catch (error) {
      if (error instanceof Denied) return refused(ERROR_OF_DENIED[error.status]);
      if (error instanceof MissingEnvError) {
        return {
          value: fail("not-configured"),
          ending: { level: "error", outcome: "failed", reason: "not-configured" },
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
