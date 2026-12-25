import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";
import { organization } from "./auth.ts";
import { project } from "./workspace.ts";

/**
 * One picture of a project's mood board (ORV-370 tech notes section 5): no round record, so each
 * row holds its own frame, estimate and cost. Workspace data, written and read only through
 * `moodService` in @orivilo/auth, inside `withWorkspace`. A row is never changed: the app role may
 * insert and select, never update or delete (migration 0031). The engine's `moodFrameSchema` parses
 * the frame before every insert and after every read; the checks here keep a missed app check from
 * storing one outside its bound. Times use `clock_timestamp()`, so a later row is the later act.
 */
export const moodPicture = pgTable(
  "mood_picture",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    projectId: text("project_id").notNull(),
    // A plain id, not a foreign key: a record keeps who drew it after they leave (as business_intake).
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .default(sql`clock_timestamp()`)
      .notNull(),
    shot: text("shot").notNull(),
    /** The person asked for this one by itself (`mood-carry-1`, rule 1). */
    alone: boolean("alone").notNull(),
    /** The engine's `MoodFrameReady`, as checked JSON. */
    frame: jsonb("frame").notNull(),
    /** Closed to `mood-image`. */
    job: text("job").notNull(),
    modelId: text("model_id").notNull(),
    adapterId: text("adapter_id").notNull(),
    adapterVersion: text("adapter_version").notNull(),
    promptVersion: text("prompt_version").notNull(),
    /** Closed to `ai-draft`. */
    method: text("method").notNull(),
    modelSource: text("model_source").notNull(),
    /** Closed to the copy key of the label every such picture carries. */
    labelKey: text("label_key").notNull(),
    /** `<workspaceId>/<UUID v4>`; the checks refuse any other form and another workspace's prefix. */
    storageKey: text("storage_key").notNull(),
    mediaType: text("media_type").notNull(),
    byteCount: integer("byte_count").notNull(),
    sha256: text("sha256").notNull(),
    /** The estimate of one picture, in millionths of a US dollar. */
    estimateMicroUsd: bigint("estimate_micro_usd", { mode: "number" }).notNull(),
    /** What the request reported; null when it reported none, never 0. */
    costMicroUsd: bigint("cost_micro_usd", { mode: "number" }),
    currency: text("currency").notNull().default("USD"),
  },
  (t) => [
    // The pair proves the picture sits in its project's workspace.
    foreignKey({
      columns: [t.projectId, t.workspaceId],
      foreignColumns: [project.id, project.workspaceId],
      name: "mood_picture_project_fk",
    }).onDelete("cascade"),
    index("mood_picture_workspaceId_idx").on(t.workspaceId),
    index("mood_picture_project_shot_created_idx").on(t.projectId, t.shot, t.createdAt),
    unique("mood_picture_storage_key_unique").on(t.storageKey),
    // Lets a pick's foreign key prove its picture is of the same project and workspace.
    unique("mood_picture_id_project_workspace_unique").on(t.id, t.projectId, t.workspaceId),
    check("mood_picture_shot_check", sql`${t.shot} in ('place', 'making', 'light')`),
    // An object with status `ready`. `is true` turns a missing key (null) into a refusal.
    check(
      "mood_picture_frame_check",
      sql`(jsonb_typeof(${t.frame}) = 'object' and ${t.frame}->>'status' = 'ready' and char_length(${t.frame}::text) <= 8000) is true`,
    ),
    check("mood_picture_job_check", sql`${t.job} = 'mood-image'`),
    check("mood_picture_model_id_check", sql`char_length(${t.modelId}) between 1 and 200`),
    check("mood_picture_adapter_id_check", sql`char_length(${t.adapterId}) between 1 and 40`),
    check(
      "mood_picture_adapter_version_check",
      sql`char_length(${t.adapterVersion}) between 1 and 40`,
    ),
    check(
      "mood_picture_prompt_version_check",
      sql`char_length(${t.promptVersion}) between 1 and 40`,
    ),
    check("mood_picture_method_check", sql`${t.method} = 'ai-draft'`),
    check("mood_picture_model_source_check", sql`${t.modelSource} = 'pinned-by-request'`),
    check("mood_picture_label_key_check", sql`${t.labelKey} = 'business.mood.pictureLabel'`),
    // The key's first part is the row's workspace, so a key never points into another workspace's path.
    check(
      "mood_picture_storage_key_prefix_check",
      sql`split_part(${t.storageKey}, '/', 1) = ${t.workspaceId}`,
    ),
    check(
      "mood_picture_storage_key_form_check",
      sql`${t.storageKey} ~ '^[A-Za-z0-9_-]{1,64}/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'`,
    ),
    check(
      "mood_picture_media_type_check",
      sql`${t.mediaType} in ('image/png', 'image/jpeg', 'image/webp')`,
    ),
    check("mood_picture_byte_count_check", sql`${t.byteCount} between 1 and 4194304`),
    check("mood_picture_sha256_check", sql`${t.sha256} ~ '^[0-9a-f]{64}$'`),
    check("mood_picture_estimate_check", sql`${t.estimateMicroUsd} >= 0`),
    check("mood_picture_cost_check", sql`${t.costMicroUsd} >= 0`),
    check("mood_picture_currency_check", sql`${t.currency} = 'USD'`),
  ],
);

/**
 * One picture put back (ORV-370 tech notes section 5): insert only, the newest of a shot counts
 * until that shot is drawn again by itself. The three-column key makes a pick of another project's
 * or another workspace's picture fail in the database too.
 */
export const moodPick = pgTable(
  "mood_pick",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    projectId: text("project_id").notNull(),
    pictureId: text("picture_id").notNull(),
    // A plain id, not a foreign key: a record keeps who picked after they leave (as business_intake).
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .default(sql`clock_timestamp()`)
      .notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.projectId, t.workspaceId],
      foreignColumns: [project.id, project.workspaceId],
      name: "mood_pick_project_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.pictureId, t.projectId, t.workspaceId],
      foreignColumns: [moodPicture.id, moodPicture.projectId, moodPicture.workspaceId],
      name: "mood_pick_picture_fk",
    }).onDelete("cascade"),
    index("mood_pick_workspaceId_idx").on(t.workspaceId),
    index("mood_pick_project_created_idx").on(t.projectId, t.createdAt),
  ],
);
