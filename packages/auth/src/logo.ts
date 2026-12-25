import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, logoDraft, logoPick, logoRound, project, sql } from "@orivilo/db";
import type { Tx } from "@orivilo/db/client";
import { keptFrameOf, type LogoFrameReady, logoFrameSchema } from "@orivilo/intent-engine";
import { z } from "zod";
import { type AccessDeps, withWorkspace } from "./access.ts";
import { BusinessError } from "./business.ts";

/**
 * The logo drafts of a business project (ORV-339 tech notes sections 4 and 6.3), every call through
 * the one door (ADR 0002). A round is one inserted row with its drafts; a pick is one inserted row
 * and the project's newest is its pick. No row is changed or deleted: the app role may insert and
 * select only (migration 0025). The frame is parsed by the engine's `logoFrameSchema` before every
 * insert and after every read, so a row changed outside the app fails as `invalid-stored` and
 * never shows as an unchecked frame. A storage key never leaves the server: only `draftForRead`
 * returns one, to the route that reads the object. Nothing here reaches a log line or an error
 * message: every failure is a `BusinessError` with a closed word, so no frame, name or key rides in
 * a driver message.
 */

export type LogoMediaType = "image/png" | "image/jpeg" | "image/webp";
const MEDIA_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
/** The key form of `logo_draft.storage_key`: `<workspaceId>/<lower-case UUID v4>`. */
const KEY_FORM =
  /^[A-Za-z0-9_-]{1,64}\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
/** The decoded image cap of `logo-answer-1`. */
const IMAGE_MAX_BYTES = 4_194_304;
const cost = z.number().int().nonnegative();

/**
 * The form of every project id and draft id (`logo-ids-1`): a UUID in the 8-4-4-4-12 hexadecimal
 * form. It is anchored at both ends, so a UUID with a character after it, a NUL included, is refused.
 */
export const UUID_FORM = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const uuid = z.string().regex(UUID_FORM);

const newDraftSchema = z
  .object({
    variation: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
    storageKey: z.string().regex(KEY_FORM),
    mediaType: z.enum(MEDIA_TYPES),
    byteCount: z.number().int().min(1).max(IMAGE_MAX_BYTES),
    sha256: z.string().regex(/^[0-9a-f]{64}$/),
    costMicroUsd: cost.nullable(),
  })
  .strict();

const newRoundSchema = z
  .object({
    projectId: uuid,
    frame: logoFrameSchema,
    modelId: z.string().min(1).max(200),
    adapter: z
      .object({ id: z.string().min(1).max(40), version: z.string().min(1).max(40) })
      .strict(),
    promptVersion: z.string().min(1).max(40),
    requested: z.literal(4),
    estimateMicroUsd: cost,
    /** The sum the four requests reported; null when none reported a cost, never 0. */
    reportedMicroUsd: cost.nullable(),
    // At most four, since the variation is one of 0 to 3 and a variation is used once.
    drafts: z.array(newDraftSchema),
  })
  .strict()
  .refine((round) => new Set(round.drafts.map((d) => d.variation)).size === round.drafts.length);

/** What `saveRound` takes: the round as the server made it. The ids are made in the service. */
export type NewLogoRound = z.input<typeof newRoundSchema>;

const pickSchema = z
  .object({
    projectId: uuid,
    draftId: uuid,
    /** The frame of the board now, worked out on the server; null while it waits. */
    frame: logoFrameSchema.nullable(),
  })
  .strict();

/** A draft as the board needs it: no key, no hash, no URL. */
export interface StoredLogoDraft {
  id: string;
  variation: 0 | 1 | 2 | 3;
  mediaType: LogoMediaType;
}

export interface StoredLogoRound {
  id: string;
  createdAt: string;
  modelId: string;
  promptVersion: string;
  frame: LogoFrameReady;
  requested: number;
  returned: number;
  estimateMicroUsd: number;
  drafts: StoredLogoDraft[];
}

export interface StoredLogoPick {
  draftId: string;
  roundId: string;
  createdAt: string;
  variation: 0 | 1 | 2 | 3;
  mediaType: LogoMediaType;
  modelId: string;
  promptVersion: string;
  /** The frame the picture was drawn from: its round's. */
  frame: LogoFrameReady;
  /** The frame the pick is held against (`keep-1`); null where the row has none. */
  against: LogoFrameReady | null;
}

export interface StoredLogo {
  newest: StoredLogoRound | null;
  picked: StoredLogoPick | null;
}

