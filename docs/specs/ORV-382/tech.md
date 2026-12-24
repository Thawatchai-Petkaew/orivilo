---
issue: ORV-382
spec: docs/specs/ORV-382/spec.md v1
adr: none new. ADR 0002 (one door to the data), ADR 0015 decisions 7, 9 and 10
version: 1
author: architect
date: 2026-12-25
---

# ORV-382 tech notes: saved places, notes, undo, and the board's third mode

Read on `feature/ORV-374-run-on-board` at `cc2dcc7` (it holds ORV-367, 368 and 373) and `feature/ORV-369-canvas-chat` at `042a584`. Neither is merged yet, so check every name against `develop` first.

## 0. Before the first task

The same four things hold for ORV-382, ORV-383 and ORV-372, whoever builds them:

- **Start from `develop` with round 1 in it:** ORV-365, 367, 362, 373, 368, 374 and the server side of ORV-369.
- **Ask operations for the migration number.** It comes after those of ORV-376 and ORV-370. The newest file read here is `0028_business_run.sql`.
- **In a cloud session the guards do not load.** Follow by hand what they enforce: `AGENTS.md`, `.claude/rules/*.md` for the files you touch, the `ovl` skill's POC mode, one deliverable for each task, and the whole gate on the pushed head.
- **A cloud session opens no PR** (agreed with operations on 2026-12-25). It builds, tests and pushes its own `claude/...` branch. Its report names every changed file, what ran with its real output, and what could not run there. The Mac then takes the branch over: one builder checks it against the spec, and the reviewer, `security`, qa and the gate run there, because hooks on the Mac write the records that `merge-check` reads.

## 1. Decisions in short

| #   | Point          | Choice                                                                                                                                                                                        |
| --- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B1  | Storage        | One table, `board_item`: a row for the place of each brand node, and a row for each note. ORV-383 adds pictures to it. A row is changed in place, because a place is not evidence (section 2) |
| B2  | Door           | A route handler, `POST /api/board`, that takes a list of changes. Not a server action, which would wait behind a running draft (section 3)                                                    |
| B3  | A change       | Says how things end (where it stands, what it says), never a step. The same list sent twice gives the same board                                                                              |
| B4  | Answer         | 200 with the changes that could not be applied, each with its reason. One full board or one removed note never loses the rest of a save                                                       |
| B5  | A removed note | Its text is emptied at once; its id is kept, so a slower tab cannot bring it back. Undo sends the whole note again from the page                                                              |
| B6  | Newcomers      | Every save carries, as `keep`, the place of each brand node the page knows no row for. A missing row therefore always means "joined later" (section 5)                                        |
| B7  | Numbers        | 500 letters a note and 50 notes a brand. A limit of its own, `board-save`: 300 per 10 minutes a person                                                                                        |
| B8  | Undo           | Lives in the page: 50 steps, each a list of changes and the list that takes them back (section 7)                                                                                             |
| B9  | Board          | A third variant, `arrange`: the look of `present`, plus moving, removing one's own things and, when the host allows it, connecting (section 8)                                                |
| B10 | Order          | PR 1: the server and the pure modules of the page. PR 2: the board, after ORV-379, 380 and 381                                                                                                |

## 2. Storage

`board_item`, workspace data in the form of `business_run_event` (keys, checks and grants in one migration, `0028`):

| Column                     | Form                                                                                        |
| -------------------------- | ------------------------------------------------------------------------------------------- |
| `workspace_id`             | To `organization`, cascade                                                                  |
| `project_id`               | With `workspace_id`, the pair key to `project(id, workspace_id)`, cascade                   |
| `id`                       | A brand node's id (`^[a-z][a-z-]{0,39}$`), or for a note a UUID v4 that the page makes      |
| `kind`                     | `node` or `note`                                                                            |
| `x`, `y`                   | Whole numbers from -20,000 to 20,000, in board pixels                                       |
| `text`                     | A note only: 0 to 1,500 characters. Null on a node                                          |
| `removed_at`               | A note only. A removed note has an empty text (a check, so no code path can keep the words) |
| `created_by`, `created_at` | As every table here                                                                         |
| `updated_at`               | Set by each change, `clock_timestamp()`                                                     |

- **Primary key `(project_id, id)`.** An id a page makes can only ever meet rows of its own project.
- **Grants:** SELECT, INSERT, UPDATE, DELETE to `orivilo_app`, row security with `workspace_rows`, everything revoked from the other roles. `direction` has the same four (`0003_directions_access.sql`). The other business tables stay insert-only: they are evidence of what a draft rested on, and a place is not.
- `TENANT_TABLES` gains the table, so `access.test.ts` walks it. Tags: `text` and `created_by` are `personal`, the rest `internal`.
- The database holds the form of a node's id and not the list, so a later node needs no migration. The list stands in the engine.

