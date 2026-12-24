"use server";

import {
  atBoundary,
  brandDraftService,
  BusinessError,
  businessService,
  Denied,
  type Ended,
  type ErrorCode,
  failureFields,
  LIMITS,
  logStep,
  requestIdOf,
} from "@orivilo/auth";
import { MissingEnvError } from "@orivilo/db";
import {
  brandDraftFits,
  type BrandDraftPositioning,
  givenAnswers,
  newestByNode,
  type PersonalityOn,
  personalityNow,
  positioningGate,
  positioningNow,
  samePersonality,
  type StoredBrandDraft,
} from "@orivilo/intent-engine";
import { headers } from "next/headers";
import { z } from "zod";
import { accessDeps, auth } from "../../server/auth";
import { draftBrandFromAnswers } from "../../server/brand-draft";
import { limiter, subjectFromHeaders } from "../../server/rate-limit";
import { mayRead } from "../../server/read-access";
import type { Failed, Outcome } from "../directions/actions";

/**
 * `draftBrand`, the door of the brand draft (ORV-362 tech notes section 3): it drafts the
 * personality and three core ideas of a project, saves them once and answers the draft's id. The
 * button and the run of ORV-368 call it with the same input. The order is that of the positioning
 * draft door: session, approved list, input check, project read, preconditions, then the key, the
 * `ai-read` limit, the spend cap, one call, the usage record and the save. The newest intake's
 * answers, the positioning and the settled personality are read from the database, never taken from
 * the caller. Nothing is stored when
 * the call is stopped. No answer, statement, id or key reaches a log line or a refusal.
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

/** Whether a stored draft rested on what a new call would be given now (`brand.on`). */
function restsOn(
  draft: StoredBrandDraft,
  statement: string | null,
  personality: PersonalityOn | null,
): boolean {
  const held = draft.brand.on.personality ?? null;
  if (draft.brand.on.positioning !== statement) return false;
  return held === null || personality === null
    ? held === personality
    : samePersonality(held, personality);
}

const answered = (draftId: string): Ended<Drafting> => ({
  value: { ok: true, value: { draftId } },
  ending: { level: "info", outcome: "ok" },
});

export async function draftBrand(input: unknown): Promise<Drafting> {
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
  const line = (outcome: Parameters<typeof logStep<"brand-draft">>[0]["outcome"]) =>
    logStep({
      step: "brand-draft",
      outcome,
      level: outcome === "drafted" ? "info" : "warn",
      ...(outcome === "limited" ? { limit: "ai-read" } : {}),
      durationMs: performance.now() - started,
    });

  return atBoundary({ requestId, route: "business/draftBrand" }, async () => {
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

      // 5. Preconditions (`draft-chain-1`, `draft-chain-2`). One brand draft per basis (ORV-368):
      // a stored one that rests on what is now is answered again, and another basis makes a new one.
      // One that cannot be read is not none: it holds the unique key, so a new draft would be paid
      // for and never saved. No limit is counted for any of them.
      if (opened.brandDraftUnreadable) {
        return {
          value: fail("failed"),
          ending: { level: "error", outcome: "failed", reason: "failed" },
        };
      }
      // What is sent is read from the database and never taken from the caller: the agreed statement,
      // else option 1 of the stored positioning draft marked `draft`, or nothing after a skip. With
      // none of the three the positioning step is still open, unless there is no `value` answer:
      // no positioning can be drafted then, so the brand is drafted from the answers alone.
      const { intakeId, choice, draft } = opened.positioning;
      const gate = positioningGate({
        newestIntakeId: intakeId,
        choice,
        draftOfNewest: draft !== null,
      });
      const statement = positioningNow(gate, choice, draft);
      const hasValue = givenAnswers(opened.intake).value !== undefined;
      const stillOpen = statement === null && !gate.skipped && hasValue;
      // The person's own given personality, never a drafted one; a skip gives none.
      const personality = personalityNow(newestByNode(opened.foundation), null);
      // While the step is open no new draft can be made, so a stored one is answered.
      if (opened.brandDraft && (stillOpen || restsOn(opened.brandDraft, statement, personality))) {
        return answered(opened.brandDraft.id);
      }
      if (stillOpen) return refused("invalid-input");
      const agreed = gate.state === "given" || gate.state === "confirmed";
      const sent: BrandDraftPositioning | null =
        statement === null ? null : { status: agreed ? "agreed" : "draft", statement };
      // What the record would hold is measured before the call, so none is paid for and then refused.
      if (!brandDraftFits(sent, personality)) return refused("invalid-input");

      // 6 to 8. The `ai-read` limit, the spend cap and the one model call.
      const drafted = await draftBrandFromAnswers(
        h,
        workspaceId,
        session.user.id,
        opened,
        sent,
        personality,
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
        const { draftId } = await brandDraftService(accessDeps()).save(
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
          if (again.brandDraft && restsOn(again.brandDraft, statement, personality)) {
            line("drafted");
            return answered(again.brandDraft.id);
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
