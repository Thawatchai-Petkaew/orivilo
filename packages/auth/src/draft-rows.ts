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
 * ORV-376): one inserted row per paid call (ADR 0031), parsed again on every read, its quotes checked
 * against the saved answers. A row that no longer parses is never shown, gets one `stored-invalid`
 * line that holds closed words only and is left as it is.
 */

/** How many of an intake's drafts of one job a read looks at, the newest ones. */
export const DRAFTS_READ = 20;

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

type Stored<R> = R & { id: string; createdAt: string };

export function draftKind<R extends DraftRecord>(kind: {
  job: R["job"];
  step: "brand-draft" | "color-draft" | "verbal-draft";
  schema: z.ZodType<R>;
  /** Whether every quote of the draft is at its place in the saved answers. */
  quotesHold: (draft: R, answers: StoredIntake) => boolean;
}) {
  /** What every read of this kind asks for. */
  const ofIntake = (workspaceId: string, intakeId: string) =>
    and(
      eq(businessDraft.intakeId, intakeId),
      eq(businessDraft.workspaceId, workspaceId),
      eq(businessDraft.job, kind.job),
    );

  /** A row as a draft of the intake's answers, or null with one `stored-invalid` line. */
  const read = (row: DraftRow, answers: StoredIntake): Stored<R> | null => {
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
    return { ...parsed.data, id: row.id, createdAt: row.createdAt.toISOString() };
  };

  return {
    read,

    /**
     * The draft of an intake of the workspace, or null when none can be read: the newest that rests
     * on the basis, else the newest, so going back to earlier values finds their draft with no call.
     * A row that no longer parses is passed over. Only the `DRAFTS_READ` newest rows are looked at.
     */
    async atHand(
      tx: Tx,
      workspaceId: string,
      intake: { id: string; answers: StoredIntake },
      restsOn: (row: DraftRow) => boolean,
    ): Promise<Stored<R> | null> {
      const all = await tx
        .select()
        .from(businessDraft)
        .where(ofIntake(workspaceId, intake.id))
        .orderBy(desc(businessDraft.createdAt), desc(businessDraft.id))
        .limit(DRAFTS_READ);
      const onBasis = all.filter(restsOn);
      for (const row of [...onBasis, ...all.filter((r) => !onBasis.includes(r))]) {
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
    ): Promise<Stored<R> | null> {
      const [row] = await tx
        .select()
        .from(businessDraft)
        .where(and(eq(businessDraft.id, draftId), ofIntake(workspaceId, intake.id)));
      return row ? read(row, intake.answers) : null;
    },

    /**
     * Saves a record for an intake of the workspace: one row per call, never changed.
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
