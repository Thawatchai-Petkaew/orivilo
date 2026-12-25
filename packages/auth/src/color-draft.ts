import { randomUUID } from "node:crypto";
import { and, businessDraft, businessIntake, desc, eq } from "@orivilo/db";
import type { Tx } from "@orivilo/db/client";
import {
  checkColorDraftAgainst,
  COLOR_DRAFT_JOB,
  type ColorBasis,
  colorDraftSchema,
  colourBasisNow,
  colourMoved,
  newestByNode,
  positioningGate,
  positioningNow,
  type ColorDraft,
  type StoredBrandDraft,
  type StoredChoice,
  type StoredColorDraft,
  type StoredDraft,
  type StoredEntry,
  type StoredIntake,
} from "@orivilo/intent-engine";
import { type AccessDeps, withWorkspace } from "./access.ts";
import { BusinessError, storedIntakeOfRow } from "./business.ts";
import { logStep } from "./log.ts";

/**
 * The colour draft of a business project (ORV-363 tech notes section 6), every call through the one
 * door (ADR 0002): one inserted `business_draft` row per intake and basis (`brand.on`), the two or
 * three offers in `options`. It is kept as the brand draft is: a proposal and never a value, parsed
 * again on every read, and one that no longer parses is never shown and closes no project.
 */

/** What a colour draft of an intake would rest on now: the values alone, without their status. */
export type ColorDraftBasis = Omit<ColorBasis, "texts">;

/** The basis now, as the door of the draft records it and the screen compares it. */
export function colorBasisOf(
  intakeId: string,
  positioning: { choice: StoredChoice | null; draft: StoredDraft | null },
  entries: readonly StoredEntry[],
  brandDraft: StoredBrandDraft | null,
): ColorDraftBasis {
  const { choice, draft } = positioning;
  const gate = positioningGate({
    newestIntakeId: intakeId,
    choice,
    draftOfNewest: draft !== null,
  });
  return colourBasisNow(positioningNow(gate, choice, draft), newestByNode(entries), brandDraft);
}

/** Whether a stored `brand` rests on the basis. Asked of the raw column, so a bad row still counts. */
function restsOn(brand: unknown, basis: ColorDraftBasis): boolean {
  const on = colorDraftSchema.shape.brand.shape.on.safeParse(
    (brand as { on?: unknown } | null)?.on,
  );
  return on.success && !colourMoved(on.data, basis);
}

/** A row as a draft of the intake's answers, or null with one `stored-invalid` line. */
function parsedDraft(
  row: typeof businessDraft.$inferSelect,
  answers: StoredIntake,
): StoredColorDraft | null {
  const parsed = colorDraftSchema.safeParse({
    job: row.job,
    intakeId: row.intakeId,
    modelId: row.modelId,
    adapter: { id: row.adapterId, version: row.adapterVersion },
    promptVersion: row.promptVersion,
    options: row.options,
    brand: row.brand,
  });
  if (!parsed.success || !checkColorDraftAgainst(parsed.data, answers)) {
    logStep({ step: "color-draft", outcome: "stored-invalid", level: "warn", durationMs: 0 });
    return null;
  }
  return { ...parsed.data, id: row.id };
}

const draftsOfIntake = (tx: Tx, workspaceId: string, intakeId: string) =>
  tx
    .select()
    .from(businessDraft)
    .where(
      and(
        eq(businessDraft.intakeId, intakeId),
        eq(businessDraft.workspaceId, workspaceId),
        eq(businessDraft.job, COLOR_DRAFT_JOB),
      ),
    )
    .orderBy(desc(businessDraft.createdAt), desc(businessDraft.id));

/**
 * The colour draft of an intake of the workspace, or null when it has none: the newest that rests on
 * the basis, else the newest that parses, as the brand draft is read. It is `unreadable` only when
 * it rests on the basis: the row then holds the unique key, so no other draft of that basis can be
 * saved. On any other basis a new one can.
 */
export async function readColorDraft(
  tx: Tx,
  workspaceId: string,
  intake: { id: string; answers: StoredIntake },
  basis: ColorDraftBasis,
): Promise<StoredColorDraft | "unreadable" | null> {
  const rows = await draftsOfIntake(tx, workspaceId, intake.id);
  const onBasis = rows.find((row) => restsOn(row.brand, basis));
  if (onBasis) return parsedDraft(onBasis, intake.answers) ?? "unreadable";
  for (const row of rows) {
    const draft = parsedDraft(row, intake.answers);
    if (draft) return draft;
  }
  return null;
}

/**
 * The draft a pick names, read by its id among the drafts of this intake and workspace alone, or null:
 * another workspace's, project's or intake's draft, an unknown id and a bad row are one answer.
 */
export async function readNamedColorDraft(
  tx: Tx,
  workspaceId: string,
  intake: { id: string; answers: StoredIntake },
  draftId: string,
): Promise<StoredColorDraft | null> {
  const rows = await draftsOfIntake(tx, workspaceId, intake.id);
  const row = rows.find((r) => r.id === draftId);
  return row ? parsedDraft(row, intake.answers) : null;
}

/**
 * The draft the person's saved colour names, when it is another one than the draft at hand: a pick
 * keeps its reason and model, also after a new intake of the project. Null with no such draft.
 */
export async function readPickedColorDraft(
  tx: Tx,
  workspaceId: string,
  projectId: string,
  entries: readonly StoredEntry[],
  atHand: StoredColorDraft | null,
): Promise<StoredColorDraft | null> {
  const colour = newestByNode(entries).color;
  const id = colour && "draft" in colour.payload ? colour.payload.draft.id : null;
  if (id === null || id === atHand?.id) return null;
  const [found] = await tx
    .select({ draft: businessDraft, intake: businessIntake })
    .from(businessDraft)
    .innerJoin(businessIntake, eq(businessIntake.id, businessDraft.intakeId))
    .where(
      and(
        eq(businessDraft.id, id),
        eq(businessDraft.workspaceId, workspaceId),
        eq(businessDraft.job, COLOR_DRAFT_JOB),
        eq(businessIntake.projectId, projectId),
        eq(businessIntake.workspaceId, workspaceId),
      ),
    );
  if (!found) return null;
  let answers: StoredIntake;
  try {
    answers = storedIntakeOfRow(found.intake);
  } catch {
    // An earlier intake that no longer parses costs the reason, not the project.
    return null;
  }
  return parsedDraft(found.draft, answers);
}

export function colorDraftService(deps: AccessDeps) {
  return {
    /**
     * Saves the record of a `color-draft` for an intake of the workspace: one row per intake and
     * basis, never changed. The record is parsed by the engine's `colorDraftSchema` and its quotes
     * are checked against the saved answers first. An intake that is not in the workspace is
     * `not-found`. Any insert failure is `not-saved`, a closed word.
     */
    async save(
      headers: Headers,
      workspaceId: string,
      record: ColorDraft,
    ): Promise<{ draftId: string }> {
      const checked = colorDraftSchema.safeParse(record);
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
        if (!checkColorDraftAgainst(draft, storedIntakeOfRow(row))) {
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

export type ColorDraftService = ReturnType<typeof colorDraftService>;
