-- ORV-382: the places and the notes of a project's board, in a table of its own. Rollback: an app
-- from before ORV-382 ignores the table, so it can stay.
CREATE TABLE "board_item" (
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"id" text NOT NULL,
	"kind" text NOT NULL,
	"x" integer NOT NULL,
	"y" integer NOT NULL,
	"text" text,
	"removed_at" timestamp with time zone,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
	CONSTRAINT "board_item_project_id_id_pk" PRIMARY KEY("project_id","id"),
	CONSTRAINT "board_item_kind_check" CHECK ("board_item"."kind" in ('node', 'note')),
	CONSTRAINT "board_item_id_check" CHECK ("board_item"."id" ~ (case "board_item"."kind" when 'node' then '^[a-z][a-z-]{0,39}$' else '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' end)),
	CONSTRAINT "board_item_place_check" CHECK ("board_item"."x" between -20000 and 20000 and "board_item"."y" between -20000 and 20000),
	CONSTRAINT "board_item_text_check" CHECK (char_length("board_item"."text") <= 1500),
	CONSTRAINT "board_item_shape" CHECK (("board_item"."kind" = 'note') = ("board_item"."text" is not null) and ("board_item"."removed_at" is null or "board_item"."text" is not distinct from ''))
);
--> statement-breakpoint
ALTER TABLE "board_item" ADD CONSTRAINT "board_item_workspace_id_organization_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "board_item" ADD CONSTRAINT "board_item_project_fk" FOREIGN KEY ("project_id","workspace_id") REFERENCES "public"."project"("id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "board_item_workspaceId_idx" ON "board_item" USING btree ("workspace_id");
--> statement-breakpoint
-- Workspace data (ADR 0002). A place is no evidence, so unlike the business tables the app role may
-- change and delete a row of the workspace the helper set.
GRANT SELECT, INSERT, UPDATE, DELETE ON "board_item" TO orivilo_app;
--> statement-breakpoint
ALTER TABLE "board_item" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "workspace_rows" ON "board_item" TO orivilo_app
  USING (workspace_id = current_setting('app.workspace_id', true))
  WITH CHECK (workspace_id = current_setting('app.workspace_id', true));
--> statement-breakpoint
-- Nothing for any other role, whatever default privileges the host applies to new tables.
REVOKE ALL ON "board_item" FROM PUBLIC;
--> statement-breakpoint
DO $$
DECLARE r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON "board_item" FROM %I', r);
    END IF;
  END LOOP;
END
$$;