const variationOf = (n: number): 0 | 1 | 2 | 3 => {
  if (n === 0 || n === 1 || n === 2 || n === 3) return n;
  throw new BusinessError("invalid-stored");
};
const mediaTypeOf = (value: string): LogoMediaType => {
  const found = MEDIA_TYPES.find((type) => type === value);
  if (!found) throw new BusinessError("invalid-stored");
  return found;
};
const frameOf = (value: unknown): LogoFrameReady => {
  const parsed = logoFrameSchema.safeParse(value);
  if (!parsed.success) throw new BusinessError("invalid-stored");
  return parsed.data;
};

/**
 * The project's newest round that holds a picture, with its drafts (the newest round when none
 * does), and its newest pick, each parsed again. A round that came back with no picture so never
 * hides the drafts the person has; why it failed is the run's step reason (ORV-368). The newest is
 * by `created_at`, then `id`. Must run inside `withWorkspace`; the workspace condition is the
 * helper's row security's second wall (security rule 2). The view holds no key and no URL.
 */
export async function readLogo(
  tx: Tx,
  workspaceId: string,
  projectId: string,
): Promise<StoredLogo> {
  const [round] = await tx
    .select()
    .from(logoRound)
    .where(and(eq(logoRound.projectId, projectId), eq(logoRound.workspaceId, workspaceId)))
    .orderBy(desc(sql`${logoRound.returned} > 0`), desc(logoRound.createdAt), desc(logoRound.id))
    .limit(1);
  let newest: StoredLogoRound | null = null;
  if (round) {
    const drafts = await tx
      .select({ id: logoDraft.id, variation: logoDraft.variation, mediaType: logoDraft.mediaType })
      .from(logoDraft)
      .where(and(eq(logoDraft.roundId, round.id), eq(logoDraft.workspaceId, workspaceId)))
      .orderBy(asc(logoDraft.variation));
    newest = {
      id: round.id,
      createdAt: round.createdAt.toISOString(),
      modelId: round.modelId,
      promptVersion: round.promptVersion,
      frame: frameOf(round.frame),
      requested: round.requested,
      returned: round.returned,
      estimateMicroUsd: round.estimateMicroUsd,
      drafts: drafts.map((d) => ({
        id: d.id,
        variation: variationOf(d.variation),
        mediaType: mediaTypeOf(d.mediaType),
      })),
    };
  }
  const [pick] = await tx
    .select({ pick: logoPick, draft: logoDraft, round: logoRound })
    .from(logoPick)
    // The keys of the tables prove the draft and its round sit in the pick's project and workspace.
    .innerJoin(logoDraft, eq(logoDraft.id, logoPick.draftId))
    .innerJoin(logoRound, eq(logoRound.id, logoDraft.roundId))
    .where(and(eq(logoPick.projectId, projectId), eq(logoPick.workspaceId, workspaceId)))
    .orderBy(desc(logoPick.createdAt), desc(logoPick.id))
    .limit(1);
  const picked: StoredLogoPick | null = pick
    ? {
        draftId: pick.draft.id,
        roundId: pick.round.id,
        createdAt: pick.pick.createdAt.toISOString(),
        variation: variationOf(pick.draft.variation),
        mediaType: mediaTypeOf(pick.draft.mediaType),
        modelId: pick.round.modelId,
        promptVersion: pick.round.promptVersion,
        frame: frameOf(pick.round.frame),
        against: pick.pick.frame === null ? null : frameOf(pick.pick.frame),
      }
    : null;
  return { newest, picked };
}

