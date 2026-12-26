-- ORV-363: a colour draft holds `brand`, a picked colour holds its name, draft and basis, and a colour
-- can be chosen again. It only widens what is allowed, so every stored row passes.
-- Way back. An app from before this cannot open a project that holds a picked colour. For that app
-- on this database one statement is enough, run as the owner role:
--   update business_foundation_entry set payload = jsonb_build_object('hex', payload->'hex')
--     where kind = 'own' and payload ? 'draft';
-- To put the old constraints back too, first also keep only the newest `own` row of each project
-- and delete the `color-draft` rows of business_draft.
ALTER TABLE "business_draft" DROP CONSTRAINT "business_draft_brand_shape";--> statement-breakpoint
ALTER TABLE "business_foundation_entry" DROP CONSTRAINT "business_foundation_entry_own_hex";--> statement-breakpoint
DROP INDEX "business_foundation_entry_one_per_kind";--> statement-breakpoint
CREATE UNIQUE INDEX "business_foundation_entry_one_per_kind" ON "business_foundation_entry" USING btree ("project_id","node","kind") WHERE "business_foundation_entry"."kind" not in ('lineup', 'given', 'written', 'own');--> statement-breakpoint
ALTER TABLE "business_draft" ADD CONSTRAINT "business_draft_brand_shape" CHECK (("business_draft"."job" in ('brand-draft', 'color-draft')) = ("business_draft"."brand" is not null) and ("business_draft"."brand" is null or (jsonb_typeof("business_draft"."brand") = 'object' and char_length("business_draft"."brand"::text) <= 12000)));--> statement-breakpoint
ALTER TABLE "business_foundation_entry" ADD CONSTRAINT "business_foundation_entry_own_hex" CHECK ("business_foundation_entry"."kind" <> 'own' or (jsonb_typeof("business_foundation_entry"."payload"->'hex') = 'string' and ("business_foundation_entry"."payload"->>'hex') ~ '^#[0-9A-F]{6}$' and (("business_foundation_entry"."payload" - 'hex') = '{}'::jsonb or ("business_foundation_entry"."payload" ?& array['name', 'draft', 'on'] and ("business_foundation_entry"."payload" - array['hex', 'name', 'draft', 'on']) = '{}'::jsonb))) is true);