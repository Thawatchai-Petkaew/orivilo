---
issue: ORV-340 (https://tpetkaew.atlassian.net/browse/ORV-340)
parent: ORV-339 (https://tpetkaew.atlassian.net/browse/ORV-339), docs/specs/ORV-339/spec.md v1.4
lane: L (the parent's lane; the risk flags this slice carries: auth and data access, three new workspace tables behind the authorization helper and a draft route that reads them; stored files, the first private Storage bucket with its S3 access keys; a new runtime dependency, `@aws-sdk/client-s3` in `apps/web`; a new rate limit, `LIMITS["logo-image"]`; the spend cap, whose check takes the round's estimate)
mode: POC mode short spec (`.claude/skills/ovl/SKILL.md`, section "POC mode"), a slice spec
version: 1.1
---

# ORV-340: the server and the data of the logo drafts, with nothing a person can reach yet (slice S2 of ORV-339)

## Acceptance criteria

Rows 11 to 18 and 31 below are copied from `docs/specs/ORV-339/spec.md` v1.4 with their numbers and every cell, unchanged, under the parent's table header, and the parent stays their source. Tests use fixtures, a fake network, a fake Storage and typed answers; none reaches a model or the internet (ADR 0009 point 8). A cell names a rule for its outcome; the rule is defined once, in the parent's "Rules and bounds" ("How to read the copied rows").

<!-- prettier-ignore -->
| # | Given | When | User sees | Data effect | Check |
| --- | --- | --- | --- | --- | --- |
| 11 | A signed-in member, project `DONE` saved, a key set, a fake network with four valid answers, a fake Storage | `drawLogoDrafts({ projectId })` is called | No UI | The call order of `logo-round-1` (W7, last case); one `consume` of `logo-image` before the first `fetch`; the spend check given 134,400; four objects stored under `<workspaceId>/<random id>`; one `logo_round` row (requested 4, returned 4, the estimate, the reported sum, the frame, model id, adapter version, `promptVersion`); four `logo_draft` rows; four `ai_usage` rows with the job `logo-image`; the answer lists the four draft ids | `logo-actions.test.ts` "a round, in order" |
| 12 | In turn: signed out; an email not on the approved list; an unknown id; another workspace's project; a waiting frame; no key; the limit used up; the limiter store down; the month's total at the cap; a total of 4,865,601 (W2); the spend store down | `drawLogoDrafts` is called | No UI | In that order: `signed-out`; `forbidden`; the one 404 body twice; `invalid-input`; `ai-not-configured`; `ai-rate-limited` with 429, `Retry-After` and `RATE_LIMITED`; `unavailable`; `ai-spend-cap` twice; `unavailable`. No `fetch`, no object and no row in any case; one `logo-image` unit consumed in the last three cases only (`logo-round-1`) | `logo-actions.test.ts` "round stopped", one case each, with a call-order spy |
| 13 | A fake network answering two valid and two HTTP 500; then four HTTP 500; then four valid with the third Storage write failing | `drawLogoDrafts` is called each time | No UI | Rounds stored with returned 2, 0 and 3; drafts 2, 0 and 3; one unit consumed each time; four `ai_usage` rows each time, null cost for a failed request; answers `partial` (2 of 4), `failed`, `partial` (3 of 4); no object without its draft row | `logo-actions.test.ts` "a round that comes back short" |
| 14 | A draft stored in workspace W | `GET /api/logo-drafts/<draft id>` is requested by a member of W; by a member of another workspace; with an unknown id; signed out; by a member of W for a stored draft whose bytes are a PNG signature followed by HTML | No UI | 200 with the stored bytes, `Content-Type` the stored media type, `X-Content-Type-Options: nosniff` and `Cache-Control: private, max-age=300` (`logo-store-1`); the one 404 body twice; 401 `UNAUTHENTICATED`; no key, URL or bytes in a log line; the draft of a PNG signature followed by HTML served with `Content-Type: image/png` and `X-Content-Type-Options: nosniff`, never `text/html`; each 200 of the route carries `Content-Security-Policy: default-src 'none'; sandbox` | `business.integration.test.ts` "logo drafts stay private"; `route.test.ts` "the draft route"; `route.test.ts` "a PNG that holds HTML" |
| 15 | Round R1 of project P with four drafts | `pickLogoDraft` on R1 draft 2; then a second round R2; then a pick of R2 draft 1; then a pick of a draft of another project; then of an unknown id | No UI | A pick row for R1 draft 2 with one `write` unit (`logo-pick-1`); R2 stored and the pick unchanged; a second pick row, the newest is the pick; the one 404 body twice and no row; no model call on any pick | `logo-actions.test.ts` "pick, draw again, pick" |
| 16 | `LIMITS` on the head; a person with five rounds today; a person with two rounds this hour | `limits.test.ts` runs; a sixth round; a third round | No UI | `logo-image` holds the windows of `logo-limit-1`, and `assertNested` passes; both rounds refused with `Retry-After`, no `fetch`, not counted | `limits.test.ts`; `logo-actions.test.ts` "the limit counts rounds" |
| 17 | Project P with round R1 drawn while colour was open; then its lineup saved, so colour is decided | A new round is drawn | No UI | R1's frame unchanged with `madeWithout` `["color"]`; R2's frame holds the signature family and `madeWithout` `[]`, and its prompts hold no one-colour sentence; R2 takes a new unit | `logo-actions.test.ts` "a round after colour" |
| 18 | The migration applied; a log spy; the S2 head | Typecheck, the integration tests and a scan of `apps/web` run | No UI | `logo_round`, `logo_draft` and `logo_pick` as `logo-record-1`, each column tagged; row security by workspace; one log line per action with its outcome word and nothing `logo-record-1` keeps out of logs; `grep -rln "logo-actions" apps/web --include=*.tsx` finds no file (`logo-exposure-1`) | `pnpm typecheck`; `business.integration.test.ts` "logo tables"; `logo-actions.test.ts` "nothing in the logs" |
| 31 | A signed-in member, project `DONE` saved, a spy on `runLogoRound`; the files under `apps/web` at the S2 head other than `*.test.ts` and `*.test.tsx`; then, one at a time, a fixture text holding each form the Check names | `drawLogoDrafts` is called; the scan reads those files, then each fixture text | No UI | The prompts the spy receives deep-equal `logoPromptsOf(logoFrameOf(view))` of the saved view; no scanned file imports `requestImage` and none builds a prompt string outside the engine, so `drawLogoDrafts` reaches the model only through `runLogoRound` with `logoPromptsOf(logoFrameOf(view))` (`logo-round-1`); each fixture text is found (W8) | `logo-actions.test.ts` "the engine builds every prompt", green on the head and red on each form of this closed list: (a) `import { requestImage } from "@orivilo/intent-engine"`; (b) `import { requestImage as draw } from "@orivilo/intent-engine"`; (c) `const { requestImage } = await import("@orivilo/intent-engine")`; (d) `engine.requestImage(options, prompt)` after `import * as engine`; (e) a `runLogoRound(` call whose first argument does not start with `logoPromptsOf(`, such as `runLogoRound([{ variation: 0, prompt: "a logo" }], deps)`; (f) `logoPromptsOf(` with an object literal, such as `logoPromptsOf({ type: "wordmark", name })`; (g) the text `openrouter.ai/api/v1/images`. A form outside this list is not claimed |

### How to read the copied rows

- The rules the rows name are the parent's, each defined once under a heading of its own in the parent's "Rules and bounds": `logo-round-1` (rows 11, 12 and 31), `logo-store-1` (row 14), `logo-pick-1` (row 15), `logo-limit-1` (row 16), `logo-record-1` and `logo-exposure-1` (row 18). Row 17 rests on the parent's `logo-frame-1` and `logo-prompt-1`; the estimate of rows 11 and 12 is the parent's `logo-estimate-1`.
- W2, W7 and W8 are the parent's worked examples, not run (no shell in the spec tasks); this slice does not restate them. `DONE` is the fixture of `packages/intent-engine/src/business/guidebook.test.ts`, as the parent's "Acceptance criteria" says.
- The parent's row 30, the gate, holds for every slice, this one included; it stays in the parent and is not copied here.
- Row 31 renders nothing and is a test with a closed list of forms: a form outside the list is not claimed, and a new form is a change of the parent's row.

## Rows that render nothing

Every row of this slice is a server, storage or data row proven by tests; nothing in it is reachable by a person (parent `logo-exposure-1`).

- Rows: 11-18, 31

## Rows per PR

- PR 284: rows 11-18, 31

## Why

This is a slice. ORV-339 draws four AI logo drafts inside the frame the board decided and shows the picked one in the guidebook, in four PRs (parent spec, "Slices in build order"): S1, the image job in the engine; the evaluation run; S2, the server and the data; S3, the screens. S1 merged into `develop` as PR 282 (squash `7a4a90d`), and its G3 packet names the passes that ran (ORV-339 comment 11120). This card, ORV-340, is S2: parent rows 11 to 18 and row 31.

The parent holds rejecting verdicts from round 0 of S1, so this later work runs on a card of its own, ORV-340, with this slice spec, rather than on ORV-339, as the parent's "Slices in build order" sets for S2 (ORV-339 comments 11114 and 11115).

What it delivers: the actions that draw a round and pick a draft, the private storage of the images and the route that serves them to a member of the workspace only, the three tables with their tags and row security, the `logo-image` limit, the spend cap check with the round's estimate, the usage records and the log lines, and the test that keeps every prompt inside the engine. Nothing a person can reach: no page, component or route imports the actions until S3, which is raised only after ADR 0018 is accepted (parent `logo-exposure-1`). ADR 0018 becomes accepted only with the tests of S1 and of this slice's row 16 in `develop` and the evaluation run recorded (parent row 10).

Gates. G1 and G2 are the parent's, passed under the owner's POC delegation (ADR 0012 decision 4): the G1 rulings are ORV-339 comment 11110; the storage ruling after K-0454 is comment 11113; the G2 rulings, with the tech notes and the design, are comment 11114; the rulings on S1's report, the bucket of this slice by the guarded migration with the owner's dashboard step as the fallback (K-0455) among them, are comment 11115; the two requirements of S1's security review that become test rows of this slice, SEC-4 (row 31) and SEC-5 (row 14), are comment 11116.

Where the design is: the parent's tech notes, `docs/specs/ORV-339/tech.md`, section 2 (Storage: the credential, the one module, keys, the bucket and the owner's steps), section 3 (the read route and its headers), section 4 (the three tables, migrations and access), section 6 (the server: the draw and pick actions, the limit and the spend cap, time bounds, log lines), section 9 (threats, controls and tests) and section 10.2 (S2's write set and tests T11 to T23); and ADR 0018's addition of 2026-12-07, section 3 (how decision 6's storage is met).

This spec is not a guard on a tool call, so the guard frame does not apply. Row 31 is a test in the repo that keeps rule-following code inside the parent's `logo-round-1`; it is a guard rail, not a boundary.

### What is real

- **Real once built:** the draw and pick actions, the private bucket and its one Storage module, the draft route with its authorization check on every read, the three tables with row security, the `logo-image` limit, the spend cap check with the round's estimate, the usage records and the log lines. Server TypeScript and migrations with unit and integration tests.
- **Not reachable by a person:** no page, component or route in `apps/web` imports the actions (parent `logo-exposure-1`, row 18). The board and guidebook come in S3.
- **An estimate, labelled as one:** the round's estimate the spend cap takes rests on a token count per image that is an inference (parent "What is real and what is not", `logo-estimate-1`).
- **Not proven by this slice:** the quality of the drafts, Thai lettering and the live account settings; those are the evaluation run's (parent `logo-eval-1`, `logo-live-check-1`).
- **Simulated:** nothing in the product. Tests use a fake network with typed answers, a fake Storage and small synthetic images, and never call a model (ADR 0009 point 8). The staging storage probe (tech notes section 8.4) is one manual run after the owner's steps, recorded on the card.

## Modules

From the parent's tech notes section 10.2, the write set of S2: `packages/db` (`src/schema/logo.ts`, `schema/index.ts`, `classification.ts` and its test, the migrations `0024_logo.sql`, `0025_logo_access.sql` and `0026_logo_drafts_bucket.sql`, `migrations/meta/*`, `src/access.test.ts`); `packages/auth` (`src/logo.ts`, `business.ts`, `index.ts`, `rate-limit.ts`, `limits.test.ts`, `spend-cap.ts`, `spend-cap.test.ts`, `log.ts`, `log.test.ts`, `business.integration.test.ts`); `apps/web` (`app/business/logo-actions.ts` and `logo-actions.test.ts`, the board page's `maxDuration` only, `app/api/logo-drafts/[draftId]/route.ts` and `route.test.ts`, `server/logo-round.ts`, `server/logo-storage.ts` and its test, `package.json`, the env example file); `pnpm-lock.yaml`; `scripts/probe/logo-storage-probe.mjs`. Rows 14 and 31 add test cases to `route.test.ts` and `logo-actions.test.ts`, files already in that write set.

Reviews, from the parent's "Slices in build order" item 3: `security` (storage, the credential, the new limit, authorization, the spend cap change, the new dependency), reviewer, qa.

## Needs from the owner

- **Before the slice can work on staging:** the storage steps of the parent's tech notes section 2.6 for `orivilo-db-staging` and the Vercel project `orivilo-web`: the S3 connection on, one S3 access key pair for the app, the four `SUPABASE_S3_` variables set for Production and Preview, and the bucket `logo-drafts` in the dashboard only if the guarded migration cannot create it (K-0455). The tests of this slice do not wait for them.
- **Before the slice merges:** approval of the new wording of `.claude/rules/security.md` rules 5, 6 and 10 that the parent's tech notes section 11 item 10 proposes (the same-origin route beside signed URLs in rules 5 and 10; the `logo-image` limit and the spend cap with the round's estimate in rule 6).

## Out of scope

- S1, parent rows 1, 2 and 4 to 7: merged into `develop` as PR 282.
- The evaluation run, parent rows 8 to 10, with the live check and ADR 0018's two additions: a PR of its own on a slice card not created yet.
- S3, parent rows 19 to 29: the board node, the guidebook item, the copy keys, the stories and the wiring in `apps/web`, on a slice card not created yet.
- Changing ADR 0018's Status line, which waits for parent row 10.
- Any new row, rule, copy key or bound: the parent stays the source of all of them.
- Everything the parent's "Out of scope" lists.

## Depends on

- `docs/specs/ORV-339/spec.md` v1.4: rows 11 to 18 and 31, row 30 (the gate), "Slices in build order" item 3; the rules `logo-round-1`, `logo-store-1`, `logo-pick-1`, `logo-limit-1`, `logo-record-1`, `logo-exposure-1`, `logo-estimate-1`, `logo-frame-1`, `logo-prompt-1` and `logo-answer-1`; worked examples W2, W7 and W8; the impact list.
- `docs/specs/ORV-339/tech.md`, sections 2, 3, 4, 6, 9 and 10.2, and section 11 item 10 (the proposed wording of security rules 5, 6 and 10).
- [ADR 0018](../../adr/0018-image-generation-provider.md), the addition of 2026-12-07, section 3; K-0454 (`docs/knowledge/platform/K-0454-supabase-storage-server-credentials-and-signed-urls.md`) and K-0455 (`docs/knowledge/platform/K-0455-supabase-private-bucket-by-sql-migration.md`).
- PR 282 (S1) merged into `develop`: `logoFrameOf`, `logoPromptsOf`, `runLogoRound`, `estimateRound` and the answer checks this slice calls.
- [ORV-112](../ORV-112/spec.md) (the limit helper); [ORV-121](../ORV-121/spec.md) (usage records and the spend cap); [ORV-292](../ORV-292/spec.md) (the key-first order of an AI action).
- ORV-339 comments 11110 (G1), 11113 (the storage ruling), 11114 (G2), 11115 (the rulings on S1's report, the bucket route), 11116 (SEC-4 and SEC-5 as test rows of this slice) and 11120 (S1's G3 packet).
- ADR 0012 decision 4 (the owner's POC delegation of G1 and G2); ADR 0015 decisions 2, 4, 10 and 11.

## Changelog

- v1.0 (2026-12-07): first version, task ORV-340-spec. The slice spec of ORV-339 slice S2: rows 11 to 18 and 31 copied from the parent spec v1.4 with their numbers and every cell, under the parent's table header, first in the file; no requirement, row, rule or copy added, and no row renumbered; rows 11 to 18 and 31 under "Rows that render nothing", as in the parent. No "Rows per PR" section until a PR number exists. No Jira tool call and no shell in this role, so the gate comments, the card and the state of `develop` were taken from the envelope's facts. Review downstream: the S2 builder envelope, the owner's storage steps and his approval of security rules 5, 6 and 10, and the `security`, reviewer and qa envelopes of this slice's PR.
- v1.1 (2026-12-07): task ORV-340-spec-v1-1, PR 284 opened for this slice (ORV-340 comment 11121). New "Rows per PR" section right after "Rows that render nothing", with one line, `- PR 284: rows 11-18, 31`. No requirement changed: rows, cells, rules and the render-nothing line as in v1.0, and the acceptance table stays the first table of the file; the builders' deviations, accepted in that comment, change no row. The parent spec moves to v1.5 to name PR 284 for S2. Review downstream: the qa envelope of PR 284 and its G3 packet.
