import { randomUUID } from "node:crypto";
import { and, businessIntake, businessReading, desc, eq, project, sql } from "@orivilo/db";
import {
  BUSINESS_READ_JOB,
  type BusinessReading,
  businessReadingSchema,
  checkIntake,
  INTAKE_VERSION,
  moodFactsOf,
  moodFrameOf,
  newestByNode,
  type RunEvent,
  type StoredBrandDraft,
  type StoredChoice,
  type StoredColorDraft,
  type StoredDraft,
  type StoredEntry,
  type StoredIntake,
  storedIntakeSchema,
  type StoredVerbalDraft,
} from "@orivilo/intent-engine";
import { type AccessDeps, withWorkspace } from "./access.ts";
import { brandBasisOf, readBrandDraft, readDraftModels } from "./brand-draft.ts";
import { colorBasisOf, readColorDraft, readPickedColorDraft } from "./color-draft.ts";
import { readFoundation } from "./foundation.ts";
import { logStep } from "./log.ts";
import { readLogo, type StoredLogo } from "./logo.ts";
import { readMood, type StoredMood } from "./mood.ts";
import { readPositioning } from "./positioning.ts";
import { insertStarted, readRun } from "./run.ts";
import { readVerbalDraft, verbalBasisOf } from "./verbal-draft.ts";

/**
 * Business projects (ORV-281), every call through the one door (ADR 0002). A project and its
 * intake are written in one transaction; an intake row is never changed, and the newest row of a
 * project is its current intake. The reading of an intake (ORV-283) is one more row, saved once
 * and replayed on every open, never made again. The stored form of an intake and of a reading is
 * parsed again on every read, so a row changed outside the app never shows as unchecked text: an
 * intake that does not parse fails as `invalid-stored`, a reading that does not parse is shown as no
 * reading. Nothing here reaches a log line but the one closed word of a reading or a draft that
 * no longer parses (`stored-invalid`): the callers log closed words only.
 */

export class BusinessError extends Error {
  /**
   * `not-found` is one answer for a project of another workspace, an unknown id and a project
   * with no intake (`.claude/rules/security.md` rule 9). `not-saved` is a reading the database
   * refused (a second one for the intake and job, an intake of another workspace); the message is
   * a closed word, so no driver text, which holds the record's answers, reaches a caller's log.
   * `gate-passed` (ORV-285) is a positioning choice made after the newest intake's positioning was
   * agreed: the statement stays as it is. A draft the database refused is `not-saved` too.
   * `out-of-order` (ORV-291) is a foundation entry its node's state does not allow now
   * (`foundation-entry-1`, "Allowed when").
   */
  readonly reason:
    "invalid-input" | "not-found" | "invalid-stored" | "not-saved" | "gate-passed" | "out-of-order";
  constructor(reason: BusinessError["reason"]) {
    super(`business refused: ${reason}`);
    this.name = "BusinessError";
    this.reason = reason;
  }
}

/** The most projects `list` returns; the bound is ours, paging waits until a workspace has more. */
export const BUSINESS_LIST_LIMIT = 100;

/**
 * An intake row as its stored form, parsed again: a row changed outside the app fails as
 * `invalid-stored` and never shows as unchecked text.
 */
export function storedIntakeOfRow(row: typeof businessIntake.$inferSelect): StoredIntake {
  const intake = storedIntakeSchema.safeParse({
    version: row.version,
    idea: row.idea,
    industry: row.industry ?? undefined,
    customers: row.customers ?? undefined,
    problem: row.problem ?? undefined,
    competitors: row.competitors ?? undefined,
    value: row.value ?? undefined,
    website: row.website ?? undefined,
  });
  if (!intake.success) throw new BusinessError("invalid-stored");
  return intake.data;
}

export interface ProjectSummary {
  id: string;
  name: string;
  createdAt: Date;
}

