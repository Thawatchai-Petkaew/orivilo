import { randomUUID } from "node:crypto";
import { and, businessDraft, businessIntake, desc, eq, sql } from "@orivilo/db";
import type { Tx } from "@orivilo/db/client";
import {
  BRAND_DRAFT_JOB,
  type BrandDraft,
  brandDraftRestsOn,
  brandDraftSchema,
  checkBrandDraftAgainst,
  COLOR_DRAFT_JOB,
  newestByNode,
  type PersonalityOn,
  personalityNow,
  positioningGate,
  positioningNow,
  type StoredBrandDraft,
  type StoredChoice,
  type StoredDraft,
  type StoredEntry,
  type StoredIntake,
} from "@orivilo/intent-engine";
import { type AccessDeps, withWorkspace } from "./access.ts";
import { BusinessError, storedIntakeOfRow } from "./business.ts";
import { logStep } from "./log.ts";

/**
 * The brand draft of a business project (ORV-362 tech notes section 4.1), every call through the one
 * door (ADR 0002): one inserted `business_draft` row per intake and basis (ORV-368: what the draft
 * rested on, `brand.on`), the three core ideas in `options` and the personality in `brand`. It is a
 * proposal and never a value. A row is parsed again on every read; one that no longer parses is never
 * shown, and a proposal never closes the whole project.
 */

/** What a brand draft of an intake would rest on now. */
export type BrandBasis = { positioning: string | null; personality: PersonalityOn | null };

/**
 * The basis now: the positioning now (`positioningNow`) and the personality the person has given,
 * never a drafted one, as the door of the draft records them in `brand.on`.
 */
export function brandBasisOf(
  intakeId: string,
  positioning: { choice: StoredChoice | null; draft: StoredDraft | null },
  entries: readonly StoredEntry[],
): BrandBasis {
  const { choice, draft } = positioning;
  const gate = positioningGate({
    newestIntakeId: intakeId,
    choice,
    draftOfNewest: draft !== null,
  });
  return {
    positioning: positioningNow(gate, choice, draft),
    personality: personalityNow(newestByNode(entries), null),
  };
}

const brandPart = brandDraftSchema.shape.brand.shape;

/** Whether a stored `brand` rests on the basis. Asked of the raw column, so a bad row still counts. */
function restsOn(brand: unknown, basis: BrandBasis): boolean {
  const raw = brand as { on?: unknown; personality?: unknown } | null;
  const on = brandPart.on.safeParse(raw?.on);
  const own = brandPart.personality.safeParse(raw?.personality);
  return on.success && brandDraftRestsOn({ brand: { on: on.data, personality: own.data } }, basis);
}

/**
 * The brand draft of an intake of the workspace, or null when it has none: the newest that rests on
 * the basis, else the newest that parses, so going back to an earlier choice finds its draft with no
 * call. A row that no longer parses, or whose quotes are no longer in the saved answers, is never
 * shown, gets one `stored-invalid` line that holds closed words only and is left as it is. It is
 * `unreadable` only when it rests on the basis: it then holds the unique key, so no other draft of
 * that basis can be saved. On any other basis a new one can (review S3).
 */
export async function readBrandDraft(
  tx: Tx,
  workspaceId: string,
  intake: { id: string; answers: StoredIntake },
  basis: BrandBasis,
): Promise<StoredBrandDraft | "unreadable" | null> {
  const rows = await tx
    .select()
    .from(businessDraft)
    .where(
      and(
        eq(businessDraft.intakeId, intake.id),
        eq(businessDraft.workspaceId, workspaceId),
        eq(businessDraft.job, BRAND_DRAFT_JOB),
      ),
    )
    .orderBy(desc(businessDraft.createdAt), desc(businessDraft.id));
  const read = (row: (typeof rows)[number]): StoredBrandDraft | null => {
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
  };
  const onBasis = rows.find((row) => restsOn(row.brand, basis));
  if (onBasis) return read(onBasis) ?? "unreadable";
  for (const row of rows) {
    const draft = read(row);
    if (draft) return draft;
  }
  return null;
}

/**
 * The model id of each brand draft and colour draft of the workspace that a saved answer names, by
 * draft id: an answer keeps its label after a new intake, whose draft it is not.
 */
export async function readDraftModels(
  tx: Tx,
  workspaceId: string,
  entries: readonly StoredEntry[],
): Promise<Record<string, string>> {
  const named = entries.flatMap((entry) =>
    "draft" in entry.payload && entry.payload.draft ? [entry.payload.draft.id] : [],
  );
  if (named.length === 0) return {};
  const rows = await tx
    .select({ id: businessDraft.id, modelId: businessDraft.modelId })
    .from(businessDraft)
    .where(
      and(
        // An array in `sql` is written as a list of parameters.
        sql`${businessDraft.id} in ${named}`,
        eq(businessDraft.workspaceId, workspaceId),
        sql`${businessDraft.job} in ${[BRAND_DRAFT_JOB, COLOR_DRAFT_JOB]}`,
      ),
    );
  return Object.fromEntries(rows.map((row) => [row.id, row.modelId]));
}

export function brandDraftService(deps: AccessDeps) {
  return {
    /**
     * Saves the record of a `brand-draft` for an intake of the workspace: one row per intake and
     * basis, never changed. The record is parsed by the engine's `brandDraftSchema` and its quotes are checked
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
