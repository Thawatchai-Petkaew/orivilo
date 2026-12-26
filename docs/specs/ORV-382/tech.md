---
issue: ORV-382
spec: docs/specs/ORV-382/spec.md v2.3
design: docs/specs/ORV-382/design.md
adr: none new. ADR 0002 (one door to the data), ADR 0015 decisions 7, 9 and 10
version: 2.3
author: architect
date: 2026-12-25
---

# ORV-382 tech notes: saved places, notes, undo, and the board's third mode

The look, the words of the answers and what the components gain: `design.md` beside this file.

Read on `feature/ORV-374-run-on-board` at `cc2dcc7` (it holds ORV-367, 368 and 373) and `feature/ORV-369-canvas-chat` at `042a584`. Neither is merged yet, so check every name against `develop` first. Version 2 settles what operations found when they read version 1 against the code of rounds 1, 3 and 4 that is not pushed yet. Their evidence, with file and line, is in the project's shared folder, `spec-review-382-383-372.md`; where that file and this one differ, this one holds. Version 2.2 takes in what T1 and T5 found while they were built (`claude/project-thread-xpf6sp` at `ec8b659`, the time limit at `075771f`).

## 0. Before the first task

This section holds for ORV-382, ORV-383 and ORV-372, whoever builds them.

- **Start from `develop` with round 1 in it:** ORV-365, 367, 362, 373, 368, 374, 386 and the server side of ORV-369.
- **No migration number is reserved. The migration is made again at its merge.** The migrator runs an entry only when its `when` in `meta/_journal.json` is later than the newest one already applied. It never looks at the number, and it skips the rest without a word (drizzle-orm 0.45.4, read and tried by operations). A migration made early and merged late would never run, or would make others be skipped. So:
  1. While you build, use the number drizzle-kit gives on your base.
  2. As the last step before the merge, on the tip of `develop`, delete your migration, its snapshot and its journal entry, generate again, and put back the part written by hand (grants, row security, policies, revokes). Your entry is then the last one and has the latest `when`. Whoever merges second does this.
  3. Never move or edit an entry that is in `develop`.
  4. The generated SQL names this card's own tables only. If it names another, stop: an older snapshot is out of date (0029 and 0030 were made before 0028 was amended) and is repaired first, never with `IF NOT EXISTS`.
- **The cheapest order** is ORV-363 (0029), ORV-376 (0030), ORV-370, then the servers of ORV-382, ORV-383 and ORV-372, one after another. 0029 already stands in five branches, so a board migration that goes first means making it again in all of them.
- **In a cloud session the guards do not load.** Follow by hand what they enforce: `AGENTS.md`, `.claude/rules/*.md` for the files you touch, the `ovl` skill's POC mode, one deliverable for each task, and the whole gate on the pushed head.
- **A cloud session opens no PR** (agreed with operations on 2026-12-25). It builds, tests and pushes its own `claude/...` branch, with the schema, its tests and a migration on its own base. Its report names every changed file, what ran with its real output, and what could not run there. The Mac then takes the branch over: one builder checks it against the spec and makes the migration again, and the reviewer, `security`, qa and the gate run there, because hooks on the Mac write the records that `merge-check` reads.
- **Lists that several cards add to** (`TENANT_TABLES`, `CLASSIFICATION`, `schema/index.ts`, `ROUTES`, `STEP_OUTCOMES`, `LIMITS`): add beside your own group, never at the end. The tables of the board go right after `project`, its routes before `api/auth`, its limits after `write`. The first of these PRs puts each limit of rule 6 in `.claude/rules/security.md` on a line of its own.
- **The words of the three cards** go in one top-level group of their own in `th.ts` and `en.ts`, `arrange`, with a small strings test beside it. `business-strings.test.ts` holds the keys of `business.*` "and no other".
- **No browser walk in these PRs.** The app's Playwright server has no database and nobody signed in, and neither CI nor the gate runs it. That a reload brings the same board back is proven at the door with the test database and in `ProjectBoard.test.tsx` with the saved rows handed in, and qa walks it signed in on staging for G4.

## 1. Decisions in short