## 3. The door

`POST /api/board`, on the pattern of `apps/web/app/api/chat/route.ts`, in this order: session (none: the `signed-out` limit, 401), approved list, `sec-fetch-site` and `content-type: application/json`, body read with a bound of 64 KB, schema, the `board-save` limit, then `boardService.save` in the session's active workspace. `maxDuration = 15`, `cache-control: no-store`.

**Why not a server action.** Next.js sends server actions one at a time for each client (ORV-369 tech notes, section 2). A step of the run holds one for up to a minute, so a node dropped meanwhile would wait and be lost if the page closed. A `fetch` can also be sent with `keepalive` when the page is hidden.

**Input**, `boardSaveSchema` in the engine, strict: `{ projectId, changes }`, 1 to 40 changes, each id once in a list.

| `do`      | Fields                                                           | The row is there                          | The row is a removed note    | No row                          |
| --------- | ---------------------------------------------------------------- | ----------------------------------------- | ---------------------------- | ------------------------------- |
| `set`     | A brand node: `id`, `at`. A note: `id`, and `at`, `text` or both | Changes what is given, and nothing else   | Refused, `gone`              | A node: inserts. A note: `gone` |
| `keep`    | A brand node: `id`, `at`                                         | Nothing: a place another tab saved stands | Does not happen              | Inserts                         |
| `add`     | `id`, `at`, `text`                                               | Nothing: it is a repeat                   | Refused, `gone`              | Inserts, or `full`              |
| `remove`  | `id`                                                             | Empties the text and sets `removed_at`    | Nothing                      | Nothing                         |
| `restore` | `id`, `at`, `text`                                               | Sets both                                 | Back on the board, or `full` | Inserts, or `full`              |

- `at` is `{ x, y }`. A brand node's id is one of `BOARD_NODES`: `BUSINESS_NODES`, `FOUNDATION_NODES` and the nodes that rounds 3 and 4 add (mood board, brand words, in use, Brand Book). An unknown one is 422.
- `set` with only `at` leaves the text alone, so that one person's drag never writes over what another is typing. `keep` is not `set`, so that a page opened earlier never moves back a node that somebody else has moved since.
- Text: control characters other than a line break are refused; nothing is trimmed or rewritten.
- **One transaction:** lock the project row (`for update`, as `packages/auth/src/logo.ts`; unknown and foreign give the one `not-found`), apply the removals and then the rest, each id being in a list only once, so that a list which takes one thing away and adds another is never refused as `full`; count the notes on the board against 50, then delete the removed notes past the newest 100. That bound is ours alone, and undo does not depend on it.
- **Answer:** `{ refused: [{ id, why }] }`, `why` is `gone` or `full`.
- **Limit** `board-save`, 300 per 10 minutes a person, in `LIMITS`, `limits.test.ts` and rule 6 of `.claude/rules/security.md`. `write` (60) is too small for arranging by hand. A page starts at most one request every 2 seconds, which is that number.
- **Log:** `ROUTES` gains `api/board`. No id, place or text in any line.

## 4. What opening a project reads

`OpenedProject` gains `board: BoardItem[]`: the rows that are not removed, read in the same transaction and parsed again by `boardItemSchema`. A row that no longer parses, or a node id the engine does not know, is left out with one `warn` line (step `board`, outcome `stored-invalid`).

It travels to the page beside `BusinessView`, never inside it. `chatBoardOf` and every prompt read `BusinessView` only, so no model can see a note. A test holds it: a marker word in a note is in no chat board and no prompt.

## 5. Where a node stands

One pure function in `canvas-board/arrange.ts`, beside `rectOf` and `sizeOf`:

- No brand node has a row: the brand's own layout, as today.
- Otherwise a node with a row stands at it. A node without one is a newcomer: its own place in the layout, or, when that would cover something on the board, the nearest free place straight below, in grid steps, with one grid unit of air. Newcomers go one after another, in the layout's order.
- Opening writes nothing. The rule gives the same places every time, until the next save carries them as `keep`.

**Tidy up** is a `set` of every brand node to its place in the layout. Notes and pictures keep their places and lie on top. The button is off when every node already stands there.

`BUSINESS_POSITIONS` stays the one table of the layout. It lives in `packages/design-system/src/examples/`; the rounds before this card add the later nodes to it.

## 6. How the page saves

`apps/web/client/board-queue.ts`, pure decisions with the clock and `fetch` passed in:

