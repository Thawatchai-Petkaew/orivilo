import { randomUUID } from "node:crypto";
import { and, desc, eq, moodPick, moodPicture, sql } from "@orivilo/db";
import type { Tx } from "@orivilo/db/client";
import {
  MOOD_SHOTS,
  type MoodFrame,
  type MoodFrameReady,
  moodFrameSchema,
  type MoodPick,
  type MoodStored,
} from "@orivilo/intent-engine";
import { z } from "zod";
import { type AccessDeps, withWorkspace } from "./access.ts";
import { BusinessError } from "./business.ts";
import {
  IMAGE_MAX_BYTES,
  KEY_FORM,
  lockProject,
  type LogoMediaType,
  MEDIA_TYPES,
  mediaTypeOf,
  UUID_FORM,
} from "./logo.ts";

/**
 * The mood pictures of a business project (ORV-370 tech notes section 5), every call through the one
 * door (ADR 0002). A picture is one inserted row with its own frame, estimate and cost; a picture put
 * back is one inserted row. No row is changed or deleted: the app role may insert and select only
 * (migration 0031). The frame is parsed by the engine's `moodFrameSchema` before every insert and
 * after every read. A storage key never leaves the server: only `pictureForRead` returns one, to the
 * route that reads the object. Every failure is a `BusinessError` with a closed word, so no frame or
 * key rides in a driver message.
 */

/** How many of a shot's newest pictures are read, beside the one put back and the current one. */
const NEWEST_PER_SHOT = 6;

const uuid = z.string().regex(UUID_FORM);
const cost = z.number().int().nonnegative();

const newPictureSchema = z
  .object({
    shot: z.enum(MOOD_SHOTS),
    storageKey: z.string().regex(KEY_FORM),
    mediaType: z.enum(MEDIA_TYPES),
    byteCount: z.number().int().min(1).max(IMAGE_MAX_BYTES),
    sha256: z.string().regex(/^[0-9a-f]{64}$/),
    costMicroUsd: cost.nullable(),
  })
  .strict();

const newPicturesSchema = z
  .object({
    projectId: uuid,
    frame: moodFrameSchema,
    /** The person asked for this one by itself. */
    alone: z.boolean(),
    modelId: z.string().min(1).max(200),
    adapter: z
      .object({ id: z.string().min(1).max(40), version: z.string().min(1).max(40) })
      .strict(),
    promptVersion: z.string().min(1).max(40),
    /** The estimate of one picture. */
    estimateMicroUsd: cost,
    pictures: z.array(newPictureSchema).min(1).max(MOOD_SHOTS.length),
  })
  .strict()
  .refine((saved) => new Set(saved.pictures.map((p) => p.shot)).size === saved.pictures.length);

/** What `savePictures` takes: the pictures that came back. The ids are made in the service. */
export type NewMoodPictures = z.input<typeof newPicturesSchema>;

const putBackSchema = z.object({ projectId: uuid, pictureId: uuid }).strict();

/** A picture as the board needs it: no key, no hash, no URL, no cost. */
export type StoredMoodPicture = MoodStored & {
  modelId: string;
  promptVersion: string;
  mediaType: LogoMediaType;
};

export interface StoredMood {
  /** Newest first. For each shot: the one put back, the current one and the newest six. */
  pictures: StoredMoodPicture[];
  picks: MoodPick[];
}

const shotOf = (value: string) => {
  const found = MOOD_SHOTS.find((shot) => shot === value);
  if (!found) throw new BusinessError("invalid-stored");
  return found;
};
const frameOf = (value: unknown): MoodFrameReady => {
  const parsed = moodFrameSchema.safeParse(value);
  if (!parsed.success) throw new BusinessError("invalid-stored");
  return parsed.data;
};
const pictureOf = (row: typeof moodPicture.$inferSelect): StoredMoodPicture => ({
  id: row.id,
  shot: shotOf(row.shot),
  alone: row.alone,
  frame: frameOf(row.frame),
  createdAt: row.createdAt.toISOString(),
  modelId: row.modelId,
  promptVersion: row.promptVersion,
  mediaType: mediaTypeOf(row.mediaType),
});

/**
 * What `mood-carry-1` needs of a project, and no more, however many rows are stored: for each shot
 * the picture put back last (left out once that shot was drawn again by itself after it, so the
 * newest six need not hold that drawing), the newest drawn from a frame equal to `frame` but for
 * `drafts`, and the newest six. At most 24 rows. Must run inside `withWorkspace`; the workspace
 * condition is the helper's row security's second wall (security rule 2).
 */
