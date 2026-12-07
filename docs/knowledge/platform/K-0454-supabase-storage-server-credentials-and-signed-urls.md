---
id: K-0454
topic: platform
claim: Supabase's docs give a server three routes into Storage, a secret key (or the legacy service_role key) that runs as service_role with full access to the project's data and bypasses every RLS policy, S3 access keys with full access to all S3 operations across all buckets that bypass RLS, and a JWT signed for a custom Postgres role that Storage checks against RLS policies on storage.objects; no page read names a credential stated to reach Storage only and never the tables, and a Supabase signed URL is the client's base URL plus /storage/v1/object/sign/..., with expiresIn in seconds and no documented maximum (the open-source server's code sets a minimum of 1).
source: "https://supabase.com/docs/guides/api/api-keys; https://supabase.com/docs/guides/storage/security/access-control; https://supabase.com/docs/guides/storage/s3/authentication; https://supabase.com/docs/guides/storage/s3/compatibility; https://supabase.com/docs/guides/storage/serving/downloads; https://supabase.com/docs/guides/storage/security/signing-keys.md; https://supabase.com/docs/reference/javascript/storage-from-createsignedurl; https://supabase.com/docs/reference/javascript/file-buckets-createsignedurl; https://supabase.com/docs/guides/database/postgres/roles; https://supabase.com/docs/guides/storage/schema/custom-roles; https://supabase.com/docs/guides/auth/jwts; https://supabase.com/docs/guides/auth/signing-keys; https://github.com/supabase/storage (branch master: src/http/routes/object/getSignedURL.ts, src/internal/auth/jwt.ts, src/storage/protocols/s3/signature-v4.ts); https://github.com/supabase/supabase-js (branch master: packages/core/storage-js/src/packages/StorageFileApi.ts, packages/core/supabase-js/src/SupabaseClient.ts, packages/core/supabase-js/src/lib/fetch.ts); docs/specs/ORV-339/spec.md; .claude/rules/security.md"
retrieved: 2026-12-07
confidence: 0.75
applies_to: [ORV-339, ADR-0001, ADR-0018]
license: own-words
---

## Evidence

All pages were read on 2026-12-07 through a fetch tool that returns page text to a reading model, treated as untrusted data; the quotes below are the short excerpts it returned. The twelve docs pages and the two repos are all Supabase's own, so they count as one publisher (cap 0.8). The entry sits at 0.75 because the point the logo story needs most, a credential that reaches Storage and is stated never to reach the database tables, is stated by no page read; that point is recorded as not stated, and each reading of ours is labelled. The docs pages show no reuse licence on the text read, so the rest is in our words. Code facts come from the `master` branch of the two repos on the retrieval date; no page read says the hosted Storage service runs that same code.

From the API keys page:

> A secret key bypasses every Row Level Security policy you have.

From the S3 authentication page:

> S3 access keys provide full access to all S3 operations across all buckets and bypass RLS policies.

From the Storage access control page:

> Service keys entirely bypass RLS policies, granting you unrestricted access to all Storage APIs.

## How Storage checks access (fact)

- "Supabase Storage works with Postgres Row Level Security (RLS)." "You selectively allow certain operations by creating RLS policies on the `storage.objects` table." (access control page). Storage's object records are therefore rows of a Postgres table, `storage.objects`.
- "Policies on `storage.objects` control every file operation: upload, download, list, move, copy, update, delete," and "creating signed URLs." "File operations don't need any policy on `storage.buckets`." (access control page).
- Storage skips the policy check for "a download through the public URL of a public bucket" and for "a download or upload through a signed URL, because Storage checked the policies when it created the URL." (access control page).
- Permissions per method, from the JSDoc in `StorageFileApi.ts` (supabase-js): `upload` needs on `objects` "only `insert` when you are uploading new files" (and `select`, `insert`, `update` to upsert); `createSignedUrl` needs `select` on `objects`; `createSignedUploadUrl` needs `insert`; none of the three needs a `buckets` permission. The two docs reference pages for `createSignedUrl` read here did not return these permission notes.

## The credentials (fact, unless labelled)

### 1. Secret key (`sb_secret_...`) and the legacy `service_role` key

