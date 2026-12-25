import { and, businessDraft, businessIntake, eq } from "@orivilo/db";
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
import type { AccessDeps } from "./access.ts";
import { storedIntakeOfRow } from "./business.ts";
import { draftKind } from "./draft-rows.ts";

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

const rowsOfColor = draftKind<ColorDraft>({
  job: COLOR_DRAFT_JOB,
  step: "color-draft",
  schema: colorDraftSchema,
  quotesHold: checkColorDraftAgainst,
});

/** The colour draft of an intake of the workspace (`draft-rows.ts`, `atHand`). */
export function readColorDraft(
  tx: Tx,
  workspaceId: string,
  intake: { id: string; answers: StoredIntake },
  basis: ColorDraftBasis,
): Promise<StoredColorDraft | "unreadable" | null> {
  return rowsOfColor.atHand(tx, workspaceId, intake, (row) => restsOn(row.brand, basis));
}

/** The draft a pick names, read by its id (`draft-rows.ts`, `named`). */
export function readNamedColorDraft(
  tx: Tx,
  workspaceId: string,
  intake: { id: string; answers: StoredIntake },
  draftId: string,
): Promise<StoredColorDraft | null> {
  return rowsOfColor.named(tx, workspaceId, intake, draftId);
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
  return rowsOfColor.read(found.draft, answers);
}

export function colorDraftService(deps: AccessDeps) {
  return {
    /** Saves the record of a `color-draft` (`draft-rows.ts`, `save`). */
    save: (headers: Headers, workspaceId: string, record: ColorDraft) =>
      rowsOfColor.save(deps, headers, workspaceId, record),
  };
}

export type ColorDraftService = ReturnType<typeof colorDraftService>;
