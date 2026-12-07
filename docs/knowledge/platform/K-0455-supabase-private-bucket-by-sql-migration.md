---
id: K-0455
topic: platform
claim: Supabase's creating-buckets guide shows an insert into storage.buckets as one way to create a bucket, the table has the columns id and name (both NOT NULL, id the primary key, name unique), public (default false), file_size_limit (bigint, bytes) and allowed_mime_types (text[]), each other column in the migration files read has a default or is nullable, and on a hosted project the postgres role is stated to have bypassrls and is granted all on storage.buckets by the open-source Storage migrations, while the storage schema guide asks to treat the schema and its records as read-only and to work through the Storage API.
source: "https://supabase.com/docs/guides/storage/buckets/creating-buckets; https://supabase.com/docs/guides/storage/schema/design; https://supabase.com/docs/guides/storage/buckets/fundamentals; https://supabase.com/docs/guides/storage/uploads/file-limits; https://supabase.com/docs/guides/storage/security/access-control; https://supabase.com/docs/reference/javascript/storage-createbucket; https://supabase.com/docs/guides/database/postgres/roles; https://supabase.com/docs/guides/database/postgres/row-level-security; https://supabase.com/docs/guides/platform/permissions; https://supabase.com/kb/troubleshooting/revoking-privileges-on-storage-pg_cron-vault-and-extension-objects-has-no-effect; https://supabase.com/docs/guides/deployment/database-migrations; https://github.com/supabase/storage (branch master: migrations/tenant/0002-storage-schema.sql, 0007-add-rls-to-buckets.sql, 0008-add-public-to-buckets.sql, 0012-add-automatic-avif-detection-flag.sql, 0013-add-bucket-custom-limits.sql, 0014-use-bytes-for-max-size.sql, 0018-add_owner_id_column_deprecate_owner.sql, 0037-add-bucket-name-length-trigger.sql, 0038-iceberg-catalog-flag-on-buckets.sql, 0046-buckets-objects-grants.sql, 0049-buckets-objects-grants-postgres.sql, 0055-prevent-direct-deletes.sql, 0062-object-versioning-core.sql, 0068-bucket-lifecycle-configuration.sql, 0074-unlock-object-versioning.sql, 0075-enforce-bucket-lifecycle-update-role.sql; src/storage/database/pg.ts; src/http/routes/bucket/createBucket.ts); https://github.com/supabase/supabase-js (branch master: packages/core/storage-js/src/packages/StorageBucketApi.ts); https://www.postgresql.org/docs/current/sql-insert.html; https://www.postgresql.org/docs/current/sql-createtrigger.html; packages/db/src/migrate.ts; .github/workflows/migrate.yml; docs/specs/ORV-339/tech.md"
retrieved: 2026-12-07
confidence: 0.75
applies_to: [ORV-339, ADR-0018]
license: own-words
---

## Evidence

All pages were read on 2026-12-07 through a fetch tool that returns page text to a reading model, treated as untrusted data; the quotes below are the short excerpts it returned. The Supabase docs pages, the Supabase troubleshooting page and the two Supabase repos count as one publisher (cap 0.8); the two PostgreSQL pages back only the general `ON CONFLICT` and trigger behaviour. The entry sits at 0.75 because the point the migration needs most, that the role behind the repo's migration connection may insert into `storage.buckets` on the hosted project, is put together from three pages and a repo file, and no single page says it in words; the role name behind that connection is also not visible in the repo files read. Code facts come from the `master` branch on the retrieval date; no page read says a hosted project runs that same code. The docs pages show no reuse licence on the text read, so the rest is in our words.

From the creating-buckets guide (SQL tab):

```sql
insert into storage.buckets
  (id, name, public)
values
  ('avatars', 'avatars', true);
```

> Since storage is interoperable with your Postgres database, you can also use SQL or our client libraries.

From the storage schema guide:

> Danger: Changing the `storage` schema or its records with SQL can leave objects that you can't access ... but are still billed for.

## Is an insert a documented way to create a bucket (fact)

- Yes, on the creating-buckets page: "You can create a bucket using the Supabase Dashboard." "Since storage is interoperable with your Postgres database, you can also use SQL or our client libraries." "The following code examples create a bucket called `avatars`:", and the SQL tab is the insert quoted above. The SQL sample uses only `id`, `name` and `public`; `file_size_limit` and `allowed_mime_types` appear on that page only in the JavaScript sample ("set `allowedMimeTypes` and `fileSizeLimit`", with `allowedMimeTypes: ['image/*'],` and `fileSizeLimit: '1MB',`). "Storage rejects an upload that doesn't meet the bucket's restrictions."
- The same page does not mention migrations or roles.
- Against it, the storage schema guide: "Treat the schema and its records as read-only" and "do all operations, including uploading, copying, moving, and deleting, through the Storage API"; "Deleting metadata doesn't remove the object from the underlying storage provider."; "Changing the schema can conflict with Supabase updates to it and cause downtime." The troubleshooting page on storage privileges also says "Don't change the tables in the `storage` schema." Our reading: these sentences warn about records of objects and about changes to the tables' structure, and the bucket insert is the one SQL write a Supabase page shows; no page read reconciles the two in words.
- The database migrations guide does not mention storage buckets, seeding buckets, or the role migrations run as; its only storage example is "RLS policies on `storage.objects`".
- Buckets: "Buckets are private by default." (buckets fundamentals page). "Upload restrictions like max file size and allowed content types are also defined at the bucket level." (same page).

