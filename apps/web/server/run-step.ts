import "server-only";
import { logStep, runService } from "@orivilo/auth";
import type { RunOutcome, RunStepId } from "@orivilo/intent-engine";
import { draftBrand } from "../app/business/brand-draft-actions";
import { draftColors } from "../app/business/color-draft-actions";
import { drawLogoDrafts } from "../app/business/logo-actions";
import { draftPositioning } from "../app/business/positioning-actions";
import { accessDeps } from "./auth";

/**
 * The work of a claimed step of the run (ORV-368 tech notes sections 2 and 3), done after the answer:
 * the step's door, then its end with a closed word. The claim guards against paying twice and nothing
 * else: each door reads the session and checks the workspace, its limit, the spend cap and its
 * preconditions again. No id, answer or error text reaches a line.
 */

/** What a door answers, as far as the end needs it. */
type DoorAnswer =
  { ok: true; value: object } | { ok: false; error: string; retryAfter?: number | undefined };

export const RUN_DOORS = {
  positioning: draftPositioning,
  brand: draftBrand,
  color: draftColors,
  logo: drawLogoDrafts,
} satisfies Record<RunStepId, (input: { projectId: string }) => Promise<DoorAnswer>>;

type StepEnd = { outcome: RunOutcome; retryAt: number | null };

const FAILED: StepEnd = { outcome: "failed", retryAt: null };

function endOf(answer: DoorAnswer): StepEnd {
  if (answer.ok) {
    // A round with no picture is stored and answered, and the step still got nothing.
    const empty = "status" in answer.value && answer.value.status === "failed";
    return { outcome: empty ? "ai-failed" : "done", retryAt: null };
  }
  switch (answer.error) {
    case "ai-rate-limited":
      return {
        outcome: "ai-rate-limited",
        // The door says seconds; the event holds the time itself, in milliseconds.
        retryAt: Date.now() + Math.ceil(answer.retryAfter ?? 0) * 1000,
      };
    case "ai-failed":
    case "ai-not-configured":
    case "ai-spend-cap":
      return { outcome: answer.error, retryAt: null };
    default:
      return FAILED;
  }
}

/**
 * Calls the door of a claimed step and writes its end, whatever the door does. It never throws. An
 * end that cannot be written, a person who signed out among the causes, leaves the claim with none,
 * which reads as `failed` once it is past its live time.
 */
export async function runClaimedStep(
  headers: Headers,
  workspaceId: string,
  { projectId, step, claimId }: { projectId: string; step: RunStepId; claimId: string },
): Promise<void> {
  const started = performance.now();
  let end = FAILED;
  try {
    end = endOf(await RUN_DOORS[step]({ projectId }));
  } catch {
    // The end stays `failed`.
  }
  let outcome: RunOutcome | "save-failed" = end.outcome;
  try {
    await runService(accessDeps()).end(headers, workspaceId, { projectId, claimId, ...end });
  } catch {
    outcome = "save-failed";
  }
  logStep({
    step: "brand-run",
    outcome,
    level: outcome === "done" ? "info" : "warn",
    durationMs: performance.now() - started,
  });
}
