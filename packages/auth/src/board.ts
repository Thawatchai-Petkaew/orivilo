import { and, asc, boardItem, eq, project, sql } from "@orivilo/db";
import type { Tx } from "@orivilo/db/client";
import {
  BOARD_NOTES_MAX,
  type BoardAnswer,
  type BoardChange,
  type BoardItem,
  type BoardNodeId,
  type BoardPlace,
  boardItemSchema,
  type BoardSave,
  boardSaveSchema,
  checkBoardChange,
  isBoardNode,
} from "@orivilo/intent-engine";
import { type AccessDeps, withWorkspace } from "./access.ts";
import { BusinessError } from "./business.ts";
import { logStep } from "./log.ts";

/**
 * The board of a project as a person arranged it (ORV-382 tech notes sections 3 and 4): the places
 * of the brand's nodes and the notes, every call through the one door (ADR 0002). A note is for
 * people: nothing here reaches a prompt, a log line or an error message.
 */

/** The removed notes a project keeps, so that a slower tab cannot bring one of them back. */
const REMOVED_KEPT = 100;

type Row = typeof boardItem.$inferSelect;

/**
 * The rows that stand on the board, in the order they were made. Must run inside `withWorkspace`;
 * the workspace condition is the second wall beside row security (security rule 2). A row of a node
 * this app does not know is left out without a word, or a card once taken away would write a line at
 * every open for good.
 */
export async function readBoard(
  tx: Tx,
  workspaceId: string,
  projectId: string,
): Promise<BoardItem[]> {
  const rows = await tx
    .select()
    .from(boardItem)
    .where(
      and(
        eq(boardItem.projectId, projectId),
        eq(boardItem.workspaceId, workspaceId),
        sql`${boardItem.removedAt} is null`,
      ),
    )
    .orderBy(asc(boardItem.createdAt), asc(boardItem.id));
  return rows.flatMap(({ kind, id, x, y, text }) => {
    if (kind === "node" && !isBoardNode(id)) return [];
    const item = boardItemSchema.safeParse({
      kind,
      id,
      at: { x, y },
      ...(text === null ? {} : { text }),
    });
    if (item.success) return [item.data];
    logStep({ step: "board", outcome: "stored-invalid", level: "warn", durationMs: 0 });
    return [];
  });
}

/** A row as a change finds it or leaves it. A removal is timed by the database when it is stored. */
type Placed = Pick<Row, "id" | "kind" | "x" | "y" | "text"> & { removed: boolean };

const nodeAt = (id: BoardNodeId, at: BoardPlace): Placed => ({
  id,
  kind: "node",
  ...at,
  text: null,
  removed: false,
});

/**
 * One change against its row of the table in section 3 of the tech notes: the row it leaves, null
 * where it changes nothing, or why it is refused alone. `onBoard` is the count of notes, asked only
 * of a change that makes one more.
 */
function applied(
  change: BoardChange,
  row: Placed | undefined,
  onBoard: number,
): Placed | null | "gone" | "full" {
  const stands = row !== undefined && !row.removed;
  switch (change.do) {
    case "keep":
      return row ? null : nodeAt(change.id, change.at);
    case "set": {
      const from = row ?? (isBoardNode(change.id) ? nodeAt(change.id, { x: 0, y: 0 }) : undefined);
      if (!from || from.removed) return "gone";
      const text = "text" in change ? change.text : undefined;
      return { ...from, ...change.at, text: text ?? from.text };
    }
    case "remove":
      return stands ? { ...row, text: "", removed: true } : null;
    case "add":
      if (row?.removed) return "gone";
    // falls through: a note that is not there is put on the board as `restore` does.
    case "restore":
      if (!stands && onBoard >= BOARD_NOTES_MAX) return "full";
      return { id: change.id, kind: "note", ...change.at, text: change.text, removed: false };
  }
}

export function boardService(deps: AccessDeps) {
  return {
    /**
     * Saves a list of changes to the board of a project of the workspace, in one transaction that
     * locks the project row first, so two saves at the same moment queue and the later place wins.
     * A change that cannot be stored is answered with its reason and never costs the others. A
     * project that is not in the workspace is `not-found`, one answer with an unknown id. Any write
     * the database refuses is `not-saved`, a closed word, so no driver text, which holds the notes,
     * reaches a caller's log.
     */
    async save(
      headers: Headers,
      workspaceId: string | null | undefined,
      input: BoardSave,
    ): Promise<BoardAnswer> {
      const list = boardSaveSchema.safeParse(input);
      if (!list.success) throw new BusinessError("invalid-input");
      const { projectId } = list.data;
      const refused: BoardAnswer["refused"] = [];
      const changes: BoardChange[] = [];
      for (const raw of list.data.changes) {
        const checked = checkBoardChange(raw);
        if (checked.ok) changes.push(checked.change);
        else refused.push({ id: raw.id, why: checked.why });
      }
      // The removals first, so a list that takes one note away and adds another is never `full`.
      changes.sort((a, b) => Number(b.do === "remove") - Number(a.do === "remove"));

      return withWorkspace(deps, headers, workspaceId, "member", async ({ tx, ...access }) => {
        const [found] = await tx
          .select({ id: project.id })
          .from(project)
          .where(and(eq(project.id, projectId), eq(project.workspaceId, access.workspaceId)))
          .for("update");
        if (!found) throw new BusinessError("not-found");
        const mine = and(
          eq(boardItem.projectId, found.id),
          eq(boardItem.workspaceId, access.workspaceId),
        );
        const rows = new Map<string, Placed>();
        for (const { id, kind, x, y, text, removedAt } of await tx
          .select()
          .from(boardItem)
          .where(mine)) {
          rows.set(id, { id, kind, x, y, text, removed: removedAt !== null });
        }
        const next: Placed[] = [];
        for (const change of changes) {
          const onBoard = [...rows.values()].filter((r) => r.kind === "note" && !r.removed).length;
          const after = applied(change, rows.get(change.id), onBoard);
          if (typeof after === "string") refused.push({ id: change.id, why: after });
          else if (after) {
            rows.set(after.id, after);
            next.push(after);
          }
        }
        if (next.length === 0) return { refused };
        try {
          await tx
            .insert(boardItem)
            .values(
              next.map(({ removed, ...row }) => ({
                ...row,
                workspaceId: access.workspaceId,
                projectId: found.id,
                removedAt: removed ? sql`clock_timestamp()` : null,
                createdBy: access.userId,
              })),
            )
            .onConflictDoUpdate({
              target: [boardItem.projectId, boardItem.id],
              set: {
                x: sql`excluded.x`,
                y: sql`excluded.y`,
                text: sql`excluded.text`,
                removedAt: sql`excluded.removed_at`,
                updatedAt: sql`clock_timestamp()`,
              },
            });
          await tx.delete(boardItem).where(
            and(
              mine,
              sql`${boardItem.id} in (select id from ${boardItem} where ${mine} and removed_at is not null
                order by removed_at desc, id desc offset ${REMOVED_KEPT})`,
            ),
          );
        } catch {
          throw new BusinessError("not-saved");
        }
        return { refused };
      });
    },
  };
}

export type BoardService = ReturnType<typeof boardService>;
