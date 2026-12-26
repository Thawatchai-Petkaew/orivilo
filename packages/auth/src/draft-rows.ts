import { randomUUID } from "node:crypto";
import { and, businessDraft, businessIntake, desc, eq } from "@orivilo/db";
import type { Tx } from "@orivilo/db/client";
import type { StoredIntake } from "@orivilo/intent-engine";
import type { z } from "zod";
import { type AccessDeps, withWorkspace } from "./access.ts";
import { BusinessError, storedIntakeOfRow } from "./business.ts";
import { logStep } from "./log.ts";

/**
 * The rules the brand, colour and verbal drafts share over `business_draft` (ORV-362, ORV-363,
 * ORV-376): one inserted row per intake and basis, parsed again on every read, its quotes checked
 * against the saved answers. A row that no longer parses is never shown, gets one `stored-invalid`
 * line that holds closed words only and is left as it is.
 */

export type DraftRecord = {
  job: string;
  intakeId: string;
  modelId: string;
  adapter: { id: string; version: string };
  promptVersion: string;
  options: unknown;
  brand: unknown;
};

export type DraftRow = typeof businessDraft.$inferSelect;

export function draftKind<R extends DraftRecord>(kind: {
  job: R["job"];
  step: "brand-draft" | "color-draft" | "verbal-draft";
  schema: z.ZodType<R>;
  /** Whether every quote of the draft is at its place in the saved answers. */
  quotesHold: (draft: R, answers: StoredIntake) => boolean;
}) {
  /** The drafts of one intake of the workspace, newest first. */
  const rows = (tx: Tx, workspaceId: string, intakeId: string): Promise<DraftRow[]> =>
    tx
      .select()
      .from(businessDraft)
      .where(
        and(
          eq(businessDraft.intakeId, intakeId),
          eq(businessDraft.workspaceId, workspaceId),
          eq(businessDraft.job, kind.job),
        ),
      )
      .orderBy(desc(businessDraft.createdAt), desc(businessDraft.id));

  /** A row as a draft of the intake's answers, or null with one `stored-invalid` line. */
  const read = (row: DraftRow, answers: StoredIntake): (R & { id: string }) | null => {
    const parsed = kind.schema.safeParse({
      job: row.job,
      intakeId: row.intakeId,
      modelId: row.modelId,
      adapter: { id: row.adapterId, version: row.adapterVersion },
      promptVersion: row.promptVersion,
      options: row.options,
      brand: row.brand,
    });
    if (!parsed.success || !kind.quotesHold(parsed.data, answers)) {
      logStep({ step: kind.step, outcome: "stored-invalid", level: "warn", durationMs: 0 });
      return null;
    }
    return { ...parsed.data, id: row.id };
  };

  return {
    read,

    /**
     * The draft of an intake of the workspace, or null when it has none: the newest that rests on the
     * basis, else the newest that parses, so going back to earlier values finds their draft with no
     * call. It is `unreadable` only when it rests on the basis: the row then holds the unique key,
     * so no other draft of that basis can be saved. On any other basis a new one can.
     */
    async atHand(
      tx: Tx,
      workspaceId: string,
      intake: { id: string; answers: StoredIntake },
      restsOn: (row: DraftRow) => boolean,
    ): Promise<(R & { id: string }) | "unreadable" | null> {
      const all = await rows(tx, workspaceId, intake.id);
      const onBasis = all.find(restsOn);
      if (onBasis) return read(onBasis, intake.answers) ?? "unreadable";
      for (const row of all) {
        const draft = read(row, intake.answers);
        if (draft) return draft;
      }
      return null;
    },

    /**
     * The draft a save names, read by its id among the drafts of this intake and workspace alone, or
     * null: another workspace's, project's or intake's draft, an unknown id and a bad row are one
     * answer.
     */
    async named(
      tx: Tx,
      workspaceId: string,
      intake: { id: string; answers: StoredIntake },
      draftId: string,
    ): Promise<(R & { id: string }) | null> {
      const row = (await rows(tx, workspaceId, intake.id)).find((r) => r.id === draftId);
      return row ? read(row, intake.answers) : null;
    },

    /**
     * Saves a record for an intake of the workspace: one row per intake and basis, never changed.
     * The record is parsed by the engine's schema and its quotes are checked against the saved
     * answers first, so this door holds its shape whatever the caller did before it. An intake that
     * is not in the workspace is `not-found`. Any insert failure is `not-saved`, a closed word, so
     * no driver text, which holds the draft, reaches a caller's log.
     */
    async save(
      deps: AccessDeps,
      headers: Headers,
      workspaceId: string,
      record: R,
    ): Promise<{ draftId: string }> {
      const checked = kind.schema.safeParse(record);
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
        if (!kind.quotesHold(draft, storedIntakeOfRow(row))) {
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
