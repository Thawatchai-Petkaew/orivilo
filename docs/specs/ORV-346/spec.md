---
issue: ORV-346 (https://tpetkaew.atlassian.net/browse/ORV-346)
lane: M (no contract change: the BusinessView shape, the public APIs of CanvasBoard, CanvasNode and PageHeader, and every token stay as they are; see "Contract and lane")
mode: POC mode short spec (`.claude/skills/ovl/SKILL.md`, section "POC mode")
version: 1.3
design: docs/specs/ORV-346/design.md v1.2 (commit 826e3e5)
---

# ORV-346: the business board says the next step

## Goal

On the business board, in every state of the path from a freshly told business to a complete guidebook, the screen names the one thing to do next (which node, which action, in Thai and English) and starts it in one press. No node is a dead end. The board's look is brought up to our Storybook bar by design v1.1, so that one person can walk from the intake to a guidebook with logo, colour and typography on staging with no help (horizon A's exit, `docs/plans/master-plan.md` section 6).

Why: on 2026-12-08 the owner told a new business on staging, landed on the board and was confused about what to do next (Jira ORV-346). The header said what had happened, not what to do; of the thirteen cards, five read "Not confirmed yet" and eight read that they wait for another node; nothing marked which node to open first; the first node showed his words on read-only cards with no action; only the Positioning node had actions. The master plan names this card as the one thing still blocking horizon A. The owner's line for the screen pass (2026-12-08) folds this gap into the board's pass rather than patching it apart, and sets the look bar used in row 19. This spec is not a guard on a tool call, so the guard frame does not apply.

Story: as a person who has just told ORIVILO about my business, I want the board to tell me what to do next and start it in one press, so that I reach my brand guidebook without help.

What is real and what is not: the next step is worked out by fixed rules from the saved view (`next-step-1`); no model chooses it, and the screen says so. The board itself makes no model call. Two actions it can point at start an AI call when the person presses them inside the node's view, as they do today: drafting positioning options (ORV-285) and drawing logo drafts (ORV-339, with its cost shown first). The board's own press only opens the view. The logo images in the fixtures are stand-ins, not drawn by an AI.

## Acceptance criteria

"Story play" means a play of a story of `Examples/Application: Business board` (`packages/design-system/src/examples/business-board.stories.tsx`), run in Thai and in English, built from a fixture view in the state the row names. "The region" is the part of the board screen that shows the next step, marked `[data-next-step]`; "the control" is the one control in it that starts the step, marked `[data-next-step-open]`. Where they sit and how they look is design v1.1 section 3 (open question 1). "The walk" is `next-step-1`; a state id (N1 to N14, D1, D2, X1, X2) is a row of `next-action-1` or of `path-end-1`. New copy is in "Strings". Which PR carries which row is open question 6.

