import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  jsonb,
  pgTable,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { organization } from "./auth.ts";
import { project } from "./workspace.ts";

/**
 * What a person told ORIVILO about their business (ORV-281): one row per submission, one column
 * per answer. Workspace data, written and read only through `businessService` in @orivilo/auth,
 * inside `withWorkspace`. A row is never changed: the app role may insert and select, never
 * update or delete (migration 0009), and the newest row of a project is its current intake. The
 * intake points at no reading, so a later job adds its own rows and leaves this table as it is.
 */
export const businessIntake = pgTable(
  "business_intake",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    projectId: text("project_id").notNull(),
    /** `INTAKE_VERSION` of the engine's stored form; the stored form is parsed again on every read. */
    version: text("version").notNull(),
    idea: text("idea").notNull(),
    industry: text("industry"),
    customers: text("customers"),
    problem: text("problem"),
    competitors: text("competitors"),
    value: text("value"),
    /** Checked and kept as an address, never read (`website-input-1`). */
    website: text("website"),
    // A plain id, not a foreign key: a record keeps who wrote it after they leave (as direction_version).
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (t) => [
    // The pair proves the intake sits in its project's workspace.
    foreignKey({
      columns: [t.projectId, t.workspaceId],
      foreignColumns: [project.id, project.workspaceId],
      name: "business_intake_project_fk",
    }).onDelete("cascade"),
    index("business_intake_workspaceId_idx").on(t.workspaceId),
    index("business_intake_project_created_idx").on(t.projectId, t.createdAt),
    // Lets a later reading's foreign key prove it sits in its intake's workspace.
    unique("business_intake_id_workspace_unique").on(t.id, t.workspaceId),
    check("business_intake_version_check", sql`${t.version} = 'intake-1'`),
    check("business_intake_idea_check", sql`char_length(${t.idea}) between 1 and 2000`),
    check(
      "business_intake_industry_check",
      sql`${t.industry} is null or char_length(${t.industry}) between 1 and 2000`,
    ),
    check(
      "business_intake_customers_check",
      sql`${t.customers} is null or char_length(${t.customers}) between 1 and 2000`,
    ),
    check(
      "business_intake_problem_check",
      sql`${t.problem} is null or char_length(${t.problem}) between 1 and 2000`,
    ),
    check(
      "business_intake_competitors_check",
      sql`${t.competitors} is null or char_length(${t.competitors}) between 1 and 2000`,
    ),
    check(
      "business_intake_value_check",
      sql`${t.value} is null or char_length(${t.value}) between 1 and 2000`,
    ),
    check(
      "business_intake_website_check",
      sql`${t.website} is null or char_length(${t.website}) between 1 and 2048`,
    ),
  ],
);

/**
 * What the `business-read` job gave for one intake (ORV-283, tech notes section 5.2): the readings
 * with the words they rest on, or the reason there is none. One row per intake and job, so a second
 * call can never re-read the same answers. Written and read only through `businessService` in
 * @orivilo/auth, inside `withWorkspace`; the record is parsed by the engine's `businessReadingSchema`
 * before every insert and after every read. A row is never changed: the app role may insert and
 * select, never update or delete (migration 0011). The intake row is untouched by a reading.
 */
