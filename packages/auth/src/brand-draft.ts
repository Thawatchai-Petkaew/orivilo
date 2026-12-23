import { randomUUID } from "node:crypto";
import { and, businessDraft, businessIntake, eq } from "@orivilo/db";
import type { Tx } from "@orivilo/db/client";
import {
  BRAND_DRAFT_JOB,
  type BrandDraft,
  brandDraftSchema,
  checkBrandDraftAgainst,
  type StoredBrandDraft,
  type StoredIntake,
} from "@orivilo/intent-engine";
import { type AccessDeps, withWorkspace } from "./access.ts";
import { BusinessError, storedIntakeOfRow } from "./business.ts";
import { logStep } from "./log.ts";

/**
 * The brand draft of a business project (ORV-362 tech notes section 4.1), every call through the one
 * door (ADR 0002): one inserted `business_draft` row per intake, the three core ideas in `options`
 * and the personality in `brand`. It is a proposal and never a value. A row is parsed again on every
 * read; one that no longer parses reads as no draft, so a proposal never closes the whole project.
 */

/**
 * The brand draft of an intake of the workspace, or null. A stored draft that no longer parses, or
 * whose quotes are no longer in the saved answers, is null with one `stored-invalid` line that holds
 * closed words only; the row is left as it is.
 */
export async function readBrandDraft(
  tx: Tx,
  workspaceId: string,
  intake: { id: string; answers: StoredIntake },
): Promise<StoredBrandDraft | null> {
  const [row] = await tx
    .select()
    .from(businessDraft)
    .where(
      and(
        eq(businessDraft.intakeId, intake.id),
        eq(businessDraft.workspaceId, workspaceId),
        eq(businessDraft.job, BRAND_DRAFT_JOB),
      ),
    )
    .limit(1);
  if (!row) return null;
  const parsed = brandDraftSchema.safeParse({
    job: row.job,
    intakeId: row.intakeId,
    modelId: row.modelId,
    adapter: { id: row.adapterId, version: row.adapterVersion },
    promptVersion: row.promptVersion,
    options: row.options,
    brand: row.brand,
  });
  if (!parsed.success || !checkBrandDraftAgainst(parsed.data, intake.answers)) {
    logStep({ step: "brand-draft", outcome: "stored-invalid", level: "warn", durationMs: 0 });
    return null;
  }
  return { ...parsed.data, id: row.id };
}

export function brandDraftService(deps: AccessDeps) {
  return {
    /**
     * Saves the record of a `brand-draft` for an intake of the workspace: one row per intake, never
     * changed. The record is parsed by the engine's `brandDraftSchema` and its quotes are checked
     * against the saved answers first, so this door holds the record's shape whatever the caller did
     * before it. An intake that is not in the workspace is `not-found`. Any insert failure is
     * `not-saved`, a closed word, so no driver text, which holds the draft, reaches a caller's log.
     */
    async save(
      headers: Headers,
      workspaceId: string,
      record: BrandDraft,
    ): Promise<{ draftId: string }> {
      const checked = brandDraftSchema.safeParse(record);
      if (!checked.success) throw new BusinessError("invalid-input");
      const draft = checked.data;
      return withWorkspace(deps, headers, workspaceId, "member", async ({ tx, userId }) => {
        const [row] = await tx
          .select()
          .from(businessIntake)
          .where(
            and(eq(businessIntake.id, draft.intakeId), eq(businessIntake.workspaceId, workspaceId)),
          );
        if (!row) throw new BusinessError("not-found");
        if (!checkBrandDraftAgainst(draft, storedIntakeOfRow(row))) {
          throw new BusinessError("invalid-input");
        }
        const draftId = randomUUID();
        try {
          await tx.insert(businessDraft).values({
            id: draftId,
            workspaceId,
            intakeId: draft.intakeId,
            job: draft.job,
            modelId: draft.modelId,
            adapterId: draft.adapter.id,
            adapterVersion: draft.adapter.version,
            promptVersion: draft.promptVersion,
            options: draft.options,
            brand: draft.brand,
            createdBy: userId,
          });
        } catch {
          throw new BusinessError("not-saved");
        }
        return { draftId };
      });
    },
  };
}

export type BrandDraftService = ReturnType<typeof brandDraftService>;