<!-- prettier-ignore -->
| # | Given | When | User sees | Data effect | Check |
| --- | --- | --- | --- | --- | --- |
| 1 | The owner's case: a project saved from an intake that gave all six answers and the business type, nothing else stored (state N1) | The board loads | The region: "Next step" ("ขั้นต่อไป"), the node "Positioning" ("จุดยืน") and the action "Draft options from my answers" ("ร่างตัวเลือกจากคำตอบของฉัน"), and the control "Open Positioning" ("ไปที่จุดยืน") | None | Story play; unit test of the helper on the same fixture view |
| 2 | A fixture view in each state N1 to N14 | The board loads | The region names the node and the action that state's row of `next-action-1` gives, in each locale | None | Unit test: one fixture view per state N1 to N14, each giving exactly its row's node id and action key; story plays for N1, N3, N4, N9, N10, N12 and N13 |
| 3 | Any state N1 to N14 | The person presses the control (pointer, Enter, or Space) | The viewer dialog of the named node, titled with its node title, with the action's control focused and inside the visible part of the viewer at 1440 by 900 and at 360 by 740: the button the row names, or the first radio of the question the row names, or the first option's "Use this one" ("ใช้ข้อนี้") for N3, or the first draft's "Use this draft" ("ใช้ภาพร่างนี้") for N10 | None: the press saves nothing, drafts nothing and draws nothing | Story plays for N1, N4, N5, N9 and N10 at both sizes: `document.activeElement` is that control (the view's `[data-next-action]`) and its box lies inside the scroll region's box; a spy on `onDraft`, `onEnter`, `onDraw` and `onPick` counts zero calls |
| 4 | Row 3's open viewer | The person presses Escape | The viewer closes and focus returns to the control; the board's viewport does not move. A viewer opened from a node card still returns focus to that card (ORV-281 row 23) | None | Story play: focus target after Escape in both cases; the `.react-flow__viewport` transform unchanged |
| 5 | State N4 (Positioning agreed, nothing else stored) with the viewer open on Brand personality | The person describes the personality and saves | Once the view comes back, the region names Brand architecture and its question "Does this brand sit above or below other brands?" ("แบรนด์นี้อยู่เหนือหรืออยู่ใต้แบรนด์อื่นหรือไม่", `business.question.subBrands`), with no reload | The entry saved as today (ORV-291) | Story play with a fixture that swaps the view after `onEnter`; the region reads the new view |
| 6 | The viewer open on any of the thirteen nodes (Situation, Business core, Audience, Competitive frame, Positioning, Brand personality, Brand architecture, Name, Core idea, Logo type, Logo mark, Colour, Typography) while the walk names another node | It renders | Inside the viewer, the next step's node and action and one control that opens that node's view in place of this one, in a panel under the view's scroll region, labelled "Next step: {node}" ("ขั้นต่อไป: {node}"); when the walk names this node, no such control (its action is already there); in a D or X state, the guidebook link "Open the brand guidebook" ("เปิดคู่มือแบรนด์") instead | None | Story play over the thirteen node ids in state N4: twelve views show the control, Brand personality's does not; one play in D1 shows the link in each of the thirteen views |
| 7 | Any state, the four lead nodes Situation, Business core, Audience and Competitive frame | The board loads, and each of their views opens | No state line that promises a confirmation the screen cannot give: where `business.state.proposed` shows on those four today, the line reads "From your answers" ("จากคำตอบของคุณ"), by open question 2; "Skipped for now" and "Nothing given yet" stay; Positioning keeps "Not confirmed yet" | None: `node-state-1` and the view are unchanged; only the words on these four nodes change | Story play: the state line of each of the four cards and views |
| 8 | Any state | The board loads | The lede reads "Built from what you told us. Each step builds on the ones before it." ("สร้างจากสิ่งที่คุณเล่า แต่ละขั้นต่อยอดจากขั้นก่อนหน้า"); it never says that nothing is confirmed | None | Story play in N1 and D1; `messages.test` key check |
| 9 | Any state in which a card is in state `waiting` | The board loads | That card's line names the nodes it waits for by their titles, "Waits for {nodes}" ("รอ {nodes} ก่อน"), as today; the region never names a node whose state is `waiting` | None | Unit test: across the fixture views of row 2, the named node's state is never `waiting`; story play N1: the Brand personality card reads "Waits for Positioning" ("รอ จุดยืน ก่อน") |
| 10 | State D1: every node of the walk settled, none skipped | The board loads | The region: "Every step is done" over "See it all in your brand guidebook." ("ครบทุกขั้นแล้ว" over "ดูทั้งหมดได้ในคู่มือแบรนด์"), keys `business.next.doneTitle` and `business.next.done`, and the link "Open the brand guidebook" ("เปิดคู่มือแบรนด์") to the page's `guidebookHref`; no node named | None | Story play on the logo fixture `pickedView` (`logo-mark-fixtures.ts`), or a fixture the builder names if that one is not D1 |
| 11 | State D2: every node settled or skipped, at least one skipped | The board loads | "Every step is done or skipped ({count} skipped)" over "Open your brand guidebook now, or come back to a skipped step any time." ("ครบทุกขั้นแล้ว ข้ามไว้ {count} ขั้น" over "เปิดคู่มือแบรนด์ได้เลย ขั้นที่ข้ามไว้กลับมาทำเมื่อไรก็ได้"), keys `business.next.doneSkippedTitle` and `business.next.doneSkipped`, with `{count}` the number of skipped nodes, and the guidebook link | None | Story play on `pickedSkippedView` (Core idea skipped, `{count}` 1) |
| 12 | State X1: Brand architecture answered "Yes, it sits above or below other brands", no step left | The board loads | "This version cannot go on from Brand architecture." ("เวอร์ชันนี้ไปต่อจากโครงสร้างแบรนด์ไม่ได้"), then the node's own reason "A brand that sits above or below other brands needs a brand architecture study, which this version does not do yet." (`business.architecture.notInVersion`), and the guidebook link. X2 the same with Colour and `business.color.notDecided` | None | Unit test X1 and X2; story play X1 |
| 13 | Any state | The board loads, twice | The region carries "Picked by fixed rules from your board, not by AI." ("เลือกขั้นนี้ตามกฎที่ตั้งไว้จากสิ่งที่อยู่บนกระดาน ไม่ได้ใช้ AI"); the same view gives the same region on every load | None | Unit test: the helper called twice on each fixture view of row 2 gives equal results; the helper's module imports nothing from `openrouter*`, `*-actions` or any server module, and calls no clock or random source |
| 14 | The board, any state | The person presses with the pointer on a node card's title, its state line, a field name, and the card's empty padding; then focuses a card and presses Enter, then Space; then presses the open glyph | The node's viewer opens once for each gesture | `onNodeOpen` once per gesture with that node's id | Story play on one business node (Situation) and one foundation node (Brand personality); ORV-281 row 23 still passes. See the note under "Rules and bounds" |
| 15 | The board, keyboard only, light and dark | The person Tabs from the page top | Focus visible on every stop; after the header's two links, the control is reached before the board's dock; the region and the rail hold no other Tab stop; in D and X states the header holds one link (the list), then the region's guidebook link; the dock and the nodes follow in fill order as ORV-281 row 25 has it | Zero a11y violations | Story play with the a11y addon in N1 and D1, reading the Tab sequence in each |
| 16 | States N1 and D1, each locale, light and dark, at 360 by 740 and at 1440 by 900 | The board loads | The region and the control in view with no scroll; no sideways scroll | None | Story plays at both sizes: the control's box inside the window; `scrollWidth` at most `clientWidth` |
| 17 | The PR head | The checks run | Nothing | Every key of "Strings" that the PR adds (its PR column) in both catalogs (`packages/design-system/src/i18n/messages/en.ts` and `th.ts`); no middot and no em dash | `check-i18n`, `apps/web/i18n/messages.test.ts`, the copy check |
| 18 | The PR head | The checks run | Nothing | The plays of `business-board.stories.tsx`, `foundation.stories.tsx`, `expression.stories.tsx`, `core-idea.stories.tsx`, `logo-mark.stories.tsx` and the guidebook stories pass with no assertion removed or loosened, apart from those that read the lede or the four lead nodes' state line, each changed only to the copy of rows 7 and 8, and those that read the board's node positions, its whole-board fit, the node kind words or the edge names, each changed only to design B9 | `pnpm lint && pnpm typecheck && pnpm test && pnpm build`; `pnpm contrast` unchanged from `develop` |
| 19 | The changed board in states N1, N9, D1 and X1, light and dark, Thai and English, at 360 and 1440 | The designer reviews it | A board that meets our own Storybook bar: the story `Examples/Prototype: ORIVILO canvas` in dark and the tonal layers and rims of the current components | None | Designer visual sign-off recorded on the PR, with the screenshots |
| 20 | Staging, a person who has not seen the board, a new project | They tell the business and follow only the region from the board to the guidebook | At each step the region names where to go; they reach a guidebook with logo, colour and typography with no help | A project whose walk ends in D1 or D2 | Browser walk on staging, screenshots of each region state met (the owner's walk at G5) |
| 21 | States N1, N4, N9, D1 and X1 at 1440 by 900, 1280 by 800 and 360 by 740 | The board loads | At the first view every card, with its label, is whole inside the board box (16 px from its edges, clear of the dock) or wholly outside it; at 1440 the smallest board text is 10 px on screen in N1, N9 and D1 | None | Story play at each size: every `.react-flow__node` box (the thirteen nodes of row 6), grown to take its label, lies inside the board box inset by 16 px and 8 px clear of the dock's box (design 3.4), or has no point inside the board box; at 1440 the smallest computed font size times the viewport zoom over the text inside the board box, rounded to the nearest whole px, is at least 10 |
| 22 | Any state | The board loads | The board names its three stages, "What you told us", "Brand strategy", "Visual identity" ("สิ่งที่คุณเล่า", "กลยุทธ์แบรนด์", "หน้าตาแบรนด์"), each over a recessed ground holding its nodes | None | Story play: reads the three names, and that each node's box lies inside its stage's ground: What you told us holds Situation, Competitive frame, Business core, Audience; Brand strategy holds Positioning, Brand personality, Brand architecture, Core idea, Name; Visual identity holds Colour, Typography, Logo type, Logo mark (design 5A.2) |
| 23 | Any state with a stored value | The board loads | A card shows that value at rest (design section 5); a waiting or skipped card shows its state line only | None | Story play per kind of value of design 5.2: a lead node's first answer under its field label, the positioning statement, the personality, the architecture word, the working name, the core idea, the logo type word, the picked logo draft, the 2 by 2 logo drafts, the colour strip, the two faces; and one waiting card and one skipped card whose body holds the state line only |
| 24 | States N1, N4, D1, D2 (`pickedSkippedView`) and X1, each locale, at 1440 by 900 and at 360 by 740 | The board loads, and the person Tabs from the page top | At 1440 by 900 the path rail, named "Your path to the guidebook" ("ทางสู่คู่มือแบรนด์", `business.next.path`), lists the nine path nodes in the order of "Path states" (Positioning, Brand personality, Brand architecture, Name, Core idea, Logo type, Logo mark, Colour, Typography), each with a glyph, its node title and the word of its path state (`pathStateOf`, design 3.3): next "Next step" ("ขั้นต่อไป"), done "Done" ("เสร็จแล้ว"), waiting "Waiting" ("รอขั้นก่อนหน้า"), skipped "Skipped for now" ("ข้ามไว้ก่อน"), stopped "Stops here" ("หยุดที่นี่"), open "Not done yet" ("ยังไม่ได้ทำ"). In N1 and N4 exactly one row is current, the node the region names; in D1, D2 and X1 none is. N1: Positioning reads Next step, the other eight Waiting. N4: Positioning Done, Brand personality Next step, Brand architecture Not done yet, Name, Core idea, Logo type, Logo mark, Colour and Typography Waiting. D1: all nine Done. D2: Core idea Skipped for now, the other eight Done. X1: Brand architecture Stops here. At 360 by 740 there is no rail. No rail row is a Tab stop | None | Story plays at both sizes: at 1440 the rail's nine row titles and words in order as listed, the current row count (one in N1 and N4, zero in D1, D2 and X1), and no rail row in the Tab sequence; at 360 no element named `business.next.path` is rendered visible. Unit test: `pathStateOf` over each fixture view of row 2 gives exactly one node in state next, the node `nextStepOf` names |
| 25 | Each state N1 to N14, and D1, D2, X1 and X2 | The board loads | In an N state the card of the node the region names, and no other card, carries the next tile (design 5.3): "Next step" ("ขั้นต่อไป") over the action's words of that state's row of `next-action-1`; the tile holds no Tab stop. In a D or X state no card carries a tile. The view holds at most one inverse card | None | Story plays in N1, N9, N12 and D1, each locale: one `[data-next-tile]` inside the named node's `.react-flow__node` in N1 (Positioning, "Draft options from my answers" / "ร่างตัวเลือกจากคำตอบของฉัน"), N9 (Logo mark, "Draw four logo drafts" / "วาดภาพร่างโลโก้สี่แบบ") and N12 (Brand personality, "Describe the personality" / "บอกบุคลิกของแบรนด์", and none on Colour); zero in D1; the project `afterEach` inverse card check passes |
| 26 | State N4, the viewer opened from the Situation card | The person presses the pointer panel's button (row 6) "Open Brand personality" ("ไปที่บุคลิกของแบรนด์"), then presses Escape | After the press the same dialog shows the Brand personality view, titled "Brand personality" ("บุคลิกของแบรนด์"), with focus on its action control "Describe the personality" ("บอกบุคลิกของแบรนด์"); after Escape the viewer closes and focus returns to the Situation card, the card that first opened the viewer, and the board's viewport does not move (design section 8) | None | Story play in N4 from the Situation card, each locale: after the press the dialog element is the same one and `document.activeElement` is the view's `[data-next-action]`; after Escape it is the Situation card's node; the `.react-flow__viewport` transform unchanged |

## Rows that render nothing

- Rows: 17, 18

## Rows per PR

- PR 309: rows 1-5, 8-13, 15-18, 21, 24

## Path states (read from the code)

Read from `packages/intent-engine/src/business/view.ts` (`toBusinessView`, the controls of each node), `foundation-marks.ts` (`FOUNDATION_REQUIRES`, `entryAllowed`, `propagateMarks`), `positioning.ts` (`positioningGate`), `logo-image.ts` (`logoFrameOf`), `expression.ts` (`logoTypeOf`, `colorOutcome`) and the node views in `packages/design-system/src/examples/`. Path order is the fill order the board's Tab order already follows: Positioning, then Brand personality, Brand architecture, Name, Core idea, Logo type, Logo mark, Colour, Typography (`BUSINESS_NODES` last member, then `FOUNDATION_NODES`). The four lead nodes (Situation, Business core, Audience, Competitive frame) take no entry in the code and offer no control, so the walk never names them.

### next-action-1

A node's step, by the first row that matches it. A node in state `waiting` has no step. A node no row matches has no step.

| Id  | Node, when (read from the view)                                                                                                                                           | Node named         | Action as named on screen today (catalog key)                                                                                                            | What waits on it                                                                                                                                                           |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| N1  | Positioning: gate `open`, `positioning.skipped` false, `draft` in controls (value answer given, no stored draft of the newest intake)                                     | Positioning        | "Draft options from my answers" / "ร่างตัวเลือกจากคำตอบของฉัน" (`business.positioning.draft`)                                                            | Brand personality, Brand architecture, Name, Core idea, Logo type, Colour and Typography read "Waits for Positioning"; Logo mark reads "Waits for Core idea and Logo type" |
| N2  | Positioning: gate `open`, `positioning.skipped` false, neither `pick` nor `draft` in controls (no value answer; the card reads "Skipped for now" though the gate is open) | Positioning        | "Write my own" / "เขียนเอง" (`business.positioning.writeOwn`)                                                                                            | As N1                                                                                                                                                                      |
| N3  | Positioning: gate `awaiting-choice` (`pick` in controls)                                                                                                                  | Positioning        | "Pick one of the drafted options" / "เลือกหนึ่งข้อจากที่ร่างไว้" (new, `business.next.pickOption`); each option's button is "Use this one" / "ใช้ข้อนี้" | As N1                                                                                                                                                                      |
| N4  | Brand personality: state `empty`, `describe` in controls                                                                                                                  | Brand personality  | "Describe the personality" / "บอกบุคลิกของแบรนด์" (`business.identity.describe`)                                                                         | Core idea, Colour and Typography                                                                                                                                           |
| N5  | Brand architecture: state `empty`, `answer` in controls                                                                                                                   | Brand architecture | The question `business.question.subBrands` and the button "Save this answer" / "บันทึกคำตอบนี้" (`business.architecture.save`)                           | Name, Logo type, then Logo mark                                                                                                                                            |
| N6  | Name: state `empty`, `give` in controls                                                                                                                                   | Name               | "Give a working name" / "ตั้งชื่อใช้งาน" (`business.name.give`)                                                                                          | Logo type, then Logo mark                                                                                                                                                  |
| N7  | Core idea: state `empty`, `writeOwn` in controls                                                                                                                          | Core idea          | "Write my own" / "เขียนเอง" (`business.positioning.writeOwn`, as the core idea view labels it)                                                           | Logo mark                                                                                                                                                                  |
| N8  | Logo type: state `needsAnswer`, `answer` in controls (a short name, no answer yet)                                                                                        | Logo type          | The question `business.question.appIcon` and "Save this answer" / "บันทึกคำตอบนี้"                                                                       | Logo mark                                                                                                                                                                  |
| N9  | Logo mark: state `empty` (frame ready, no round), `draw` in controls                                                                                                      | Logo mark          | "Draw four logo drafts" / "วาดภาพร่างโลโก้สี่แบบ" (`business.logoMark.draw`)                                                                             | None                                                                                                                                                                       |
| N10 | Logo mark: state `awaitingChoice`, `pick` in controls                                                                                                                     | Logo mark          | "Pick one of the logo drafts" / "เลือกภาพร่างโลโก้หนึ่งแบบ" (new, `business.next.pickDraft`); each draft's button is "Use this draft" / "ใช้ภาพร่างนี้"  | None                                                                                                                                                                       |
| N11 | Logo mark: state `awaitingChoice`, no `pick` (a round with no draft returned), `draw` in controls                                                                         | Logo mark          | "Draw four more drafts" / "วาดภาพร่างใหม่อีกสี่แบบ" (`business.logoMark.drawAgain`)                                                                      | None                                                                                                                                                                       |
| N12 | Colour: state `needsAnswer`, `needsPersonality` true (Brand personality skipped)                                                                                          | Brand personality  | "Describe the personality" (`business.identity.describe`), with Colour's own line `business.color.needsPersonality` as the reason                        | None                                                                                                                                                                       |
| N13 | Colour: state `needsAnswer` or `partly`, `signatureOpen.why` is `waitsForLineup`, `give` in controls                                                                      | Colour             | "Give competitors' colours" / "ระบุสีของคู่แข่ง" (`business.color.give`)                                                                                 | None                                                                                                                                                                       |
| N14 | Typography: state `needsAnswer`, `answer` in controls                                                                                                                     | Typography         | The question `business.question.scripts` and "Save this answer" / "บันทึกคำตอบนี้"                                                                       | None                                                                                                                                                                       |

### Where the code offers two next steps at once

The view offers controls on several nodes at the same time, and on one node several controls; `next-step-1` picks one node and the table above picks one action.

- After Positioning is agreed, with nothing else stored: Brand personality (`describe`, `skip`), Brand architecture (`answer`) and Colour (`give`, always offered under `lineup-change-1`) all have controls. The walk names Brand personality (N4).
- Positioning in N1 offers three controls (`draft`, `writeOwn`, `skip`). The table names `draft`.
- A node in state `waiting` can still offer a control, because `entryAllowed` lets these entries in whatever the marks: Brand architecture (`answer`) and Name (`give`) while Positioning is open, Colour (`give`) and Typography (`answer`) while Brand personality is open, Logo type (`answer`) while Brand architecture or Name is open. The walk never names a waiting node.
- Colour in N12 is settled by nothing the person can do on Colour itself; its step is on an earlier node, so the node named comes before the node walked.

## Rules and bounds

### next-step-1

The next step is the step (`next-action-1`) of the first node in path order that has one. It is a pure function of the `BusinessView` alone: no model, no clock, no random source, no network, no stored choice of its own. The helper lives beside the screen (see "Contract and lane"); the region and every node view read it.

### path-end-1

When no node of the path has a step: a node is settled when it is Positioning with gate `given` or `confirmed`, or a foundation node whose state is one of `DONE_STATES` (ORV-302 `guidebook-item-1`); it is skipped when it is Positioning with `positioning.skipped`, or a foundation node in state `skipped`.

| Id  | When                                                                                                                                                                                                       | The region shows                                                                                                          |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| D1  | Every node of the path settled                                                                                                                                                                             | `business.next.doneTitle` over `business.next.done`, and the guidebook link                                               |
| D2  | Every node of the path settled or skipped, at least one skipped                                                                                                                                            | `business.next.doneSkippedTitle` with the count of skipped nodes over `business.next.doneSkipped`, and the guidebook link |
| X1  | Otherwise, the first node in path order neither settled, skipped nor waiting is Brand architecture in state `notInVersion` (its answer is kept and `entryAllowed` takes it once only, so it cannot change) | `business.next.stopped` with that node, `business.architecture.notInVersion`, and the guidebook link                      |
| X2  | Otherwise, that first node is Colour with `notDecided` true                                                                                                                                                | `business.next.stopped` with Colour, `business.color.notDecided`, and the guidebook link                                  |
| X3  | Otherwise, that first node is any other node                                                                                                                                                               | `business.next.stopped` with that node, its state line, and the guidebook link                                            |

X3 is kept so the rule is total; reading the code found no case that reaches it. The guidebook link in the header shows in N states only; in D and X states the region's control is the one guidebook link of the view.

### Bounds and notes

- The board's press only opens a view. Drafting and drawing run only from the buttons inside the view, with their own limits and the cost line ORV-339 shows.
- Note on row 14: by the code, a single click anywhere on a card of a present board already calls `onNodeOpen` (`CanvasBoard.tsx`, `onNodeClick` with `readOnly`; ORV-281 row 23), yet the owner's walk found that only the small open glyph worked. The builder reproduces this on staging and in the story first, and names the cause in the PR (for example a pointer cursor missing on the card, or a press that does not reach the node). A fix inside `CanvasBoard` or `CanvasNode` that changes no prop stays lane M and runs every story of both components.

## Strings

The words are design v1.1 section 7's, copied as they stand. The PR column says which PR adds the key (open question 6); row 17 reads it.

| Key                              | English                                                                 | Thai                                                           | PR  |
| -------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------- | --- |
| `business.next.title`            | Next step                                                               | ขั้นต่อไป                                                      | 1   |
| `business.next.open`             | Open {node}                                                             | ไปที่{node}                                                    | 1   |
| `business.next.pickOption`       | Pick one of the drafted options                                         | เลือกหนึ่งข้อจากที่ร่างไว้                                     | 1   |
| `business.next.pickDraft`        | Pick one of the logo drafts                                             | เลือกภาพร่างโลโก้หนึ่งแบบ                                      | 1   |
| `business.next.byRule`           | Picked by fixed rules from your board, not by AI.                       | เลือกขั้นนี้ตามกฎที่ตั้งไว้จากสิ่งที่อยู่บนกระดาน ไม่ได้ใช้ AI | 1   |
| `business.next.doneTitle`        | Every step is done                                                      | ครบทุกขั้นแล้ว                                                 | 1   |
| `business.next.done`             | See it all in your brand guidebook.                                     | ดูทั้งหมดได้ในคู่มือแบรนด์                                     | 1   |
| `business.next.doneSkippedTitle` | Every step is done or skipped ({count} skipped)                         | ครบทุกขั้นแล้ว ข้ามไว้ {count} ขั้น                            | 1   |
| `business.next.doneSkipped`      | Open your brand guidebook now, or come back to a skipped step any time. | เปิดคู่มือแบรนด์ได้เลย ขั้นที่ข้ามไว้กลับมาทำเมื่อไรก็ได้      | 1   |
| `business.next.stopped`          | This version cannot go on from {node}.                                  | เวอร์ชันนี้ไปต่อจาก{node}ไม่ได้                                | 1   |
| `business.next.path`             | Your path to the guidebook                                              | ทางสู่คู่มือแบรนด์                                             | 1   |
| `business.next.rail.done`        | Done                                                                    | เสร็จแล้ว                                                      | 1   |
| `business.next.rail.waiting`     | Waiting                                                                 | รอขั้นก่อนหน้า                                                 | 1   |
| `business.next.rail.stopped`     | Stops here                                                              | หยุดที่นี่                                                     | 1   |
| `business.next.rail.open`        | Not done yet                                                            | ยังไม่ได้ทำ                                                    | 1   |
| `business.next.inView`           | Next step: {node}                                                       | ขั้นต่อไป: {node}                                              | 2   |
| `business.state.fromAnswers`     | From your answers                                                       | จากคำตอบของคุณ                                                 | 2   |
| `business.board.stage.told`      | What you told us                                                        | สิ่งที่คุณเล่า                                                 | 2   |
| `business.board.stage.strategy`  | Brand strategy                                                          | กลยุทธ์แบรนด์                                                  | 2   |
| `business.board.stage.identity`  | Visual identity                                                         | หน้าตาแบรนด์                                                   | 2   |

Changed text, same key, PR 1: `business.board.lede`, English "Built from what you told us. Each step builds on the ones before it.", Thai "สร้างจากสิ่งที่คุณเล่า แต่ละขั้นต่อยอดจากขั้นก่อนหน้า".

Reused as they are: the node titles (`business.node.*`), the action labels and questions `next-action-1` names, `business.board.openGuidebook`, `business.architecture.notInVersion`, `business.color.notDecided`, `business.color.needsPersonality`, `business.state.waiting`, `business.state.skipped` (the rail's word for a skipped node), and `business.field.displayFace` and `business.field.readingFace` (the Typography card at rest).

## Contract and lane

No contract changes. The helpers `nextStepOf` and `pathStateOf` live in a pure module beside the screen (`packages/design-system/src/examples/next-step.ts`), reading `BusinessView` and `DONE_STATES`, both already exported by the intent engine. The region, the rail and the in-view control are composed from existing components in the example screen (`BusinessBoardScreen`, the node views), and the board opens a node through its own state, not a new prop of `CanvasBoard`. The `data-next-action` mark is an example attribute, not a component API. The stages, positions, node kinds and edge meanings of design B9 are data inside the example module `business-graph.ts`, with their impact listed in design section 9. New message keys are catalog entries, not tokens or component APIs. The card stays lane M.

It becomes lane L, with an impact list, if the solution needs any of these: a new prop or data field on `CanvasNode` or `CanvasBoard` (for example a marked node), a new slot on `PageHeader`, a new semantic token, or a change to the `BusinessView` shape.

The four lane L options of design section 11 (a `tone` field on `CanvasNode`, a `focusNodes` prop on `CanvasBoard`, a `stage` field on `EdgeContent` with its edge tokens, a `surface.board-well` token) are not taken in this card unless the owner asks.

## Out of scope

- The intake form, the project list, the guidebook page and the node views' own redesign beyond the next-step control (rows 3 and 6) and beyond the `data-next-action` mark and the pointer panel: the `data-next-action` mark (row 3), the pointer panel (row 6) and the four lead nodes' state line (row 7) are the only changes to the node views. Each other screen is a later screen of the pass.
- Any change to what a node asks or stores, to `node-state-1`, to the marks or to which entries are allowed. That includes a confirm action on the four lead nodes and a way to change Brand architecture's answer.
- Any new model call, and the sign-in screen.
- Any look not in design v1.2.

## Open questions (each with its default)

1. **Where and how the board shows the next step.** Resolved (designer, design v1.1; the main session accepted the region, control, rail, pointer, copy and focus of round 1): the region in an aside (emphasis plane, primary button, by-rule line, the path rail at 56 rem and up), the next tile on the named card, the board framed on the step (design section 3). The owner approved the look of the two design sheets on 2026-12-10 (ORV-346 comment 11293: "หน้าตากระดานโอเค ลุยได้เลย"), so both PRs go ahead on design v1.2.
2. **"Not confirmed yet" on the four lead nodes.** Resolved (main session under the owner's delegation, ORV-346 comment 11291): (a) "From your answers" ("จากคำตอบของคุณ") on those four, together with row 6. The guidebook's lead lines keep `business.state.proposed` until the guidebook's own pass.
3. **Positioning with no value answer reads "Skipped for now" while its gate is open** (N2). Resolved (main session under the owner's delegation, ORV-346 comment 11291): (a) keep the word (ORV-281 row 24, ORV-285 gate table) and let the region and the view's `needsValue` line explain.
4. **Brand personality skipped.** Resolved (main session under the owner's delegation, ORV-346 comment 11291): (a) the walk keeps naming it through Colour (N12), so this project never reaches D1 or D2, because horizon A's guidebook needs colour.
5. **Name while Brand architecture is "Yes"** (X1). Resolved (main session under the owner's delegation, ORV-346 comment 11291): (a) Name is never named, as `next-step-1` says.
6. **The split into PRs.** Resolved (main session, 2026-12-10, moved during the build of PR 1; this ruling holds over the first paragraph of design section 9). With the 352 px aside, the old whole-board fit fell from 0.381 to about 0.278 at 1440 and cut titles, so PR 1 also takes the whole-card framing. PR 1 (PR 309): the pure helpers `nextStepOf` and `pathStateOf`, the words, the PR 1 keys of "Strings", the region with its control and by-rule line, the path rail, the D and X states, the header link by state (`path-end-1`), the lede, the `data-next-action` marks on the node views that row 3's focus needs, the whole-card framing (`frameIdsOf`, `wholeCardView`, `FrameWhole`, `fitView={false}` on the board), the positions of design 5A.3 and `BUSINESS_STAGES` as data, and rows 1 to 5, 8 to 13, 15 to 18, 21 and 24. In PR 1 the board keeps today's card bodies. PR 2: `StageLayer` (the stage names and grounds, row 22), the node kinds and the derived edge meaning (design B9), what a card shows at rest (row 23) and the next tile (row 25) (design B4, B6), the viewer's pointer panel (rows 6 and 26), the lead nodes' word (row 7), and row 14: rows 6, 7, 14, 22, 23, 25 and 26. Rows 17 to 19 run on each PR's head; row 20 at G5. "Rows per PR" holds the line of each PR that has a number.

## Worked examples

Each line encodes `next-action-1` and `next-step-1` over a view written by hand from the code paths named in "Path states". Output is a string, so no rounding applies. Not run: this role has no shell.

In the script, `s` is the node's state, `c` its controls, `gate` and `skipped` Positioning's gate fields, `np` Colour's `needsPersonality` and `waitsForLineup` whether Colour's `signatureOpen.why` is `waitsForLineup`.

**Example 1.** The owner's case, N1 (Positioning value given, no draft; Brand architecture, Name, Colour and Typography offer controls while waiting):

```sh
node -e 'const O=["positioning","identity-frame","architecture","name","core-idea","logo-type","logo-mark","color","typography"];const h=(n,k)=>n.c.includes(k);const A={positioning:n=>n.gate==="open"&&!n.skipped?(h(n,"pick")?"pickOption":h(n,"draft")?"draft":"writeOwn"):null,"identity-frame":n=>n.s==="empty"&&h(n,"describe")?"describe":null,architecture:n=>n.s==="empty"&&h(n,"answer")?"answer":null,name:n=>n.s==="empty"&&h(n,"give")?"give":null,"core-idea":n=>n.s==="empty"&&h(n,"writeOwn")?"writeOwn":null,"logo-type":n=>n.s==="needsAnswer"&&h(n,"answer")?"answer":null,"logo-mark":n=>n.s==="empty"||n.s==="awaitingChoice"?(h(n,"pick")?"pickDraft":h(n,"draw")?"draw":null):null,color:n=>n.s==="needsAnswer"&&n.np?"identity-frame/describe":(n.s==="needsAnswer"||n.s==="partly")&&n.waitsForLineup&&h(n,"give")?"give":null,typography:n=>n.s==="needsAnswer"&&h(n,"answer")?"answer":null};const next=v=>{for(const id of O){const n=v[id];if(n.s==="waiting")continue;const a=A[id](n);if(a)return a.includes("/")?a:id+"/"+a}return "none"};const w=c=>({s:"waiting",c});console.log(next({positioning:{s:"proposed",gate:"open",skipped:false,c:["draft","writeOwn","skip"]},"identity-frame":w([]),architecture:w(["answer"]),name:w(["give"]),"core-idea":w([]),"logo-type":w([]),"logo-mark":w([]),color:w(["give"]),typography:w(["answer"])}))'
```

Expected output: `positioning/draft`.

**Example 2.** N4, Positioning agreed and nothing else stored (Brand personality and Brand architecture both have a step; Name waits for Brand architecture, the rest for Brand personality): the same script with the last call replaced by

```js
console.log(
  next({
    positioning: { s: "agreed", gate: "given", skipped: false, c: [] },
    "identity-frame": { s: "empty", c: ["describe", "skip"] },
    architecture: { s: "empty", c: ["answer"] },
    name: w(["give"]),
    "core-idea": w([]),
    "logo-type": w([]),
    "logo-mark": w([]),
    color: w(["give"]),
    typography: w(["answer"]),
  }),
);
```

Expected output: `identity-frame/describe`.

**Example 3.** D1, the logo fixture `pickedView` (every node settled; Colour keeps `change`, Logo mark keeps `draw` and `pick`; Colour written as `derived`, and `partly` with a lineup given gives the same output): the last call replaced by

```js
console.log(
  next({
    positioning: { s: "agreed", gate: "given", skipped: false, c: [] },
    "identity-frame": { s: "given", c: [] },
    architecture: { s: "derived", c: [] },
    name: { s: "given", c: [] },
    "core-idea": { s: "agreed", c: [] },
    "logo-type": { s: "derived", c: [] },
    "logo-mark": { s: "picked", c: ["draw", "pick"] },
    color: { s: "derived", c: ["change"] },
    typography: { s: "derived", c: [] },
  }),
);
```

Expected output: `none`, which `path-end-1` reads as D1.

## Decisions this depends on

- Design v1.2 (`docs/specs/ORV-346/design.md`, commit 826e3e5): the region, rail, framing, stages, card at rest, next tile, pointer panel and copy; the positions of section 5A.3 (columns 472 apart, 160 px lanes before Name and before Logo type) and the first-view zooms of section 13.
- ORV-281 (`docs/specs/ORV-281/spec.md`): `node-state-1`, the board, rows 22 to 25 (opening a node, focus return, Tab order).
- ORV-285 (`docs/specs/ORV-285/spec.md`): `positioning-gate-1` and the gate's controls.
- ORV-291 and ORV-298 (`docs/specs/ORV-291/spec.md`, `docs/specs/ORV-298/spec.md`): `foundation-marks-1`, `foundation-entry-1`, `expression-marks-1`, the foundation and expression controls.
- ORV-302 (`docs/specs/ORV-302/spec.md`): `guidebook-item-1` and `DONE_STATES`, the guidebook link.
- ORV-339 (`docs/specs/ORV-339/spec.md`): `logo-node-1`, `logo-frame-1`, the draw and pick controls and the cost line.
- ADR 0003 (Storybook is the catalog's visual half), ADR 0012 (lanes and gates), ADR 0023 (the lineup is given again at any time, so Colour's `give` is always offered).

## Changelog

- 1.0 (2026-12-10): first version, from the owner's staging walk of 2026-12-08 and the screen pass line of the same day.
- 1.1 (2026-12-10): takes design v1.1 section 7.1: the copy of rows 8 and 10 to 13 and N3's Thai, rows 6 and 15, the Strings table with its new keys and a PR column, the header link line of `path-end-1`, the out of scope line, and new rows 21 (whole cards at the first view), 22 (three named stages) and 23 (a card shows its value at rest); row 18 allows the B9 position, kind and edge name changes; open questions 1 to 6 resolved, with the PR split ruled by the main session; the four lane L options not taken. Review downstream: design.md section 9's first paragraph and its front matter's spec version, the builder envelopes for PR 1 and PR 2, and the qa envelopes' row lists.
- 1.2 (2026-12-10): new rows 24 (the path rail's nine rows by path state, PR 1), 25 (the next tile on the named card only, PR 2) and 26 (focus after the pointer panel swapped the node, and Escape back to the card that first opened the viewer, PR 2), from the gaps of the v1.1 report; open question 6's row lists take them. Review downstream: the builder envelopes for PR 1 and PR 2 and the qa envelopes' row lists.
- 1.3 (2026-12-10): states what PR 309 builds: open question 6 takes the main session's moved split (the whole-card framing, the positions of design 5A.3, `BUSINESS_STAGES` as data and row 21 move to PR 1; PR 2 keeps `StageLayer`, node kinds, derived edges, the card at rest, the next tile, the pointer panel, the lead nodes' word and rows 6, 7, 14, 22, 23, 25, 26); new section "Rows per PR" with the line for PR 309; the design pointer moves to design v1.2 (commit 826e3e5, lanes 472 and 160) in the front matter, "Decisions this depends on" and "Out of scope"; open question 1 records the owner's approval of the look (comment 11293). No row's bounds change. Review downstream: design.md front matter (version 1.1, spec v1.0), design.md section 9's first paragraph and section 13's round 3 line ("ORV-346 PR 2"), the PR 309 body, the builder envelope for PR 2 and the qa envelopes' row lists.