export const businessReading = pgTable(
  "business_reading",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    intakeId: text("intake_id").notNull(),
    /** The app schema closes it to `business-read`; the database keeps a short name. */
    job: text("job").notNull(),
    method: text("method").notNull(),
    /** Why a `rule-based` record has no reading; null for a `model` record. */
    reason: text("reason"),
    modelId: text("model_id"),
    adapterId: text("adapter_id"),
    adapterVersion: text("adapter_version"),
    promptVersion: text("prompt_version"),
    /** `InputEvidence[]`, at most 200 items; free text a person wrote sits inside the quotes. */
    evidence: jsonb("evidence")
      .notNull()
      .default(sql`'[]'::jsonb`),
    // A plain id, not a foreign key: a record keeps who wrote it after they leave (as direction_version).
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (t) => [
    // The pair proves the reading sits in its intake's workspace.
    foreignKey({
      columns: [t.intakeId, t.workspaceId],
      foreignColumns: [businessIntake.id, businessIntake.workspaceId],
      name: "business_reading_intake_fk",
    }).onDelete("cascade"),
    index("business_reading_workspaceId_idx").on(t.workspaceId),
    unique("business_reading_one_per_job").on(t.intakeId, t.job),
    check("business_reading_job_check", sql`char_length(${t.job}) between 1 and 40`),
    check("business_reading_method_check", sql`${t.method} in ('model', 'rule-based')`),
    check(
      "business_reading_reason_check",
      sql`${t.reason} is null or ${t.reason} in ('ai-not-configured', 'ai-failed', 'ai-rate-limited', 'ai-spend-cap')`,
    ),
    check(
      "business_reading_model_id_check",
      sql`${t.modelId} is null or char_length(${t.modelId}) between 1 and 200`,
    ),
    check(
      "business_reading_adapter_id_check",
      sql`${t.adapterId} is null or char_length(${t.adapterId}) between 1 and 40`,
    ),
    check(
      "business_reading_adapter_version_check",
      sql`${t.adapterVersion} is null or char_length(${t.adapterVersion}) between 1 and 40`,
    ),
    check(
      "business_reading_prompt_version_check",
      sql`${t.promptVersion} is null or char_length(${t.promptVersion}) between 1 and 40`,
    ),
    // A model record names its model, adapter and prompt, has no reason and holds its items as an
    // array of at most 200 (the record's BUSINESS_RECORD_MAX_ITEMS); a rule-based record holds no
    // evidence, has a reason and none of the four model columns (ORV-287, orv287-shape-1). No clause
    // on `job`: a later job may write rows here. The `case` keeps jsonb_array_length from running on
    // an object or a scalar, so a bad row fails with this check and no other error.
    check(
      "business_reading_shape",
      sql`(${t.method} = 'model') = (${t.reason} is null and ${t.modelId} is not null and ${t.adapterId} is not null and ${t.adapterVersion} is not null and ${t.promptVersion} is not null) and (${t.method} <> 'rule-based' or (${t.evidence} = '[]'::jsonb and ${t.reason} is not null and ${t.modelId} is null and ${t.adapterId} is null and ${t.adapterVersion} is null and ${t.promptVersion} is null)) and (${t.method} <> 'model' or (case when jsonb_typeof(${t.evidence}) = 'array' then jsonb_array_length(${t.evidence}) <= 200 else false end))`,
    ),
  ],
);

/**
 * What a text job proposed for one intake. `positioning-draft` (ORV-285 tech notes section 4.2,
 * ORV-292) gives two or three options with the words of the owner each rests on, as checked JSON.
 * `brand-draft` (ORV-362 tech notes section 4.1) gives three core ideas in the same form and the
 * personality in `brand`. `color-draft` (ORV-363 tech notes section 6) gives two or three colours and
 * what they rested on in `brand`. One row per intake, job and basis (ORV-368), so a second request for the
 * same answers and the same basis is a replay, never a second call. A stopped request stores nothing. A draft is never a value: only what
 * a person chose or saved counts. Written and read only through `positioningService`,
 * `brandDraftService` and `colorDraftService` in @orivilo/auth, inside `withWorkspace`; the job's engine schema parses the
 * record before every insert and after every read. A row is never changed: the app role may insert
 * and select, never update or delete (migration 0021).
 */