| #   | Point          | Choice                                                                                                                                                                                        |
| --- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B1  | Storage        | One table, `board_item`: a row for the place of each brand node, and a row for each note. ORV-383 adds pictures to it. A row is changed in place, because a place is not evidence (section 2) |
| B2  | Door           | A route handler, `POST /api/board`, that takes a list of changes. Not a server action: only a `fetch` can be sent with `keepalive` when the page is hidden (section 3)                        |
| B3  | A change       | Says how things end (where it stands, what it says), never a step. The same list sent twice gives the same board                                                                              |
| B4  | Answer         | 200 with the changes that could not be applied, each with its reason. One full board, one removed note, one unknown node or one change out of bounds never loses the rest of a save           |
| B5  | A removed note | Its text is emptied at once; its id is kept, so a slower tab cannot bring it back. Undo sends the whole note again from the page                                                              |
| B6  | Newcomers      | Every save carries, as `keep`, the place of each brand node the page knows no row for. A missing row therefore always means "joined later" (section 5)                                        |
| B7  | Numbers        | 500 letters a note and 50 notes a brand. A limit of its own, `board-save`: 300 per 10 minutes a person                                                                                        |
| B8  | Undo           | Lives in the page: 50 steps, each a list of changes and the list that takes them back (section 7)                                                                                             |
| B9  | Board          | A third variant, `arrange`: the look of `present`, plus moving, removing one's own things and, when the host allows it, connecting (section 8)                                                |
| B10 | The page       | Holds the board itself from the moment it opens. What a later refresh brings never moves a card or replaces a text (section 6)                                                                |
| B11 | Order          | PR 1: the server and the pure modules of the page. PR 2: the board, after ORV-379, 380 and 381                                                                                                |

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
- **A skipped migration must turn something red.** Today it does not: the workflow prints "migrations applied", and every test database starts empty, where all entries run. `runMigrations` therefore checks after `migrate` that every `when` of the journal has its row in `drizzle.__drizzle_migrations`, and throws with the missing tags. Tested with a database whose newest row is later than the last entry. A second test reads the journal: no gap in `idx`, each tag starts with it, `when` always rises. If a card of round 3 or 4 has brought this first, it is done.

## 3. The door

`POST /api/board`, on the pattern of `apps/web/app/api/chat/route.ts`, in this order: session (none: the `signed-out` limit, 401), approved list, `sec-fetch-site` and `content-type: application/json`, body read with a bound of 64 KB, the list's form, the `board-save` limit, then `boardService.save` in the session's active workspace. `maxDuration = 15`, `cache-control: no-store`. Every `Denied` but 401 is the one 404, as in `api/logo-drafts/[draftId]/route.ts`; the chat route answers 403 when no workspace is active, and that part is not copied.

**Why not a server action.** Next.js sends server actions one at a time for each client (ORV-369 tech notes, section 2), so a node dropped while another save is on its way would wait, and be lost if the page closed. A `fetch` can also be sent with `keepalive` when the page is hidden.

**Input**, in two steps, so that one bad change never costs the others:

1. `boardSaveSchema` in the engine, strict: `{ projectId, changes }`, 1 to 40 changes, each with a `do` and an `id` in one of the two forms of section 2, each id once. A body that is not such a list is 422.
2. Then each change by itself against its row of this table. One that breaks its own bounds is refused alone. So is one whose `do` this app does not know: a page and a server from two releases can meet.

| `do`      | Fields                                                           | The row is there                                                                          | The row is a removed note    | No row                          |
| --------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ---------------------------- | ------------------------------- |
| `set`     | A brand node: `id`, `at`. A note: `id`, and `at`, `text` or both | Changes what is given, and nothing else                                                   | Refused, `gone`              | A node: inserts. A note: `gone` |
| `keep`    | A brand node: `id`, `at`                                         | Nothing: a place another tab saved stands                                                 | Does not happen              | Inserts                         |
| `add`     | `id`, `at`, `text`                                               | Sets both. After a lost answer the same `add` comes back with the words written meanwhile | Refused, `gone`              | Inserts, or `full`              |
| `remove`  | `id`                                                             | Empties the text and sets `removed_at`                                                    | Nothing                      | Nothing                         |
| `restore` | `id`, `at`, `text`                                               | Sets both                                                                                 | Back on the board, or `full` | Inserts, or `full`              |

