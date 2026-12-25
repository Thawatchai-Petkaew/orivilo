-- ORV-372: the links that a person draws between the nodes of a board, in a table of its own.
-- Rollback: an app from before ORV-372 ignores the table, so it can stay.
CREATE TABLE "board_link" (
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"from_node" text NOT NULL,
	"to_node" text NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
	CONSTRAINT "board_link_project_id_from_node_to_node_pk" PRIMARY KEY("project_id","from_node","to_node"),
	CONSTRAINT "board_link_node_check" CHECK ("board_link"."from_node" ~ '^[a-z][a-z-]{0,39}$' and "board_link"."to_node" ~ '^[a-z][a-z-]{0,39}$'),
	CONSTRAINT "board_link_self_check" CHECK ("board_link"."from_node" <> "board_link"."to_node")
);
--> statement-breakpoint
ALTER TABLE "board_link" ADD CONSTRAINT "board_link_workspace_id_organization_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "board_link" ADD CONSTRAINT "board_link_project_fk" FOREIGN KEY ("project_id","workspace_id") REFERENCES "public"."project"("id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "board_link_workspaceId_idx" ON "board_link" USING btree ("workspace_id");
--> statement-breakpoint
-- Workspace data (ADR 0002). A link stands or it does not, so the app role may add and delete a row of
-- the workspace the helper set, and change none.
GRANT SELECT, INSERT, DELETE ON "board_link" TO orivilo_app;
--> statement-breakpoint
ALTER TABLE "board_link" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "workspace_rows" ON "board_link" TO orivilo_app
  USING (workspace_id = current_setting('app.workspace_id', true))
  WITH CHECK (workspace_id = current_setting('app.workspace_id', true));
--> statement-breakpoint
-- Nothing for any other role, whatever default privileges the host applies to new tables.
REVOKE ALL ON "board_link" FROM PUBLIC;
--> statement-breakpoint
DO $$
DECLARE r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON "board_link" FROM %I', r);
    END IF;
  END LOOP;
END
$$;