export const businessDraft = pgTable(
  "business_draft",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    intakeId: text("intake_id").notNull(),
    /**
     * The app schemas close it to `positioning-draft`, `brand-draft`, `color-draft` and
     * `verbal-draft`; the database keeps a short name.
     */
    job: text("job").notNull(),
    modelId: text("model_id").notNull(),
    adapterId: text("adapter_id").notNull(),
    adapterVersion: text("adapter_version").notNull(),
    promptVersion: text("prompt_version").notNull(),
    /**
     * Two or three, in the model's order: statements with their quotes, or colour offers. A verbal
     * draft holds its parts, one to four, in page order (ORV-376).
     */
    options: jsonb("options").notNull(),
    /**
     * A brand draft's `{ personality: { words, never, axes }, on: { positioning, personality } }`, a
     * colour draft's `{ on: { positioning, personality, coreIdea } }`, a verbal draft's
     * `{ on: { answers, name, positioning, personality, coreIdea } }`; else null.
     */
    brand: jsonb("brand"),
    // A plain id, not a foreign key: a record keeps who wrote it after they leave (as business_intake).
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (t) => [
    // The pair proves the draft sits in its intake's workspace.
    foreignKey({
      columns: [t.intakeId, t.workspaceId],
      foreignColumns: [businessIntake.id, businessIntake.workspaceId],
      name: "business_draft_intake_fk",
    }).onDelete("cascade"),
    index("business_draft_workspaceId_idx").on(t.workspaceId),
    // One positioning draft per intake, and one brand draft per basis it rested on (`brand.on`,
    // ORV-368 tech notes section 4). A positioning draft has no basis: `coalesce` keeps its key from
    // holding a null, which would let a second one in.
    uniqueIndex("business_draft_one_per_basis").on(
      t.intakeId,
      t.job,
      sql`md5(coalesce((${t.brand} -> 'on')::text, ''))`,
    ),
    // Lets a choice's foreign key prove its draft is of the same intake and workspace.
    unique("business_draft_id_intake_workspace_unique").on(t.id, t.intakeId, t.workspaceId),
    check("business_draft_job_check", sql`char_length(${t.job}) between 1 and 40`),
    check("business_draft_model_id_check", sql`char_length(${t.modelId}) between 1 and 200`),
    check("business_draft_adapter_id_check", sql`char_length(${t.adapterId}) between 1 and 40`),
    check(
      "business_draft_adapter_version_check",
      sql`char_length(${t.adapterVersion}) between 1 and 40`,
    ),
    check(
      "business_draft_prompt_version_check",
      sql`char_length(${t.promptVersion}) between 1 and 40`,
    ),
    check(
      "business_draft_options_check",
      sql`jsonb_typeof(${t.options}) = 'array' and jsonb_array_length(${t.options}) between (case when ${t.job} = 'verbal-draft' then 1 else 2 end) and (case when ${t.job} = 'verbal-draft' then 4 else 3 end)`,
    ),
    // A brand draft, a colour draft and a verbal draft hold `brand` and no other job does: an object
    // of at most 12,000 characters.
    check(
      "business_draft_brand_shape",
      sql`(${t.job} in ('brand-draft', 'color-draft', 'verbal-draft')) = (${t.brand} is not null) and (${t.brand} is null or (jsonb_typeof(${t.brand}) = 'object' and char_length(${t.brand}::text) <= 12000))`,
    ),
  ],
);

/**
 * What a person chose for the positioning statement of an intake (ORV-285, tech notes section 4.1):
 * one row per choice, insert only, keyed to the intake it was made on. The project is the intake's,
 * so there is no project column. The newest row of a project is its current choice. At most one row
 * of kind `picked`, `edited` or `written` exists per intake, whatever the action did, so an agreed
 * positioning stays agreed; `skipped` rows may repeat. Written and read only through
 * `positioningService` in @orivilo/auth, inside `withWorkspace`; the app role may insert and select,
 * never update or delete (migration 0013).
 */
export const businessPositioningChoice = pgTable(
  "business_positioning_choice",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    intakeId: text("intake_id").notNull(),
    kind: text("kind").notNull(),
    /** The statement the person agreed; null for a skip. */
    statement: text("statement"),
    /** The draft a `picked` or `edited` choice was made from; the three-column key proves it is of this intake. */
    draftId: text("draft_id"),
    option: smallint("option"),
    // A plain id, not a foreign key: a record keeps who wrote it after they leave (as business_intake).
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
  },
  (t) => [
    // The pair proves the choice sits in its intake's workspace.
    foreignKey({
      columns: [t.intakeId, t.workspaceId],
      foreignColumns: [businessIntake.id, businessIntake.workspaceId],
      name: "business_positioning_choice_intake_fk",
    }).onDelete("cascade"),
    // With a null draft id (MATCH SIMPLE) nothing is checked, so a written or skipped row passes; a
    // picked or edited row can only name a draft of the intake it was made on.
    foreignKey({
      columns: [t.draftId, t.intakeId, t.workspaceId],
      foreignColumns: [businessDraft.id, businessDraft.intakeId, businessDraft.workspaceId],
      name: "business_positioning_choice_draft_fk",
    }).onDelete("cascade"),
    index("business_positioning_choice_workspaceId_idx").on(t.workspaceId),
    index("business_positioning_choice_intake_created_idx").on(t.intakeId, t.createdAt),
    // A second agreement on one intake fails in the database; skips may repeat.
    uniqueIndex("business_positioning_choice_one_agreed")
      .on(t.intakeId)
      .where(sql`${t.kind} <> 'skipped'`),
    check(
      "business_positioning_choice_kind_check",
      sql`${t.kind} in ('picked', 'edited', 'written', 'skipped')`,
    ),
    check(
      "business_positioning_choice_statement_check",
      sql`${t.statement} is null or char_length(${t.statement}) between 1 and 300`,
    ),
    check(
      "business_positioning_choice_option_check",
      sql`${t.option} is null or ${t.option} between 1 and 3`,
    ),
    check(
      "business_positioning_choice_shape",
      sql`(${t.kind} in ('picked', 'edited')) = (${t.draftId} is not null and ${t.option} is not null) and (${t.kind} <> 'skipped') = (${t.statement} is not null) and (${t.draftId} is null) = (${t.option} is null)`,
    ),
  ],
);