- "Secret keys authorize access to your project's data through the built-in `service_role` Postgres role." "By design, this role has full access to your project's data." (API keys page).
- "Policies never apply to a secret key, because `service_role` has the `BYPASSRLS` attribute." (API keys page). The roles page: `service_role` is "For elevated access. This role is used by the API (PostgREST) to bypass Row Level Security."
- The key table lists `service_role` as "Legacy version of secret keys." "Supabase is deprecating the `anon` and `service_role` keys in early 2027." (API keys page; a company-stated plan).
- "A secret key doesn't work in a browser. Supabase matches on the `User-Agent` header and returns HTTP 401 Unauthorized." The page advises "a separate secret key for each backend component", and "If one component leaks its key, you only rotate that one." (API keys page).
- Scope: the API keys page does not say a secret key can be limited to one service or one bucket; its only scoping advice is one key per backend component.
- Storage: the access control page names the "`service key`" in the `Authorization` header for "trusted clients, such as your own servers". The API keys page does not mention Storage. **Not stated** on the pages read: that a new-format `sb_secret_` key is accepted by the Storage endpoints. supabase-js sends new-format keys only in the `apikey` header, never as a Bearer token (`lib/fetch.ts`, comment on `isNewApiKey`).
- Reach: "full access to your project's data" through `service_role`, which bypasses RLS (API keys page); that this takes in the database tables as well as Storage is our reading of "data", backed by the page's own example that the Data API root "accepts only secret keys". By the access control page, the service key reaches "all Storage APIs", so it can upload and create a signed URL.

### 2. S3 access keys

- "S3 access keys provide full access to all S3 operations across all buckets and bypass RLS policies." "These are meant to be used only on the server." (S3 authentication page). Created as "generated S3 access keys from your project settings" (same page).
- Endpoint in the page's sample: `endpoint: 'https://project_ref.storage.supabase.co/storage/v1/s3'`, `forcePathStyle: true`, `region: 'project_region'` (S3 authentication page).
- "Storage supports presigning a URL using query parameters." "Supabase Storage expects requests to be made using AWS Signature Version 4". "To enable this feature, enable the S3 connection via S3 protocol in the Settings page for Supabase Storage." `PutObject` and `GetObject` are marked supported (S3 compatibility page).
- A second S3 route, the session token, uses a user JWT: "All S3 operations performed with the Session Token are scoped to the authenticated user." and "RLS policies on the Storage Schema are respected." (S3 authentication page). It needs a user's JWT, not a server credential.
- **Not stated:** that S3 access keys cannot reach database tables, or that they can be limited to one bucket. Our reading: the S3 protocol the page describes has object and bucket operations only, so the keys reach Storage (every bucket) and nothing in the pages read gives them a table route; no page says so in words.
- They do not call Supabase's `/object/sign` route (that is the Storage REST API, not the S3 endpoint); the URL they can sign is an S3 presigned URL on the S3 endpoint (our reading of the two S3 pages).

### 3. A JWT signed for a custom Postgres role

