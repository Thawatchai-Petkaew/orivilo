---
issue: ORV-381
spec: docs/specs/ORV-381/spec.md v1.8
look: docs/specs/ORV-381/design.md
adr: docs/adr/0031-positioning-picked-again-text-drafts-again.md
version: 1.8
author: strategy thread
date: 2026-12-26
---

# ORV-381: tech notes

Read on `feature/ORV-374-run-on-board` at `cc2dcc7` (it holds ORV-367, 368 and 373) and `feature/ORV-369-canvas-chat` at `042a584`. Neither is merged yet, and rounds 2 to 4 change several of these files, so check every name against `develop` first (section 18). Line numbers are those of `cc2dcc7`.

## 0. Three PRs, and when each can start

| PR  | Holds                                                                                                                             | Starts when `develop` has                                                                                             | Sections |
| --- | --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | -------- |
| S   | Pick again, ask again, keep as it is: the engine, the doors, one migration and the panel's part                                   | Round 1, and after ORV-363, 389 and 376: S1 to S5 edit files that come with those cards. Before the server of ORV-388 | 1 to 7   |
| A   | The board's actions, the four parts, search, the tool rail, the picks on positioning and core idea, what the line at the top says | Round 2 (ORV-379, 380, 387, 385) and PR S                                                                             | 8 to 13  |
| B   | Colour, logo and the mood board, "this node and the nodes after it", and one press for every node that is out of date             | Rounds 3 and 4 and PR A                                                                                               | 14       |

- **PR S can be built in the cloud.** Section 0 of `docs/specs/ORV-382/tech.md` holds here too: the migration is made again at its merge, a cloud session opens no PR and names every changed file, the guards are followed by hand, words stand in a group of their own.
- **PR S is built** (26 December) at a623a8e8 on `claude/project-thread-evzqb2`, on ORV-376's `78c1ae6` and ORV-374's `0367a77`. That base holds the servers of ORV-363 and 376. Only the colour's part of S5 is left out: "keep" and the quiet "Draft again" wait for ORV-396, which brings the choice of a colour onto the canvas. It enters `develop` after ORV-363, 376 and 396.
- **PR S comes before the server of ORV-388** (a change asked for in the chat; slice b of ORV-369 until 2026-12-25). Each such change is one more draft of a node, and that card brings no migration: PR S takes the key away and lets a row hold a single option (section 5).
- PR S puts the panel's part beside the server's because the view changes with it: options that used to go away now stay, and a panel that is not told would show them with no pick on them.

## 1. What the code does today

| A person wants to                                                    | What stops them                                                                                                                                                                                                                                                                                                                                                                                                |
| -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pick another positioning after they agreed to one                    | The unique index `business_positioning_choice_one_agreed` (migration 0012); `choose` answers `gate-passed` (`packages/auth/src/positioning.ts`); the view gives no options and no controls once agreed (`positioningOf` in `packages/intent-engine/src/business/view.ts`)                                                                                                                                      |
| Pick another core idea after they chose one                          | The panel hides the options (`core-idea-view.tsx:128`). The server allows it since ADR 0029                                                                                                                                                                                                                                                                                                                    |
| Get a new set of text drafts for the same answers                    | The unique index `business_draft_one_per_basis` (migration 0028); both doors answer the stored draft with no call; `stepOffered` (`standing.ts:316`) is true only for a `draft` or `draw` control or a node that is out of date                                                                                                                                                                                |
| Draw the logo again                                                  | Nothing: `draw` stays, and each round is new                                                                                                                                                                                                                                                                                                                                                                   |
| Say that an answer is still right though something before it changed | Text nodes: the server stores an equal answer with what it rests on now (ORV-362, section 5), but both editors close without a call when the text is unchanged (`core-idea-view.tsx`, `identity-frame-view.tsx:254`). Positioning after new answers: only as a text of one's own, which loses "AI drafted it, you chose it". Logo: nothing, a pick is compared with the frame of its round (`standing.ts:303`) |

## 2. `pick-again-1`: a positioning can be picked again

- **`positioningService.choose`**, under the same project lock:
  - `picked`, `edited` and `written` write a new row whatever stands before them. `readChoice` reads the newest already;
  - `skipped` after an agreement on the newest answers is still `gate-passed`;
  - the same choice sent again on the same answers (the same intake, kind, draft, option and statement as the newest row, after `settleEdit`) writes no row and answers as saved, as the lineup does (ADR 0023). On newer answers the same choice is a new row: that is `keep-1`;
  - a pick may name any draft of the newest answers, also one of an older set. The query does that today, by id. It may also name the draft that the project's newest choice names, whatever answers that one was made on. Any other id is `not-found`. `storedDraftOf` checks a draft against the answers it was drafted from, so for an older one its own intake is read.
- **`foundationService.enter`** must allow the same for the core idea and the personality. Today it compares the draft that an entry names with the one the board shows, so a pick from an older set on a page that was not read again is `not-found`. It reads the draft that the entry names by its id, in the same answers and workspace. `AnswerSources` gains `named: NamedDraft | null` beside `draft`, and `storedPayloadOf` looks for the id in both. `NamedDraft` is what that function needs and no more: `{ id: string; ideas: readonly string[]; personality: PersonalityOn | null }`. `namedDraftOf(row)` makes it from the row by its `job`, and answers null for a job it does not know. PR S knows `brand-draft`; ORV-388 adds its own job there.
- **What rested on the old pick** is marked by `brandStandings` and `logoStandingOf` as they are. Nothing is written for it.

### `keep-1`: an answer that is out of date can stay as it is (row 13)

**What ORV-374 brings before this card** (its decisions D28 to D30, being built on 2026-12-25): the button for the personality and the core idea with its word `panel.keep`, "ใช้ตามเดิม"; the new ideas under an answered core idea that is out of date, each with "ใช้ข้อนี้"; and the read of a brand draft by the id an entry names. PR S takes them as they are, adds the positioning and the logo, puts the colour under the same rule, and does not build them a second time. So S1, S3 and S5 start when that work is on ORV-374's branch, on a base that holds ORV-363 and 376 too (section 0).

> To keep an answer is to save the same answer again. The server stores it with what it rests on now, so the mark goes by itself, and it comes back when one of those things changes again.

No new kind, no new door and no field that says "kept". One pure function builds the request, for the panel and the node alike: `keepRequestOf(view, node)` in `business/keep.ts`, from the view alone.

| Node        | What the press sends                                                                                                 | What the server does                                                                                                                                 |
| ----------- | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Positioning | `choosePositioning`: `edited` with `statement.from` and the statement as it is, or `written` when there is no `from` | New: takes the draft of the newest choice (above). `settleEdit` gives `picked` back when the words are the draft's. The row is on the newest answers |
| Personality | `enterFoundation`, `given`, with the same `axes`, `person` and `never` and no `draft`                                | As today: it keeps the draft's id and `as`, and writes `on` anew (`storedPayloadOf`)                                                                 |
| Core idea   | `enterFoundation`, `written`, with the same `statement` and `remember` and no `draft`                                | As today, the same                                                                                                                                   |
| Logo        | `pickLogoDraft` with the id of the picture that is picked                                                            | New: every pick stores the frame it was made against (below)                                                                                         |

- **When it is offered:** the node is `changed` and `by` the person. For the personality and the core idea only while the positioning is not itself out of date. Tried in the other order: they were kept against a positioning that does not stand now, and both were marked again as soon as the positioning was kept. A draft of AI's that is out of date needs no such press: "ใช้ข้อนี้" / "Use this one" does it.
- **The logo.** `logo_pick` gets `frame`, null on the rows there are. `pickLogoDraft` opens the project as the draw door does and gives the frame of now to `logoService.pick`, which stores `keptFrameOf(drawn, now)`; a frame that waits is stored as null.

  ```ts
  /** The frame of now, without what the picture was drawn without and so is not held against it. */
  export function keptFrameOf(drawn: LogoFrameReady, now: LogoFrameReady): LogoFrameReady;
  // logoStandingOf: drawnDiffers(shown.against ?? shown.frame, frame)
  ```

  It stands beside `drawnDiffers` in `standing.ts`, and one test holds the two together: `drawnDiffers(keptFrameOf(drawn, now), now)` is false for every pair. The letter style is null, and the colour is left out, where the picture was drawn with none. Every card that adds a comparison adds its line in both (ORV-364, ORV-370, and ORV-372 for a link: a logo that is kept is not marked for a link that was there when it was kept).
  - So a picture from an earlier round is not marked right after it is picked: the person has just seen the board and chosen it.
  - The panel, the guidebook and the Brand Book go on saying what the picture was drawn from: that is the frame of the round, and it does not change.