- **When:** a move counts at the drop, writing after 1 second without a key or when the field loses focus, everything else at once. One request at a time, and at least 2 seconds between two starts.
- **Merging:** one waiting change for each id. A later `set` goes into the `add`, `restore` or `set` that waits, and replaces a `keep`. A `remove` replaces what waits, and cancels an `add` that was never sent.
- **Repeats:** each list carries a new `Idempotency-Key`, so `fetchWithRetry` may send it again. The server does not store the key: every change is safe to repeat (B3). This is the first keyed call of the app, so its test confirms the open point of ADR 0015 decision 7.
- **Failure:** the changes stay in the queue and on the board, and the status line says "ยังบันทึกไม่ได้ สิ่งที่คุณจัดไว้ยังอยู่ในหน้านี้" / "Not saved yet. What you arranged is still on this page." with "บันทึกอีกครั้ง" / "Save again". The next change, the button or the browser's `online` event tries again. After 429 the queue waits for `Retry-After`. A 422 is our own fault: the list is dropped and the board asks for a reload.
- **Leaving:** when `visibilitychange` says hidden, what waits is sent at once with `keepalive`. The Fetch standard allows 64 KiB of such bodies at a time, so a list ends at 40 changes or 48 KB, whichever comes first.
- **Refused:** `gone` takes the note off the board, "โน้ตนี้ถูกลบจากอีกหน้าหนึ่งแล้ว" / "This note was removed in another window." `full` does the same with the words of the limit; the page counts first, so only a second tab can cause it.

## 7. Undo and redo

`apps/web/client/board-history.ts`, pure. A step is `{ word, forward, back }`, two lists of the changes of section 3. Undo applies `back` to the board and to the queue; it never waits for the server.

| Step       | One step is                                                                                       | `back`                                        |
| ---------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| Move       | One drag, whatever moved with it; or the arrow keys on one selection until 1 second without a key | `set` to the places before                    |
| Tidy up    | One press                                                                                         | `set` to the places before                    |
| Add a note | One note                                                                                          | `remove`                                      |
| Write      | From focus to blur. Inside the field, Mod+Z is the field's own                                    | `set` with the text before                    |
| Remove     | One press, all selected notes                                                                     | `restore` with the place and text of the page |

- Doing an add again is a `restore`, because the id is a removed note by then.
- 50 steps; a new change empties the redo side. An id that comes back as `gone` leaves the history too.
- The control's words name the step: "ย้อนกลับการย้ายโนด" / "Undo moving a node", and so on for each row of the table, with "ทำซ้ำ" / "Redo" on the other side.
- ORV-372 adds linking and unlinking, ORV-383 adding and removing a picture, as rows of this table and values of `do`.
- Drafts, picks and edited texts never enter it: they have their own way back.

## 8. `CanvasBoard`: the variant `arrange`

`BoardVariant` becomes `"edit" | "arrange" | "present"`. `arrange` looks as `present` looks after ORV-380, and differs in what it lets a person do:

| Part                      | `edit`                      | `arrange`                                                                                    | `present` |
| ------------------------- | --------------------------- | -------------------------------------------------------------------------------------------- | --------- |
| Move, nudge               | Everything                  | Everything, alone or as a selection                                                          | Nothing   |
| Remove                    | Everything                  | Only nodes and edges marked `own: true`. For others the status line says why not (row 6)     | Nothing   |
| Connect                   | By port kind                | Only when the host passes `canConnect` (ORV-372)                                             | Nothing   |
| Group, align, copy, order | Yes                         | No                                                                                           | No        |
| Tells the host            | `onChange`, the whole graph | `onMoved`, once when a move ends; `onRemove`; `onCommand` for undo, redo, a note and tidy up | Nothing   |

```ts
/** `arrange` only. Once per finished drag or nudge: every node that moved, and where it stands now. */
onMoved?: (moved: readonly { id: string; x: number; y: number }[]) => void;
/** `arrange` only. What the person asked to remove; only things marked `own` are ever in it. */
onRemove?: (ids: { nodes: readonly string[]; edges: readonly string[] }) => void;
/** `arrange` only (ORV-372). Null lets the link through; a string is the reason, shown and read out. */
canConnect?: (link: { source: string; target: string }) => string | null;
```

- **`own?: true`** is a new optional key of `NodeContent` and `EdgeContent`. Absent means the brand's.
- **No lag (row 11).** Today every pointer move sends the whole next graph to the host, which then draws every node again. In `arrange` the board keeps the places itself while a drag lasts and tells the host once at the drop. Test: 30 pointer moves draw no node body again and call the host once.
- **Whole numbers.** `onMoved` rounds. The snap to the grid stays as it is.
- **Commands.** `ARRANGE_ALLOWED` is `PRESENT_ALLOWED` plus `board.undo`, `board.redo`, `selection.nudge`, `selection.nudge-far`, `selection.delete` and two new ones: `board.add-note` (key N, as in the prototype) and `board.tidy-up` (no key). N is taken by `board.add-node`, which `arrange` does not offer. The registry therefore gains an optional `variants` list on a command, and the check for doubled keys compares only commands that share a variant.
- `edit` and `present` do not change: their stories and tests pass as they are. New stories: `arrange` at rest, while dragging, with a note, with a refused delete, and after tidy up, Thai and English, both modes. The catalog entry changes in the same PR.

