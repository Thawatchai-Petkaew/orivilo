# ADR 0023: A competitor lineup can be saved again; the newest lineup row is the one read

- Status: proposed, on spec ORV-321 v1.0 (slice 3 of ORV-314). It becomes accepted when the ORV-321 PR that holds rows 37 to 46 is merged into `develop`; what confirms it has not run in the repo yet (see the Confirmation line). Decision 1 reads with ADR 0030 decision 6: the kind `own` can be saved again.
- Date: 2026-12-02
- Decided by: the owner decided that a person can change the competitors' colours they gave, while a brand personality, an owner's colour and every other node's answer stay given once (ORV-314 comment 10925; G1 for the addition passes under the owner's words there). The storage shape is the `ds-architect` role's choice in task `ORV-321-tech`, written in `docs/specs/ORV-321/tech.md` section 3, under the owner's POC delegation (ADR 0012 decision 4).
- Builds on: ADR 0002 (server-only data access through the central helper), ADR 0015 decisions 9 and 10 (classification tags; 404, not 403). None is superseded.
- Supersedes: no ADR. It narrows one decided contract that is not an ADR: decision D5 of `docs/specs/ORV-291/tech.md` ("Given stays given, one skip per node", the UNIQUE (`project_id`, `node`, `kind`) of `business_foundation_entry`), for the one pair (`competitive-frame`, `lineup`). D5 stands as written for every other pair, the new (`color`, `own`) included. The ORV-291 tech notes are corrected by a bookkeeping task, never rewritten in place by this ADR.

## Context

`business_foundation_entry` holds what a person did on the brand foundation nodes: one row per act, insert only, keyed to the project. The app role `orivilo_app` holds SELECT and INSERT on it and nothing else (migration `0016_foundation_entry_access.sql`), with row security on the workspace. D5 added UNIQUE (`project_id`, `node`, `kind`), so each kind is given at most once per project, and `entryAllowed` refuses a second one before the database does. `readFoundation` reads the newest 24 rows of a project, a guard the unique key kept far above the real count.

The staging walk of ORV-320 found that after the first save of the competitors' colours the Colour view offers no way to correct them, while the thin-lineup line asks a person with a short lineup for more (ORV-320 comment 10924). The owner then asked that the lineup can be changed and that every colour result follows the changed list (ORV-314 comment 10925, rule `lineup-change-1`). Under D5 a second lineup row fails with 23505.

The repo already holds one table where a kind repeats and the newest row is read: `business_positioning_choice`, whose partial unique index `business_positioning_choice_one_agreed` (migration `0012_positioning_choice.sql`) holds one agreement per intake and lets skips repeat, read by `readChoice` newest first.

## Decision

### 1. The unique key becomes a partial unique index that leaves the lineup out

- The constraint `business_foundation_entry_one_per_kind` UNIQUE (`project_id`, `node`, `kind`) is replaced by a unique index of the same name on the same columns with `WHERE kind <> 'lineup'`.
- The pair check ties the kind `lineup` to the node `competitive-frame` alone, so the predicate names the kind only. Every other pair, the new (`color`, `own`) included, stays one row per project in the database, whatever the door does.
- A lineup saved again is a new row. No row is updated or deleted. The app role keeps SELECT and INSERT only, and no grant, policy or revoke changes.

### 2. Every read returns the newest row of each pair

- `readFoundation` returns, per (`node`, `kind`), the newest row of the project by `created_at` desc, then `id` desc, and lists those rows newest first with the limit of 24 as before. With ten pairs a project yields at most ten rows, whatever number of lineup rows it holds, so the limit stays a guard and no answer of another node can be pushed out of the read by saved lineups.
- Earlier lineup rows stay in the table. No read of the app returns them, so no view, audit, palette, guidebook or rule reads them. They go with their project by the existing cascade.
- `created_at` stays `clock_timestamp()` after the project row lock (D6 of the ORV-291 tech notes), so the later save carries the later time.

### 3. The door allows a lineup in every state and writes nothing for an unchanged one

- `entryAllowed` allows (`competitive-frame`, `lineup`) whatever the node holds. Each other kind keeps its "Allowed when".
- A lineup equal to the newest stored one, entry by entry in order with names and colours as `checkEntry` gives them, is answered as saved and inserts no row (main session, ORV-314 comment 10925 point 2). The view makes no call for it at all; the door's skip keeps a direct call from adding a row that changes nothing.

## Consequences

- A project can hold many lineup rows. Their number is bounded by the `write` limit (60 per 10 minutes per person) and the ORV-268 approved list, not by the table; each row holds at most 20 entries of a name up to 60 characters and a colour of 7. The read is bounded per pair (decision 2). A cap on the rows held, or pruning older lineups, is not decided here; a later story that needs it adds it with its own migration.
- A name a person removed from the lineup stays in an earlier row of the database, never shown. `lineupChange.note` says the earlier list is no longer used, which stays true; no copy says it is deleted.
- `newestByNode` in the engine can meet two lineup rows only from a caller that is not the service; it keeps the later `createdAt`, then the larger `id`. The service hands it one row per pair.
- The way back to one lineup per project is a later migration that first removes the older lineup rows of each project, then restores the full unique key. Nothing in this ADR makes that impossible; it is a data step, never a constraint change alone.
- The ORV-291 and ORV-298 spec and tech lines that say a lineup is given once, or that the unique key bounds a project to one row per pair, are corrected by one bookkeeping task before the merge (ORV-314 comment 10925 point 3). Their sentences on append-only rows, SELECT and INSERT only, and "the newest entry of a node wins" stay true as written.

## Alternatives considered

- **Update the one lineup row in place** (or delete it and insert again). It needs UPDATE or DELETE for `orivilo_app` on a tenant table, a second row security policy for the write, and a change to the access migration and the access tests that pin SELECT and INSERT only. It loses the history the append-only table keeps. Not chosen: the partial index keeps the app role's grants as they are.
- **Drop the unique key altogether** (ORV-291 tech notes section 11, row 9 (b)). Every kind could then repeat in the database, and only the door would hold "given once" for the personality, the name, the owner's colour and the rest. Not chosen: the owner kept those given once, and D5's reason (two tabs and a direct call fail in the database too) still holds for them.
- **A table of its own for lineup revisions.** A second tenant table with its access migration, classification tags, `TENANT_TABLES` entry and a second read in `businessService.open`, for one kind. Not chosen: the foundation table already holds the entry, its checks and its read.
- **A revision number column with UNIQUE (`project_id`, `node`, `kind`, `revision`).** A new column, a number the door must compute under the lock, and a check on its range, for an order `created_at` after the lock already gives. Not chosen.
- **Keep the read at the newest 24 rows.** Twenty-four saved lineups would push the personality and every other answer out of the read, and the view would show them as never given. Not chosen.

## Confirmation

Confirmation: not confirmed in the repo yet; follow-up: the ORV-321 PR that holds rows 37 to 46. `docs/specs/ORV-321/tech.md` section 10 names the tests. In `packages/db/src/access.test.ts`, the block "business_foundation_entry" takes a second and a third lineup row for one project and refuses a second row of every other pair with 23505, (`color`, `own`) included, and still finds SELECT and INSERT as the app role's only grants. In `packages/auth/src/foundation.integration.test.ts`, "the newest lineup is the one read" fails when `readFoundation` returns an earlier lineup or more than one row per pair, or when 25 saved lineups push another node's entry out of the read; "a changed lineup stays in its workspace" fails when a member of another workspace changes or reads it. In `apps/web/app/business/foundation-actions.test.ts`, "a lineup change counts against the write limit" fails when a change skips the limit.