export async function readMood(
  tx: Tx,
  workspaceId: string,
  projectId: string,
  frame: MoodFrame,
): Promise<StoredMood> {
  const pictures = new Map<string, StoredMoodPicture>();
  const picks: MoodPick[] = [];
  const now = frame.status === "ready" ? JSON.stringify(frame) : null;
  for (const shot of MOOD_SHOTS) {
    const ofShot = and(
      eq(moodPicture.projectId, projectId),
      eq(moodPicture.workspaceId, workspaceId),
      eq(moodPicture.shot, shot),
    );
    const newestFirst = [desc(moodPicture.createdAt), desc(moodPicture.id)] as const;
    const newest = await tx
      .select()
      .from(moodPicture)
      .where(ofShot)
      .orderBy(...newestFirst)
      .limit(NEWEST_PER_SHOT);
    const current =
      now === null
        ? []
        : await tx
            .select()
            .from(moodPicture)
            .where(
              and(ofShot, sql`${moodPicture.frame} - 'drafts' = (${now}::text)::jsonb - 'drafts'`),
            )
            .orderBy(...newestFirst)
            .limit(1);
    const [put] = await tx
      .select({ pick: moodPick, picture: moodPicture })
      .from(moodPick)
      // The key of the table proves the picture sits in the pick's project and workspace.
      .innerJoin(moodPicture, eq(moodPicture.id, moodPick.pictureId))
      .where(
        and(
          eq(moodPick.projectId, projectId),
          eq(moodPick.workspaceId, workspaceId),
          eq(moodPicture.shot, shot),
          sql`not exists (select 1 from ${moodPicture} as later where later.project_id = ${projectId} and later.workspace_id = ${workspaceId} and later.shot = ${shot} and later.alone and later.created_at > ${moodPick.createdAt})`,
        ),
      )
      .orderBy(desc(moodPick.createdAt), desc(moodPick.id))
      .limit(1);
    if (put) {
      picks.push({ pictureId: put.picture.id, createdAt: put.pick.createdAt.toISOString() });
    }
    for (const row of [...newest, ...current, ...(put ? [put.picture] : [])]) {
      if (!pictures.has(row.id)) pictures.set(row.id, pictureOf(row));
    }
  }
  return { pictures: [...pictures.values()], picks };
}

export function moodService(deps: AccessDeps) {
  return {
    /**
     * Saves the pictures of one press for a project of the workspace, in one transaction that locks
     * the project row first. The record is parsed again; a key whose first part is not `workspaceId`
     * is `invalid-input`, a project that is not in the workspace is `not-found`, and any insert
     * failure is `not-saved`, a closed word.
     */
    async savePictures(
      headers: Headers,
      workspaceId: string,
      record: NewMoodPictures,
    ): Promise<{ pictureIds: string[] }> {
      const checked = newPicturesSchema.safeParse(record);
      if (!checked.success) throw new BusinessError("invalid-input");
      const saved = checked.data;
      if (saved.pictures.some((p) => p.storageKey.split("/")[0] !== workspaceId)) {
        throw new BusinessError("invalid-input");
      }
      return withWorkspace(deps, headers, workspaceId, "member", async ({ tx, userId }) => {
        const projectId = await lockProject(tx, workspaceId, saved.projectId);
        const pictureIds = saved.pictures.map(() => randomUUID());
        try {
          await tx.insert(moodPicture).values(
            saved.pictures.map((p, i) => ({
              id: pictureIds[i] ?? randomUUID(),
              workspaceId,
              projectId,
              createdBy: userId,
              createdAt: sql`clock_timestamp()`,
              shot: p.shot,
              alone: saved.alone,
              frame: saved.frame,
              job: "mood-image",
              modelId: saved.modelId,
              adapterId: saved.adapter.id,
              adapterVersion: saved.adapter.version,
              promptVersion: saved.promptVersion,
              method: "ai-draft",
              modelSource: "pinned-by-request",
              labelKey: "business.mood.pictureLabel",
              storageKey: p.storageKey,
              mediaType: p.mediaType,
              byteCount: p.byteCount,
              sha256: p.sha256,
              estimateMicroUsd: saved.estimateMicroUsd,
              costMicroUsd: p.costMicroUsd,
            })),
          );
        } catch {
          throw new BusinessError("not-saved");
        }
        return { pictureIds };
      });
    },

    /**
     * Puts one picture of the project back, in one transaction that locks the project row first, so
     * the later act is the later row. An unknown id, another project's picture and another
     * workspace's picture are one `not-found`.
     */
    async putBack(
      headers: Headers,
      workspaceId: string,
      input: { projectId: string; pictureId: string },
    ): Promise<{ pickId: string }> {
      const checked = putBackSchema.safeParse(input);
      if (!checked.success) throw new BusinessError("invalid-input");
      const { projectId, pictureId } = checked.data;
      return withWorkspace(deps, headers, workspaceId, "member", async ({ tx, userId }) => {
        await lockProject(tx, workspaceId, projectId);
        const [found] = await tx
          .select({ id: moodPicture.id })
          .from(moodPicture)
          .where(
            and(
              eq(moodPicture.id, pictureId),
              eq(moodPicture.projectId, projectId),
              eq(moodPicture.workspaceId, workspaceId),
            ),
          );
        if (!found) throw new BusinessError("not-found");
        const pickId = randomUUID();
        try {
          await tx.insert(moodPick).values({
            id: pickId,
            workspaceId,
            projectId,
            pictureId: found.id,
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
     * The picture of that id in the workspace, for the route that serves its bytes, else
     * `not-found` (`.claude/rules/security.md` rule 9). The only call that returns a storage key.
     */
    async pictureForRead(
      headers: Headers,
      workspaceId: string,
      pictureId: string,
    ): Promise<{
      storageKey: string;
      mediaType: LogoMediaType;
      byteCount: number;
      sha256: string;
    }> {
      // An id that is not a UUID is the one `not-found`, before `withWorkspace` and any query.
      if (!UUID_FORM.test(pictureId)) throw new BusinessError("not-found");
      return withWorkspace(deps, headers, workspaceId, "member", async ({ tx }) => {
        const [row] = await tx
          .select()
          .from(moodPicture)
          .where(and(eq(moodPicture.id, pictureId), eq(moodPicture.workspaceId, workspaceId)));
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

export type MoodService = ReturnType<typeof moodService>;
