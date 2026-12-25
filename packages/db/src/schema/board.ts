import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { organization } from "./auth.ts";
import { project } from "./workspace.ts";

/**
 * What a person arranged on the board of a project (ORV-382 tech notes section 2): the place of a
 * brand node, or a note with its place and text. Workspace data, written and read only through
 * `boardService` and `businessService` in @orivilo/auth, inside `withWorkspace`. Unlike the business
 * tables a row is changed in place and may be deleted: a place is not evidence of anything. The text
 * is for people and goes to no model. The database holds the form of a node's id and not the list,
 * which stands in the engine (`BOARD_NODES`), so a later node needs no migration.
 */
export const boardItem = pgTable(
  "board_item",
  {
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    projectId: text("project_id").notNull(),
    /** A brand node's id, or a UUID v4 that the page made for a note. */
    id: text("id").notNull(),
    kind: text("kind").notNull(),
    /** Board pixels. */
    x: integer("x").notNull(),
    y: integer("y").notNull(),
    /** A note's own; null on a node. */
    text: text("text"),
    /** A note's own. The row stays, without its text, so that a slower tab cannot bring it back. */
    removedAt: timestamp("removed_at", { withTimezone: true, mode: "date" }),
    // A plain id, not a foreign key: a record keeps who wrote it after they leave (as business_intake).
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .default(sql`clock_timestamp()`)
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
      .default(sql`clock_timestamp()`)
      .notNull(),
  },
  (t) => [
    // An id that a page makes can only ever meet rows of its own project.
    primaryKey({ columns: [t.projectId, t.id] }),
    // The pair proves the row sits in its project's workspace.
    foreignKey({
      columns: [t.projectId, t.workspaceId],
      foreignColumns: [project.id, project.workspaceId],
      name: "board_item_project_fk",
    }).onDelete("cascade"),
    index("board_item_workspaceId_idx").on(t.workspaceId),
    check("board_item_kind_check", sql`${t.kind} in ('node', 'note')`),
    check(
      "board_item_id_check",
      sql`${t.id} ~ (case ${t.kind} when 'node' then '^[a-z][a-z-]{0,39}$' else '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' end)`,
    ),
    check(
      "board_item_place_check",
      sql`${t.x} between -20000 and 20000 and ${t.y} between -20000 and 20000`,
    ),
    check("board_item_text_check", sql`char_length(${t.text}) <= 1500`),
    // A note has a text and a node has none; only a note can be removed, and then its text is empty.
    check(
      "board_item_shape",
      sql`(${t.kind} = 'note') = (${t.text} is not null) and (${t.removedAt} is null or ${t.text} is not distinct from '')`,
    ),
  ],
);

/**
 * A link that a person drew from one node of the board into another (ORV-372 tech notes section 3): a
 * row for each link that stands. Linking inserts it and removing deletes it, so no row is ever
 * changed. It is only how the board stands, like a place: a result records the texts it used itself.
 * Which pairs may be linked stands in the engine (`LINK_PAIRS`), so a new one needs no migration.
 */
export const boardLink = pgTable(
  "board_link",
  {
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    projectId: text("project_id").notNull(),
    fromNode: text("from_node").notNull(),
    toNode: text("to_node").notNull(),
    // A plain id, as in board_item.
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .default(sql`clock_timestamp()`)
      .notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.projectId, t.fromNode, t.toNode] }),
    // The pair proves the row sits in its project's workspace.
    foreignKey({
      columns: [t.projectId, t.workspaceId],
      foreignColumns: [project.id, project.workspaceId],
      name: "board_link_project_fk",
    }).onDelete("cascade"),
    index("board_link_workspaceId_idx").on(t.workspaceId),
    check(
      "board_link_node_check",
      sql`${t.fromNode} ~ '^[a-z][a-z-]{0,39}$' and ${t.toNode} ~ '^[a-z][a-z-]{0,39}$'`,
    ),
    check("board_link_self_check", sql`${t.fromNode} <> ${t.toNode}`),
  ],
);