- `at` is `{ x, y }`.
- **`BOARD_NODES`** is `[...BUSINESS_NODES, ...FOUNDATION_NODES]` and one short list for cards of the board that are in neither. No id is typed by hand ahead of its card: the card that adds a node adds its id in the same PR. A test of its own, `packages/design-system/src/examples/board-nodes.test.ts` (ORV-380 rewrites `business-graph.test.ts`), holds that every node `boardGraphOf` can draw is in `BOARD_NODES`, so that card turns red until it does. Known so far: `look-feel` (ORV-370) and `verbal` (ORV-376) join `FOUNDATION_NODES`; `book`, `book-brand`, `book-logo`, `book-colour` (ORV-361), `book-use` and the in-use node (ORV-371) need the short list.
- `set` with only `at` leaves the text alone, so that one person's drag never writes over what another is typing. `keep` is not `set`, so that a page opened earlier never moves back a node that somebody else has moved since.
- **Text** goes through one function of the engine, `noteText`, on the page as it enters the field and again on the server: a tab becomes a space, CR and CRLF become one line break, every other control character goes, nothing is trimmed. The bounds are 500 letters as the field counts them (graphemes) and 1,500 UTF-16 units.
- **One transaction:** lock the project row (`for update`, as `packages/auth/src/logo.ts`; unknown and foreign give the one `not-found`), apply the removals and then the rest, each id being in a list only once, so that a list which takes one thing away and adds another is never refused as `full`; count the notes on the board against 50, then delete the removed notes past the newest 100. That bound is ours alone, and undo does not depend on it.
- **Answer:** `{ refused: [{ id, why }] }`, and everything else in the list is saved:

| `why`     | When                                                                                                                            |
| --------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `gone`    | The note was removed                                                                                                            |
| `full`    | The brand has its most notes                                                                                                    |
| `unknown` | The id has a node's form and this app does not know the node: a tab from before a release, or a card that forgot `BOARD_NODES`  |
| `invalid` | The change breaks its own bounds: a text over either bound, a place outside the range, a field that does not belong to its `do` |

- **The list of reasons may grow.** ORV-372 and ORV-383 add their own. A page that does not know a reason reads it as `invalid` (`why: z.enum(BOARD_REFUSALS).catch("invalid")` in `boardAnswerSchema`), so a tab from before a release still works: a test with a made-up reason stores the rest, marks the one thing as not saved, and the queue does not say `failed`.
- **Limit** `board-save`, 300 per 10 minutes a person, in `LIMITS`, `limits.test.ts` and rule 6 of `.claude/rules/security.md`. `write` (60) is too small for arranging by hand. A page starts at most one request every 2 seconds, which is that number.
- **Log:** `ROUTES` gains `api/board`. No id, place or text in any line.

## 4. What opening a project reads

`OpenedProject` gains `board: BoardItem[]`: the rows that are not removed, read in the same transaction and parsed again by `boardItemSchema`. A stored text is checked in units and not in letters again: a newer Unicode may count more letters in the same text, and the note would leave the board. A row that no longer parses is left out with one `warn` line (step `board`, outcome `stored-invalid`). A row of a node the engine does not know is left out without a line, or a node that a card once removed would write one at every open for good.

**Only `loadProject` asks for it.** `open` takes `{ board: true }` and reads no board without it. The doors that draft take `OpenedProject` itself and not only the view (`positioning-draft.ts`, `brand-draft.ts`, the chat), so this way no door that calls a model ever holds a note. The board travels to the page beside `BusinessView`, never inside it. A test holds both: a marker word in a note is in no chat board and no prompt.

## 5. Where a node stands

One pure function in `canvas-board/arrange.ts`, beside `rectOf` and `sizeOf`:

- No brand node has a row: the brand's own layout, as today.
- Otherwise a node with a row stands at it. A node without one is a newcomer: its own place in the layout, or, when that would cover something on the board, the nearest free place straight below, in grid steps, with one grid unit of air. Newcomers go one after another, in the layout's order.
- **A newcomer's place is worked out once,** when every card on the board has been measured, and the page holds it until it is saved. Before that a card's height is a guess (`DEFAULT_HEIGHT`), and it grows while the run fills it. No `keep` is sent before that moment either, because a card with a row is no newcomer any more and would stay where the guess put it.
- A row of a node that is not on this board now is ignored, also as something in the way.
- Opening writes nothing.

