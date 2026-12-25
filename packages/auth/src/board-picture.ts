import { and, asc, boardItem, boardPicture, eq, inArray, or, project, sql } from "@orivilo/db";
import { type Db, inWorkspace, type Tx } from "@orivilo/db/client";
import {
  BOARD_PICTURES_MAX,
  BOARD_PICTURES_MAX_BYTES,
  type BoardPlace,
} from "@orivilo/intent-engine";
import { type AccessDeps, withWorkspace } from "./access.ts";
import { BusinessError } from "./business.ts";
import { logStep } from "./log.ts";

/**
 * The reference pictures of a board (ORV-383 tech notes sections 4 to 6), every call through the one
 * door (ADR 0002). A row is `coming` before its file is written, `stored` once it is there and
 * `leaving` before its file is deleted, so a file never lies in storage without a row that names it.
 * Every step locks the project row first: an upload, an undo and the sweep in the same second meet
 * there, and the later one sees what the first one did. A storage key goes to the server's own routes
 * and nowhere else, and nothing here reaches a log line but a closed word.
 */

/** The sweep takes at most this many pictures at a time. */
const SWEEP_MAX = 10;

type Where = { projectId: string; id: string };

/** What the server made of the file, as it stands in the row. */
export interface PictureSize {
  width: number;
  height: number;
  bytes: number;
}
export type NewPicture = Where & PictureSize & { storageKey: string; sha256: string };

/** Locks the project of the workspace, or is the one `not-found`. */
export async function lockProject(tx: Tx, workspaceId: string, projectId: string): Promise<string> {
  const [found] = await tx
    .select({ id: project.id })
    .from(project)
    .where(and(eq(project.id, projectId), eq(project.workspaceId, workspaceId)))
    .for("update");
  if (!found) throw new BusinessError("not-found");
  return found.id;
}

const picturesOf = (workspaceId: string, projectId: string) =>
  and(eq(boardPicture.projectId, projectId), eq(boardPicture.workspaceId, workspaceId));

/** Every picture row of a project, by id. Must run inside `withWorkspace`, under the project's lock. */
export async function readPictures(tx: Tx, workspaceId: string, projectId: string) {
  const rows = await tx
    .select({
      id: boardPicture.id,
      state: boardPicture.state,
      storageKey: boardPicture.storageKey,
      width: boardPicture.width,
      height: boardPicture.height,
      bytes: boardPicture.byteCount,
      sha256: boardPicture.sha256,
      // The route that sends a picture ends after 60 seconds, so an older one failed.
      onItsWay: sql<boolean>`state = 'coming' and state_at > clock_timestamp() - interval '2 minutes'`,
    })
    .from(boardPicture)
    .where(picturesOf(workspaceId, projectId));
  return new Map(rows.map((row) => [row.id, row]));
}
type Pictures = Awaited<ReturnType<typeof readPictures>>;

/**
 * Whether the board has room for one more picture of `bytes`, `id` itself not counted: beside those
 * that stand on it count the ones on their way in, so two uploads at once cannot pass a limit together.
 */
export function pictureFits(
  pictures: Pictures,
  onBoard: (id: string) => boolean,
  id: string,
  bytes: number,
): boolean {
  const others = [...pictures.values()].filter(
    (one) => one.id !== id && (one.onItsWay || (one.state === "stored" && onBoard(one.id))),
  );
  const held = others.reduce((sum, one) => sum + one.bytes, 0);
  return others.length < BOARD_PICTURES_MAX && held + bytes <= BOARD_PICTURES_MAX_BYTES;
}