export function logoService(deps: AccessDeps) {
  /** The project row, locked, in the workspace; else `not-found`, one answer with an unknown id. */
  const lockProject = async (tx: Tx, workspaceId: string, projectId: string) => {
    const [found] = await tx
      .select({ id: project.id })
      .from(project)
      .where(and(eq(project.id, projectId), eq(project.workspaceId, workspaceId)))
      .for("update");
    if (!found) throw new BusinessError("not-found");
    return found.id;
  };

  return {
    /**
     * Saves one round and its drafts for a project of the workspace, in one transaction that locks the
     * project row first, so two saves at the same moment queue on the lock. `round` is parsed again
     * (frame by `logoFrameSchema`, key form, bounds), so this door holds the record's shape whatever
     * the caller did before it; a key whose first part is not `workspaceId` is `invalid-input`. A
     * project that is not in the workspace is `not-found`. Any insert failure is `not-saved`, a closed
     * word, so no driver text, which holds the frame, reaches a caller's log.
     */
    async saveRound(
      headers: Headers,
      workspaceId: string,
      round: NewLogoRound,
    ): Promise<{ roundId: string; draftIds: string[] }> {
      const checked = newRoundSchema.safeParse(round);
      if (!checked.success) throw new BusinessError("invalid-input");
      const saved = checked.data;
      if (saved.drafts.some((d) => d.storageKey.split("/")[0] !== workspaceId)) {
        throw new BusinessError("invalid-input");
      }
      return withWorkspace(deps, headers, workspaceId, "member", async ({ tx, userId }) => {
        const projectId = await lockProject(tx, workspaceId, saved.projectId);
        const roundId = randomUUID();
        const draftIds = saved.drafts.map(() => randomUUID());
        try {
          await tx.insert(logoRound).values({
            id: roundId,
            workspaceId,
            projectId,
            createdBy: userId,
            job: "logo-image",
            modelId: saved.modelId,
            adapterId: saved.adapter.id,
            adapterVersion: saved.adapter.version,
            promptVersion: saved.promptVersion,
            frame: saved.frame,
            requested: saved.requested,
            returned: saved.drafts.length,
            estimateMicroUsd: saved.estimateMicroUsd,
            reportedMicroUsd: saved.reportedMicroUsd,
            createdAt: sql`clock_timestamp()`,
          });
          if (saved.drafts.length > 0) {
            await tx.insert(logoDraft).values(
              saved.drafts.map((d, i) => ({
                id: draftIds[i] ?? randomUUID(),
                workspaceId,
                projectId,
                roundId,
                method: "ai-draft",
                labelKey: "business.logoMark.draftLabel",
                modelSource: "pinned-by-request",
                variation: d.variation,
                storageKey: d.storageKey,
                mediaType: d.mediaType,
                byteCount: d.byteCount,
                sha256: d.sha256,
                costMicroUsd: d.costMicroUsd,
                createdAt: sql`clock_timestamp()`,
              })),
            );
          }
        } catch {
          throw new BusinessError("not-saved");
        }
        return { roundId, draftIds };
      });
    },

    /**
     * Saves one pick of a draft of the project, for a project of the workspace, in one transaction
     * that locks the project row first, so the later pick is the later row. The draft must be of
     * that project and workspace (any round of it, `logo-pick-1`); an unknown id, another project's
     * draft and another workspace's draft are one `not-found`. The row holds the frame of now without
     * what the picture was drawn without (`keptFrameOf`, ORV-381), so it is out of date only once the
     * board changes after the pick.
     */
    async pick(
      headers: Headers,
      workspaceId: string,
      input: z.input<typeof pickSchema>,
    ): Promise<{ pickId: string }> {
      const checked = pickSchema.safeParse(input);
      if (!checked.success) throw new BusinessError("invalid-input");
      const { projectId, draftId, frame } = checked.data;
      return withWorkspace(deps, headers, workspaceId, "member", async ({ tx, userId }) => {
        await lockProject(tx, workspaceId, projectId);
        const [found] = await tx
          .select({ id: logoDraft.id, drawnFrom: logoRound.frame })
          .from(logoDraft)
          .innerJoin(logoRound, eq(logoRound.id, logoDraft.roundId))
          .where(
            and(
              eq(logoDraft.id, draftId),
              eq(logoDraft.projectId, projectId),
              eq(logoDraft.workspaceId, workspaceId),
            ),
          );
        if (!found) throw new BusinessError("not-found");
        const against = frame === null ? null : keptFrameOf(frameOf(found.drawnFrom), frame);
        const pickId = randomUUID();
        try {
          await tx.insert(logoPick).values({
            id: pickId,
            workspaceId,
            projectId,
            draftId: found.id,
            frame: against,
            createdBy: userId,
            createdAt: sql`clock_timestamp()`,
          });
        } catch {
          throw new BusinessError("not-saved");
        }
        return { pickId };
      });
    },

    /**
     * The draft of that id in the workspace, for the route that serves its bytes, else `not-found`:
     * an unknown id and another workspace's draft are one answer (`.claude/rules/security.md` rule
     * 9). The only call that returns a storage key; it goes to the Storage module and no further.
     */
    async draftForRead(
      headers: Headers,
      workspaceId: string,
      draftId: string,
    ): Promise<{
      storageKey: string;
      mediaType: LogoMediaType;
      byteCount: number;
      sha256: string;
    }> {
      // An id that is not a UUID is the one `not-found`, before `withWorkspace` and any query
      // (`logo-ids-1`).
      if (!UUID_FORM.test(draftId)) throw new BusinessError("not-found");
      return withWorkspace(deps, headers, workspaceId, "member", async ({ tx }) => {
        const [row] = await tx
          .select()
          .from(logoDraft)
          .where(and(eq(logoDraft.id, draftId), eq(logoDraft.workspaceId, workspaceId)));
        if (!row) throw new BusinessError("not-found");
        return {
          storageKey: row.storageKey,
          mediaType: mediaTypeOf(row.mediaType),
          byteCount: row.byteCount,
          sha256: row.sha256,
        };
      });
    },
  };
}

export type LogoService = ReturnType<typeof logoService>;