/**
 * What a person did on the four brand foundation nodes (ORV-291, tech notes section 4.1): one row
 * per act, insert only, keyed to the project and not the intake (an entry outlives a new intake).
 * The newest row of a node is its current entry, and the node's state is computed from the rows each
 * time, never stored. The payload is checked JSON: the app schema (`storedEntrySchema`) holds its
 * shape and the axes, and this table holds the pairs, the text bounds and one entry per kind for
 * every kind but the three ADR 0029 names, so no
 * direct call passes a missed app check. No model, adapter or prompt column exists: no entry can
 * hold a model id. Written and read only through `foundationService` in @orivilo/auth, inside
 * `withWorkspace`; the app role may insert and select, never update or delete (the access migration).
 * ORV-298 adds the lineup of competitor colours (`competitive-frame`, kind `lineup`, tech notes
 * section 4): its entry count, each name and each colour are bounded here too.
 * PR 2 adds the typography answer (`typography`, kind `answered`): the pair check holds it, and the
 * scripts stay with the app schema, as the booleans of ORV-291 do.
 * PR 3 adds the logo type answer (`logo-type`, kind `answered`): the pair check holds it alone, and
 * the boolean stays with the app schema. A long name is refused at the door, not here.
 * ORV-321 adds the owner's own colour (`color`, kind `own`, payload `{ hex }`): the pair check holds
 * it and the hex check holds its form; the unique key keeps it at one per project.
 * ORV-321 (ADR 0023) lets the lineup be saved again: the unique key is a partial index that leaves
 * the kind `lineup` out, a change is a new row, and every read returns the newest row per pair.
 * ORV-362 (ADR 0029) leaves out `given` and `written` too: a name, a personality and a written core
 * idea can be saved again the same way.
 * ORV-363 leaves out `own`: a colour can be chosen again. A picked colour holds `name`, `draft` and
 * `on` beside `hex`.
 * ORV-376 adds the four parts of the brand words (`verbal-vision`, `verbal-values`, `verbal-voice`,
 * `verbal-messages`, kind `given`, so each can be saved again): the pair check holds them and each
 * row's size is bounded; the shape stays with the app schema.
 * ORV-370 adds the person's look words (`look-feel`, kind `given`): the pair check holds it, and its
 * own check holds one list of one to five and the size of the row.
 */