export function boardPictureService(deps: AccessDeps) {
  /** Locks the project and looks at one id: stored already, no room for it, or it may come in. */
  const look = async (
    tx: Tx,
    workspaceId: string,
    { projectId, id }: Where,
    bytes: number,
    /** The file that is about to be written, once there is one. */
    sha256?: string,
  ): Promise<
    | ({ state: "stored" } & PictureSize)
    | { state: "full" }
    | { state: "open"; storageKey: string | null }
  > => {
    await lockProject(tx, workspaceId, projectId);
    const pictures = await readPictures(tx, workspaceId, projectId);
    const items = await tx
      .select({ id: boardItem.id, kind: boardItem.kind, removedAt: boardItem.removedAt })
      .from(boardItem)
      .where(
        and(
          eq(boardItem.projectId, projectId),
          eq(boardItem.workspaceId, workspaceId),
          or(eq(boardItem.kind, "picture"), eq(boardItem.id, id)),
        ),
      );
    const mine = pictures.get(id);
    if (mine?.state === "stored") {
      const { width, height, bytes } = mine;
      return { state: "stored", width, height, bytes };
    }
    // Its file is being deleted, another file is on its way under it, or the id is a note's: the page
    // sends the file under a new one.
    const taken = sha256 !== undefined && mine?.onItsWay && mine.sha256 !== sha256;
    if (mine?.state === "leaving" || taken || items.some((item) => item.id === id)) {
      throw new BusinessError("not-found");
    }
    const onBoard = new Set(items.filter((item) => !item.removedAt).map((item) => item.id));
    return pictureFits(pictures, (other) => onBoard.has(other), id, bytes)
      ? { state: "open", storageKey: mine?.storageKey ?? null }
      : { state: "full" };
  };

  return {
    /** Before the body is read: whether a picture may come in under this id. */
    look: (headers: Headers, workspaceId: string | null | undefined, where: Where) =>
      withWorkspace(deps, headers, workspaceId, "member", async ({ tx, workspaceId }) => {
        // The size is not known yet, and no picture is smaller than this.
        const found = await look(tx, workspaceId, where, 1);
        return found.state === "open" ? ({ state: "open" } as const) : found;
      }),

    /**
     * Writes the row before the file, and answers with the key to write the file under. An id that is
     * `coming` already keeps its key; its new time keeps the sweep away from it. While one file is on
     * its way under an id, another one is `not-found` there: both would be written to that one key.
     */
    reserve: (headers: Headers, workspaceId: string | null | undefined, made: NewPicture) =>
      withWorkspace(deps, headers, workspaceId, "member", async ({ tx, workspaceId, userId }) => {
        const found = await look(tx, workspaceId, made, made.bytes, made.sha256);
        if (found.state !== "open") return found;
        const { projectId, id, sha256, width, height } = made;
        const measured = { byteCount: made.bytes, sha256, width, height };
        const storageKey = found.storageKey ?? made.storageKey;
        try {
          await tx
            .insert(boardPicture)
            .values({
              ...measured,
              workspaceId,
              projectId,
              id,
              storageKey,
              state: "coming",
              createdBy: userId,
            })
            .onConflictDoUpdate({
              target: [boardPicture.projectId, boardPicture.id],
              set: { ...measured, stateAt: sql`clock_timestamp()` },
            });
        } catch {
          throw new BusinessError("not-saved");
        }
        return { state: "coming", storageKey } as const;
      }),

    /**
     * After the file is written: the row becomes a picture and stands on the board, both or none. Only
     * while the row still has the `sha256` that this upload reserved.
     */
    confirm: (
      headers: Headers,
      workspaceId: string | null | undefined,
      { projectId, id, at, sha256 }: Where & { at: BoardPlace; sha256: string },
    ): Promise<void> =>
      withWorkspace(deps, headers, workspaceId, "member", async ({ tx, workspaceId, userId }) => {
        await lockProject(tx, workspaceId, projectId);
        const mine = (await readPictures(tx, workspaceId, projectId)).get(id);
        if (mine?.sha256 !== sha256) throw new BusinessError("not-found");
        if (mine.state === "stored") return;
        if (mine.state !== "coming") throw new BusinessError("not-found");
        try {
          await tx
            .update(boardPicture)
            .set({ state: "stored", stateAt: sql`clock_timestamp()` })
            .where(and(picturesOf(workspaceId, projectId), eq(boardPicture.id, id)));
          await tx
            .insert(boardItem)
            .values({ workspaceId, projectId, id, kind: "picture", ...at, createdBy: userId });
        } catch {
          throw new BusinessError("not-saved");
        }
      }),

    /** The row of a picture that stands on the board, for the route that reads its file. */
    forRead: (
      headers: Headers,
      workspaceId: string | null | undefined,
      { projectId, id }: Where,
    ): Promise<{ storageKey: string; byteCount: number; sha256: string }> =>
      withWorkspace(deps, headers, workspaceId, "member", async ({ tx, workspaceId }) => {
        const [found] = await tx
          .select({
            storageKey: boardPicture.storageKey,
            byteCount: boardPicture.byteCount,
            sha256: boardPicture.sha256,
          })
          .from(boardPicture)
          .innerJoin(
            boardItem,
            and(
              eq(boardItem.projectId, boardPicture.projectId),
              eq(boardItem.id, boardPicture.id),
              eq(boardItem.workspaceId, workspaceId),
              eq(boardItem.kind, "picture"),
              sql`${boardItem.removedAt} is null`,
            ),
          )
          .where(
            and(
              picturesOf(workspaceId, projectId),
              eq(boardPicture.id, id),
              eq(boardPicture.state, "stored"),
            ),
          );
        if (!found) throw new BusinessError("not-found");
        return found;
      }),
  };
}