- The Storage custom roles page creates `manager` "to provide full read access to a specific bucket": `create role manager;`, then "Important to grant the role to the authenticator and anon role" with `grant manager to authenticator;` and `grant anon to manager;`, then a `select` policy on `storage.objects` `to manager` `using (bucket_id = 'teams')`. The token is made with `jwt.sign({ role: 'manager', sub: USER_ID }, JWT_SECRET, ...)`, `expiresIn: '1h'`, and the page warns "Signing a new JWT requires your `JWT_SECRET`." and "Never expose it in frontend code, and do not check it into version control."
- The signing keys page: when you mint your own JWT, "`role` must be set to an existing Postgres role in your database", and it names `anon`, `authenticated` and `service_role` as examples. The legacy JWT secret is "**No longer recommended.** Available for backward compatibility."; minting with the asymmetric key needs an imported private key ("to import a private key or shared secret you already have").
- RLS: the roles page names `service_role` and `supabase_etl_admin` as roles that bypass RLS; a role created with plain `create role` is not among them. The custom roles page says Storage "uses the same role-based access control system as any other Supabase service using RLS".
- Reach, our reading (not stated in words): the role is granted to `authenticator`, which the roles page says is "used to validate a JWT and then" "change into" another role for PostgREST, so the same JWT would also be accepted by the Data API; and `grant anon to manager` gives it whatever `anon` holds. Whoever holds the signing secret or key can mint a JWT for any existing role, `service_role` included, by the signing keys page's sentence above.
- Upload and sign: with an `insert` and a `select` policy on `storage.objects` for one bucket, the role meets the `upload` and `createSignedUrl` permissions listed above, and RLS on `storage.objects` applies to it. **Not stated:** that Storage accepts a custom-role JWT minted with an imported asymmetric key (the page's sample uses the legacy `JWT_SECRET`).

### 4. Roles not offered for the app

- `supabase_storage_admin`: "Used by the Storage middleware to connect to the database and run migration. Access is scoped to the `storage` schema." The roles page adds "Generally you wouldn't use these roles for your own application". No page read offers it, or a key for it, to a project's own server.

## The logo story's case, compared (facts side by side, not a decision)

The case: a server uploads one image to the private bucket `logo-drafts` and later, after its own authorization check, mints a signed URL for it (`docs/specs/ORV-339/spec.md`, `logo-store-1`). `.claude/rules/security.md` rule 4: "The database role used by the app cannot bypass row security or alter schema."

| Credential                   | Upload                       | Supabase signed URL          | Reaches beyond the one bucket                     | RLS on `storage.objects` |
| ---------------------------- | ---------------------------- | ---------------------------- | ------------------------------------------------- | ------------------------ |
| Secret key or `service_role` | Yes                          | Yes                          | The project's data, tables included               | Bypassed (`BYPASSRLS`)   |
| S3 access keys               | Yes (`PutObject`)            | No; S3 presigned URL instead | Every bucket; tables not stated                   | Bypassed                 |
| Custom-role JWT              | Yes, with an `insert` policy | Yes, with a `select` policy  | Its own and `anon` grants; Data API (our reading) | Applied                  |

- The custom-role row's signing secret or key can mint a JWT for any existing role, `service_role` included (signing keys page, section 3 above).
- No credential on the pages read is stated to reach Storage only and never the database tables. The two that bypass RLS cover every bucket; the one that obeys RLS can be narrowed to one bucket by policy, but its key is held as a JWT signing secret that can mint any role.
- Which is narrowest is not stated by any page; the table is the comparison, and the choice is the architect's (the spec names `tech.md`).

## Signed URL host (fact and our reading)

- supabase-js sets `this.storageUrl = new URL('storage/v1', baseUrl)` (`SupabaseClient.ts`), posts to `object/sign/<path>`, and returns ``encodeURI(`${this.url}${data.signedURL}...`)`` (`StorageFileApi.ts`). The server's route is `POST /sign/:bucketName/*` with the example `signedURL` `/object/sign/avatars/folder/cat.png?token=...` (`getSignedURL.ts`). So a signed URL is `<base URL given to createClient>/storage/v1/object/sign/<bucket>/<key>?token=...` (our reading of the two files).
- The downloads page gives the hosted forms `https://[project_id].supabase.co/storage/v1/object/public/[bucket]/[asset-name]` and `.../object/authenticated/...`, so with the project URL as base the host is `https://<project_ref>.supabase.co` (our reading). The S3 page names a second host, `https://project-id.storage.supabase.co`, "For optimal performance when uploading large files"; an S3 presigned URL is on that host when the client's endpoint is (our reading of its sample).
- **Not stated:** a signed URL format on the downloads page, or how a custom domain changes the host.

## Signed URL expiry (fact)

- `expiresIn`: "The number of seconds until the signed URL expires. For example, `60` for a URL which is valid for one minute." Required. Neither reference page states a minimum or maximum, and the downloads and signing keys pages state none.
- Open-source server (`getSignedURL.ts`): `expiresIn` is `type: 'integer'`, `finite: true`, `minimum: 1`, checked by `assertValidNumericJWTExpiration`. In `jwt.ts` the upper limit is `MAX_ABSOLUTE_JWT_EXPIRATION_SECONDS = Math.floor(Number.MAX_SAFE_INTEGER / 1000)` less the current time in seconds, so in practice no upper limit (our reading).
- S3 presigned URLs (`signature-v4.ts`): `MAX_PRESIGNED_EXPIRY_SECONDS = 604800`; `X-Amz-Expires` must match `^[1-9]\d{0,5}$`, so 1 to 604800 seconds.
- Revocation: "You can't revoke individual signed URLs." (downloads page). "Storage signs URLs with a dedicated internal key, separate from your project's Auth JWT signing key." Revoking that key makes existing signed URLs "return an `InvalidJWT` error", but "previously accessed signed URLs can still be served from the CDN cache." (signing keys page for Storage).

### Claims that did not re-check

- That G1 ruled a Storage-only credential as the default, to be confirmed in the tech notes (ORV-339 comment 11110). From the envelope; the Jira comment was not read in this task. Searched: none of the first-party pages in `source:` could hold it; the spec line read (`logo-store-1`) says the architect "confirms in `tech.md` that Supabase offers one".

## Why it matters for ORIVILO

`logo-store-1` asks for a credential that reaches Storage only, never the database tables, and security rule 4 forbids an app database role that bypasses row security. By the pages read, the secret key bypasses RLS and reaches the tables, S3 access keys bypass RLS across every bucket, and a custom-role JWT obeys RLS but rests on a signing secret that can mint any role; none is stated to be Storage-only. The spec's 300-second expiry is inside the bounds the server code shows (1 second and up), and the `img-src` origin is the host of the base URL the server passes to the client; which credential to use, or whether the spec's wording changes, is for the architect and the owner.
