CREATE TABLE "logo_draft" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"round_id" text NOT NULL,
	"method" text NOT NULL,
	"label_key" text NOT NULL,
	"model_source" text NOT NULL,
	"variation" smallint NOT NULL,
	"storage_key" text NOT NULL,
	"media_type" text NOT NULL,
	"byte_count" integer NOT NULL,
	"sha256" text NOT NULL,
	"cost_micro_usd" bigint,
	"currency" text DEFAULT 'USD' NOT NULL,
	"created_at" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
	CONSTRAINT "logo_draft_round_variation_unique" UNIQUE("round_id","variation"),
	CONSTRAINT "logo_draft_storage_key_unique" UNIQUE("storage_key"),
	CONSTRAINT "logo_draft_id_project_workspace_unique" UNIQUE("id","project_id","workspace_id"),
	CONSTRAINT "logo_draft_method_check" CHECK ("logo_draft"."method" = 'ai-draft'),
	CONSTRAINT "logo_draft_label_key_check" CHECK ("logo_draft"."label_key" = 'business.logoMark.draftLabel'),
	CONSTRAINT "logo_draft_model_source_check" CHECK ("logo_draft"."model_source" = 'pinned-by-request'),
	CONSTRAINT "logo_draft_variation_check" CHECK ("logo_draft"."variation" between 0 and 3),
	CONSTRAINT "logo_draft_storage_key_prefix_check" CHECK (split_part("logo_draft"."storage_key", '/', 1) = "logo_draft"."workspace_id"),
	CONSTRAINT "logo_draft_storage_key_form_check" CHECK ("logo_draft"."storage_key" ~ '^[A-Za-z0-9_-]{1,64}/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
	CONSTRAINT "logo_draft_media_type_check" CHECK ("logo_draft"."media_type" in ('image/png', 'image/jpeg', 'image/webp')),
	CONSTRAINT "logo_draft_byte_count_check" CHECK ("logo_draft"."byte_count" between 1 and 4194304),
	CONSTRAINT "logo_draft_sha256_check" CHECK ("logo_draft"."sha256" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "logo_draft_cost_check" CHECK ("logo_draft"."cost_micro_usd" >= 0),
	CONSTRAINT "logo_draft_currency_check" CHECK ("logo_draft"."currency" = 'USD')
);
--> statement-breakpoint
CREATE TABLE "logo_pick" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"draft_id" text NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT clock_timestamp() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "logo_round" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"created_by" text NOT NULL,
	"job" text NOT NULL,
	"model_id" text NOT NULL,
	"adapter_id" text NOT NULL,
	"adapter_version" text NOT NULL,
	"prompt_version" text NOT NULL,
	"frame" jsonb NOT NULL,
	"requested" smallint NOT NULL,
	"returned" smallint NOT NULL,
	"estimate_micro_usd" bigint NOT NULL,
	"reported_micro_usd" bigint,
	"currency" text DEFAULT 'USD' NOT NULL,
	"created_at" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
	CONSTRAINT "logo_round_id_project_workspace_unique" UNIQUE("id","project_id","workspace_id"),
	CONSTRAINT "logo_round_job_check" CHECK ("logo_round"."job" = 'logo-image'),
	CONSTRAINT "logo_round_model_id_check" CHECK (char_length("logo_round"."model_id") between 1 and 200),
	CONSTRAINT "logo_round_adapter_id_check" CHECK (char_length("logo_round"."adapter_id") between 1 and 40),
	CONSTRAINT "logo_round_adapter_version_check" CHECK (char_length("logo_round"."adapter_version") between 1 and 40),
	CONSTRAINT "logo_round_prompt_version_check" CHECK (char_length("logo_round"."prompt_version") between 1 and 40),
	CONSTRAINT "logo_round_frame_check" CHECK ((jsonb_typeof("logo_round"."frame") = 'object' and "logo_round"."frame"->>'status' = 'ready' and "logo_round"."frame"->>'logoType' in ('wordmark', 'symbol-plus-name') and jsonb_typeof("logo_round"."frame"->'name') = 'string' and char_length("logo_round"."frame"->>'name') between 1 and 60) is true),
	CONSTRAINT "logo_round_requested_check" CHECK ("logo_round"."requested" = 4),
	CONSTRAINT "logo_round_returned_check" CHECK ("logo_round"."returned" between 0 and "logo_round"."requested"),
	CONSTRAINT "logo_round_estimate_check" CHECK ("logo_round"."estimate_micro_usd" >= 0),
	CONSTRAINT "logo_round_reported_check" CHECK ("logo_round"."reported_micro_usd" >= 0),
	CONSTRAINT "logo_round_currency_check" CHECK ("logo_round"."currency" = 'USD')
);
--> statement-breakpoint
ALTER TABLE "logo_draft" ADD CONSTRAINT "logo_draft_workspace_id_organization_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logo_draft" ADD CONSTRAINT "logo_draft_round_fk" FOREIGN KEY ("round_id","project_id","workspace_id") REFERENCES "public"."logo_round"("id","project_id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logo_pick" ADD CONSTRAINT "logo_pick_workspace_id_organization_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logo_pick" ADD CONSTRAINT "logo_pick_project_fk" FOREIGN KEY ("project_id","workspace_id") REFERENCES "public"."project"("id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logo_pick" ADD CONSTRAINT "logo_pick_draft_fk" FOREIGN KEY ("draft_id","project_id","workspace_id") REFERENCES "public"."logo_draft"("id","project_id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logo_round" ADD CONSTRAINT "logo_round_workspace_id_organization_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logo_round" ADD CONSTRAINT "logo_round_project_fk" FOREIGN KEY ("project_id","workspace_id") REFERENCES "public"."project"("id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "logo_draft_workspaceId_idx" ON "logo_draft" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "logo_draft_round_idx" ON "logo_draft" USING btree ("round_id");--> statement-breakpoint
CREATE INDEX "logo_pick_workspaceId_idx" ON "logo_pick" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "logo_pick_project_created_idx" ON "logo_pick" USING btree ("project_id","created_at");--> statement-breakpoint
CREATE INDEX "logo_round_workspaceId_idx" ON "logo_round" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "logo_round_project_created_idx" ON "logo_round" USING btree ("project_id","created_at");