**The layout** is the rule of ORV-387, a part of ORV-380 with a card of its own: one exported pure function (`placeBoard({ stages, nodes, links })` in `canvas-board/place.ts`), places out. Only the brand's own links go in, so a line drawn by hand (ORV-372) never moves a card. `BUSINESS_POSITIONS`, today's table, goes when the board takes the function.

**Tidy up** is a `set` of every brand node to its place in the layout. Notes and pictures keep their places and lie on top. The button is off when every node already stands there; a card that has only grown since does not switch it on.

**The frame and name of a stage** go round its cards wherever they stand, as in the prototype, also when that frame then lies over another stage's.

## 6. How the page saves

`apps/web/client/board-queue.ts`, pure decisions with the clock and `fetch` passed in:

- **The page holds the board.** It takes `board` once, when it opens, and keeps it for the life of the tab, one for each project, so that the browser's Back button does not bring an older one. `router.refresh()` runs after every save of an answer and through the whole run, and each time `board` comes again, often read before the page's own last save. None of that is applied. Every new view is drawn with the places, notes and texts the page holds, also during a drag.
- **When:** a move counts at the drop, writing after 1 second without a key or when the field loses focus, everything else at once. One request at a time, and at least 2 seconds between two starts. Whatever waits goes out together, so a drop takes along a text that is still being written.
- **Bounds first.** A place is held inside the range before it is drawn and sent (Shift with an arrow key moves 240 px for each repeat, so a held key gets there). A text over either bound stays on the note with "ยังไม่บันทึก ข้อความยาวเกินไป" / "Not saved. The text is too long.", and is sent once it fits; the note's place is saved meanwhile. After a reload the note holds the last text that fitted.
- **Merging:** one waiting change for each id. A later `set` goes into the `add`, `restore` or `set` that waits, and replaces a `keep`. A `remove` replaces what waits, and cancels an `add` that was never sent. In a list the removals go first and the `keep`s last: when more than 40 changes wait, that has to hold between two lists as well, or an added note could be refused as `full`.
- **Repeats:** each list carries a new `Idempotency-Key`, so `fetchWithRetry` may send it again. The server does not store the key: every change is safe to repeat (B3). This is the first keyed call of the app, so its test confirms the open point of ADR 0015 decision 7.
- **Failure:** the changes stay in the queue and on the board, and one answer at the top centre, which stays until it is saved, says "ยังบันทึกไม่ได้ สิ่งที่คุณจัดไว้ยังอยู่ในหน้านี้" / "Not saved yet. What you arranged is still on this page." with "บันทึกอีกครั้ง" / "Save again". The next change, the button or the browser's `online` event tries again. After 429 a change waits for `Retry-After`; the button and `online` do not, as the server counts anyway. A 422 is our own fault and never the person's: the list is dropped, the board asks for a reload and goes on asking, and later changes are still saved.
- **A time limit.** A list has 20 seconds in all, its repeats included. Then it is stopped, goes back under what waits, and counts as failed. Without it, a connection that hangs without an error leaves the board at "saving", holds back every later change, and tells the person nothing. It is more than the 15 seconds the route may take, so nothing of a list that was sent once can still land after it was stopped (for a repeat: section 11).
- **Leaving:** when `visibilitychange` says hidden, the list under way is stopped first (its `AbortController`; `fetchWithRetry` sends nothing after an abort, also out of a pause). Then one list goes out with `keepalive`: the changes of the stopped one merged with what waits. Otherwise a pause could send the older text after the newer one, and both would read as saved. The Fetch standard allows 64 KiB of such bodies at a time, so a list ends at 40 changes or 48 KB, whichever comes first.
- **Refused:**
  - `gone` and `full` take the note off the board, "โน้ตนี้ถูกลบจากอีกหน้าหนึ่งแล้ว" / "This note was deleted in another window." or the words of the limit. But a note that holds words which are not saved is often their only copy. It stays, marked as not saved, with "ใส่กลับ" / "Put it back" (a `restore` with the text of the page; after `full` the same button reads "บันทึกอีกครั้ง" / "Save again") and "ลบ" / "Delete". Only spaces are no words. "Delete" on such a note sends nothing: if somebody has put it back in the other window, it stays there. Nothing is said about a refusal that the person has answered meanwhile, by deleting the note or putting it back.
  - `unknown` leaves the card where it is, and the page sends no `keep` for that id again.
  - `invalid` leaves the thing where it is, marked as not saved.