export type BoardPictureService = ReturnType<typeof boardPictureService>;

/** What the sweep takes: see section 6. A `stored` row goes 24 hours after it left the board. */
const DUE = sql`(${boardPicture.state} = 'leaving'
  or (${boardPicture.state} = 'coming' and ${boardPicture.stateAt} < clock_timestamp() - interval '1 hour')
  or (${boardPicture.state} = 'stored' and not exists (
    select 1 from ${boardItem} where ${boardItem.projectId} = ${boardPicture.projectId}
      and ${boardItem.id} = ${boardPicture.id} and (${boardItem.removedAt} is null
      or ${boardItem.removedAt} >= clock_timestamp() - interval '24 hours'))))`;

/**
 * Deletes for good the pictures of one workspace that left its board long enough ago, and what a
 * broken upload left. It runs after an answer and never fails one: what it cannot finish stays
 * `leaving`, out of everybody's reach, and the next sweep takes it up. `workspaceId` must be the one
 * that a request's own check has resolved.
 */
export async function sweepPictures(
  deps: { db: Db; remove: (storageKey: string) => Promise<void> },
  workspaceId: string,
): Promise<void> {
  const started = performance.now();
  const ended = (outcome: "swept" | "sweep-failed") =>
    logStep({
      step: "board-picture",
      outcome,
      level: outcome === "swept" ? "info" : "warn",
      durationMs: performance.now() - started,
    });
  try {
    const due = await inWorkspace(deps.db, workspaceId, (tx) =>
      tx
        .select({ projectId: boardPicture.projectId, id: boardPicture.id })
        .from(boardPicture)
        .where(and(eq(boardPicture.workspaceId, workspaceId), DUE))
        .orderBy(asc(boardPicture.stateAt))
        .limit(SWEEP_MAX),
    );
    if (due.length === 0) return;
    let failed = false;
    for (const projectId of new Set(due.map((one) => one.projectId))) {
      const ids = due.filter((one) => one.projectId === projectId).map((one) => one.id);
      const mine = picturesOf(workspaceId, projectId);
      // Looked at again under the lock: an undo or another try may have come first.
      const leaving = await inWorkspace(deps.db, workspaceId, async (tx) => {
        await lockProject(tx, workspaceId, projectId);
        return tx
          .update(boardPicture)
          .set({ state: "leaving", stateAt: sql`clock_timestamp()` })
          .where(and(mine, inArray(boardPicture.id, ids), DUE))
          .returning({ storageKey: boardPicture.storageKey });
      });
      const keys = leaving.map((one) => one.storageKey);
      const removals = await Promise.allSettled(keys.map((key) => deps.remove(key)));
      const gone = keys.filter((_, n) => removals[n]?.status === "fulfilled");
      if (gone.length < keys.length) failed = true;
      if (gone.length === 0) continue;
      await inWorkspace(deps.db, workspaceId, async (tx) => {
        await lockProject(tx, workspaceId, projectId);
        // By the key: a slower sweep must not take the row of a file sent since under the same id.
        const rows = await tx
          .delete(boardPicture)
          .where(and(mine, inArray(boardPicture.storageKey, gone)))
          .returning({ id: boardPicture.id });
        if (rows.length === 0) return;
        await tx.delete(boardItem).where(
          and(
            eq(boardItem.projectId, projectId),
            eq(boardItem.workspaceId, workspaceId),
            eq(boardItem.kind, "picture"),
            inArray(
              boardItem.id,
              rows.map((row) => row.id),
            ),
          ),
        );
      });
    }
    ended(failed ? "sweep-failed" : "swept");
  } catch {
    ended("sweep-failed");
  }
}