- **Nodes of rounds 3 and 4** follow the same sentence. Read on ORV-363, 389 and 376 on 2026-12-25:
  - **The colour** can be the person's and out of date only when they picked an offer: a colour of their own rests on nothing. The press sends `enterFoundation`, `color`, with the same `hex` and the `draft` of the saved entry. New: `colourPayloadOf` takes a third candidate beside `named` and `atHand`, the draft that the saved entry names, read by `readPickedColorDraft`, which finds it also after new answers. Without it such a press is `not-found`, and one that names no draft turns the pick into a colour of their own. **The button is there since ORV-389** (`color-view.tsx`, `data-choice="keep"`), beside the new offers or under the colour in use, and it stays in both places. PR S gives it three things: the request of `keepRequestOf`, the word `panel.keep` in place of its own `colour.keep`, "ใช้สีเดิมต่อ", which leaves the string files, and the condition on the positioning below. Until PR S that button is not refused after a change in the form: it saves the colour as the person's own, and the colour loses its name, its reason and the mark that AI offered it (finding R2 of ORV-389's third review). ORV-367's second PR mends that (its row 5), or an earlier one; PR S takes the button as it finds it.
  - **The brand words** need nothing new: `verbalPayloadOf` falls back on the saved entry already. Their button comes with their panel (ORV-376), which is on no board yet.
  - Both are offered, like the personality and the core idea, only while the positioning is not itself out of date.
  - **The mood board** (ORV-370): check when it has a pick and a standing.

## 3. `draft-again-1`: a person's press makes a new set, the run never pays twice

One rule for the door of every text step:

> Behind a person's press the door makes a new draft, whatever is stored. Behind anything else it answers the stored draft that rests on what is now.

- **Who pressed is read from the store.** The doors are server actions, so a field in their input would be a field a caller can set. `runStep` claims the step before its door runs, and `businessService.open` gives the door the newest claim of each step (`readRun`). A pure function in `run.ts` asks it:

  ```ts
  /** Whether a door may pay for what is stored already: the newest claim of the step is live and a person's. */
  export function paysAgain(
    step: RunStepId,
    run: { events: readonly RunEvent[]; now: number },
  ): boolean;
  ```

  The input of the doors stays `{ projectId }`, and `runClaimedStep` does not change. The logo's door needs nothing: it always draws a new round.

- **`draftPositioning`, step 5:** the refusal for an agreed positioning and the answer from the store hold only when `paysAgain` is false. The value answer is asked for as today.
- **`draftBrand`, step 5:** `if (opened.brandDraft && (stillOpen || (!again && brandDraftRestsOn(…)))) return answered(…)`.
- **Step 9 of both:** the second read after a failed save goes. Its reason was the draft of another request that had won the unique key, and there is no such key now. A save that fails is `failed`.
- **`readPositioning`** takes the newest draft (`created_at`, then `id`, both descending). Today it has no order.
- **`readBrandDraft`** answers the newest draft that rests on the basis and can be read, else the newest that can be read, else null. It reads the 20 newest rows of the answers and no more. `"unreadable"` and `brandDraftUnreadable` go: they stood for a row that held the key and so blocked every other draft of its basis (ORV-368 review S3).
- **`readDraftModels`** also gets the draft that the positioning choice names, so that a statement from an older set still says which model wrote it. Its filter on `job` goes; the id and the workspace are enough.
- **`stepOffered`** counts the control `draftAgain` (section 4), so what a person's press may claim stays exactly what the view offers.
- **`runStepStateOf`** hides why the newest claim failed once every node of the step is the person's. That stays right for the run's own claim. A person's press that failed must say so, also over a node they have decided: `theirs && newest.by === "run" ? null : failure`. **Only while nothing newer stands:** an answer or a draft that is newer than the failed claim, on any node the step fills, ends the message. Two tests: a failed press and then an answer gives no reason; an answer and then a failed press gives it.

**What holds the spending** (nothing here is new, and each stays where it is): one live claim for each step under the project's lock; `seen`, the number of events the page had read, so a press on an old page pays for nothing; `ai-read`, 10 an hour and 50 a Bangkok day for each person; the workspace's spend cap, checked before the call; the cost on the button before the press.

**The words of a second set.** No temperature is set, so a second call differs by itself. How much was not measured. Check on the Mac, on the free Anthropic credit and made-up brands only (it ends 2026-12-30 09:28 +07): two calls for each of three brands. If two sets share a statement word for word, the statements of the shown set go into the prompt as "do not repeat these". That is a new prompt version and a recorded run for each of the two jobs, so money to ask for: ORV-388 leaves both prompts as they are.

**ORV-363 and ORV-376** (read on their branches, 2026-12-25). Both keep their drafts as rows of `business_draft`, and both answer the stored draft on unchanged inputs: `draftColors` in `apps/web/server/color-door.ts` and `draftVerbal` in `apps/web/server/verbal-door.ts`. So PR S does this once for all three:

- **The reader is shared:** `draftKind` in `packages/auth/src/draft-rows.ts`. Its `atHand` gets the rule of `readBrandDraft` above (the newest on the basis that parses, else the newest that parses, 20 rows at most), and `"unreadable"` goes from it and with it `brandDraftUnreadable`, `colorDraftUnreadable` and `verbalDraftUnreadable`. Its `named` looks in the same list today: it gets a query by id, so that a draft past the 20th is still found. `readNamedBrandDraft` joins the two that are there and feeds `AnswerSources.named`.
- **`color` is a step of the run** and a person's press reaches `draftColors` through it, so `paysAgain("color", …)` stands before `if (stored) return answered(…)`, and the second read after a failed save goes.
- **The brand words have no step in `RUN_STEPS`,** and nothing calls `draftVerbal` yet. Its second read goes too; it gets `paysAgain` with the step that brings its panel, in this PR if the step is there by then.
- **`draftAgain`** joins the colour's controls (`give`, `change`, `giveOwn`, `draft`, `pick`, `own`) by the same rule: a set is there and rests on what is now.

**Where PR S differs from these notes, as built and agreed:** the core idea's "Use this one" is offered whenever a set is stored, and its view has a field `newIdeas`, because the engine takes `again` away while a step runs. The brand words have `draftAgain` and no "keep", since their parts are agreed one by one. After new answers any option of the draft that the newest choice names may be picked, for the colour too. A person's press on an open positioning with a stored brand draft gets the stored one, with no call. A pick of a logo opens the project first, to work out the frame on the server.

## 4. The view

```ts
// PositioningView
statement: null | { text; label; modelId; from: null | { draftId: string; option: 1 | 2 | 3 } };
options: null | { draftId; modelId; items }; // also after an agreement
inUse: 1 | 2 | 3 | null;
controls: Array<"draft" | "draftAgain" | "writeOwn" | "skip" | "pick" | "edit" | "keep">;

// the core idea: `options` as today, and
inUse: 1 | 2 | 3 | null;
controls: Array<"draft" | "draftAgain" | "writeOwn" | "skip" | "pick" | "edit" | "keep">;

// the personality
controls: Array<"draft" | "draftAgain" | "describe" | "skip" | "pick" | "edit" | "keep">;

// the logo: "keep" beside "draw" and "pick"; its pick gains
against: LogoFrameReady | null; // for `logoStandingOf` alone, shown nowhere
```

- **`inUse`** is the option that is the answer now: the pick is of the set shown and its kind is `picked`, also while the node is out of date. After a new set it is null, and the statement alone shows what is in use. An edited text is no option any more, so it is null there too.
- **`statement.modelId`** is the model of the draft that the choice names, from `draftModels` and no longer from the draft shown: after a new set the two are not the same. It stays null for a text of one's own and while the label says that the answers changed.
- **`from`** is the draft and option of a `picked` or `edited` statement, also of one made on older answers. "Edit" sends it back, so a text that AI drafted never turns into "your own words". The core idea needs no such field: its server keeps the draft of the saved answer.

| Node        | No answer, no set                                         | No answer, a set                                                | Answered                                                                               |
| ----------- | --------------------------------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Positioning | As today: `draft` with a value answer, `writeOwn`, `skip` | As today: `writeOwn`, `skip`, `pick`, `edit`; new: `draftAgain` | New: `edit`; with a set `pick`; with a value answer `draftAgain`                       |
| Core idea   | As today                                                  | As today; new: `draftAgain`                                     | `edit`; new: with a set `pick`; new: `draftAgain`                                      |
| Personality | As today                                                  | As today; new: `draftAgain`                                     | `edit`, as today. No `draftAgain`: a given personality is sent to the model as settled |

- **Out of date and the person's** (`keep-1`): `keep` joins what the last column gives. A positioning made on older answers is such a node, and not an empty one as today: `keep`, `edit` with the statement in use, `skip`; with a set on the new answers `pick` and `draftAgain`, else `draft` when there is a value answer. `writeOwn` goes there: `edit` is the way to other words.

- `edit` on an answered node is the text in use. Beside `pick` it is also each draft's, as the tiles have it today.
- A skipped node keeps its rules, without `skip`.
- `draft` and `draftAgain` never stand together. `draft` stays the lime button of an empty node; `draftAgain` is a quiet one.
- **`withoutHeld`** takes `draftAgain` away as it takes `draft`: a step that is under way, or whose sources are missing or out of date, is not offered. It leaves `keep`: that costs nothing and calls no model.
- `needsValue`, `gate`, `skipped` and `stale` do not change.

## 5. The migration

```sql
DROP INDEX "business_positioning_choice_one_agreed";
DROP INDEX "business_draft_one_per_basis";
CREATE INDEX "business_draft_intake_job_created_idx"
  ON "business_draft" USING btree ("intake_id", "job", "created_at");
ALTER TABLE "business_draft" DROP CONSTRAINT "business_draft_options_check";
ALTER TABLE "business_draft" ADD CONSTRAINT "business_draft_options_check"
  CHECK (jsonb_typeof("options") = 'array' and jsonb_array_length("options")
    between 1 and (case when "job" = 'verbal-draft' then 4 else 3 end));
-- keep-1: a choice may name a draft of older answers, still of its own workspace
ALTER TABLE "business_draft" ADD CONSTRAINT "business_draft_id_workspace_unique"
  UNIQUE ("id", "workspace_id");
ALTER TABLE "business_positioning_choice" DROP CONSTRAINT "business_positioning_choice_draft_fk";
ALTER TABLE "business_positioning_choice" ADD CONSTRAINT "business_positioning_choice_draft_fk"
  FOREIGN KEY ("draft_id", "workspace_id")
  REFERENCES "business_draft" ("id", "workspace_id") ON DELETE cascade;
ALTER TABLE "business_draft" DROP CONSTRAINT "business_draft_id_intake_workspace_unique";
-- keep-1: the frame a logo was picked against; null on the rows there are
ALTER TABLE "logo_pick" ADD COLUMN "frame" jsonb;
ALTER TABLE "logo_pick" ADD CONSTRAINT "logo_pick_frame_check"
  CHECK ("frame" is null or (/* the terms of logo_round_frame_check */) is true);
```

- **Tried on 2026-12-25** on Postgres 17, after the 28 migrations of `cc2dcc7` and with rows of today in the tables: it runs in one transaction. After it a second agreement, a second draft on one basis, a draft with one option, a pick on new answers that names the old draft and a pick with a frame are taken. A draft of another workspace, no option or four, a pick with no draft, a text of one's own with one, and a frame that waits are refused as before. The app's role sees and adds rows of its own workspace only, and can change or delete none.
- **What the key gives up:** it proved that a pick's draft is of the pick's own answers, and now it proves the workspace. That the draft is of this project is the service's to hold (section 2), with a test. The old unique constraint goes only if no other key points to it by then.

- **One option in a row** is for ORV-388: a proposal from the chat holds a single text. The schema of each job still says how many it takes, so a positioning draft with one option is refused by the engine as today. ORV-376 lets `verbal-draft` hold one to four (its migration 0030); that stays, and only the floor of the other jobs goes from 2 to 1.

- ORV-363 and ORV-376 bring no other unique index on `business_draft`, so `business_draft_one_per_basis` is the one that goes. `business_foundation_entry_one_per_kind` stays: since ORV-363 it leaves out every kind that may be saved again.
- Grants, row security and policies stay: the app role may insert and select in both tables, and nothing else.
- It only widens, so every stored row passes. The way back needs a data step first; the head of the file says so, as 0028 does. An app from before PR S reads the new rows: it never asks for the new column, and a statement from an older set names no model there.
- `packages/db/src/schema/classification.ts` names the new column, with the tag that `logo_round.frame` has.
- The comments of `businessDraft` and `businessPositioningChoice` in `packages/db/src/schema/business.ts` say today that a second draft and a second agreement cannot be, and that a pick names a draft of its own answers. They change with it.

## 6. The panel

**Positioning** (`PositioningSection` in `business-node-view.tsx`). Four places read `passed` and take the section away once agreed:

| Line       | Today                                           | Then                                                                 |
| ---------- | ----------------------------------------------- | -------------------------------------------------------------------- |
| 236, 249   | The heading gets the focus when the gate passes | When the statement in use changes, so also on a second pick          |
| 285 to 287 | An agreed positioning closes the editor         | A save that landed closes it, as `editorDone` does for the core idea |
| 548, 568   | No failure line and no controls once agreed     | Both stay while the view offers a control                            |

- The lower row of an answered positioning is "แก้ไข" / "Edit" (`panel.edit`). It opens the editor with the statement in use. The save sends `edited` with `from` when there is one, else `written`.
- `data-next-action` marks a pick only while nothing is agreed.

**Core idea** (`core-idea-view.tsx`): line 128 becomes `const options = node.options;`. Its lower row has "แก้ไข" / "Edit" already.

**Both:** the drafts stay under the statement. The one in use carries a small `Badge` "ใช้อยู่" / "In use" in the place of "ใช้ข้อนี้" / "Use this one"; its own "แก้ไขข้อนี้" / "Edit this one" stays.

**The new set** (`NodeSlot` in `node-mark.tsx`). When the view offers `draftAgain` and the slot has no button of its own, it shows a quiet one: `Button` ghost, sm.

| Case                                          | Button                                                                                     | Line under the state                                                                                                               |
| --------------------------------------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| A set is there and the node is answered       | `panel.draftAgain`, "ร่างใหม่ ราว {amount}"                                                | `panel.keeps`, "ที่คุณเลือกไว้ยังอยู่"                                                                                             |
| A set is there and nothing is answered        | The same                                                                                   | New `panel.replaces`: "ชุดใหม่จะแทนชุดนี้" / "The new set replaces this one"                                                       |
| Answered in their own words, no set           | New `panel.draftFirst`: "ให้ AI ช่วยร่าง ราว {amount}" / "Draft it for me, about {amount}" | `panel.keeps`                                                                                                                      |
| Core idea or personality, and both are drafts | The same                                                                                   | And new `panel.together`: "บุคลิกของแบรนด์กับแนวคิดหลักร่างพร้อมกันในครั้งเดียว" / "Personality and Core idea come from one draft" |
| Under way over an answered node               | It loads                                                                                   | New `panel.draftingSet`: "กำลังร่างชุดใหม่" / "Drafting a new set", and `panel.keeps`. The node keeps its value and gets no ring   |
| The new set has come                          | Back to the first row                                                                      | New `panel.newSet`, said once in the slot's status region: "ชุดใหม่มาแล้ว" / "A new set is here". The focus stays where it is      |
| The try failed                                | Back to the first row                                                                      | The reason, in the words `failureReason` has                                                                                       |

The press goes where every paid press goes: `ask(step)` in `ProjectBoard.tsx`, so `runStep` with `by: "person"` and `seen`.

**Keep it as it is** (row 13), in the same slot, for the positioning, the personality, the core idea and the logo; the colour's button keeps the place ORV-389 gave it (section 2). When the view offers `keep`, a second button stands beside the one with the cost, before it, and alone when there is no such button: `Button` secondary (the outline), sm, `panel.keep`, "ใช้ตามเดิม" / "Keep it as it is".

- The lines of the slot stay as they are: "ขั้นก่อนหน้าเปลี่ยนไป" and "ที่คุณเลือกไว้ยังอยู่".
- While the save runs the button loads and the slot's others wait. Then the mark goes, the slot's status region says once `panel.kept`, "เก็บของเดิมไว้แล้ว" / "Kept as it is", and the focus goes to the node's heading, because the button is gone.
- A refusal stands in the slot in the words a refused save has, and the button stays.
- A personality or a core idea that is out of date while the positioning is too shows no such button and one more line, `panel.lookFirst`: "ดู {node} ก่อน โนดนี้อาจไม่ต้องแก้" / "Look at {node} first. This one may need nothing then."
- **"บันทึก" / "Save" with the text unchanged** also sends the answer while the node is out of date (ORV-362, section 5). In every other case it closes without a call, as today. ORV-374 may bring this part and a word for it with its decision D29, before this card: then the words and the place here are those.

## 7. What else reads what changes

| Reader                                                                      | What to do                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/intent-engine/src/business/chat-board.ts:85` to `89` (ORV-369)    | It gives the model every drafted statement of the positioning. It must give them only while no statement is current (`current` stands two lines above). Else the chat reads three drafts beside the agreed one                                                                                                                                                                                                                                                                                                                                                                                                           |
| `node-mark.tsx:385`, `395`                                                  | None: the first draft stands on the card only while the node is a draft or being made                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `next-step.ts:115` to `144`, `199`                                          | The walk asks for the gate before it reads `pick`, so an agreed positioning with a set is never named. One that is out of date is: `writeOwn` is gone from it, and the walk would still name N2, "write your own", or N1, the paid draft. So the walk never names a node that is out of date: how many there are and the way to the first come before it (ORV-374, its F2). Check that they do; if not, PR S puts them there. The comment at line 199 says that `pick` is offered only while nothing of the person's is stored; it changes. The test gains an agreed positioning with a set, and one that is out of date |
| `view.ts:802`, `guidebook.ts:432`, `logo-mark-view.tsx:484`                 | None: they show the frame the picture was drawn from. Only `logoStandingOf` reads `against`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `guidebook.ts`; `book-pages.ts` (ORV-361, not pushed when this was written) | None in the first: it reads statements, never options. Check the second                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `business-fixtures.ts`, `run-fixtures.ts`                                   | New fields; one fixture with an agreed positioning and its set                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |

## 8. PR A: what the host tells the board

`CanvasBoard` gets one new prop. Without it nothing changes, in Storybook either.

```ts
export interface NodeActions {
  /** What can be done with this node now, in the order of the toolbar. */
  commands: readonly CommandId[];
  /** Another word for a command on this node: "วาดใหม่" for `node.draft` on the logo. */
  words?: Partial<Record<CommandId, string>>;
  /** Why an action is not there now, in one line. */
  why?: string;
}
export interface BoardActions {
  /** Every command the host can run: for the shortcut sheet, the search and the empty board. */
  all: readonly CommandId[];
  of: (nodeId: string) => NodeActions;
}
// CanvasBoardProps
actions?: BoardActions | undefined;
```

- `enabled(id, ctx)` says yes to the board's own commands of viewing and finding (`PRESENT_ALLOWED`, line 321), to a command that is in `of(node).commands` when it is about a node, and to a command in `all` when it is not. Nothing else.
- What is not enabled is left out of the toolbar, the menu, the search and the sheet, never shown grey (row 3). On a board without `actions` the menu keeps its grey items.
- The board runs none of these itself. It calls `onCommand(id, { nodeId })`, and the page does the work with the calls the panel makes.
- **The look and the ban are two things.** `readOnly` (`variant === "present"`, line 416) is both today, and `CanvasNode`, `NodePort`, `NodeToolbar`, `NodeGroup`, `CanvasControls`, `CommandMenu`, `BlockLibrary` and `context.ts` read it. The look stays with `data-variant="present"`, so no style changes. What may be done is asked through `enabled` alone. ORV-382 (its section 8) needs the same split and starts from this one.
- The page builds `actions` from the view in one pure function, `boardActionsOf(view, run)` in `packages/design-system/src/examples/board-actions.ts`: a node offers `node.draft` exactly when `stepOffered` is true for its step and the control is on that node, `node.edit` when it offers `edit`, `writeOwn` or `describe`, `node.open` always, `node.ask` when the chat is on.

| Node                                  | Toolbar, in this order                                          |
| ------------------------------------- | --------------------------------------------------------------- |
| Positioning, core idea                | Ask AI, Draft again, Edit text, Details                         |
| Personality                           | Ask AI, Draft again while it is a draft, Edit text, Details     |
| A node from the form or made by rules | Ask AI, Edit text where the panel has an editor for it, Details |
| Logo, mood board (PR B)               | Ask AI, Draw again, View large, Download, Details               |
| Colour (PR B)                         | Ask AI, Draft again, Details                                    |

ORV-372 puts "เชื่อมไปยัง" / "Connect to" before Details. Six is the most.

**`why` (row 6),** first match: the node is being made: "AI กำลังร่างโนดนี้ รอสักครู่" / "AI is drafting this node. One moment."; what it rests on is missing or out of date: "รอ {nodes} ก่อน จึงจะร่างได้" / "Waits for {nodes} before it can be drafted"; the last try ended because AI is not set up or the month's budget is spent: the words `failureReason` has. Nothing in the MVP locks a node.

## 9. The commands

`packages/design-system/catalog/commands/canvas.yaml` gains six, and three change.

| Id                | Words                                 | Key | Scope | Surfaces                                 |
| ----------------- | ------------------------------------- | --- | ----- | ---------------------------------------- |
| `node.ask`        | ถาม AI / Ask AI                       | `/` | node  | command menu, context menu, node toolbar |
| `node.draft`      | ร่างใหม่ / Draft again                | `R` | node  | command menu, context menu, node toolbar |
| `node.edit`       | แก้ข้อความ / Edit text                |     | node  | command menu, context menu, node toolbar |
| `node.view-large` | ดูภาพใหญ่ / View large                |     | node  | command menu, context menu, node toolbar |
| `node.download`   | ดาวน์โหลด / Download                  |     | node  | command menu, context menu, node toolbar |
| `board.open-book` | เปิด Brand Book / Open the Brand Book | `B` | board | command menu, context menu               |

- **Changed:** `node.open` reads "รายละเอียด" / "Details" in place of "เปิดรายละเอียด" / "Open". `board.zoom-to-fit` and `board.command-menu` also stand on the context menu.
- **`host: true`**, a new optional key of a command: only a host can run it. `surfaceCommands` leaves such a command out unless the host's `all` holds it, so the boards in Storybook keep their lists. The six have it, and `since: E4-4`, so that they are available at once.
- The registry's keys hold over the prototype's where they differ (`1`, `0`, `M`, `T`). `node.mention` and `board.open-chat-here` stay: with a node picked, `/` is `node.ask`; with none, it opens the same box for the whole brand.
- Single letters work only while the focus is on the board and not in a field (WCAG 2.2, 2.1.4), as today.
- **Tests that hold the lists:** `surfaces.test.ts` (every available command renders on each surface it names) passes the six as the host's; `tests/check-commands.test.ts` refuses an English label with a word of two or more capitals, so "AI" becomes the one it allows.

## 10. The toolbar and the right-click menu

- **`toolbar-form-1`:** icon and word when the bar fits the board's width less 8 px on each side; the icons alone when it does not. Measured when a node is picked and when the board changes size. With the icons alone the words stay in the tooltip and in the accessible name.
- **`toolbar-place-1`:** 8 px above the card, in the 72 px that ORV-380's layout keeps between two cards, and hidden from far; under it when its top is less than 76 px from the board's; never over the edge of the board or under the open panel.
- **`toolbar-keys-1`:** one Tab stop, then ArrowLeft, ArrowRight, Home and End. Escape goes back to the node.
- `why` stands in the bar as a line of text, after the commands and a thin divider, and `aria-describedby` ties it to the bar.
- **Look,** from the approved prototype: padding 4 px, gap 2 px, radius 16 px; a button 32 px high, its padding 10 px, the gap between icon and word 6 px, radius 12 px. The values go into the `toolbar` tokens, never into the component. No text under 12 px.
- **One icon map** for the toolbar and the menu, `src/commands/glyphs.tsx`; the toolbar's own `GLYPH` moves there.
- **The menu:** the node's title heads it; the icon stands before the word, the key on the right. 228 to 340 px wide, padding 6 px, radius 16 px; an item's padding 8 by 10 px, radius 10 px. On the empty board: Open the Brand Book, Search, Zoom to fit, and what ORV-382 adds.
- **The "…" in a node's header** (the header is ORV-380's) opens the same list under the button, as in the prototype: one function builds the items for both. ORV-380 brings the button with its own list (`node.menu.*`: open this node, the nodes it comes from, the nodes it goes on to, each a jump) and Shift+F10 on a focused card. Those items stay, and the actions of this card stand over them, with a divider. A person with a touch screen, a keyboard or a screen reader has it there (row 7).
- A long press opens it on a touch screen, as Radix gives it.

## 11. The tool rail, the search and the shortcut sheet

- **The tool rail comes with this PR,** the first card that has tools for it. ORV-379 draws none and keeps 56 px free at the left edge (operations, 2026-12-25). It is `CanvasControls` with `position="side"`: upright, in the middle of the left edge and 12 px from it, with the commands that move no viewport, as `center` holds the ones that do.
  - Here it holds search and shortcuts, and the button of the step list if ORV-379 gave that a place for the time being. ORV-382 puts select, hand and note above them, ORV-383 the picture after the note, a divider between the groups.
  - `aria-orientation="vertical"`, one Tab stop, then ArrowUp, ArrowDown, Home and End. The name and the key of a tool stand in its tooltip, on the right.
  - Look, from the approved prototype: padding 4 px, gap 2 px, radius 16 px; a button 32 by 32 px, radius 12 px, its icon 18 px; the tool that is on in the selection colours. So it ends 54 px from the edge.
- **One list** when the host passes `actions`: Mod+K and Mod+F open the same one. Groups in this order: nodes ("โนด" / "Nodes"), the Brand Book once something is typed (PR B), commands. Without `actions` the two modes stay.
- **Found by its content (row 5):** `NodeContent` gains `lines?: readonly string[]`, the texts that stand on the node in the page's language, built in `business-graph.ts` from the view: the statement, the drafts, the answers, the name, the words. The match is today's `matches` on the title, the kind and each line. The row shows the first line that matched, cut around the match.
- **A row:** icon, name, the line that matched, and on the right the stage of a node or the key of a command. The match itself is bold in primary ink, without a colour of its own.
- Choosing a node calls `jumpToNode` and picks it. The panel follows when it is open.
- Placeholder: "พิมพ์ชื่อโนด ข้อความบนโนด หรือคำสั่ง" / "Type a node's name, words on it, or a command". Nothing found: "ไม่พบ ลองพิมพ์ชื่อโนดหรือคำสั่ง" / "Nothing found. Try the name of a node or a command."
- **Look:** 580 px wide, 9 % of the height from the top, the results at most 44 % of the height, then they scroll.
- **The sheet** lists `actions.all` and the board's own commands, by scope, and no line that says "not available yet".

## 12. The pick on the node

**`OptionPager`**, new: `packages/design-system/src/components/option-pager/`, with its catalog entry and stories in the same PR.

```ts
export interface OptionPagerProps {
  /** 1 to `of`. */
  at: number;
  of: number;
  onChange: (at: number) => void;
  /** Names the group for a screen reader: "ตัวเลือกของ จุดยืน". */
  label: string;
}
```

`role="group"`; two `Button`s, ghost, sm, icon only, "ตัวเลือกก่อนหน้า" / "Previous option" and "ตัวเลือกถัดไป" / "Next option"; between them "ตัวเลือก 1 จาก 3" / "Option 1 of 3" in a polite live region. It goes round at the ends. It holds no state and saves nothing.

**On the text nodes** (the body "text" of ORV-380). Which draft is looked at is state of the page, kept for each node while the board is open. "Quiet" here and in section 14 is the outline: `Button` secondary, sm.

| The node                                | Line under the title | Below the text                                                                                                                                                 |
| --------------------------------------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Being drafted                           | "กำลังร่าง"          | Nothing                                                                                                                                                        |
| A set, no answer                        | "รอให้คุณเลือก"      | The pager; "ใช้ข้อนี้" dark; "ร่างใหม่" quiet                                                                                                                  |
| Answered                                | "เลือกแล้ว"          | "เปลี่ยน" / "Change" quiet when there is a set; "ร่างใหม่" quiet                                                                                               |
| Answered, after "เปลี่ยน"               | "เลือกแล้ว"          | The pager, open at the one in use, which reads "ใช้อยู่" / "In use"; on another one "ใช้ข้อนี้". Escape or a pick closes it                                    |
| Out of date, theirs                     | "ต้องดูใหม่"         | "ใช้ตามเดิม" an outline when the view offers `keep`; "ร่างใหม่" dark after it when it offers `again`                                                           |
| Out of date, AI's draft                 | "ต้องดูใหม่"         | The pager; "ใช้ข้อนี้" an outline; "ร่างใหม่" dark when the view offers `again`                                                                                |
| Out of date, and the positioning is too | "ต้องดูใหม่"         | The line "ดู {node} ก่อน" of section 6 alone: no pager and no button, whoever made it. What is picked now would be marked again by the look at the positioning |
| A new set on its way over an answer     | "เลือกแล้ว"          | "กำลังร่างชุดใหม่" in the tray, no button                                                                                                                      |
| A try that ended over an answer         | "เลือกแล้ว"          | The reason as one line above the text, on a neutral ground; the buttons of an answered node                                                                    |
| Their own words, no set                 | "เลือกแล้ว"          | "ให้ AI ร่าง" an outline                                                                                                                                       |
| A failed try, no set                    | "ร่างไม่สำเร็จ"      | The reason, "ลองอีกครั้ง" / "Try again"                                                                                                                        |
| Empty, can be drafted                   | As today             | "ให้ AI ร่าง" dark                                                                                                                                             |

- **The arrows stand still.** While the pager is there, the drafts lie in one grid cell, all but the one that is looked at `visibility: hidden`, so the card has the height of the longest. Turning the pager moves no card and no link.
- **Where the buttons stand:** at the end edge of the foot, the dark one last. Beside "AI ร่าง" when they fit (Thai, 320 px wide), else in a row of their own under it (English).
- A pick sends what the panel's "ใช้ข้อนี้" sends: `choosePositioning` or `enterFoundation` with the draft and its option. "ใช้ตามเดิม" sends `keepRequestOf`, as the panel does. After the save `router.refresh()` brings the node and the panel one view, so neither tells the other (row 1).
- While a save runs, the button loads and the others wait. A refusal stands as one line on the node, in the words of the panel.
- The buttons carry `nodrag nopan`, so a press on them never moves the board or the node.
- The prototype's "ถาม AI ว่าทำไม" on a failed node is left out: the chat is not told why a draft failed, and the node says it in words.

## 13. Clicks, keys, the chat and the new draft

- **One click picks** the node and shows its toolbar. A double click, Enter and "รายละเอียด" / "Details" open the panel. An open panel follows the pick. Space picks the node that has the focus. A click on the empty board lets go. Escape closes one thing at a time: an open pager, the pick, the panel, the chat.
- "Picked" becomes state of its own beside `open` in `BusinessBoardScreen`. `onNodeClick` opens the panel on a `present` board today (`CanvasBoard.tsx:1356`). Every test and end-to-end walk that opens a step with one click changes: search for them before the estimate.
- **Ask AI (row 4):** `node.ask` picks the node, opens the box of ORV-385 with its `scope` on that node, and puts the focus in the field. From then on the scope follows the pick; with nothing picked it is the whole brand. ORV-385 ties the scope to the open step before this card.
- **The dialog (row 2),** `RedrawDialog` in `src/examples/`, on our `Dialog`:
  - title: "ร่าง {node} ใหม่" / "Draft {node} again", or "วาด {node} ใหม่" / "Draw {node} again";
  - what stays: with an answer "ที่คุณเลือกไว้ยังอยู่ จนกว่าคุณจะเลือกใหม่" / "What you chose stays until you choose again", else "ชุดใหม่จะแทนชุดนี้" / "The new set replaces this one";
  - what else the same call fills, by `RUN_STEPS[step].fills` (Personality and Core idea);
  - what it marks: "อีก {n} โนดจะต้องดูใหม่ และยังไม่ถูกร่างใหม่" / "{n} more nodes will be out of date. They are not drafted again." The number is 0 when the node is answered, and the line is left out then;
  - one button with the cost: "ร่างเฉพาะ {node} ราว {amount}" / "Draft {node} only, about {amount}". `runEstimate([step])` gives it, or `estimateRound` for the logo. With no price there is no button.
- The press is `ask(step)`, and the dialog closes when the answer is `started`. **The dialog says only what `runStep` knows before it claims.** With `not-now` the page reads the board again, as the panel does today: when the node still offers a draft the dialog shows the cost of now, else the line `why` of section 8. No session, too many presses (`write`), no connection, a server that does not answer: the line the panel has for it, with the button again.
- **The limit of the drafts (`ai-read`, for the logo `logo-image`) and the spend cap are not among these.** The door reads them after `runStep` has answered `started` (`runClaimedStep`), so they end the try: the node says why in the words of `failureReason`, what stands on it stays, and nothing was spent. `runStep` gets no such check of its own: it would ask the same question twice, and the answer could still change before the door asks.
- **The number of nodes** is `previewOf(saved, step.fills with null).outOfDate.length`, from `business/board-diff.ts` of ORV-388 (section 8 of its tech notes): `null` stands for a draft nobody has seen yet. Its engine can be built before this PR. If it is not in `develop`, this PR builds that file as it stands there: there is one list, not two. The page asks for it when the dialog opens, or finds it in the view: the builder chooses, and no model is called.

### `line-1`: what the line at the top says (row 14)

ORV-379 (its `design.md`, section 6) builds the line with its states, its second line and the case of an open node. Those hold. This card adds one state, the nodes that are out of date, before "No run: the next step", and its two buttons.

The line is `RunLine` of ORV-374, in the place ORV-379 gives it. `runLineOf` decides what it says, and the first plane of the step list says the same with the same buttons. As today the line stands only while that plane is not on screen, so nothing is said twice. The first of these that holds:

1. **The run:** on, stopping, stopped, offline, refused, or a step that failed. As they are. One exception: a step that failed in a round a person began again (`run-again-1`, point 8) does not hold the line. Its node says why and is still out of date, so point 2 counts it, with the way to it. When nothing is out of date, as after a failed first step, the line shows the failure all the same.
2. **New, `stale`:** "มี {n} โนดที่ต้องดูใหม่ ยังไม่มีการร่างใหม่เอง" / "{n} nodes are out of date. None is drafted again by itself." (for one: "1 node is out of date. It is not drafted again by itself."), with "ดูโนด" / "Show the node". `n` counts every node whose standing is `changed`. The button goes to the first of the person's own in the order of the path, else to the first, and picks it (`jumpToNode`). PR B adds the paid button (section 14).
3. **New, with the step list closed: the run's offer** (`view.run.offer`, which `RunOffer` shows in the list): "ยังไม่ได้ร่าง {n} โนด" / "{n} nodes are not drafted yet" (for one: "1 node is not drafted yet"), with "ให้ AI ร่าง ราว {amount}" / "Let AI draft, about {amount}", dark. `n` counts the nodes its steps fill that hold nothing. The press is the one of the list, `onOffer(steps)`.
4. **The end of a run,** `done` and `part`. As they are.
5. **New, with the step list closed:** the next step of `nextStepOf` in the words the plane has for it, with its button. When no step is left: the words of D1 or D2, how many pages the Brand Book has (the reader's own number, ORV-361) and "เปิด Brand Book" / "Open the Brand Book".

ORV-374 brings the count to the step list (its F2), and ORV-379 may bring points 3 and 5. Where either has a state or a word for one of these, that holds and this PR adds the rest. **On a phone,** under 640 px, the button goes under the words at full width, so the words have the whole line. Checked at 390 x 844 in both languages with the longest sentence of the line: in English it grew to five rows beside its button (look check of ORV-379).

The line is `role="status"`, so a pick that puts nodes out of date is told there and needs no toast.

## 14. PR B: colour, pictures and the nodes after

- **Colour:** the body `NodeSwatches` shows one of the three sets; the pager and "ใช้ชุดนี้" / "Use this set". The save is the one of ORV-363.
- **Logo:** `NodeImages` shows one picture large beside the others; a press on a small one looks at it, "ใช้ภาพนี้" / "Use this picture" saves it (`pickLogoDraft`). "ดูภาพใหญ่" opens the viewer the panel has. "ดาวน์โหลด" is the download of ORV-364 with its word "ฉบับร่าง". Out of date and theirs: "ใช้ตามเดิม" beside "วาดใหม่", as on the text nodes.
- **Mood board:** "วาดใหม่" and "ดูภาพใหญ่". There is nothing to pick on it.
- **The Brand Book in the search:** a page is found by its title or by "หน้า 12" / "page 12", from `BOOK_PAGES` with only the pages the brand has. Its chapter stands on the right. Choosing it opens the reader at that page.

### The lists of rows 9 and 14

Two pure functions in `business/redraw.ts`, for the page and the server alike:

```ts
export interface RedrawPlan {
  /** In the order they are drafted. `cents` is the estimate of the step, rounded up. */
  steps: readonly { id: RunStepId; nodes: readonly RunNodeId[]; cents: number }[];
  /** The sum of the lines and not of the estimates, so that what a person reads adds up. */
  cents: number;
}
/** Row 9: this node, and the nodes after it that use it. Null when none follows, or without a price. */
export function redrawFrom(saved: SavedBusiness, node: RunNodeId, prices?): RedrawPlan | null;
/** Row 14: the nodes that are out of date, and no other. Null while one of them is the person's. */
export function redrawStale(saved: SavedBusiness, prices?): RedrawPlan | null;
```

- **`redrawFrom`** begins with the step of the node and looks for the next one until none joins. A step joins when, after drafts of the steps before it that nobody has seen yet, the view would offer it (`stepOffered`) and one of its nodes
  - goes out of date by them, or
  - is out of date already and rests (`RUN_STEPS[step].restsOn`) on a node they make anew. A node of the person's own is not made anew: it keeps what it holds.

  The state after such a draft is the one `previewOf` of ORV-388 builds with `null` (section 8 of its tech notes): one function for both. `outOfDate` of `previewOf` alone is not enough here, because it leaves out what was marked before.

- **`redrawStale`** takes the steps of the nodes whose standing is `changed`. A step that would still wait when the ones before it are done is left out.
- `nodes` are the nodes a step fills, without a personality that the person has given: the call takes that one as settled.

Tried on 2026-12-25 on the rules of `cc2dcc7`, with its three steps:

| The board                                                                 | Press                | Drafted                                                                               |
| ------------------------------------------------------------------------- | -------------------- | ------------------------------------------------------------------------------------- |
| A run has ended, nothing is picked                                        | From the positioning | Positioning 1, personality and core idea 2, logo 22 cents: US$0.25                    |
| The same                                                                  | From the core idea   | Personality and core idea, logo: US$0.24                                              |
| Everything is picked                                                      | From any node        | That node alone, so there is no second choice                                         |
| The positioning is a draft, the personality and the core idea are theirs  | From the positioning | Positioning, personality and core idea. Theirs stay; the logo rests on them and stays |
| Another positioning is picked over a finished run                         | The line at the top  | Personality and core idea, US$0.02. Then the logo is out of date: US$0.22             |
| Personality and core idea were drafted again alone, so the logo is marked | From the core idea   | Personality and core idea, logo: the second case above                                |

**The dialog of row 9** (`RedrawDialog`) has two choices, each in a frame of its own:

- "ร่างเฉพาะ {node}" / "Draft {node} only", under it "อีก {n} โนดจะต้องดูใหม่ และยังไม่ถูกร่างใหม่" as in section 13; the dark button "ร่างโนดนี้ ราว {amount}" / "Draft this node, about {amount}".
- "ร่างโนดนี้ และโนดถัดไปที่ใช้ผลของมัน" / "Draft this node and the nodes that use it", under it one line for each step with its nodes and its cost over the whole width, then the outline "ร่างทั้ง {n} โนด ราว {amount}" / "Draft all {n} nodes, about {amount}".
- The line at the top of the dialog: "ชุดใหม่จะแทนชุดนี้" / "The new set replaces this one". When a node of the list is the person's own: "ที่คุณเลือกไว้ยังอยู่ จนกว่าคุณจะเลือกใหม่ ที่ยังเป็นร่างจะถูกแทนด้วยชุดใหม่" / "What you chose stays until you choose again. What is still a draft is replaced."

**The button of row 14** on the line: "ร่างใหม่ {n} โนด ราว {amount}" / "Draft {n} nodes again, about {amount}", dark, after "ดูโนด". It opens the same dialog without choices: "ร่างโนดที่ต้องดูใหม่" / "Draft the nodes that are out of date", "ชุดใหม่จะแทนชุดที่ AI ร่างไว้" / "The new sets replace the ones AI drafted", the lines, and "ร่างทั้ง {n} โนด ราว {amount}". With one step in the plan it opens the dialog of section 13 for the first node of that step, which names what the same call fills beside it, and the press is `ask(step)`: no second round of the run is needed for one step.

What stands in the way today: the run claims each step once for a set of answers (`business_run_event_one_run_claim`, `claimedByRun` in `run.ts`), and only a step whose nodes hold nothing. A second run over filled nodes is refused twice.

`run-again-1`, to check against round 4 first:

1. `business_run_event` gains `round`, a small whole number, 1 on every row there is. A `started` that begins again has the next number. Going on after a stop keeps the number, and a claim carries the number of the round it is in.
2. The unique index of the run's claims becomes one for each answers, step and round. "Once" then means once in a round, and the database still guards it.
3. In a round above 1 the run takes the steps of its `started`, in order, when they are not claimed in this round, not running and not waiting, whatever their nodes hold.
4. `paysAgain` is also true for a claim of the run in a round above 1: the person saw that cost and pressed.
5. `setRun({ to: "on", again: { from, steps }, seen })` begins it, with `from` the node or `"stale"`. The server works the plan out again with the same function and refuses when its steps are not the ones the person was shown, as it does for the offer (`sameOffer`).
6. Stop, go on and the spend cap stay as they are.
7. The progress does not. Today `filled` of `total` counts the nodes that hold something, and in such a round every node does from the start. In a round above 1 both count the round: `total` the nodes of its steps, `filled` those whose step ended `done` in it, and the words are "ร่างใหม่แล้ว {filled} จาก {total} โนด" / "{filled} of {total} nodes drafted again".
8. When a step fails in such a round, the ones that rest on it wait, so the run ends. Its node says why, and the line at the top counts what is still out of date (`line-1`, point 1).

## 15. Builder tasks and tests

| Task | PR  | Files                                                                                                                                                                                                    | Overlaps               |
| ---- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| S1   | S   | `packages/intent-engine/src/business/run.ts`, `standing.ts`, `view.ts`, `foundation.ts` (`storedPayloadOf`), `keep.ts`, `chat-board.ts`, and the fixtures                                                | ORV-363, 364, 376, 372 |
| S2   | S   | `packages/db/src/schema/business.ts`, `logo.ts`, `classification.ts`, one migration with its snapshot and journal                                                                                        | ORV-363, ORV-376, 370  |
| S3   | S   | `packages/auth/src/draft-rows.ts`, `positioning.ts`, `brand-draft.ts`, `color-draft.ts`, `verbal-draft.ts`, `foundation.ts`, `business.ts`, `logo.ts`                                                    | S1, S2, ORV-364        |
| S4   | S   | `apps/web/app/business/positioning-actions.ts`, `brand-draft-actions.ts`, `logo-actions.ts` (`pickLogoDraft`), `[projectId]/ProjectBoard.tsx`; `apps/web/server/color-door.ts`, `verbal-door.ts`         | S1, S3                 |
| S5   | S   | `packages/design-system/src/examples/business-node-view.tsx`, `core-idea-view.tsx`, `identity-frame-view.tsx`, `node-mark.tsx`, `color-view.tsx` (with ORV-396), the messages of both languages, stories | S1, ORV-380            |
| A1   | A   | `catalog/commands/canvas.yaml`, `scripts/build-commands.ts`, its generated module, `src/commands/index.ts`, `src/commands/glyphs.tsx`                                                                    | ORV-382                |
| A2   | A   | `canvas-board/CanvasBoard.tsx`, `context.ts`, and the seven components that read `readOnly`                                                                                                              | A1, ORV-382, ORV-372   |
| A3   | A   | `node-toolbar/`, `canvas-context-menu/`, `command-menu/`, `shortcut-sheet/`, `canvas-controls/`, `menu-item.tsx`, the `toolbar` and `menu` tokens, catalog entries, stories                              | A1, A2                 |
| A4   | A   | `option-pager/`, its catalog entry and stories; the pick on the text body                                                                                                                                | ORV-380                |
| A5   | A   | `src/examples/board-actions.ts`, `business-graph.ts` (`lines`), `business-board.tsx`, `run-line.tsx` (`line-1`), `RedrawDialog`; `ProjectBoard.tsx`                                                      | A2 to A4, ORV-385      |
| B1   | B   | The picks on `NodeSwatches` and `NodeImages`, view large, download                                                                                                                                       | ORV-363, 364, 370      |
| B2   | B   | `redraw.ts`, `run.ts` (`run-again-1`), the migration, `packages/auth/src/run.ts`, `run-actions.ts`, the second choice of the dialog, the paid button of the line                                         | ORV-388                |
| B3   | B   | The pages of the Brand Book in the search                                                                                                                                                                | ORV-361, ORV-366       |

| Row | Proof                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `ProjectBoard.test.tsx`: a pick on the node sends the same request as the pick in the panel, for each of the four nodes. Stories: the pager forwards, backwards and round the ends, with no save, and with the arrows at the same place on a short and on a long draft                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 2   | Stories: the dialog with a cost, after `not-now`, with no connection, with no price; the node after a limit and after the cap said no, its set and its answer still there. `run-actions.test.ts`: no claim before the press                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 3   | `surfaces.test.ts`: with `actions`, every surface shows exactly the enabled ones; without, the lists of today. No item of a board with `actions` is disabled. The right click and the "…" of one node give the same list                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 4   | `ProjectBoard.test.tsx`: `node.ask` sets the scope and the focus                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 5   | `CommandMenu` stories: found by title, by a line, by a page; nothing found. Thai with no spaces                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 6   | `board-actions.test.ts`: `why` for each case of section 8                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 7   | A story that walks the toolbar with the arrow keys; `board-actions.test.ts`: every command of a node is also in the command menu                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 9   | `redraw.test.ts`: each case of the table in section 14; the button is the sum of the lines; without a price there is no plan. `run.test.ts`: a second round takes its steps once each, in order; a stop and going on pay for none twice; another list than the one shown is refused; the progress counts the round                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 11  | `positioning-actions.test.ts` and `business.integration.test.ts`: a second pick, an edit and an own text each make a row, and the newest is read; the same one again makes none; a skip after an agreement is refused; two picks at once give two rows and one order. A pick from an older set is saved. `standing.test.ts`: the core idea that rested on the old one is `changed`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 12  | `run.test.ts`: `paysAgain` for a person's live claim, for the run's, for an ended one, for one past its time. The doors: with a stored draft on the basis, a person's press calls the model once and saves a second row, and the run's claim calls nothing. A direct call of the door with no claim calls nothing. `brand-draft.integration.test.ts`: the newest on the basis is read; a row that cannot be read is passed over; the 21st row is not read. A failed press keeps the set and shows the reason, also over an answered node                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 13  | `standing.test.ts`: `keptFrameOf` and `drawnDiffers` hold together for every pair of frames in the fixtures; a kept logo is marked by the next change, and by none when that one is taken back. `keep.test.ts`: for each of the five nodes the request leaves the text or the hex, the label and the model as they were, and the node is no longer out of date; one press on the positioning clears a board whose form had one word put right; the personality, the core idea and the colour offer nothing while the positioning is out of date. `foundation.test.ts` and the integration test: a picked colour is kept after new answers, still as a pick, with its reason. `business.integration.test.ts`: a choice on new answers takes the draft of the newest choice, and no other older one, no other project's and no other workspace's. `packages/db/src/access.test.ts`: the two keys that change. `logo-actions.test.ts`: the frame comes from the project and a frame in the input is refused. Stories: the slot of each node with the button, while it saves, and after |
| 14  | `run-line.test.ts`: the order of `line-1`; the button goes to the first of the person's own, else to the first; no paid button while one is theirs. `redraw.test.ts`: `redrawStale` takes the marked nodes and no other. Stories: the line with one node and with five, with and without the paid button; with the step list closed the offer, the next step and the Brand Book                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

**Tests that hold the old rules** and change with PR S: `positioning-actions.test.ts:488`, `698`; `business.integration.test.ts:849`, `1246`, `1378`, `1388`; `brand-draft.integration.test.ts:307`, `348`, `473`; the cases of `standing.test.ts` that ask `offeredSteps` (its line 558); every fixture that names `brandDraftUnreadable`.

## 16. Security

For the review of PR S:

1. A second paid call for the same answers needs a live claim of the step with `by: "person"`. The door reads it from the store and has no field for it, so a door called by itself behaves as it does today. `by` is what the page sent to `runStep`, so a changed page can call every claim a person's, as it can press the button by itself. That is why the money is bounded by point 2 and not by this one.
2. The spend cap, `ai-read` and the claim's lock are not touched. The most a person can spend by pressing again and again is 10 calls an hour, about 15 US cents at the estimate of ADR 0009.
3. Rows: a draft is a row for each paid call. A choice is a row for each press that changes something, under the `write` limit (60 in 10 minutes), as the entries of ADR 0029 are. No read grows with them: `readChoice` and `readPositioning` take one row, `readBrandDraft` at most 20.
4. The two tables keep insert and select only, and their row security. A draft named by an entry is looked up in the caller's workspace and in the project's newest answers; any other id is the one `not-found`.
5. The texts of drafts and picks are people's and a model's: text children only, as today.
6. **Keep.** The database's key now proves the workspace of a pick's draft and no longer its answers, so the service holds the rest: a draft id is taken when it is of the project's newest answers, or when the project's newest choice names it, read under the project's lock. Everything else is the one `not-found`. The frame stored with a logo pick is worked out on the server from the project; the page sends ids only.

For the review of PR B: point 1 widens to a claim of the run in a round the person began, whose list the server worked out itself (`run-again-1`, points 4 and 5).

## 17. Documents that change with PR S

- **`docs/adr/0009-ai-through-openrouter.md`:** "one draft per intake" in the additions of 2026-11-19 (ORV-292) and 2026-12-24 (ORV-362), "one draft per intake and basis" in that of 2026-12-24 (ORV-368), and the same words in those of ORV-363 and ORV-376 (lines 220, 280, 301, 325 and 353 on ORV-376's branch). An ADR is not rewritten, so the builder of PR S adds one dated addition at its end: "'One draft per intake' and 'one draft per intake and basis' read from here on as ADR 0031, decisions 3 and 4: the run pays once for a basis, and a person's press may pay again, under `ai-read` and the spend cap each time."
- **The rule for the older papers:** a sentence that says a set of answers has one agreed positioning, or one text draft, gets the line "Changed by ADR 0031" beside it, and the old text stays. Find them with `git grep -n -i "one draft per\|one agreed\|no control\|out of scope" -- docs/specs/ORV-285 docs/specs/ORV-362 docs/specs/ORV-363 docs/specs/ORV-368 docs/specs/ORV-376` and read each hit. Known ones that carry the rule: D4 of the ORV-285 tech notes, `positioning-choice-1` in its spec, and `docs/specs/ORV-362/tech.md:74`. The search misses six lines that hold the rule in other words: `docs/specs/ORV-285/tech.md:109`, `247`, `415`, `463` and `480`, and `docs/specs/ORV-285/spec.md:161`.
- `docs/specs/ORV-368/tech.md:56` and section 15, "drafting positioning again for the same answers".
- `docs/specs/ORV-369/tech.md`, section 12, its last point.
- `docs/context/comfyui-canvas-reference.md:37`, on `claude/project-thread-xjnrtr`.
- **`docs/adr/0018-image-generation-provider.md`,** addition of 2026-12-24 (ORV-368): "When a value of the frame later differs from the board, the logo is marked out of date" does not hold for a logo the person kept (`keep-1`). One dated addition at its end says so.

**With PR B:** the same addition of ORV-368 to ADR 0009 says that the run starts each step at most once for one set of answers, held by the database. `run-again-1` ends that: a round the person began may start a step again. PR B brings one dated addition to ADR 0009 with the rule and what bounds its cost.

## 18. Known limits, and what to read again

- After an edit of a text that AI drafted, the label stays "AI ร่าง คุณเป็นคนเลือก" also when the person has replaced every word. The core idea does the same since ORV-368.
- Two doors called at the same moment with no claim can both pay, as today. The cap counts both.
- An older set cannot be seen again on the board.
- After the button of row 14 a node further on can go out of date by the new drafts, so the line can come back with it. That is on purpose: see the spec, Why, row 14.
- A logo that is kept after the name has changed still shows the old name, also in the Brand Book. The panel goes on naming what the picture was drawn from.
- `positioning-stale-1` marks a positioning after every new save of the form, also when only an answer it does not quote has changed. One press takes it off (row 13); a finer rule is not part of this card.
- **Read again before the work starts:** whether the brand words have a step in `RUN_STEPS` by then; the mood board of ORV-370; ORV-380, the body "text" and its places for a footer; ORV-379 and 387, the board page and `placeBoard`; ORV-385, the box and its scope; ORV-388, `board-diff.ts`; round 1's own last files.

Confirmation: the migration of section 5, the rules of `keep-1` and the two lists of section 14 were tried with throwaway code on 2026-12-25 (Postgres 17, `cc2dcc7`); the rest is not confirmed yet. Follow-up: the tests of section 15, the `security` review of PR S and PR B, the check of the words of a second set (section 3), and the pairs of pictures of row 10.
