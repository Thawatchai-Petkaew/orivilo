-- ORV-368: the events of the run after the form, and one brand draft per basis. It only widens what is
-- allowed, so every stored row passes. Rollback: going back to one draft per intake and job needs a
-- data step first, once an intake holds two brand drafts. An app from before ORV-368 also refuses a
-- logo frame with the key `drafts`: take it out as the owner role before such an app runs, with
-- update logo_round set frame = frame - 'drafts' where frame ? 'drafts';
CREATE TABLE "business_run_event" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"intake_id" text NOT NULL,
	"kind" text NOT NULL,
	"steps" jsonb,
	"step" text,
	"by" text,
	"claim_id" text,
	"outcome" text,
	"retry_at" timestamp with time zone,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
	CONSTRAINT "business_run_event_kind_check" CHECK ("business_run_event"."kind" in ('started', 'stopped', 'claimed', 'ended')),
	CONSTRAINT "business_run_event_steps_check" CHECK ("business_run_event"."steps" is null or (case when jsonb_typeof("business_run_event"."steps") = 'array' then jsonb_array_length("business_run_event"."steps") between 1 and 20 else false end)),
	CONSTRAINT "business_run_event_step_check" CHECK (char_length("business_run_event"."step") between 1 and 40),
	CONSTRAINT "business_run_event_by_check" CHECK ("business_run_event"."by" in ('run', 'person')),
	CONSTRAINT "business_run_event_claim_id_check" CHECK (char_length("business_run_event"."claim_id") between 1 and 100),
	CONSTRAINT "business_run_event_outcome_check" CHECK ("business_run_event"."outcome" in ('done', 'ai-failed', 'ai-not-configured', 'ai-rate-limited', 'ai-spend-cap', 'failed')),
	CONSTRAINT "business_run_event_shape" CHECK (("business_run_event"."kind" = 'started') = ("business_run_event"."steps" is not null) and ("business_run_event"."kind" = 'claimed') = ("business_run_event"."step" is not null) and ("business_run_event"."step" is null) = ("business_run_event"."by" is null) and ("business_run_event"."kind" = 'ended') = ("business_run_event"."claim_id" is not null) and ("business_run_event"."claim_id" is null) = ("business_run_event"."outcome" is null) and ("business_run_event"."retry_at" is null or "business_run_event"."outcome" is not distinct from 'ai-rate-limited'))
);
--> statement-breakpoint
ALTER TABLE "business_draft" DROP CONSTRAINT "business_draft_one_per_job";--> statement-breakpoint
ALTER TABLE "business_run_event" ADD CONSTRAINT "business_run_event_workspace_id_organization_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_run_event" ADD CONSTRAINT "business_run_event_intake_fk" FOREIGN KEY ("intake_id","workspace_id") REFERENCES "public"."business_intake"("id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "business_run_event_workspaceId_idx" ON "business_run_event" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "business_run_event_intake_created_idx" ON "business_run_event" USING btree ("intake_id","created_at");--> statement-breakpoint
CREATE INDEX "business_run_event_switch_idx" ON "business_run_event" USING btree ("intake_id","created_at","id") WHERE "business_run_event"."kind" in ('started', 'stopped');--> statement-breakpoint
CREATE INDEX "business_run_event_claim_idx" ON "business_run_event" USING btree ("intake_id","step","created_at","id") WHERE "business_run_event"."kind" = 'claimed';--> statement-breakpoint
CREATE UNIQUE INDEX "business_run_event_one_run_claim" ON "business_run_event" USING btree ("intake_id","step") WHERE "business_run_event"."kind" = 'claimed' and "business_run_event"."by" = 'run';--> statement-breakpoint
CREATE UNIQUE INDEX "business_run_event_one_end" ON "business_run_event" USING btree ("claim_id") WHERE "business_run_event"."kind" = 'ended';--> statement-breakpoint
CREATE UNIQUE INDEX "business_draft_one_per_basis" ON "business_draft" USING btree ("intake_id","job",md5(coalesce(("brand" -> 'on')::text, '')));
--> statement-breakpoint
-- Workspace data (ADR 0002). The app role inserts and reads the rows of the workspace the helper set;
-- it may not change or delete one.
GRANT SELECT, INSERT ON "business_run_event" TO orivilo_app;
--> statement-breakpoint
ALTER TABLE "business_run_event" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "workspace_rows" ON "business_run_event" TO orivilo_app
  USING (workspace_id = current_setting('app.workspace_id', true))
  WITH CHECK (workspace_id = current_setting('app.workspace_id', true));
--> statement-breakpoint
-- Nothing for any other role, whatever default privileges the host applies to new tables.
REVOKE ALL ON "business_run_event" FROM PUBLIC;
--> statement-breakpoint
DO $$
DECLARE r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON "business_run_event" FROM %I', r);
    END IF;
  END LOOP;
END
$$;