**What the page does with the queue and the history** (T9). Both are pure and know no React:

- `boardQueueOf(projectId, board)` once, read with `useSyncExternalStore(queue.subscribe, queue.snapshot, queue.snapshot)`. `snapshot().items` holds the notes, and of the brand's nodes only those that have a place of their own.
- `const leave = queue.attach({ places, lost })` when it opens, `leave()` when it closes. `places()` says where each of the brand's nodes stands, and nothing until every card has been measured. `lost(notes)` comes once the board has followed: first `afterLoss` for the history, then the answer in words.
- `apply` for a drop and every press, `write` for each key in a note, `send` at blur, at "Save again" and at `online`, `hide` when the page is hidden.
- **It counts the notes before it adds one.** The queue does not stop the 51st: the note would go on the board and come off again with the server's answer.
- **For the history it keeps** where each card stood before a move, the text of a note when its field takes the focus, and the notes as `snapshot()` holds them before they are removed. A new note goes out as `add`, and `added(...)` is its step. "Put it back" is no step.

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
- 50 steps; a new change empties the redo side. An id that comes back as `gone` leaves the history too, unless its note stays on the board (section 6). A `restore` that comes back as `full` keeps its step, so that undo can be tried again once there is room; what was undone after it for the same note goes back with it.
- The control's words name the step: "ย้อนกลับการย้ายโนด" / "Undo moving a node", and so on for each row of the table, with "ทำซ้ำ" / "Redo" on the other side.
- ORV-372 adds linking and unlinking, ORV-383 adding and removing a picture, as rows of this table and values of `do`.
- Drafts, picks and edited texts never enter it: they have their own way back.

## 8. `CanvasBoard`: the variant `arrange`

`BoardVariant` becomes `"edit" | "arrange" | "present"`. `arrange` looks as `present` looks after ORV-380, and differs in what it lets a person do:

| Part                      | `edit`                      | `arrange`                                                                                                                                                   | `present` |
| ------------------------- | --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| Select                    | As today                    | The board's own, apart from the open card. A press picks one card, as ORV-381 leaves it; with Cmd, Ctrl or Shift it adds one; Shift with a drag draws a box | One card  |
| Move, nudge               | Everything                  | Everything, alone or as a selection. An arrow key on a focused card that is not picked picks it and moves it                                                | Nothing   |
| Remove                    | Everything                  | Only nodes and edges marked `own: true`. For others an answer at the top centre says why not (row 6)                                                        | Nothing   |
| Connect                   | By port kind                | Only when the host passes `canConnect` (ORV-372)                                                                                                            | Nothing   |
| Group, align, copy, order | Yes                         | No                                                                                                                                                          | No        |
| Tells the host            | `onChange`, the whole graph | `onMoved`, once when a move ends; `onRemove`; `onCommand` for undo, redo, a note and tidy up                                                                | Nothing   |

```ts
/**
 * `arrange` only. Once per finished drag or nudge: every node that moved, and where it stands now.
 * A `nudge` is an arrow key or an arrow button of the menu: only those join into one undo step.
 */
onMoved?: (
  moved: readonly { id: string; x: number; y: number }[],
  by: "drag" | "nudge",
) => void;
/** `arrange` only. What the person asked to remove; only things marked `own` are ever in it. */
onRemove?: (ids: { nodes: readonly string[]; edges: readonly string[] }) => void;
/** `arrange` only (ORV-372). Null lets the link through; a string is the reason, shown and read out. */
canConnect?: (link: { source: string; target: string }) => string | null;
```

