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
  unique,
} from "drizzle-orm/pg-core";
import { organization } from "./auth.ts";
import { project } from "./workspace.ts";

/**
 * What a person arranged on the board of a project (ORV-382 tech notes section 2): the place of a
 * brand node, a note with its place and text, or the place of a reference picture (ORV-383), whose
 * file `board_picture` names. Workspace data, written and read only through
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
    /** A brand node's id, or a UUID v4 that the page made for a note or a picture. */
    id: text("id").notNull(),
    kind: text("kind").notNull(),
    /** Board pixels. */
    x: integer("x").notNull(),
    y: integer("y").notNull(),
    /** A note's own; null on a node and on a picture. */
    text: text("text"),
    /**
     * A note's or a picture's. A note's row stays, without its text, so that a slower tab cannot bring
     * it back; a picture's goes with its file, at the first visit after 24 hours.
     */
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
    check("board_item_kind_check", sql`${t.kind} in ('node', 'note', 'picture')`),
    check(
      "board_item_id_check",
      sql`${t.id} ~ (case ${t.kind} when 'node' then '^[a-z][a-z-]{0,39}$' else '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' end)`,
    ),
    check(
      "board_item_place_check",
      sql`${t.x} between -20000 and 20000 and ${t.y} between -20000 and 20000`,
    ),
    check("board_item_text_check", sql`char_length(${t.text}) <= 1500`),
    // Only a note has a text. A node cannot be removed, and the text of a removed note is empty.
    check(
      "board_item_shape",
      sql`(${t.kind} = 'note') = (${t.text} is not null) and (${t.removedAt} is null or ${t.kind} = 'picture' or ${t.text} is not distinct from '')`,
    ),
  ],
);

/**
 * The file of a reference picture that a person put on the board (ORV-383 tech notes section 3): what
 * the server made of it and where it lies in the private bucket `board-pictures`. Workspace data,
 * written and read only through `boardPictureService`, `boardService` and `businessService` in
 * @orivilo/auth. The row comes before the file and goes after it, so no file is ever without a row.
 */
export const boardPicture = pgTable(
  "board_picture",
  {
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    projectId: text("project_id").notNull(),
    /** A UUID v4 that the page made. The picture's `board_item` has the same one. */
    id: text("id").notNull(),
    /** `<workspaceId>/<UUID v4>`, made by the server, never the file's own name. */
    storageKey: text("storage_key").notNull(),
    /** Of the stored WebP, as the three below. */
    byteCount: integer("byte_count").notNull(),
    sha256: text("sha256").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    /** On its way in, there, or on its way out. Only a `stored` row is a picture. */
    state: text("state").notNull(),
    stateAt: timestamp("state_at", { withTimezone: true, mode: "date" })
      .default(sql`clock_timestamp()`)
      .notNull(),
    // A plain id, not a foreign key: a record keeps who sent it after they leave (as board_item).
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .default(sql`clock_timestamp()`)
      .notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.projectId, t.id] }),
    foreignKey({
      columns: [t.projectId, t.workspaceId],
      foreignColumns: [project.id, project.workspaceId],
      name: "board_picture_project_fk",
    }).onDelete("cascade"),
    index("board_picture_workspaceId_idx").on(t.workspaceId),
    unique("board_picture_storage_key_unique").on(t.storageKey),
    check(
      "board_picture_id_check",
      sql`${t.id} ~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'`,
    ),
    // The key's first part is the row's workspace, so a key never points into another workspace's path.
    check(
      "board_picture_storage_key_prefix_check",
      sql`split_part(${t.storageKey}, '/', 1) = ${t.workspaceId}`,
    ),
    check(
      "board_picture_storage_key_form_check",
      sql`${t.storageKey} ~ '^[A-Za-z0-9_-]{1,64}/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'`,
    ),
    check("board_picture_byte_count_check", sql`${t.byteCount} between 1 and 4194304`),
    check("board_picture_sha256_check", sql`${t.sha256} ~ '^[0-9a-f]{64}$'`),
    check(
      "board_picture_size_check",
      sql`${t.width} between 1 and 2048 and ${t.height} between 1 and 2048`,
    ),
    check("board_picture_state_check", sql`${t.state} in ('coming', 'stored', 'leaving')`),
  ],
);
