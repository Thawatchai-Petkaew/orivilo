-- ORV-370: the two tables of the mood board, the person's look words as a foundation entry
-- (`look-feel`, `given`) and the check on such a row. It only adds: every stored row passes.
-- Rollback: an app rolled back past this ignores the two tables and opens the project, but cannot
-- open one that holds a `look-feel` entry, because the stored schemas are strict. Taking the
-- migration back needs a data step first: delete the `look-feel` rows, put the pair check back
-- without them, drop `business_foundation_entry_look`, then drop `mood_pick` and `mood_picture`
-- (the pictures' objects stay in the bucket, with no row). Last, take this migration's row out of
-- drizzle's own table, or it is never applied again:
-- delete from drizzle.__drizzle_migrations where created_at = 1798165149687;
CREATE TABLE "mood_pick" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"picture_id" text NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT clock_timestamp() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mood_picture" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
	"shot" text NOT NULL,
	"alone" boolean NOT NULL,
	"frame" jsonb NOT NULL,
	"job" text NOT NULL,
	"model_id" text NOT NULL,
	"adapter_id" text NOT NULL,
	"adapter_version" text NOT NULL,
	"prompt_version" text NOT NULL,
	"method" text NOT NULL,
	"model_source" text NOT NULL,
	"label_key" text NOT NULL,
	"storage_key" text NOT NULL,
	"media_type" text NOT NULL,
	"byte_count" integer NOT NULL,
	"sha256" text NOT NULL,
	"estimate_micro_usd" bigint NOT NULL,
	"cost_micro_usd" bigint,
	"currency" text DEFAULT 'USD' NOT NULL,
	CONSTRAINT "mood_picture_storage_key_unique" UNIQUE("storage_key"),
	CONSTRAINT "mood_picture_id_project_workspace_unique" UNIQUE("id","project_id","workspace_id"),
	CONSTRAINT "mood_picture_shot_check" CHECK ("mood_picture"."shot" in ('place', 'making', 'light')),
	CONSTRAINT "mood_picture_frame_check" CHECK ((jsonb_typeof("mood_picture"."frame") = 'object' and "mood_picture"."frame"->>'status' = 'ready' and char_length("mood_picture"."frame"::text) <= 8000) is true),
	CONSTRAINT "mood_picture_job_check" CHECK ("mood_picture"."job" = 'mood-image'),
	CONSTRAINT "mood_picture_model_id_check" CHECK (char_length("mood_picture"."model_id") between 1 and 200),
	CONSTRAINT "mood_picture_adapter_id_check" CHECK (char_length("mood_picture"."adapter_id") between 1 and 40),
	CONSTRAINT "mood_picture_adapter_version_check" CHECK (char_length("mood_picture"."adapter_version") between 1 and 40),
	CONSTRAINT "mood_picture_prompt_version_check" CHECK (char_length("mood_picture"."prompt_version") between 1 and 40),
	CONSTRAINT "mood_picture_method_check" CHECK ("mood_picture"."method" = 'ai-draft'),
	CONSTRAINT "mood_picture_model_source_check" CHECK ("mood_picture"."model_source" = 'pinned-by-request'),
	CONSTRAINT "mood_picture_label_key_check" CHECK ("mood_picture"."label_key" = 'business.mood.pictureLabel'),
	CONSTRAINT "mood_picture_storage_key_prefix_check" CHECK (split_part("mood_picture"."storage_key", '/', 1) = "mood_picture"."workspace_id"),
	CONSTRAINT "mood_picture_storage_key_form_check" CHECK ("mood_picture"."storage_key" ~ '^[A-Za-z0-9_-]{1,64}/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
	CONSTRAINT "mood_picture_media_type_check" CHECK ("mood_picture"."media_type" in ('image/png', 'image/jpeg', 'image/webp')),
	CONSTRAINT "mood_picture_byte_count_check" CHECK ("mood_picture"."byte_count" between 1 and 4194304),
	CONSTRAINT "mood_picture_sha256_check" CHECK ("mood_picture"."sha256" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "mood_picture_estimate_check" CHECK ("mood_picture"."estimate_micro_usd" >= 0),
	CONSTRAINT "mood_picture_cost_check" CHECK ("mood_picture"."cost_micro_usd" >= 0),
	CONSTRAINT "mood_picture_currency_check" CHECK ("mood_picture"."currency" = 'USD')
);
--> statement-breakpoint
ALTER TABLE "business_foundation_entry" DROP CONSTRAINT "business_foundation_entry_pair";--> statement-breakpoint
ALTER TABLE "mood_pick" ADD CONSTRAINT "mood_pick_workspace_id_organization_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mood_pick" ADD CONSTRAINT "mood_pick_project_fk" FOREIGN KEY ("project_id","workspace_id") REFERENCES "public"."project"("id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mood_pick" ADD CONSTRAINT "mood_pick_picture_fk" FOREIGN KEY ("picture_id","project_id","workspace_id") REFERENCES "public"."mood_picture"("id","project_id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mood_picture" ADD CONSTRAINT "mood_picture_workspace_id_organization_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mood_picture" ADD CONSTRAINT "mood_picture_project_fk" FOREIGN KEY ("project_id","workspace_id") REFERENCES "public"."project"("id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "mood_pick_workspaceId_idx" ON "mood_pick" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "mood_pick_project_created_idx" ON "mood_pick" USING btree ("project_id","created_at");--> statement-breakpoint
CREATE INDEX "mood_picture_workspaceId_idx" ON "mood_picture" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "mood_picture_project_shot_created_idx" ON "mood_picture" USING btree ("project_id","shot","created_at");--> statement-breakpoint
ALTER TABLE "business_foundation_entry" ADD CONSTRAINT "business_foundation_entry_look" CHECK ("business_foundation_entry"."node" <> 'look-feel' or ((case when jsonb_typeof("business_foundation_entry"."payload"->'words') = 'array' then jsonb_array_length("business_foundation_entry"."payload"->'words') between 1 and 5 else false end) and ("business_foundation_entry"."payload" - 'words') = '{}'::jsonb and char_length("business_foundation_entry"."payload"::text) <= 2000) is true);--> statement-breakpoint
ALTER TABLE "business_foundation_entry" ADD CONSTRAINT "business_foundation_entry_pair" CHECK (("business_foundation_entry"."node", "business_foundation_entry"."kind") in (('identity-frame', 'given'), ('identity-frame', 'skipped'), ('architecture', 'answered'), ('name', 'given'), ('core-idea', 'written'), ('core-idea', 'skipped'), ('competitive-frame', 'lineup'), ('typography', 'answered'), ('logo-type', 'answered'), ('color', 'own'), ('verbal-vision', 'given'), ('verbal-values', 'given'), ('verbal-voice', 'given'), ('verbal-messages', 'given'), ('look-feel', 'given')));
--> statement-breakpoint
GRANT SELECT, INSERT ON "mood_picture" TO orivilo_app;
--> statement-breakpoint
ALTER TABLE "mood_picture" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "workspace_rows" ON "mood_picture" TO orivilo_app
  USING (workspace_id = current_setting('app.workspace_id', true))
  WITH CHECK (workspace_id = current_setting('app.workspace_id', true));
--> statement-breakpoint
-- Nothing for any other role, whatever default privileges the host applies to new tables.
REVOKE ALL ON "mood_picture" FROM PUBLIC;
--> statement-breakpoint
DO $$
DECLARE r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON "mood_picture" FROM %I', r);
    END IF;
  END LOOP;
END
$$;
--> statement-breakpoint
GRANT SELECT, INSERT ON "mood_pick" TO orivilo_app;
--> statement-breakpoint
ALTER TABLE "mood_pick" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "workspace_rows" ON "mood_pick" TO orivilo_app
  USING (workspace_id = current_setting('app.workspace_id', true))
  WITH CHECK (workspace_id = current_setting('app.workspace_id', true));
--> statement-breakpoint
-- Nothing for any other role, whatever default privileges the host applies to new tables.
REVOKE ALL ON "mood_pick" FROM PUBLIC;
--> statement-breakpoint
DO $$
DECLARE r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON "mood_pick" FROM %I', r);
    END IF;
  END LOOP;
END
$$;