- **`own?: true`** is a new optional key of `NodeContent` and `EdgeContent`. Absent means the brand's.
- **The look and the ban are two things.** Today one flag, `readOnly`, is both, and seven components and `context.ts` read it. It is split: the look stays with `data-variant="present"` on the root, so no recipe changes, and what may be done is asked through `enabled(id)` alone. PR A of ORV-381 brings the same split for its toolbar (its section 8); if it is in `develop`, T6 starts from it. `arrange` gains an attribute of its own on the root beside `data-variant`.
- **No lag (row 11).** Today every pointer move sends the whole next graph to the host, which then draws every node again. In `arrange` the board keeps the places itself while a drag lasts and tells the host once at the drop. Test: 30 pointer moves draw no node body again and call the host once.
- **Whole numbers, no snap.** In `arrange` a card follows the hand and stays where it was let go, as in the approved prototype: `snapToGrid` is off, `nodeDragThreshold` is 4, and `onMoved` rounds to whole pixels. The arrow keys move by a grid unit as today.
- **Commands.** `ARRANGE_ALLOWED` is `PRESENT_ALLOWED` plus `board.undo`, `board.redo`, `selection.nudge`, `selection.nudge-far`, `selection.delete` and two new ones: `board.add-note` ("เพิ่มโน้ต" / "Add a note", key N, as in the prototype) and `board.tidy-up` ("จัดให้เป็นระเบียบ" / "Tidy up", no key). `board.undo` changes its Thai word to "ย้อนกลับ", as in the prototype. N is taken by `board.add-node`, which `arrange` does not offer. The registry therefore gains an optional `variants` list on a command; `commandForKey` takes the variant of the board and passes over a command that is not for it, and the check for doubled keys compares only commands that share a variant.
- **Without a key and without a drag** (row 7, WCAG 2.5.7). The menu of a card, by right click or from its toolbar, holds a row of four arrow buttons that move the selection one grid step (`selection.nudge` with the direction passed in, today only a key gives it one), and for a person's own things "ลบ" / "Delete".
- `edit` and `present` do not change: their stories and tests pass as they are. New stories: `arrange` at rest, while dragging, with a note, with a note that is not saved, with a refused delete, and after tidy up, Thai and English, both modes. The catalog entry changes in the same PR.

**The note** is `CanvasNode` of kind `note` with `own: true` and a `Textarea` as its body (no border at rest, as the prototype), 500 letters by the soft limit it has, `maxRows` 24 with `nowheel` once it scrolls, the counter only while somebody writes or the text is too long, `nodrag` on the field so that a drag starts on the card, and the line "ไม่ส่งให้ AI" / "Not sent to AI". Its states: `design.md` section 1. A new note stands at the pointer from the right-click menu, else in the middle of what is on screen, moved down until it covers no other note, and takes the focus.

## 9. Builder tasks

PR 1, the server. Nothing in it renders.

| Task | Files                                                                                                                                                                                                                                                     | Test files                                                                                          | Overlaps                  |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------- |
| T1   | `packages/intent-engine/src/business/board.ts`, its export: `BOARD_NODES`, `isBoardNode`, `boardItemSchema`, `boardSaveSchema`, `boardChangeSchema`, `checkBoardChange`, `BOARD_REFUSALS`, `boardAnswerSchema`, `noteText`, `noteFits`, the numbers of B7 | `board.test.ts` beside it, `packages/design-system/src/examples/board-nodes.test.ts` (the node ids) | None                      |
| T2   | `packages/db/src/schema/board.ts`, `index.ts`, `workspace.ts`, `classification.ts`, `migrate.ts`, one migration with its snapshot and journal (section 0)                                                                                                 | `access.test.ts`, `classification.test.ts`, `migrate.test.ts`, one test of the journal              | ORV-363, ORV-370, ORV-376 |
| T3   | `packages/auth/src/board.ts` (`boardService.save`, `readBoard`), `business.ts` (`open`), `rate-limit.ts`, `log.ts`, `index.ts`, `.claude/rules/security.md`                                                                                               | `board.integration.test.ts`, `business.integration.test.ts`, `limits.test.ts`, `log.test.ts`        | T1, T2                    |
| T4   | `apps/web/app/api/board/route.ts`, `apps/web/app/business/data.ts`                                                                                                                                                                                        | `route.test.ts` beside it, `data.test.ts`                                                           | T3                        |
| T5   | `apps/web/client/board-queue.ts`, `apps/web/client/board-history.ts`                                                                                                                                                                                      | One beside each                                                                                     | T1                        |

PR 2, the board, on the shell of ORV-379 and the node frame of ORV-380.

