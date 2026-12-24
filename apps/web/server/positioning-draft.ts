import "server-only";
import type { OpenedProject } from "@orivilo/auth";
import {
  draftPositioning,
  POSITIONING_DRAFT_MAX_TOKENS,
  POSITIONING_DRAFT_MODEL,
  type PositioningDraft,
  PositioningDraftRefused,
} from "@orivilo/intent-engine";
import { runTextDraft, type TextDrafted } from "./ai-draft";

/**
 * Steps 6 to 8 of `positioning-door-1`, draft (ORV-285 tech notes section 6.2): the positioning job
 * through the steps every text draft shares (`ai-draft.ts`). It runs after the project was read.
 */
export function draftFromAnswers(
  headers: Headers,
  workspaceId: string,
  userId: string,
  opened: Pick<OpenedProject, "intake" | "intakeId">,
): Promise<TextDrafted<PositioningDraft>> {
  return runTextDraft(headers, workspaceId, userId, {
    job: "positioning-draft",
    model: POSITIONING_DRAFT_MODEL,
    maxTokens: POSITIONING_DRAFT_MAX_TOKENS,
    draft: (complete) =>
      draftPositioning(
        { intake: opened.intake, intakeId: opened.intakeId },
        { complete, model: POSITIONING_DRAFT_MODEL },
      ),
    refused: (error) => error instanceof PositioningDraftRefused,
  });
}
