-- ORV-383: the files of the reference pictures on a project's board, and the kind `picture` among its
-- items. Rollback: an app from before ORV-383 ignores the table and leaves the pictures off the board.
-- The table and the new checks of board_item stay: the old checks cannot be put back while a row of the
-- kind picture stands. That app has no sweep, so the files of removed pictures stay in storage until the
-- newer app runs again. It also opens the auth library's delete of a workspace again, which would take
-- the rows and leave the files: delete no workspace while it runs.
CREATE TABLE "board_picture" (
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"id" text NOT NULL,
	"storage_key" text NOT NULL,
	"byte_count" integer NOT NULL,
	"sha256" text NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"state" text NOT NULL,
	"state_at" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
	CONSTRAINT "board_picture_project_id_id_pk" PRIMARY KEY("project_id","id"),
	CONSTRAINT "board_picture_storage_key_unique" UNIQUE("storage_key"),
	CONSTRAINT "board_picture_id_check" CHECK ("board_picture"."id" ~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
	CONSTRAINT "board_picture_storage_key_prefix_check" CHECK (split_part("board_picture"."storage_key", '/', 1) = "board_picture"."workspace_id"),
	CONSTRAINT "board_picture_storage_key_form_check" CHECK ("board_picture"."storage_key" ~ '^[A-Za-z0-9_-]{1,64}/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
	CONSTRAINT "board_picture_byte_count_check" CHECK ("board_picture"."byte_count" between 1 and 4194304),
	CONSTRAINT "board_picture_sha256_check" CHECK ("board_picture"."sha256" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "board_picture_size_check" CHECK ("board_picture"."width" between 1 and 2048 and "board_picture"."height" between 1 and 2048),
	CONSTRAINT "board_picture_state_check" CHECK ("board_picture"."state" in ('coming', 'stored', 'leaving'))
);
--> statement-breakpoint
ALTER TABLE "board_item" DROP CONSTRAINT "board_item_kind_check";--> statement-breakpoint
ALTER TABLE "board_item" DROP CONSTRAINT "board_item_shape";--> statement-breakpoint
ALTER TABLE "board_picture" ADD CONSTRAINT "board_picture_workspace_id_organization_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "board_picture" ADD CONSTRAINT "board_picture_project_fk" FOREIGN KEY ("project_id","workspace_id") REFERENCES "public"."project"("id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "board_picture_workspaceId_idx" ON "board_picture" USING btree ("workspace_id");--> statement-breakpoint
ALTER TABLE "board_item" ADD CONSTRAINT "board_item_kind_check" CHECK ("board_item"."kind" in ('node', 'note', 'picture'));--> statement-breakpoint
ALTER TABLE "board_item" ADD CONSTRAINT "board_item_shape" CHECK (("board_item"."kind" = 'note') = ("board_item"."text" is not null) and ("board_item"."removed_at" is null or "board_item"."kind" = 'picture' or "board_item"."text" is not distinct from ''));
--> statement-breakpoint
-- Workspace data (ADR 0002). The state of a row changes, and a removed picture's row goes with its file.
GRANT SELECT, INSERT, UPDATE, DELETE ON "board_picture" TO orivilo_app;
--> statement-breakpoint
ALTER TABLE "board_picture" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "workspace_rows" ON "board_picture" TO orivilo_app
  USING (workspace_id = current_setting('app.workspace_id', true))
  WITH CHECK (workspace_id = current_setting('app.workspace_id', true));
--> statement-breakpoint
-- Nothing for any other role, whatever default privileges the host applies to new tables.
REVOKE ALL ON "board_picture" FROM PUBLIC;
--> statement-breakpoint
DO $$
DECLARE r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON "board_picture" FROM %I', r);
    END IF;
  END LOOP;
END
$$;