## The columns of storage.buckets (fact, from the open-source migrations)

The schema guide lists the table's content as "its `id` and `name`, whether the bucket is `public`," and "constraints such as `file_size_limit` and `allowed_mime_types`". The column definitions, migration by migration:

- `id`: `"id" text not NULL,` and `PRIMARY KEY ("id")` (0002).
- `name`: `"name" text NOT NULL,` and `CREATE UNIQUE INDEX IF NOT EXISTS "bname" ON "storage"."buckets" USING BTREE ("name");` (0002).
- `owner`: `"owner" uuid,` with no default (0002); later "Field is deprecated, use owner_id instead" (0018).
- `created_at`, `updated_at`: `timestamptz DEFAULT now(),` (0002).
- `public`: `ADD COLUMN if not exists "public" boolean default false;` (0008).
- `avif_autodetection`: `bool default false` (0012).
- `file_size_limit`: added as `max_file_size_kb int default null` (0013), then `RENAME COLUMN max_file_size_kb TO file_size_limit;` and `ALTER COLUMN file_size_limit TYPE bigint;` (0014).
- `allowed_mime_types`: `add column if not exists allowed_mime_types text[] default null;` (0013).
- `owner_id`: `add column if not exists owner_id text default null;` (0018).
- `type`: `ADD COLUMN IF NOT EXISTS type storage.BucketType NOT NULL default 'STANDARD';` (0038).
- `versioning_status`: `ADD COLUMN IF NOT EXISTS versioning_status text NOT NULL DEFAULT 'DISABLED';` (0062).
- `lifecycle_configuration` (`jsonb`) and `lifecycle_configuration_generation` (`uuid`): nullable, no default (0068).

- Required in an insert: `id` and `name` (NOT NULL, no default). Each other column in the files read has a default or is nullable. The directory listing read shows 81 files in `migrations/tenant` (counted from the GitHub tree page, with a "View all files" link, so possibly more); only the sixteen in `source:` were read. 0007 runs `ALTER TABLE storage.buckets ENABLE ROW LEVEL SECURITY;`.
- Unit of `file_size_limit`: bytes, by the supabase-js JSDoc of `createBucket`: "specifies the max file size in bytes that can be uploaded to this bucket." "The default value is null, which doesn't set a per bucket file size limit." "The global file size limit takes precedence over this value." The file-limits page states no unit for the bucket limit; it says a bucket limit "can't be higher than this global limit", and its plan table reads Free 50 MB, Pro 500 GB, Team 500 GB, Enterprise Custom.
- `allowed_mime_types`: "Each mime type specified can be a wildcard, e.g. image/*, or a specific mime type, e.g. image/png." (same JSDoc).
- How the Storage server inserts a bucket (`src/storage/database/pg.ts`): `INSERT INTO storage.buckets (${insert.columns})` with `id`, `name`, `owner`, `owner_id`, `public`, `allowed_mime_types` and `file_size_limit`, and `type` and `versioning_status` only once those migrations exist; it has no `ON CONFLICT` and turns a duplicate into `BucketAlreadyExists`. The HTTP route defaults `public: isPublic ?? false,` (`createBucket.ts`).
- Not stated on the pages read: that `id` and `name` must be equal. Every sample read uses the same value for both.

## Triggers on storage.buckets that an insert meets (fact, from the migrations)

- `enforce_bucket_name_length_trigger`: "before insert or update of name on storage.buckets"; it raises when "length(new.name) > 100" (0037).
- `protect_bucket_control_insert`: BEFORE INSERT, FOR EACH ROW, runs `storage.protect_bucket_control_columns` with the service role name, `COALESCE(current_setting('storage.service_role', true), 'service_role')`. On insert it acts only when `NEW.lifecycle_configuration IS NOT NULL` (or the generation column is set): a caller that is not a member of that role gets "only members of the configured storage service role may insert lifecycle policy state" (0068).
- The other bucket triggers read fire on `UPDATE OF lifecycle_configuration, lifecycle_configuration_generation` (0068, 0075), `UPDATE OF versioning_status` (0074), or `BEFORE DELETE` ("Direct deletion from storage tables is not allowed. Use the Storage API instead.", 0055). In the files read, the only triggers on an insert are the two above (our reading of the sixteen migration files listed in `source:`; later files were not read).

## Which roles may insert on a hosted project (fact, unless labelled)