export const businessFoundationEntry = pgTable(
  "business_foundation_entry",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    projectId: text("project_id").notNull(),
    node: text("node").notNull(),
    kind: text("kind").notNull(),
    payload: jsonb("payload").notNull(),
    // A plain id, not a foreign key: a record keeps who wrote it after they leave (as business_intake).
    createdBy: text("created_by").notNull(),
    // The time of the insert after the project row lock, not the transaction's start (D6).
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .default(sql`clock_timestamp()`)
      .notNull(),
  },
  (t) => [
    // The pair proves the entry sits in its project's workspace.
    foreignKey({
      columns: [t.projectId, t.workspaceId],
      foreignColumns: [project.id, project.workspaceId],
      name: "business_foundation_entry_project_fk",
    }).onDelete("cascade"),
    index("business_foundation_entry_workspaceId_idx").on(t.workspaceId),
    index("business_foundation_entry_project_created_idx").on(t.projectId, t.createdAt),
    // One row per kind for every kind but `lineup` (ADR 0023), `given` and `written` (ADR 0029) and
    // `own` (ORV-363), which a person can save again: a skip may come before a given entry but never
    // twice, and each answered node is one.
    uniqueIndex("business_foundation_entry_one_per_kind")
      .on(t.projectId, t.node, t.kind)
      .where(sql`${t.kind} not in ('lineup', 'given', 'written', 'own')`),
    check(
      "business_foundation_entry_pair",
      sql`(${t.node}, ${t.kind}) in (('identity-frame', 'given'), ('identity-frame', 'skipped'), ('architecture', 'answered'), ('name', 'given'), ('core-idea', 'written'), ('core-idea', 'skipped'), ('competitive-frame', 'lineup'), ('typography', 'answered'), ('logo-type', 'answered'), ('color', 'own'), ('verbal-vision', 'given'), ('verbal-values', 'given'), ('verbal-voice', 'given'), ('verbal-messages', 'given'), ('look-feel', 'given'))`,
    ),
    check(
      "business_foundation_entry_payload_shape",
      sql`jsonb_typeof(${t.payload}) = 'object' and (${t.kind} = 'skipped') = (${t.payload} = '{}'::jsonb)`,
    ),
    // A part of the brand words (ORV-376): the longest the app makes is under 14,000 characters.
    check(
      "business_foundation_entry_verbal",
      sql`${t.node} not in ('verbal-vision', 'verbal-values', 'verbal-voice', 'verbal-messages') or char_length(${t.payload}::text) <= 16000`,
    ),
    // The person's look words (ORV-370): `words`, a list of one to five, and no other key. The
    // `case` keeps a value that is no list from raising; `is true` refuses a missing key.
    check(
      "business_foundation_entry_look",
      sql`${t.node} <> 'look-feel' or ((case when jsonb_typeof(${t.payload}->'words') = 'array' then jsonb_array_length(${t.payload}->'words') between 1 and 5 else false end) and (${t.payload} - 'words') = '{}'::jsonb and char_length(${t.payload}::text) <= 2000) is true`,
    ),
    // Each text key, where present, is a JSON string within its bound in code points.
    check(
      "business_foundation_entry_text",
      sql`((${t.payload} ? 'person') is false or (jsonb_typeof(${t.payload}->'person') = 'string' and char_length(${t.payload}->>'person') between 1 and 2000)) and ((${t.payload} ? 'never') is false or (jsonb_typeof(${t.payload}->'never') = 'string' and char_length(${t.payload}->>'never') between 1 and 2000)) and ((${t.payload} ? 'remember') is false or (jsonb_typeof(${t.payload}->'remember') = 'string' and char_length(${t.payload}->>'remember') between 1 and 2000)) and ((${t.payload} ? 'name') is false or (jsonb_typeof(${t.payload}->'name') = 'string' and char_length(${t.payload}->>'name') between 1 and 60)) and ((${t.payload} ? 'statement') is false or (jsonb_typeof(${t.payload}->'statement') = 'string' and char_length(${t.payload}->>'statement') between 1 and 300))`,
    ),
    // The lineup entry (ORV-298): one to twenty rows, each an object whose name is a text of 1 to
    // 60 code points and whose hex is `#` and six upper-case hex digits. The count of valid rows must
    // equal the count of rows, so one bad row, a missing key or a row that is no object refuses the
    // entry. `like_regex` matches a text only, so a name or a colour that is no text fails it. The
    // path is strict, so a row that is no object, a list included, fails its member reads instead
    // of being read through its own members, and silent, so a row of another kind, which the `or`
    // does not shield from evaluation, never raises. A check cannot hold a subquery, so the rows are read through jsonpath. `like_regex`
    // counts code points and its flag `s` lets a name hold a line break; `$` ends only the string. A
    // missing `lineup` key makes the test null, which a check lets through, so `is true` refuses it.
    check(
      "business_foundation_entry_lineup",
      sql`${t.kind} <> 'lineup' or ((jsonb_typeof(${t.payload}->'lineup') = 'array' and jsonb_array_length(${t.payload}->'lineup') between 1 and 20 and jsonb_array_length(${t.payload}->'lineup') = jsonb_array_length(jsonb_path_query_array(${t.payload}, 'strict $.lineup[*] ? (@.name like_regex "^.{1,60}$" flag "s" && @.hex like_regex "^#[0-9A-F]{6}$")', '{}', true))) is true)`,
    ),
    // The person's colour (ORV-321 tech notes section 3.2, ORV-363 section 6): `hex` is a string of
    // `#` and six upper-case hex digits. A typed colour holds no other key; a picked one holds
    // `name`, `draft` and `on` beside it, all three, and no other. So no text rides beside the colour
    // past a missed app check. The POSIX pattern is not newline-sensitive: `$` ends only the string,
    // so a colour with a line break after it fails. A missing `hex` makes the inner test null, which
    // a check lets through, so `is true` refuses it.
    check(
      "business_foundation_entry_own_hex",
      sql`${t.kind} <> 'own' or (jsonb_typeof(${t.payload}->'hex') = 'string' and (${t.payload}->>'hex') ~ '^#[0-9A-F]{6}$' and ((${t.payload} - 'hex') = '{}'::jsonb or (${t.payload} ?& array['name', 'draft', 'on'] and (${t.payload} - array['hex', 'name', 'draft', 'on']) = '{}'::jsonb))) is true`,
    ),
  ],
);

