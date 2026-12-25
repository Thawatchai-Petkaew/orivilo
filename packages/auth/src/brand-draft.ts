import { and, businessDraft, eq, sql } from "@orivilo/db";
import type { Tx } from "@orivilo/db/client";
import {
  BRAND_DRAFT_JOB,
  type BrandDraft,
  brandDraftRestsOn,
  brandDraftSchema,
  checkBrandDraftAgainst,
  type NamedDraft,
  namedOfBrandDraft,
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
import type { AccessDeps } from "./access.ts";
import { draftKind } from "./draft-rows.ts";

/**
 * The brand draft of a business project (ORV-362 tech notes section 4.1), every call through the one
 * door (ADR 0002): one inserted `business_draft` row per paid call, with what the draft rested on in
 * `brand.on` (ORV-368, ORV-381), the three core ideas in `options` and the personality in `brand`. It is a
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

const rowsOfBrand = draftKind<BrandDraft>({
  job: BRAND_DRAFT_JOB,
  step: "brand-draft",
  schema: brandDraftSchema,
  quotesHold: checkBrandDraftAgainst,
});

/** The brand draft of an intake of the workspace (`draft-rows.ts`, `atHand`). */
export function readBrandDraft(
  tx: Tx,
  workspaceId: string,
  intake: { id: string; answers: StoredIntake },
  basis: BrandBasis,
): Promise<StoredBrandDraft | null> {
  return rowsOfBrand.atHand(tx, workspaceId, intake, (row) => restsOn(row.brand, basis));
}

/**
 * The draft a personality or a core idea names, read by its id (`draft-rows.ts`, `named`), as the
 * saved answer needs it.
 */
export async function readNamedBrandDraft(
  tx: Tx,
  workspaceId: string,
  intake: { id: string; answers: StoredIntake },
  draftId: string,
): Promise<NamedDraft | null> {
  const draft = await rowsOfBrand.named(tx, workspaceId, intake, draftId);
  return draft === null ? null : namedOfBrandDraft(draft);
}

/**
 * The model id of each draft of the workspace that a saved answer or the positioning choice names, by
 * draft id: an answer keeps its label after a new intake or a new set, whose draft it is not.
 */
export async function readDraftModels(
  tx: Tx,
  workspaceId: string,
  entries: readonly StoredEntry[],
  choice: StoredChoice | null,
): Promise<Record<string, string>> {
  const named = entries.flatMap((entry) =>
    "draft" in entry.payload && entry.payload.draft ? [entry.payload.draft.id] : [],
  );
  if (choice?.draftId != null) named.push(choice.draftId);
  if (named.length === 0) return {};
  const rows = await tx
    .select({ id: businessDraft.id, modelId: businessDraft.modelId })
    .from(businessDraft)
    .where(
      and(
        // An array in `sql` is written as a list of parameters.
        sql`${businessDraft.id} in ${named}`,
        eq(businessDraft.workspaceId, workspaceId),
      ),
    );
  return Object.fromEntries(rows.map((row) => [row.id, row.modelId]));
}

export function brandDraftService(deps: AccessDeps) {
  return {
    /** Saves the record of a `brand-draft` (`draft-rows.ts`, `save`). */
    save: (headers: Headers, workspaceId: string, record: BrandDraft) =>
      rowsOfBrand.save(deps, headers, workspaceId, record),
  };
}

export type BrandDraftService = ReturnType<typeof brandDraftService>;
