import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  smallint,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";
import { organization } from "./auth.ts";
import { project } from "./workspace.ts";

/**
 * One round of logo drafts of a project (ORV-339 tech notes section 4.1): one row per round,
 * whatever came back, with the frame it was drawn from, the pinned model and the price estimate.
 * Workspace data, written and read only through `logoService` in @orivilo/auth, inside
 * `withWorkspace`. A row is never changed: the app role may insert and select, never update or
 * delete (migration 0025). The engine's `logoFrameSchema` parses the frame before every insert and
 * after every read; the checks here keep a missed app check from storing a frame outside its bound.
 * Times use `clock_timestamp()`, so a later row is the later act.
 */
export const logoRound = pgTable(
  "logo_round",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    projectId: text("project_id").notNull(),
    // A plain id, not a foreign key: a record keeps who drew it after they leave (as business_intake).
    createdBy: text("created_by").notNull(),
    /** Closed to `logo-image`. */
    job: text("job").notNull(),
    modelId: text("model_id").notNull(),
    adapterId: text("adapter_id").notNull(),
    adapterVersion: text("adapter_version").notNull(),
    promptVersion: text("prompt_version").notNull(),
    /** The engine's `LogoFrameReady`, as checked JSON. */
    frame: jsonb("frame").notNull(),
    requested: smallint("requested").notNull(),
    returned: smallint("returned").notNull(),
    /** Millionths of a US dollar, from the estimate the spend cap check was given. */
    estimateMicroUsd: bigint("estimate_micro_usd", { mode: "number" }).notNull(),
    /** The sum of the costs the requests reported; null when none reported one, never 0. */
    reportedMicroUsd: bigint("reported_micro_usd", { mode: "number" }),
    currency: text("currency").notNull().default("USD"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .default(sql`clock_timestamp()`)
      .notNull(),
  },
  (t) => [
    // The pair proves the round sits in its project's workspace.
    foreignKey({
      columns: [t.projectId, t.workspaceId],
      foreignColumns: [project.id, project.workspaceId],
      name: "logo_round_project_fk",
    }).onDelete("cascade"),
    index("logo_round_workspaceId_idx").on(t.workspaceId),
    index("logo_round_project_created_idx").on(t.projectId, t.createdAt),
    // Lets a draft's key prove it sits in its round's project and workspace.
    unique("logo_round_id_project_workspace_unique").on(t.id, t.projectId, t.workspaceId),
    check("logo_round_job_check", sql`${t.job} = 'logo-image'`),
    check("logo_round_model_id_check", sql`char_length(${t.modelId}) between 1 and 200`),
    check("logo_round_adapter_id_check", sql`char_length(${t.adapterId}) between 1 and 40`),
    check(
      "logo_round_adapter_version_check",
      sql`char_length(${t.adapterVersion}) between 1 and 40`,
    ),
    check("logo_round_prompt_version_check", sql`char_length(${t.promptVersion}) between 1 and 40`),
    // An object, status `ready`, one of the two logo types, a name of 1 to 60 characters. `is true`
    // turns a missing key (null) into a refusal, which a check would otherwise let through.
    check(
      "logo_round_frame_check",
      sql`(jsonb_typeof(${t.frame}) = 'object' and ${t.frame}->>'status' = 'ready' and ${t.frame}->>'logoType' in ('wordmark', 'symbol-plus-name') and jsonb_typeof(${t.frame}->'name') = 'string' and char_length(${t.frame}->>'name') between 1 and 60) is true`,
    ),
    check("logo_round_requested_check", sql`${t.requested} = 4`),
    check("logo_round_returned_check", sql`${t.returned} between 0 and ${t.requested}`),
    check("logo_round_estimate_check", sql`${t.estimateMicroUsd} >= 0`),
    check("logo_round_reported_check", sql`${t.reportedMicroUsd} >= 0`),
    check("logo_round_currency_check", sql`${t.currency} = 'USD'`),
  ],
);

/**
 * One image that came back and was written (ORV-339 tech notes section 4.1): its place in the
 * private bucket, its type, size and hash, and the cost its request reported. The key is `secret`:
 * it never leaves the server, since the route takes the draft id. Insert only, as `logo_round`.
 */
