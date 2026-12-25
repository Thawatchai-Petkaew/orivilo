-- ORV-381: a positioning may be picked again and a set drafted again on the same answers, a pick may
-- name a draft of older answers of its workspace, and a logo pick holds the frame it was made against.
-- It only widens what is allowed, so every stored row passes. The statements stand in an order of
-- their own: a key goes only once nothing points to it. Rollback: going back needs a data step first,
-- once an intake holds two agreed choices or two drafts of one basis, or a choice names a draft of
-- older answers; `logo_pick.frame` can go with its data. An app from before ORV-381 reads the new rows.
DROP INDEX "business_positioning_choice_one_agreed";--> statement-breakpoint
DROP INDEX "business_draft_one_per_basis";--> statement-breakpoint
CREATE INDEX "business_draft_intake_job_created_idx" ON "business_draft" USING btree ("intake_id","job","created_at");--> statement-breakpoint
ALTER TABLE "business_draft" DROP CONSTRAINT "business_draft_options_check";--> statement-breakpoint
ALTER TABLE "business_draft" ADD CONSTRAINT "business_draft_options_check" CHECK (jsonb_typeof("business_draft"."options") = 'array' and jsonb_array_length("business_draft"."options") between 1 and (case when "business_draft"."job" = 'verbal-draft' then 4 else 3 end));--> statement-breakpoint
ALTER TABLE "business_draft" ADD CONSTRAINT "business_draft_id_workspace_unique" UNIQUE("id","workspace_id");--> statement-breakpoint
ALTER TABLE "business_positioning_choice" DROP CONSTRAINT "business_positioning_choice_draft_fk";--> statement-breakpoint
ALTER TABLE "business_positioning_choice" ADD CONSTRAINT "business_positioning_choice_draft_fk" FOREIGN KEY ("draft_id","workspace_id") REFERENCES "public"."business_draft"("id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_draft" DROP CONSTRAINT "business_draft_id_intake_workspace_unique";--> statement-breakpoint
ALTER TABLE "logo_pick" ADD COLUMN "frame" jsonb;--> statement-breakpoint
ALTER TABLE "logo_pick" ADD CONSTRAINT "logo_pick_frame_check" CHECK ("logo_pick"."frame" is null or (jsonb_typeof("logo_pick"."frame") = 'object' and "logo_pick"."frame"->>'status' = 'ready' and "logo_pick"."frame"->>'logoType' in ('wordmark', 'symbol-plus-name') and jsonb_typeof("logo_pick"."frame"->'name') = 'string' and char_length("logo_pick"."frame"->>'name') between 1 and 60) is true);