export interface OpenedProject {
  project: ProjectSummary;
  /** The id of the project's newest intake: the record of a reading names it. */
  intakeId: string;
  /** The project's newest intake, parsed again. */
  intake: StoredIntake;
  /** When that intake was saved (`business_intake.created_at`, with a time zone). */
  savedAt: Date;
  /** That intake's saved `business-read` record, parsed again, or null when none was saved. */
  reading: BusinessReading | null;
  /**
   * The positioning of the project (ORV-285): the newest intake's id, which a choice names, the
   * project's newest choice row and the draft of the newest intake (with its row id), each parsed
   * again, or null when there is none. A draft is a proposal: nothing a model proposed counts until a
   * person acts.
   */
  positioning: { intakeId: string; choice: StoredChoice | null; draft: StoredDraft | null };
  /**
   * The brand draft of the newest intake (ORV-362), with its row id: the one that rests on what is
   * now, else the newest (ORV-368). Null when there is none or that one no longer parses. A
   * proposal, as the positioning draft is.
   */
  brandDraft: StoredBrandDraft | null;
  /** A brand draft of the newest intake is stored and can no longer be read; `brandDraft` is null. */
  brandDraftUnreadable: boolean;
  /**
   * The colour draft of the newest intake (ORV-363), with its row id: the one that rests on what is
   * now, else the newest. Null when there is none or that one no longer parses.
   */
  colorDraft: StoredColorDraft | null;
  /** A colour draft of the newest intake is stored and can no longer be read; `colorDraft` is null. */
  colorDraftUnreadable: boolean;
  /** The draft the saved colour was picked from, when it is not `colorDraft`; else null. */
  pickedColorDraft: StoredColorDraft | null;
  /**
   * The draft of the brand words of the newest intake (ORV-376), with its row id: the one that
   * rests on what is now, else the newest. Null when there is none or that one no longer parses.
   * No screen shows it yet.
   */
  verbalDraft: StoredVerbalDraft | null;
  /** A verbal draft of the newest intake is stored and can no longer be read; `verbalDraft` is null. */
  verbalDraftUnreadable: boolean;
  /** The model id of each brand, colour or verbal draft a saved answer names, by draft id. */
  draftModels: Record<string, string>;
  /**
   * The project's brand foundation entries (ORV-291), newest first, parsed again. Marks and states
   * are computed from them and the positioning gate; none is stored.
   */
  foundation: StoredEntry[];
  /**
   * The project's newest logo round with its drafts and its newest pick (ORV-339), parsed again, or
   * null for each when there is none. It holds no storage key and no URL.
   */
  logo: StoredLogo;
  /**
   * The project's mood pictures that can stand or be put back, and the pictures put back (ORV-370),
   * each frame parsed again. It holds no storage key and no URL. No screen shows it yet.
   */
  mood: StoredMood;
  /**
   * The events that decide the run after the form of the newest intake (ORV-368), oldest first, how
   * many it has in all, and the database's time when they were read: the `run` input of the engine's
   * view.
   */
  run: { events: RunEvent[]; count: number; now: number };
}