export const logoDraft = pgTable(
  "logo_draft",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    projectId: text("project_id").notNull(),
    roundId: text("round_id").notNull(),
    /** Closed to `ai-draft`: a draft is never a final logo (`logo-label-1`). */
    method: text("method").notNull(),
    /** Closed to the copy key of the label every image carries. */
    labelKey: text("label_key").notNull(),
    /** Closed to `pinned-by-request`: the answer does not name the model (ADR 0018 decision 5). */
    modelSource: text("model_source").notNull(),
    /** The variation line of the prompt that drew it, 0 to 3. */
    variation: smallint("variation").notNull(),
    /** `<workspaceId>/<UUID v4>`; the checks refuse any other form and another workspace's prefix. */
    storageKey: text("storage_key").notNull(),
    mediaType: text("media_type").notNull(),
    byteCount: integer("byte_count").notNull(),
    sha256: text("sha256").notNull(),
    /** Millionths of a US dollar; null when the request reported none, never 0. */
    costMicroUsd: bigint("cost_micro_usd", { mode: "number" }),
    currency: text("currency").notNull().default("USD"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .default(sql`clock_timestamp()`)
      .notNull(),
  },
  (t) => [
    // The triple proves the draft sits in its round's project and workspace.
    foreignKey({
      columns: [t.roundId, t.projectId, t.workspaceId],
      foreignColumns: [logoRound.id, logoRound.projectId, logoRound.workspaceId],
      name: "logo_draft_round_fk",
    }).onDelete("cascade"),
    index("logo_draft_workspaceId_idx").on(t.workspaceId),
    index("logo_draft_round_idx").on(t.roundId),
    // One draft per variation line per round.
    unique("logo_draft_round_variation_unique").on(t.roundId, t.variation),
    unique("logo_draft_storage_key_unique").on(t.storageKey),
    // Lets a pick's foreign key prove its draft is of the same project and workspace.
    unique("logo_draft_id_project_workspace_unique").on(t.id, t.projectId, t.workspaceId),
    check("logo_draft_method_check", sql`${t.method} = 'ai-draft'`),
    check("logo_draft_label_key_check", sql`${t.labelKey} = 'business.logoMark.draftLabel'`),
    check("logo_draft_model_source_check", sql`${t.modelSource} = 'pinned-by-request'`),
    check("logo_draft_variation_check", sql`${t.variation} between 0 and 3`),
    // The key's first part is the row's workspace, so a key never points into another workspace's path.
    check(
      "logo_draft_storage_key_prefix_check",
      sql`split_part(${t.storageKey}, '/', 1) = ${t.workspaceId}`,
    ),
    // `<workspaceId>/<lower-case UUID v4>` and nothing more: no file name, no extension.
    check(
      "logo_draft_storage_key_form_check",
      sql`${t.storageKey} ~ '^[A-Za-z0-9_-]{1,64}/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'`,
    ),
    check(
      "logo_draft_media_type_check",
      sql`${t.mediaType} in ('image/png', 'image/jpeg', 'image/webp')`,
    ),
    check("logo_draft_byte_count_check", sql`${t.byteCount} between 1 and 4194304`),
    check("logo_draft_sha256_check", sql`${t.sha256} ~ '^[0-9a-f]{64}$'`),
    check("logo_draft_cost_check", sql`${t.costMicroUsd} >= 0`),
    check("logo_draft_currency_check", sql`${t.currency} = 'USD'`),
  ],
);

/**
 * One pick of a draft as the project's logo mark (ORV-339 `logo-pick-1`): insert only, the newest
 * row of a project is its pick. The three-column key makes a pick of another project's or another
 * workspace's draft fail in the database too. `frame` is what the board said when it was picked, which
 * the pick is held against from then on (ORV-381, `keep-1`); the picture's own frame is the round's.
 */
export const logoPick = pgTable(
  "logo_pick",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    projectId: text("project_id").notNull(),
    draftId: text("draft_id").notNull(),
    /** Null for a pick made before ORV-381 and while the frame waited. */
    frame: jsonb("frame"),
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
      name: "logo_pick_project_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.draftId, t.projectId, t.workspaceId],
      foreignColumns: [logoDraft.id, logoDraft.projectId, logoDraft.workspaceId],
      name: "logo_pick_draft_fk",
    }).onDelete("cascade"),
    // The terms of `logo_round_frame_check`.
    check(
      "logo_pick_frame_check",
      sql`${t.frame} is null or (jsonb_typeof(${t.frame}) = 'object' and ${t.frame}->>'status' = 'ready' and ${t.frame}->>'logoType' in ('wordmark', 'symbol-plus-name') and jsonb_typeof(${t.frame}->'name') = 'string' and char_length(${t.frame}->>'name') between 1 and 60) is true`,
    ),
    index("logo_pick_workspaceId_idx").on(t.workspaceId),
    index("logo_pick_project_created_idx").on(t.projectId, t.createdAt),
  ],
);
