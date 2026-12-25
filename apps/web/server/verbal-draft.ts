import "server-only";
import type { OpenedProject } from "@orivilo/auth";
import {
  draftVerbal,
  VERBAL_DRAFT_MAX_TOKENS,
  VERBAL_DRAFT_MODEL,
  VERBAL_DRAFT_TIMEOUT_MS,
  type VerbalDraft,
  VerbalDraftRefused,
  type VerbalSources,
} from "@orivilo/intent-engine";
import { runTextDraft, type TextDrafted } from "./ai-draft";

/**
 * The `verbal-draft` job (ORV-376 tech notes sections 2 and 8) through the steps every text draft
 * shares (`ai-draft.ts`). The action decides what is sent with each source, from the database.
 */
export function draftVerbalFromAnswers(
  headers: Headers,
  workspaceId: string,
  userId: string,
  opened: Pick<OpenedProject, "intake" | "intakeId">,
  sources: VerbalSources,
): Promise<TextDrafted<VerbalDraft>> {
  return runTextDraft(headers, workspaceId, userId, {
    job: "verbal-draft",
    model: VERBAL_DRAFT_MODEL,
    maxTokens: VERBAL_DRAFT_MAX_TOKENS,
    timeoutMs: VERBAL_DRAFT_TIMEOUT_MS,
    draft: (complete) =>
      draftVerbal(
        { intake: opened.intake, intakeId: opened.intakeId, sources },
        { complete, model: VERBAL_DRAFT_MODEL },
      ),
    refused: (error) => error instanceof VerbalDraftRefused,
  });
}
