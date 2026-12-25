import { randomUUID } from "node:crypto";
import {
  and,
  businessDraft,
  businessFoundationEntry,
  businessIntake,
  desc,
  eq,
  project,
} from "@orivilo/db";
import type { Tx } from "@orivilo/db/client";
import {
  BRAND_DRAFT_JOB,
  brandDraftSchema,
  checkEntry,
  coreIdeaNow,
  entryAllowed,
  foundationState,
  isVerbalNode,
  personalityNow,
  positioningGate,
  positioningNow,
  sameLineup,
  type StoredBrandDraft,
  type StoredEntry,
  storedEntrySchema,
  storedPayloadOf,
} from "@orivilo/intent-engine";
import { type AccessDeps, withWorkspace } from "./access.ts";
import { brandBasisOf, readBrandDraft } from "./brand-draft.ts";
import { BusinessError, storedIntakeOfRow } from "./business.ts";
import { colorBasisOf, readColorDraft, readNamedColorDraft } from "./color-draft.ts";
import { readPositioning } from "./positioning.ts";
import { readNamedVerbalDraft, readVerbalDraft, verbalBasisOf } from "./verbal-draft.ts";

/**
 * The brand foundation entries of a business project (ORV-291 tech notes sections 4 and 8), every
 * call through the one door (ADR 0002). An entry is one inserted row keyed to the project; a row is
 * never changed, and the newest row of a node is its current entry. A lineup, a name, a personality
 * or a written core idea saved again is one more row, and the read returns the newest row of each
 * pair (ADR 0023, ADR 0029). A row read back is parsed again,
 * so one changed outside the app fails as `invalid-stored` and never shows as an unchecked answer.
 * Nothing here reaches a log line or an error message: the callers log closed words only, and no
 * answer, name, statement or axis value is in any `BusinessError`.
 */

/**
 * The most rows `readFoundation` returns. It reads one row per pair (`node`, `kind`) and the table
 * holds fourteen pairs, so a project yields at most fourteen rows whatever number of rows it holds
 * (ADR 0023, ADR 0029): this is a guard against a table changed outside the app, not a page size.
 */
const READ_LIMIT = 24;

/**
 * The brand draft an entry names, of the workspace and the newest intake, or null: a row that is not
 * there or no longer holds is compared by the words of the saved answer, as before (ORV-374 D30).
 */
async function readNamedBrandDraft(
  tx: Tx,
  workspaceId: string,
  intakeId: string,
  draftId: string,
): Promise<StoredBrandDraft | null> {
  const [row] = await tx
    .select()
    .from(businessDraft)
    .where(
      and(
        eq(businessDraft.id, draftId),
        eq(businessDraft.intakeId, intakeId),
        eq(businessDraft.workspaceId, workspaceId),
        eq(businessDraft.job, BRAND_DRAFT_JOB),
      ),
    );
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
  return parsed.success ? { ...parsed.data, id: row.id } : null;
}

/**
 * The project's entries, the newest row of each (`node`, `kind`) pair (`created_at` desc, then `id`
 * desc, chosen in the database), listed newest first by the same two keys, each parsed again. An
 * earlier row of a pair is never returned, however many a project holds (ADR 0023, `lineup-change-1`,
 * ADR 0029), so no read, view, audit or palette sees one. Must run inside `withWorkspace`; the workspace
 * condition is the helper's row security's second wall (security rule 2).
 */
export async function readFoundation(
  tx: Tx,
  workspaceId: string,
  projectId: string,
): Promise<StoredEntry[]> {
  const newest = tx
    .selectDistinctOn([businessFoundationEntry.node, businessFoundationEntry.kind])
    .from(businessFoundationEntry)
    .where(
      and(
        eq(businessFoundationEntry.projectId, projectId),
        eq(businessFoundationEntry.workspaceId, workspaceId),
      ),
    )
    .orderBy(
      businessFoundationEntry.node,
      businessFoundationEntry.kind,
      desc(businessFoundationEntry.createdAt),
      desc(businessFoundationEntry.id),
    )
    .as("newest");
  const rows = await tx
    .select()
    .from(newest)
    .orderBy(desc(newest.createdAt), desc(newest.id))
    .limit(READ_LIMIT);
  return rows.map((row) => {
    const parsed = storedEntrySchema.safeParse({
      id: row.id,
      node: row.node,
      kind: row.kind,
      payload: row.payload,
      createdAt: row.createdAt.toISOString(),
    });
    if (!parsed.success) throw new BusinessError("invalid-stored");
    return parsed.data;
  });
}