| Task | Files                                                                                                                                                                                                                                                                            | Test files                                                                                 | Overlaps         |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ---------------- |
| T6   | `canvas-board/CanvasBoard.tsx`, `context.ts`, `graph.ts`; `CanvasNode.tsx`, `NodePort.tsx`, `NodeToolbar.tsx`, `CanvasControls.tsx`, `CommandMenu.tsx` for the split flag; `commands/index.ts`, `catalog/commands/canvas.yaml`, its generated module, the catalog entry, stories | `CanvasBoard.test.ts`, `graph.test.ts`, `commands.test.ts`, `tests/check-commands.test.ts` | ORV-372, ORV-381 |
| T7   | `canvas-board/arrange.ts` (section 5)                                                                                                                                                                                                                                            | `arrange.test.ts`                                                                          | T6, ORV-387      |
| T8   | The note's body, its stories, the messages of both languages                                                                                                                                                                                                                     | Its story tests, the strings test of `arrange`                                             | T6               |
| T9   | The board page: tool rail, right-click menu, undo and redo, the answers (`Toaster`, `design.md` section 5), the queue and the history. A dated addition to ADR 0015 decision 7 that names the test of the first keyed call                                                       | `ProjectBoard.test.tsx`: rows 1, 3, 4, 5 and 7                                             | ORV-379, ORV-381 |

## 10. Tests and reviews

| Row | Test                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | The queue: sent at the drop, merged, kept after a failure, sent again; hidden during a pause, and the older text is never sent after the newer one; a list with no answer for 20 seconds is stopped, said to be not saved, and sent again with the next change. A held Shift with an arrow stops inside the range. The board page: a refresh with older rows arrives during a drag, with a list on its way and with a text not sent yet, and nothing moves or changes. The saved rows handed in: the same places |
| 2   | `arrange.ts`: a newcomer over a placed node goes below it, two newcomers do not meet, nothing with a row moves; heights that arrive late and change give one place, and no `keep` goes out before. The queue: a first save carries every node, and a `keep` never writes over a row                                                                                                                                                                                                                              |
| 3   | Tidy up and one undo give the places before, node by node                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 4   | Schema bounds, 50 notes and the 51st refused as `full` in the database under two saves at once. An address in a note renders as text, with no link in the page. An `add` that was stored while its answer was lost, words written meanwhile, the same `add` again: the words are in the row. A 501st letter and a pasted tab lose nothing                                                                                                                                                                        |
| 5   | The history: each row of section 7 there and back, redo of an add, a `gone` id leaves. A pick between two moves is not undone                                                                                                                                                                                                                                                                                                                                                                                    |
| 6   | Delete on a brand node changes nothing and says why; on a mixed selection it removes only the notes                                                                                                                                                                                                                                                                                                                                                                                                              |
| 7   | Arrow keys, Shift with an arrow and N with no pointer; and once more by presses alone, with no drag and no key: a card is moved and a note is removed                                                                                                                                                                                                                                                                                                                                                            |
| 8   | Two services on one project: the last place wins; `set` and `add` on a removed note give `gone` while the rest of the list is saved; its text is empty in the row. A note with unsaved words that comes back as `gone` stays, and "Put it back" stores them                                                                                                                                                                                                                                                      |
| 9   | An unknown id, a project of another workspace, and a session with no workspace: the same 404 body, no row written                                                                                                                                                                                                                                                                                                                                                                                                |
| 11  | The render count of section 8, and the pairs of pictures                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| B4  | One list with an unknown node, a text over the bound, a place outside the range and a good move: the move is stored, three are refused, each with its reason                                                                                                                                                                                                                                                                                                                                                     |

**What `security` checks in round 0 of PR 1:** the order of the door; that another site cannot send it; that a page can write only its own project's rows, whatever ids it makes; the one 404; row security and grants of the new table; the two bounds under two saves at once; that `restore` cannot pass the 50; that no note text reaches a log line, a prompt, the chat's board or the Brand Book; that a removed note leaves no words in the database.

## 11. Known limits

- The history ends with the page. After a reload an earlier move cannot be undone; the design says so on the control.
- Another person's change shows after a reload. Two people writing in one note at the same time: the last save wins.
- A list that the server already holds when the page is hidden can still land after the last one. It takes a second change to the same thing within one request's time, and then the older text or place stands. The same can happen after the 20 seconds of section 6, when the list had been sent again: a repeat that starts after 12.5 seconds may be worked on until 27.5.
- The board does not record which cards a person moved and which were only kept. "Tidy up" is the way to the brand's own layout of today.
- A save waits for the project row with no time limit, and a stuck request before it holds it up. ORV-392 brings the limit, after the MVP and before production.
- An app from before this card ignores the table, so going back needs no data step.
