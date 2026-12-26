import "server-only";
import type { OpenedProject } from "@orivilo/auth";
import {
  COLOR_DRAFT_MAX_TOKENS,
  COLOR_DRAFT_MODEL,
  COLOR_DRAFT_TIMEOUT_MS,
  type ColorDraft,
  ColorDraftRefused,
  type ColorSources,
  draftColors,
} from "@orivilo/intent-engine";
import { runTextDraft, type TextDrafted } from "./ai-draft";

/**
 * The `color-draft` job (ORV-363 tech notes sections 2 and 7) through the steps every text draft
 * shares (`ai-draft.ts`). The action decides what is sent with each source, from the database.
 */
export function draftColorsFromAnswers(
  headers: Headers,
  workspaceId: string,
  userId: string,
  opened: Pick<OpenedProject, "intake" | "intakeId">,
  sources: ColorSources,
): Promise<TextDrafted<ColorDraft>> {
  return runTextDraft(headers, workspaceId, userId, {
    job: "color-draft",
    model: COLOR_DRAFT_MODEL,
    maxTokens: COLOR_DRAFT_MAX_TOKENS,
    timeoutMs: COLOR_DRAFT_TIMEOUT_MS,
    draft: (complete) =>
      draftColors(
        { intake: opened.intake, intakeId: opened.intakeId, sources },
        { complete, model: COLOR_DRAFT_MODEL },
      ),
    refused: (error) => error instanceof ColorDraftRefused,
  });
}
