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
  positioningService,
  requestIdOf,
} from "@orivilo/auth";
import { MissingEnvError } from "@orivilo/db";
import { givenAnswers, positioningGate } from "@orivilo/intent-engine";
import { headers } from "next/headers";
import { z } from "zod";
import type { Failed, Outcome } from "../app/directions/actions";
import { accessDeps, auth } from "./auth";
import { CODE_OF, ERROR_OF_DENIED } from "./positioning-answers";
import { draftFromAnswers } from "./positioning-draft";
import { limiter, subjectFromHeaders } from "./rate-limit";
import { mayRead } from "./read-access";

/**
 * `draftPositioning`, the draft door of positioning (`positioning-door-1`, draft; ORV-285 tech notes
 * section 6.2, ORV-292): the session, the approved list, the input check, the project read, the
 * preconditions, then the `ai-read` limit, the spend cap, one call to the one pinned model and the
 * save. The order is fixed and nothing is saved before the checks have passed. The statement, the
 * options, the answers, the ids and the key never reach a log line or a refusal. It is no server
 * action: `run-step.ts` alone calls it, so no client reaches it without a claim of the run
 * (ORV-368 SEC-5).
 */

/** Step 3 of the draft door: the project the options are for, and nothing else. */
const draftRequestSchema = z
  .object({
    projectId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i),
  })
  .strict();

type Drafting = Outcome<{ draftId: string }>;

/**
 * Drafts two or three positioning options from a project's answers, saves them once and answers the
 * draft's id (`positioning-door-1`, draft). A stored draft of the newest intake is answered again,
 * never drafted again: the limit, the cap and the call are not touched. The newest intake's answers
 * are read from the database, so the model reads the answers saved, whatever the client said. Nothing
 * is stored when the call is stopped; the person writes their own or skips.
 */
export async function draftPositioning(input: unknown): Promise<Drafting> {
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
  const line = (outcome: Parameters<typeof logStep<"positioning-draft">>[0]["outcome"]) =>
    logStep({
      step: "positioning-draft",
      outcome,
      level: outcome === "drafted" ? "info" : "warn",
      ...(outcome === "limited" ? { limit: "ai-read" } : {}),
      durationMs: performance.now() - started,
    });

  return atBoundary({ requestId, route: "business/draftPositioning" }, async () => {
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

      // 5. Preconditions: an agreed positioning needs no options, a stored draft is answered again,
      // and the value answer is what every option rests on. No limit is counted for any of them.
      const { positioning } = opened;
      const gate = positioningGate({
        newestIntakeId: positioning.intakeId,
        choice: positioning.choice,
        draftOfNewest: positioning.draft !== null,
      });
      if (gate.state === "given" || gate.state === "confirmed") return refused("invalid-input");
      if (positioning.draft) {
        return {
          value: { ok: true, value: { draftId: positioning.draft.id } },
          ending: { level: "info", outcome: "ok" },
        };
      }
      if (givenAnswers(opened.intake).value === undefined) return refused("invalid-input");

      // 6 to 8. The `ai-read` limit, the spend cap and the one model call.
      const drafted = await draftFromAnswers(h, workspaceId, session.user.id, opened);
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
        const { draftId } = await positioningService(accessDeps()).saveDraft(
          h,
          workspaceId,
          drafted.record,
        );
        line("drafted");
        return {
          value: { ok: true, value: { draftId } },
          ending: { level: "info", outcome: "ok" },
        };
      } catch {
        try {
          const again = await service.open(h, workspaceId, request.data.projectId);
          if (again.positioning.draft) {
            line("drafted");
            return {
              value: { ok: true, value: { draftId: again.positioning.draft.id } },
              ending: { level: "info", outcome: "ok" },
            };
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