export function businessService(deps: AccessDeps) {
  return {
    /**
     * Saves a project and its first intake in the workspace. `raw` goes through the engine's
     * `checkIntake` again, so this door holds the bounds whatever the caller did before it.
     * `run: true`, which the form sends only when it showed the cost, writes the run's `started`
     * event in the same transaction (ORV-368); without it the run never starts by itself.
     */
    async create(
      headers: Headers,
      workspaceId: string,
      raw: unknown,
      options: { run?: boolean } = {},
    ): Promise<{ projectId: string }> {
      const checked = checkIntake(raw);
      if (!checked.ok) throw new BusinessError("invalid-input");
      const { projectName, ...answers } = checked.intake;
      const stored = storedIntakeSchema.safeParse({ version: INTAKE_VERSION, ...answers });
      if (!stored.success) throw new BusinessError("invalid-input");
      const intake = stored.data;
      return withWorkspace(deps, headers, workspaceId, "member", async ({ tx, userId }) => {
        const projectId = randomUUID();
        await tx
          .insert(project)
          .values({ id: projectId, workspaceId, name: projectName, createdBy: userId });
        const intakeId = randomUUID();
        await tx.insert(businessIntake).values({
          id: intakeId,
          workspaceId,
          projectId,
          version: intake.version,
          idea: intake.idea,
          industry: intake.industry,
          customers: intake.customers,
          problem: intake.problem,
          competitors: intake.competitors,
          value: intake.value,
          website: intake.website,
          createdBy: userId,
        });
        if (options.run === true) await insertStarted(tx, { workspaceId, intakeId, userId });
        return { projectId };
      });
    },

    /** The workspace's projects that have an intake, newest first, at most `BUSINESS_LIST_LIMIT`. */
    async list(headers: Headers, workspaceId: string): Promise<ProjectSummary[]> {
      return withWorkspace(deps, headers, workspaceId, "member", ({ tx }) =>
        tx
          .select({ id: project.id, name: project.name, createdAt: project.createdAt })
          .from(project)
          .where(
            and(
              eq(project.workspaceId, workspaceId),
              sql`exists (select 1 from ${businessIntake} where ${businessIntake.projectId} = ${project.id})`,
            ),
          )
          .orderBy(desc(project.createdAt), desc(project.id))
          .limit(BUSINESS_LIST_LIMIT),
      );
    },

    /**
     * Saves the record of a `business-read` for an intake of the workspace: one row per intake and
     * job, never changed. The record is checked by the engine's `businessReadingSchema` first, so
     * this door holds its shape whatever the caller did before it. The intake row is not touched.
     */
    async saveReading(headers: Headers, workspaceId: string, record: BusinessReading) {
      const checked = businessReadingSchema.safeParse(record);
      if (!checked.success) throw new BusinessError("invalid-input");
      const saved = checked.data;
      await withWorkspace(deps, headers, workspaceId, "member", async ({ tx, userId }) => {
        try {
          await tx.insert(businessReading).values({
            id: randomUUID(),
            workspaceId,
            intakeId: saved.intakeId,
            job: saved.job,
            method: saved.method,
            reason: saved.method === "rule-based" ? saved.reason : null,
            modelId: saved.method === "model" ? saved.modelId : null,
            adapterId: saved.method === "model" ? saved.adapter.id : null,
            adapterVersion: saved.method === "model" ? saved.adapter.version : null,
            promptVersion: saved.method === "model" ? saved.promptVersion : null,
            evidence: saved.method === "model" ? saved.items : [],
            createdBy: userId,
          });
        } catch {
          throw new BusinessError("not-saved");
        }
      });
    },

    /**
     * One project with its newest intake, that intake's saved reading, the project's newest
     * positioning choice, the drafts of the newest intake and its foundation entries. Never calls a
     * model: a project with no saved reading opens with `reading: null`, and one with no draft with
     * `draft: null`. A saved reading that no longer parses opens the same way as no reading, with
     * one `warn` step line (`orv287-unparsed-reading-1`); the row is left as it is. An intake that
     * no longer parses is `invalid-stored`, and the project is not shown.
     */
    async open(headers: Headers, workspaceId: string, projectId: string): Promise<OpenedProject> {
      return withWorkspace(deps, headers, workspaceId, "member", async ({ tx }) => {
        const [found] = await tx
          .select({ id: project.id, name: project.name, createdAt: project.createdAt })
          .from(project)
          .where(and(eq(project.id, projectId), eq(project.workspaceId, workspaceId)));
        if (!found) throw new BusinessError("not-found");
        const [row] = await tx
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
        if (!row) throw new BusinessError("not-found");
        const intake = storedIntakeOfRow(row);
        // Read before what the steps store, so the count never holds the end of a step whose
        // result the page does not (review S6).
        const run = await readRun(tx, workspaceId, row.id);
        const [saved] = await tx
          .select()
          .from(businessReading)
          .where(
            and(
              eq(businessReading.intakeId, row.id),
              eq(businessReading.workspaceId, workspaceId),
              eq(businessReading.job, BUSINESS_READ_JOB),
            ),
          )
          .limit(1);
        let reading: BusinessReading | null = null;
        if (saved) {
          // The record is rebuilt from its columns and its evidence, so a column that disagrees
          // with the evidence it sits beside fails the schema's own checks.
          const parsed = businessReadingSchema.safeParse(
            saved.method === "model"
              ? {
                  method: saved.method,
                  job: saved.job,
                  intakeId: saved.intakeId,
                  modelId: saved.modelId,
                  adapter: { id: saved.adapterId, version: saved.adapterVersion },
                  promptVersion: saved.promptVersion,
                  items: saved.evidence,
                }
              : {
                  method: saved.method,
                  job: saved.job,
                  intakeId: saved.intakeId,
                  reason: saved.reason,
                },
          );
          if (parsed.success) {
            reading = parsed.data;
          } else {
            // The row stays and the person's own answers show; the line holds closed words only.
            logStep({
              step: "business-read",
              outcome: "stored-invalid",
              level: "warn",
              durationMs: 0,
            });
          }
        }
        const positioning = await readPositioning(tx, workspaceId, found.id, {
          id: row.id,
          answers: intake,
        });
        const foundation = await readFoundation(tx, workspaceId, found.id);
        const brandDraft = await readBrandDraft(
          tx,
          workspaceId,
          { id: row.id, answers: intake },
          brandBasisOf(row.id, positioning, foundation),
        );
        const read = brandDraft === "unreadable" ? null : brandDraft;
        const colour = await readColorDraft(
          tx,
          workspaceId,
          { id: row.id, answers: intake },
          colorBasisOf(row.id, positioning, foundation, read),
        );
        const colorDraft = colour === "unreadable" ? null : colour;
        const newestIntake = { id: row.id, answers: intake };
        const words = await readVerbalDraft(
          tx,
          workspaceId,
          newestIntake,
          verbalBasisOf(newestIntake, found.name, positioning, foundation, read),
        );
        const logo = await readLogo(tx, workspaceId, found.id);
        const mood = await readMood(
          tx,
          workspaceId,
          found.id,
          moodFrameOf(moodFactsOf(intake, newestByNode(foundation), read)),
        );
        return {
          project: found,
          intakeId: row.id,
          intake,
          savedAt: row.createdAt,
          reading,
          positioning,
          brandDraft: read,
          brandDraftUnreadable: brandDraft === "unreadable",
          colorDraft,
          colorDraftUnreadable: colour === "unreadable",
          pickedColorDraft: await readPickedColorDraft(
            tx,
            workspaceId,
            found.id,
            foundation,
            colorDraft,
          ),
          verbalDraft: words === "unreadable" ? null : words,
          verbalDraftUnreadable: words === "unreadable",
          draftModels: await readDraftModels(tx, workspaceId, foundation),
          foundation,
          logo,
          mood,
          run,
        };
      });
    },
  };
}

export type BusinessService = ReturnType<typeof businessService>;
