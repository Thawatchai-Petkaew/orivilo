import "server-only";
import type { OpenedProject } from "@orivilo/auth";
import {
  BRAND_DRAFT_MAX_TOKENS,
  BRAND_DRAFT_MODEL,
  type BrandDraft,
  BrandDraftRefused,
  type BrandDraftPositioning,
  draftBrand,
  type PersonalityOn,
} from "@orivilo/intent-engine";
import { runTextDraft, type TextDrafted } from "./ai-draft";

/**
 * The `brand-draft` job (ORV-362 tech notes sections 2 and 3) through the steps every text draft
 * shares (`ai-draft.ts`). The action decides the positioning that is sent, by `draft-chain-1` and
 * `draft-chain-2`, and the settled personality.
 */
export function draftBrandFromAnswers(
  headers: Headers,
  workspaceId: string,
  userId: string,
  opened: Pick<OpenedProject, "intake" | "intakeId">,
  positioning: BrandDraftPositioning | null,
  personality: PersonalityOn | null,
): Promise<TextDrafted<BrandDraft>> {
  return runTextDraft(headers, workspaceId, userId, {
    job: "brand-draft",
    model: BRAND_DRAFT_MODEL,
    maxTokens: BRAND_DRAFT_MAX_TOKENS,
    draft: (complete) =>
      draftBrand(
        { intake: opened.intake, intakeId: opened.intakeId, positioning, personality },
        { complete, model: BRAND_DRAFT_MODEL },
      ),
    refused: (error) => error instanceof BrandDraftRefused,
  });
}
