import type { Tx } from "@orivilo/db/client";
import {
  checkVerbalDraftAgainst,
  newestByNode,
  positioningGate,
  positioningNow,
  type StoredBrandDraft,
  type StoredChoice,
  type StoredDraft,
  type StoredEntry,
  type StoredIntake,
  type StoredVerbalDraft,
  VERBAL_DRAFT_JOB,
  type VerbalDraft,
  verbalBasisNow,
  verbalDraftSchema,
  type VerbalOn,
  verbalRowRestsOn,
} from "@orivilo/intent-engine";
import type { AccessDeps } from "./access.ts";
import { draftKind } from "./draft-rows.ts";

/**
 * The draft of the brand words of a business project (ORV-376 tech notes section 5), every call
 * through the one door (ADR 0002): one `business_draft` row per intake and basis (`brand.on`), the
 * one to four parts in `options`. It is a proposal and never a value (`draft-rows.ts`).
 */
const rowsOfVerbal = draftKind<VerbalDraft>({
  job: VERBAL_DRAFT_JOB,
  step: "verbal-draft",
  schema: verbalDraftSchema,
  quotesHold: checkVerbalDraftAgainst,
});

/** What holds now, as the read, the door of the draft and the save of an entry compare it. */
export function verbalBasisOf(
  intake: { id: string; answers: StoredIntake },
  projectName: string,
  positioning: { choice: StoredChoice | null; draft: StoredDraft | null },
  entries: readonly StoredEntry[],
  brandDraft: StoredBrandDraft | null,
): VerbalOn {
  const { choice, draft } = positioning;
  const gate = positioningGate({
    newestIntakeId: intake.id,
    choice,
    draftOfNewest: draft !== null,
  });
  return verbalBasisNow(
    intake.answers,
    projectName,
    positioningNow(gate, choice, draft),
    newestByNode(entries),
    brandDraft,
  );
}

export function readVerbalDraft(
  tx: Tx,
  workspaceId: string,
  intake: { id: string; answers: StoredIntake },
  basis: VerbalOn,
): Promise<StoredVerbalDraft | "unreadable" | null> {
  return rowsOfVerbal.atHand(tx, workspaceId, intake, (row) =>
    verbalRowRestsOn(row.brand, row.options, basis),
  );
}

export function readNamedVerbalDraft(
  tx: Tx,
  workspaceId: string,
  intake: { id: string; answers: StoredIntake },
  draftId: string,
): Promise<StoredVerbalDraft | null> {
  return rowsOfVerbal.named(tx, workspaceId, intake, draftId);
}

export function verbalDraftService(deps: AccessDeps) {
  return {
    /** Saves the record of a `verbal-draft` (`draft-rows.ts`, `save`). */
    save: (headers: Headers, workspaceId: string, record: VerbalDraft) =>
      rowsOfVerbal.save(deps, headers, workspaceId, record),
  };
}

export type VerbalDraftService = ReturnType<typeof verbalDraftService>;