**The note** is `CanvasNode` of kind `note` with `own: true` and a `Textarea` as its body (no border at rest, as the prototype), 500 letters by the soft limit it has, `nodrag` on the field so that a drag starts on the card, and the line "ไม่ส่งให้ AI" / "Not sent to AI". A new note stands at the pointer from the right-click menu, else in the middle of what is on screen, moved down until it covers no other note, and takes the focus.

## 9. Builder tasks

PR 1, the server. Nothing in it renders.

| Task | Files                                                                                                                                                       | Test files                                                                                   | Overlaps         |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ---------------- |
| T1   | `packages/intent-engine/src/business/board.ts`, its export: `BOARD_NODES`, `boardItemSchema`, `boardSaveSchema`, the numbers of B7                          | `board.test.ts` beside it                                                                    | None             |
| T2   | `packages/db/src/schema/board.ts`, `index.ts`, `workspace.ts`, `classification.ts`, one migration with its snapshot and journal                             | `packages/db/src/access.test.ts`, `classification.test.ts`                                   | ORV-370, ORV-376 |
| T3   | `packages/auth/src/board.ts` (`boardService.save`, `readBoard`), `business.ts` (`open`), `rate-limit.ts`, `log.ts`, `index.ts`, `.claude/rules/security.md` | `board.integration.test.ts`, `business.integration.test.ts`, `limits.test.ts`, `log.test.ts` | T1, T2           |
| T4   | `apps/web/app/api/board/route.ts`, `apps/web/app/business/data.ts`                                                                                          | `route.test.ts` beside it, `data.test.ts`                                                    | T3               |
| T5   | `apps/web/client/board-queue.ts`, `apps/web/client/board-history.ts`                                                                                        | One beside each                                                                              | T1               |

PR 2, the board, on the shell of ORV-379 and the node frame of ORV-380.

| Task | Files                                                                                                                                                                                   | Test files                                                             | Overlaps         |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ---------------- |
| T6   | `canvas-board/CanvasBoard.tsx`, `graph.ts`, `catalog/commands/canvas.yaml`, its generated module, the catalog entry, stories                                                            | `CanvasBoard.test.ts`, `graph.test.ts`, `tests/check-commands.test.ts` | ORV-372          |
| T7   | `canvas-board/arrange.ts` (section 5)                                                                                                                                                   | `arrange.test.ts`                                                      | T6               |
| T8   | The note's body, its stories, the messages of both languages                                                                                                                            | Its story tests                                                        | T6               |
| T9   | The board page: tool rail, right-click menu, undo and redo, status line, the queue and the history. A dated addition to ADR 0015 decision 7 that names the test of the first keyed call | `ProjectBoard.test.tsx`, one e2e walk of rows 1, 3, 4, 5 and 7         | ORV-379, ORV-381 |

## 10. Tests and reviews

| Row | Test                                                                                                                                                                                             |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | The queue: sent at the drop, merged, kept after a failure, sent again. e2e: drag, reload, the same place                                                                                         |
| 2   | `arrange.ts`: a newcomer over a placed node goes below it, two newcomers do not meet, nothing with a row moves. The queue: a first save carries every node, and a `keep` never writes over a row |
| 3   | Tidy up and one undo give the places before, node by node                                                                                                                                        |
| 4   | Schema bounds, 50 notes and the 51st refused as `full` in the database under two saves at once. An address in a note renders as text, with no link in the page                                   |
| 5   | The history: each row of section 7 there and back, redo of an add, a `gone` id leaves. A pick between two moves is not undone                                                                    |
| 6   | Delete on a brand node changes nothing and says why; on a mixed selection it removes only the notes                                                                                              |
| 7   | Arrow keys, Shift with an arrow, N and the buttons, with no pointer                                                                                                                              |
| 8   | Two services on one project: the last place wins; `set` and `add` on a removed note give `gone` while the rest of the list is saved; its text is empty in the row                                |
| 9   | An unknown id, a project of another workspace, and a session with no workspace: the same 404 body, no row written                                                                                |
| 11  | The render count of section 8, and the pairs of pictures                                                                                                                                         |

**What `security` checks in round 0 of PR 1:** the order of the door; that another site cannot send it; that a page can write only its own project's rows, whatever ids it makes; the one 404; row security and grants of the new table; the two bounds under two saves at once; that `restore` cannot pass the 50; that no note text reaches a log line, a prompt, the chat's board or the Brand Book; that a removed note leaves no words in the database.

## 11. Known limits

- The history ends with the page. After a reload an earlier move cannot be undone; the design says so on the control.
- Another person's change shows after a reload. Two people writing in one note at the same time: the last save wins.
- An app from before this card ignores the table, so going back needs no data step.