/**
 * What happened to the run after the form (ORV-368 tech notes section 4): the run started or stopped,
 * a paid step claimed, a claimed step ended. Insert only, and the run's state is worked out from the
 * rows of the newest intake by `run-steps-1`. Ids and closed words only, no text of a person or a
 * model. Written and read only through `runService` and `businessService` in @orivilo/auth, inside
 * `withWorkspace`; the app role may insert and select, never update or delete (migration 0028).
 */
export const businessRunEvent = pgTable(
  "business_run_event",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    intakeId: text("intake_id").notNull(),
    kind: text("kind").notNull(),
    /** On `started` only: the ids of the steps whose cost was shown. */
    steps: jsonb("steps"),
    /** On `claimed` only. A short name the app schema closes, so a later step needs no migration. */
    step: text("step"),
    by: text("by"),
    /** On `ended` only: the id of the `claimed` row that ended. */
    claimId: text("claim_id"),
    outcome: text("outcome"),
    /** Only with `ai-rate-limited`. */
    retryAt: timestamp("retry_at", { withTimezone: true, mode: "date" }),
    // A plain id, not a foreign key: a record keeps who wrote it after they leave (as business_intake).
    createdBy: text("created_by").notNull(),
    // The time of the insert after the project row lock, not the transaction's start.
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .default(sql`clock_timestamp()`)
      .notNull(),
  },
  (t) => [
    // The pair proves the event sits in its intake's workspace.
    foreignKey({
      columns: [t.intakeId, t.workspaceId],
      foreignColumns: [businessIntake.id, businessIntake.workspaceId],
      name: "business_run_event_intake_fk",
    }).onDelete("cascade"),
    index("business_run_event_workspaceId_idx").on(t.workspaceId),
    index("business_run_event_intake_created_idx").on(t.intakeId, t.createdAt),
    // The newest switch and the newest claims are found without reading the rest (SEC-4).
    index("business_run_event_switch_idx")
      .on(t.intakeId, t.createdAt, t.id)
      .where(sql`${t.kind} in ('started', 'stopped')`),
    index("business_run_event_claim_idx")
      .on(t.intakeId, t.step, t.createdAt, t.id)
      .where(sql`${t.kind} = 'claimed'`),
    // The run claims a step once per set of answers; a person may claim it again.
    uniqueIndex("business_run_event_one_run_claim")
      .on(t.intakeId, t.step)
      .where(sql`${t.kind} = 'claimed' and ${t.by} = 'run'`),
    uniqueIndex("business_run_event_one_end")
      .on(t.claimId)
      .where(sql`${t.kind} = 'ended'`),
    check(
      "business_run_event_kind_check",
      sql`${t.kind} in ('started', 'stopped', 'claimed', 'ended')`,
    ),
    // The `case` keeps jsonb_array_length from running on an object or a scalar.
    check(
      "business_run_event_steps_check",
      sql`${t.steps} is null or (case when jsonb_typeof(${t.steps}) = 'array' then jsonb_array_length(${t.steps}) between 1 and 20 else false end)`,
    ),
    check("business_run_event_step_check", sql`char_length(${t.step}) between 1 and 40`),
    check("business_run_event_by_check", sql`${t.by} in ('run', 'person')`),
    check("business_run_event_claim_id_check", sql`char_length(${t.claimId}) between 1 and 100`),
    check(
      "business_run_event_outcome_check",
      sql`${t.outcome} in ('done', 'ai-failed', 'ai-not-configured', 'ai-rate-limited', 'ai-spend-cap', 'failed')`,
    ),
    // Which columns go with which kind. `is not distinct from` keeps a null outcome from passing.
    check(
      "business_run_event_shape",
      sql`(${t.kind} = 'started') = (${t.steps} is not null) and (${t.kind} = 'claimed') = (${t.step} is not null) and (${t.step} is null) = (${t.by} is null) and (${t.kind} = 'ended') = (${t.claimId} is not null) and (${t.claimId} is null) = (${t.outcome} is null) and (${t.retryAt} is null or ${t.outcome} is not distinct from 'ai-rate-limited')`,
    ),
  ],
);