- `postgres`: "The default Postgres role. This has admin privileges." Queries in the Dashboard "execute as `postgres`." (roles page). "On Supabase the owner is `postgres`, which has `bypassrls`." (row level security page, on security definer functions). "The `postgres` role isn't a superuser, and it can't become the owner of these objects or a member of the owning roles." and "The `postgres` role can create, change, and drop policies on these tables." (troubleshooting page).
- Grant to `postgres`: 0049 runs, "if exists (select from pg_roles where rolname = 'postgres')", `grant all on storage.buckets, storage.objects to postgres with grant option;`. 0046 also grants all on both tables "with grant option" to the configured super user, whose default there is `postgres`; in 0002 the same setting defaults to `'supabase_storage_admin'`. The value a hosted project sets is not stated on the pages read.
- Owner: "all entities under the `storage` schema are owned by `supabase_storage_admin`" (permissions page); the roles page: `supabase_storage_admin` is "Used by the Storage middleware to connect to the database and run migration. Access is scoped to the `storage` schema."
- `anon` and `authenticated` "have `select`, `insert`, `update`, and `delete` on `storage.objects` and `storage.buckets`", and "`service_role` has all privileges on these tables." (troubleshooting page). 0046 grants all on both tables to `service_role`, `authenticated` and `anon`. RLS is on for `storage.buckets` (0007), and "Create a bucket" needs `INSERT` on `storage.buckets` (access control page), so `anon` and `authenticated` pass only with a policy (our reading).
- Our reading, not stated in words: `postgres` holds `INSERT` on `storage.buckets` (0049 grant) and is not stopped by RLS (`bypassrls`), so a session as `postgres` can run the insert; this matches the creating-buckets SQL sample, which run in the Dashboard would run as `postgres` (roles page).
- The repo's migration connection: `migrate.ts` reads `requireEnv("MIGRATION_DATABASE_URL")` and says "Applies every migration as the owner role. Never run with the app's `DATABASE_URL`."; `migrate.yml` says "Runs as the owner role from the MIGRATION_DATABASE_URL secret". Neither file names the Postgres role inside that connection string. **Not stated** in the files read: that it is `postgres`.

## The insert for the logo bucket (derived, not shown)

No Supabase page shows a SQL insert with `file_size_limit` and `allowed_mime_types`; the form below is derived from the column table above, and it is the statement in `docs/specs/ORV-339/tech.md` section 2.5:

```sql
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('logo-drafts', 'logo-drafts', false, 4194304, ARRAY['image/png', 'image/jpeg', 'image/webp'])
ON CONFLICT (id) DO UPDATE
  SET public = false, file_size_limit = 4194304,
      allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/webp'];
```

- 4194304 bytes is 4 x 1024 x 1024, 4 MiB (own arithmetic), under the Free plan's 50 MB global limit (file-limits page).
- Running it twice (derived from the PostgreSQL pages and the migrations): `ON CONFLICT` picks "unique indexes that ... contain exactly the `conflict_target`-specified columns" as arbiters, and `id` is the primary key, so a second run takes the update path; "`ON CONFLICT DO UPDATE` guarantees an atomic `INSERT` or `UPDATE` outcome" (sql-insert page). A column trigger fires "when any of its columns are listed as targets in the `UPDATE` command's `SET` list" (sql-createtrigger page); the `SET` list holds `public`, `file_size_limit` and `allowed_mime_types` only, so the `UPDATE OF` triggers on `name`, `versioning_status` and the lifecycle columns do not fire. The BEFORE INSERT triggers pass: the name has 11 characters, and the lifecycle columns stay NULL. So the statement is safe to run twice by our reading, with two effects to know: a second run resets those three columns to the migration's values if someone changed them in the dashboard, and a bucket that already has the name `logo-drafts` under another `id` would hit the unique index `bname`, which is not the arbiter (the sql-insert page does not say in words that a conflict on another unique index raises an error).
- Other forms seen, as options only: `ON CONFLICT (id) DO NOTHING` (PostgreSQL syntax, sql-insert page) leaves an existing bucket's settings untouched; no Supabase page read shows either form.

### Claims that did not re-check

- That G2 ruled R1 runs before the second slice (ORV-339 comment 11114). From the envelope; the Jira comment was not read in this task. Searched: no first-party Supabase page in `source:` could hold it; `docs/specs/ORV-339/tech.md` section 2.5, read here, names R1 as the gate for the migration and the dashboard step as the fallback.

## Why it matters for ORIVILO

The logo story's tech notes plan a guarded migration that inserts the private bucket `logo-drafts` and wait on this entry. By the pages read, the insert is a documented way to create a bucket, the five columns exist with the types the statement needs, the statement is repeatable by our reading, and `postgres` on a hosted project can insert by our reading of a grant and its `bypassrls`; the schema guide's read-only advice and the unnamed role behind `MIGRATION_DATABASE_URL` stay open. Whether to keep the migration or use the owner's dashboard step is for the architect and the owner.