export function foundationService(deps: AccessDeps) {
  return {
    /**
     * Saves one entry for a project of the workspace, in one transaction that locks the project row
     * (so two requests for one project run one after the other and the later one sees the earlier
     * row), then reads the newest intake, its positioning, the entries and its brand draft, and writes
     * only what the "Allowed when" column of `foundation-entry-2` allows now. `raw` goes through the
     * engine's `checkEntry` again, so this door holds the bounds whatever the caller did before it.
     * A project that is not in the workspace, an unknown id and a project with no intake are one
     * `not-found`; an entry its node's state does not allow is `out-of-order`; an insert the
     * database refused is `not-saved`, with a closed message that holds no driver text.
     * A personality or a core idea is stored with what it rested on, and one that names a draft with
     * whether it was picked or edited; the server alone writes both (`storedPayloadOf`). A save with
     * no draft key keeps the draft the saved answer names. A named draft that is neither the newest
     * intake's, of this project and workspace, nor the saved answer's is `not-found`.
     * A colour that names a draft of colours is copied from the stored row, read here by its id: a
     * draft of another intake, project or workspace, or a hex that is not that offer's, is
     * `not-found` (ORV-363).
     * A part of the brand words (ORV-376) is stored with what it rests on, and with the quotes of
     * the draft it came from, which are read from the stored row and never taken from the client. A
     * named draft of another intake, project or workspace is `not-found`.
     */
    async enter(
      headers: Headers,
      workspaceId: string,
      raw: unknown,
    ): Promise<{ node: StoredEntry["node"]; kind: StoredEntry["kind"] }> {
      const checked = checkEntry(raw);
      if (!checked.ok) throw new BusinessError("invalid-input");
      const entry = checked.entry;
      return withWorkspace(deps, headers, workspaceId, "member", async ({ tx, userId }) => {
        // The lock: the row's time is taken at the insert after it, so the later request carries
        // the later time (`clock_timestamp()`), and a skip and a given entry racing on an empty
        // node cannot both pass the check below.
        const [found] = await tx
          .select({ id: project.id, name: project.name })
          .from(project)
          .where(and(eq(project.id, entry.projectId), eq(project.workspaceId, workspaceId)))
          .for("update");
        if (!found) throw new BusinessError("not-found");
        const [newest] = await tx
          .select()
          .from(businessIntake)
          .where(
            and(
              eq(businessIntake.projectId, found.id),
              eq(businessIntake.workspaceId, workspaceId),
            ),
          )
          .orderBy(desc(businessIntake.createdAt), desc(businessIntake.id))
          .limit(1);
        if (!newest) throw new BusinessError("not-found");
        const intake = { id: newest.id, answers: storedIntakeOfRow(newest) };
        const { choice, draft } = await readPositioning(tx, workspaceId, found.id, intake);
        const entries = await readFoundation(tx, workspaceId, found.id);
        // The stored drafts let a person answer early (`foundation-entry-2`, ORV-368): the
        // positioning draft in the gate, the brand draft in the state.
        const gate = positioningGate({
          newestIntakeId: newest.id,
          choice,
          draftOfNewest: draft !== null,
        });
        const basis = brandBasisOf(newest.id, { choice, draft }, entries);
        const read = await readBrandDraft(tx, workspaceId, intake, basis);
        const brandDraft = read === "unreadable" ? null : read;
        const state = foundationState(gate, entries, brandDraft);
        if (!entryAllowed(entry, state)) throw new BusinessError("out-of-order");
        // F3, ADR 0023: a lineup equal to the newest one is answered as saved and writes nothing.
        // The `write` limit was spent before this door, as for every call.
        if (
          entry.node === "competitive-frame" &&
          sameLineup(
            entry.payload.lineup,
            state.newest["competitive-frame"]?.payload.lineup ?? null,
          )
        ) {
          return { node: entry.node, kind: entry.kind };
        }
        // An entry may name an older draft than the one of now: the words the person typed over it
        // are compared with that one, so the label stays "edited by you" (ORV-374 D30).
        const namedId =
          (entry.node === "identity-frame" && entry.kind === "given") ||
          (entry.node === "core-idea" && entry.kind === "written")
            ? entry.payload.draft?.id
            : undefined;
        const namedBrand =
          namedId === undefined || namedId === brandDraft?.id
            ? null
            : await readNamedBrandDraft(tx, workspaceId, intake.id, namedId);
        // Only the colour entry reads the colour drafts.
        let color;
        if (entry.node === "color") {
          const colorBasis = colorBasisOf(newest.id, { choice, draft }, entries, brandDraft);
          const atHand = await readColorDraft(tx, workspaceId, intake, colorBasis);
          const named = entry.payload.draft?.id;
          color = {
            atHand: atHand === "unreadable" ? null : atHand,
            named:
              named === undefined
                ? null
                : await readNamedColorDraft(tx, workspaceId, intake, named),
            coreIdea: coreIdeaNow(state.newest, brandDraft),
          };
        }
        // Only an entry of the brand words reads the verbal drafts.
        let verbal;
        if (isVerbalNode(entry.node)) {
          const now = verbalBasisOf(intake, found.name, { choice, draft }, entries, brandDraft);
          const atHand = await readVerbalDraft(tx, workspaceId, intake, now);
          const named = "draft" in entry.payload ? entry.payload.draft?.id : undefined;
          verbal = {
            now,
            atHand: atHand === "unreadable" ? null : atHand,
            named:
              named === undefined
                ? null
                : await readNamedVerbalDraft(tx, workspaceId, intake, named),
          };
        }
        const payload = storedPayloadOf(entry, {
          draft: namedBrand ?? brandDraft,
          positioning: positioningNow(gate, choice, draft),
          personality: personalityNow(state.newest, brandDraft),
          newest: state.newest,
          ...(color === undefined ? {} : { color }),
          ...(verbal === undefined ? {} : { verbal }),
        });
        if (payload === null) throw new BusinessError("not-found");
        const row = {
          id: randomUUID(),
          workspaceId,
          projectId: found.id,
          node: entry.node,
          kind: entry.kind,
          payload,
          createdBy: userId,
        };
        try {
          await tx.insert(businessFoundationEntry).values(row);
        } catch {
          throw new BusinessError("not-saved");
        }
        return { node: entry.node, kind: entry.kind };
      });
    },
  };
}

export type FoundationService = ReturnType<typeof foundationService>;
