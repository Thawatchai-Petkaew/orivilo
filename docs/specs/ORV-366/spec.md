---
issue: ORV-366
lane: M
version: 1.2
---

# ORV-366: words a person can read, and one place that says where a result came from

## Acceptance criteria

| #   | Given                                                                                                       | When                                           | User sees                                                                                                                                                                                                                                                                                | Data effect                                                                                |
| --- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| 1   | The form                                                                                                    | It opens                                       | "ตอบแค่สองข้อก็เริ่มได้: ชื่อโปรเจกต์ และสิ่งที่คุณขาย ยิ่งตอบมาก ร่างที่ได้ยิ่งตรง" / "Two answers are enough to start: a project name and what you sell. The more you answer, the closer the drafts."                                                                                  | None                                                                                       |
| 2   | One of the six questions of `example-1`                                                                     | They read it, or type in it                    | One example under the question, in view before and while they type. A screen reader reads it with the question                                                                                                                                                                           | The example never stands in the field and is never sent: a question left empty stays empty |
| 3   | The question about what only they give (`value`)                                                            | They think of leaving it empty                 | Under its example: "ไม่บังคับ แต่ถ้าไม่ตอบข้อนี้ AI จะร่างจุดยืนไม่ได้" / "Optional, but without this answer AI cannot draft the positioning."                                                                                                                                           | None. The form still saves with two answers                                                |
| 4   | A node with the person's own answers                                                                        | They look at it, in the panel or the guidebook | "คำของคุณ" / "Your words" at each answer. No line says that AI did not read it, because it did                                                                                                                                                                                           | None                                                                                       |
| 5   | A node that AI drafted or read                                                                              | It is a draft, picked, edited or a reading     | One short label of `plain-label-1`, the same on the node and in the panel, and once above a set of drafts instead of under each. The logo drafts are the exception: row 10                                                                                                               | None                                                                                       |
| 6   | A node worked out by rules, or the next step that the app proposes                                          | They look at it                                | One short label of `plain-label-1`                                                                                                                                                                                                                                                       | None                                                                                       |
| 7   | Any node open in the panel                                                                                  | They look at it                                | Two tabs: "รายละเอียด" / "Details" first, then "ที่มา" / "Where this came from". Details holds the result, the reason in plain words, the choices and the cost. "ที่มา" holds who made it, the nodes it was made from, the nodes that use it, and the notes on the method with their ids | None: opening a tab sends no request and calls no AI                                       |
| 8   | "ที่มา" is open                                                                                             | They press the name of a node in it            | The board moves to that node and opens it on Details                                                                                                                                                                                                                                     | None                                                                                       |
| 9   | Words in an editor that are not saved yet                                                                   | They open "ที่มา" and come back                | The words are still there, and the mark for unsaved words stays                                                                                                                                                                                                                          | None                                                                                       |
| 10  | The logo drafts, in the panel or opened large                                                               | They look at them                              | A short mark on every draft. The full text about trademarks and ownership once under a round seen together, on the one they picked and on a draft opened large (the owner, ORV-393 comment 11599). Only the line with the model's id leaves them. It stands once in "ที่มา"              | None                                                                                       |
| 11  | They press to draft or to draw, on the node or in the panel                                                 | It is under way                                | Where the result will stand: the grey lines or tiles of ORV-374, what is being made, and how long it usually takes when that is known (`usual-time-1`). A screen reader hears it once                                                                                                    | None                                                                                       |
| 12  | The form, the board, the panel, the chat, the search and the Brand Book                                     | They read                                      | One word for one thing: `one-word-1`                                                                                                                                                                                                                                                     | None                                                                                       |
| 13  | Every view of a node in every state, in both languages, and every string of the brand path                  | `pnpm test` runs                               | It fails when `plain-words-1` is broken: internal text outside "ที่มา", or a retired word in a string                                                                                                                                                                                    | None                                                                                       |
| 14  | Thai and English, dark and light, 1280 x 800, 1920 x 1080 and 390 x 844, with keys and with a screen reader | They walk rows 1 to 12                         | The same, and nothing runs over its box. The tabs answer to the arrow keys. It looks as good as the approved prototype                                                                                                                                                                   | The pairs of pictures go on the card (ORV-110 comment 11542)                               |

## Why

Slice F of ORV-360 (`docs/specs/ORV-360/spec.md`), which closes W15, W16 (board part) and W18. A person who opens a node today meets rule ids, model ids, confidence numbers and notes such as "ยังไม่ใช่วิธีที่ผ่านการทดสอบ" beside their brand: 29 views show the note on the five scales, and every logo draft carries its model id (read in the 1,268 stored views of `node-views.test.ts` at `cc2dcc7`). The approved prototype shows a result, one label, and keeps the rest behind the tab "ที่มา".

**Three things found in the code of round 1:**

- `business.label.yourWords` says "ไม่ได้ให้ AI อ่าน" / "Not read by AI" under every answer, above drafts that AI made from those answers. It is not true, and it is on staging today (row 4).
- The form says that only the first question is required. Two are (`intake.ts`), row 1.
- A node has five names on the screen: "node", "โหนด", "การ์ด", "ขั้น" and, in the prototype, "โนด" (row 12).

**Already done by ORV-374, only checked here:** F4 (the words beside the button while the form saves), and F2 and F3 inside the run.

## `plain-label-1`, as this card builds it

| The result                                | The label                                                                                                                                                           |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| An AI draft, nothing picked yet           | "AI ร่าง" / "Drafted by AI"                                                                                                                                         |
| An AI draft they picked                   | "AI ร่าง คุณเป็นคนเลือก" / "Drafted by AI, chosen by you"                                                                                                           |
| An AI draft they changed                  | "AI ร่าง คุณเป็นคนแก้ไข" / "Drafted by AI, edited by you"                                                                                                           |
| Something AI read in their answers        | "AI อ่านจากคำตอบของคุณ ตรวจก่อนนำไปใช้" / "Read by AI from your answers. Check it before you use it."                                                               |
| A result of a rule                        | "คำนวณด้วยกฎ ไม่ได้ใช้ AI" / "Worked out by rules, not by AI". At the foot of a node, where there is less room, "ร่างด้วยกฎ" / "Drafted by rules" as ORV-380 has it |
| The next step the app proposes            | "เลือกขั้นนี้ด้วยกฎ ไม่ได้ใช้ AI" / "This step was picked by rules, not by AI"                                                                                      |
| Their own answer; their own value or text | "คำของคุณ" / "Your words"; "คุณกำหนดเอง" / "Given by you", "คุณเขียนเอง" / "Written by you"                                                                         |

The rule stands in `docs/specs/ORV-360/spec.md` and says there that the whole text on trademark and ownership shows once above the logo drafts. This card adds one dated line to it: for logo drafts, row 10 here holds. The owner set it on 26 December (ORV-393 comment 11599), in the place of decision 5 of ADR 0018, which had the whole text under every draft; ORV-393 brings the note to the ADR.

## What moves, and what stays

Moved, never deleted (ADR 0009 point 6: a picture made by AI is labelled so, with its model id). Keys are under `business.`; where a round 3 or 4 card has rewritten a view, its text goes by the same rule.

| Today                                                                                                                                                            | Stays in plain sight                                                                                                                    | In "ที่มา"                                      |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `decision.rule`, `color.palette.trace`, `color.palette.curated`                                                                                                  | Nothing                                                                                                                                 | The rule's id and its reason, one line a result |
| `color.hypothesis`, `identity.hypothesis`, `logoType.hypothesis`, `logoType.otherTypes`, `typography.noPersonalityLink`, the last sentence of `color.image.rule` | Nothing                                                                                                                                 | As it is, once                                  |
| `industry.awaitingTaxonomy`, `competitors.coloursNotRead`, `label.confidence`, `reading.confidence`                                                              | Nothing                                                                                                                                 | As it is                                        |
| The model's id: `logoMark.model`, `positioning.draftedBy`, `positioning.by.*`, `brandReport.engine["evidence.fromModel"]`                                        | The label above                                                                                                                         | The id, once for each result                    |
| `logoMark.draftLabel`                                                                                                                                            | Its short mark on every draft; its whole text once under a round, on the picked one and on a draft opened large (ORV-393 comment 11599) | Nothing                                         |
| `logoMark.estimateNote`                                                                                                                                          | The cost, with "ราว" / "about"                                                                                                          | The note                                        |
| `logoMark.direction`                                                                                                                                             | "นี่คือแนวทางของสัญลักษณ์ ยังไม่ใช่ไฟล์โลโก้สำหรับใช้งานจริง" / "This is a direction for the mark, not a logo file to use yet."         | Nothing                                         |
| `typography.oneChoice`                                                                                                                                           | "ตอนนี้ทุกแบรนด์ได้ตัวอักษรชุดเดียวกัน" / "For now every brand gets the same typefaces."                                                | The whole sentence                              |
| `typography.licence`                                                                                                                                             | Nothing                                                                                                                                 | The licences                                    |
| `color.culture.source`                                                                                                                                           | The consideration itself                                                                                                                | Its source                                      |
| `color.checks.*`, `color.fail.*`                                                                                                                                 | One line when all pass. A check that failed or did not run, with its reason in plain words and no role name                             | The whole list, with the exact pairs            |
| `website.notRead`                                                                                                                                                | "ยังไม่ได้อ่านเว็บนี้" / "We have not read this site yet."                                                                              | Nothing                                         |
| `name.notScreened`, `logoType.crowdingNotChecked`, a cost before a press, a mark that says out of date, the reason of a failure                                  | As they are                                                                                                                             | Nothing                                         |

## The tab "ที่มา"

In the approved prototype this is the second tab of the node's panel. ORV-360 asked for one closed part of that name; the tab is that part, in the approved look.

| Part                             | Holds                                                                                                                                                                                                                                                                                                                                 |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "ทำโดย" / "Made by"              | The label, in a sentence. For a rule: "คำนวณด้วยกฎ ไม่ได้ใช้ AI จึงเปลี่ยนตามทันทีและไม่มีค่าใช้จ่าย" / "Worked out by rules, not by AI. It follows your changes at once and costs nothing." For their own answer: "คำตอบของคุณเอง ไม่มีการแก้คำ" / "Your own answer, word for word."                                                 |
| "ร่างจาก" / "Made from"          | Each node it was made from, with its icon, as a press. A link they drew says "คุณเชื่อมเอง" / "Linked by you", and ORV-372's part "ใช้ข้อมูลจากโนดอื่นด้วย" stands here, as in the prototype. With no source: "โนดนี้เป็นจุดเริ่มต้น มาจากแบบฟอร์มที่คุณตอบ" / "This node is a starting point. It comes from the form you filled in." |
| "ถูกใช้ต่อที่" / "Used by"       | The nodes that use it, as presses. Left out when there is none                                                                                                                                                                                                                                                                        |
| "วิธีที่ใช้" / "How it was made" | The notes of the table above, each once; then the ids in small type, each with its word: "กฎ" / "Rule", "โมเดล" / "Model". Left out when there is nothing to say                                                                                                                                                                      |

- The two lists read the pairs that the board draws (`edgesOf` in `business-graph.ts`, with the links of ORV-372), so the panel never says something else than the lines.
- The panel opens each node on Details. The slot of ORV-374 (how the node stands) stays above the tabs and the foot stays below, on both.
- Both parts stay mounted, the closed one hidden by CSS, so an editor keeps its words (row 9).
- `Tabs` from the catalog, with a small `TabsList`. No new component and no new prop, so no benchmark table.

Not taken from the prototype's tab: "ทำไมจึงออกมาแบบนี้" with an answer of AI. "ถาม AI" on the node does that already (ORV-369, ORV-381), and this card calls no AI.

## `example-1`

ORV-360 F6, word for word. It stands under the question as visible text, linked by `aria-describedby`, and never as a placeholder. "ไม่บังคับ" / "Optional" must not run into it: "ไม่บังคับ เช่น …" reads as if the example were optional.

| Question      | Example                                                                                                                         |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `idea`        | "เช่น กาแฟคั่วเองส่งถึงบ้าน สำหรับคนทำงานที่ชงเอง" / "For example: home-roasted coffee, delivered to people who brew their own" |
| `industry`    | "เช่น ร้านอาหาร คลินิก ร้านออนไลน์" / "For example: restaurant, clinic, online shop"                                            |
| `customers`   | "เช่น คุณแม่ลูกเล็กที่สั่งทุกสัปดาห์" / "For example: a mother of young children who orders each week"                          |
| `problem`     | "เช่น ไม่มีเวลาไปซื้อเอง" / "For example: no time to go and buy it"                                                             |
| `competitors` | "เช่น ร้านในห้าง หรือทำเอง" / "For example: a shop in the mall, or doing it themselves"                                         |
| `value`       | "เช่น คั่วใหม่ทุกวันจันทร์" / "For example: roasted fresh every Monday"                                                         |

## `usual-time-1`

A wait names a usual time only when it was measured on staging: the middle value of the finished calls of that step (`business_run_event`, from `claimed` to `ended`), ten or more, said in words ("ปกติราวสิบวินาที"). Until then it says what is being made and no time. Positioning ("ปกติราวสิบวินาที") and the logo ("ปกติราวครึ่งนาที") have one now, from one walk of staging (`docs/specs/ORV-360/walk.md`, W15); PR B checks them against the calls recorded by then. The run's line, the node and the panel read one function (`makingLine` in `run-line.tsx`), so they never differ.

## `one-word-1`

The words of the approved prototype. New strings of ORV-379 to ORV-383 and ORV-385 use them from the start; this card changes what is left.

| The thing                              | Thai                         | English                 | Retired                                                                |
| -------------------------------------- | ---------------------------- | ----------------------- | ---------------------------------------------------------------------- |
| A box on the board                     | โนด                          | node                    | "node" inside Thai, "โหนด", "การ์ด", and "ขั้น" where it means the box |
| Where the nodes stand                  | กระดาน                       | board                   | "บอร์ด", "แคนวาส"                                                      |
| What joins two nodes, and to join them | เส้น, เชื่อม                 | link                    | "สาย", "ต่อสาย", "edge"                                                |
| The talk with AI                       | แชต                          | chat                    | "chat" inside Thai                                                     |
| The book                               | Brand Book                   | Brand Book              | "คู่มือแบรนด์", "guidebook"                                            |
| A result whose source changed          | ต้องดูใหม่                   | Out of date             | "ล้าสมัย", "stale"                                                     |
| Asking for a new set                   | ร่างใหม่; วาดใหม่ (pictures) | Draft again; Draw again | Stays, as ORV-374 has it                                               |
| The order of work                      | ขั้น                         | step                    | Stays: "ขั้นต่อไป", "ขั้นที่ {n} จาก {total}"                          |

It holds for the groups of `th.ts` and `en.ts` that the brand path shows (`business`, `chat`, `board`, `graph`, `group`, `taskBar`, `sheet`, `commandMenu`, `contextMenu`, `inspector`, and what the book's cards add) and for the labels in `catalog/commands/canvas.yaml`. Storybook's own pages (`orvCanvas`, `oriviloLanding`, the `knowledge` groups) and code names do not change. Most of it is in the canvas parts, which a customer sees little of before ORV-379: `board` alone has 26 times "node" and 11 times "สาย".

## `plain-words-1`

One test beside `node-views.test.ts`, which renders every view in every state in both languages, and one over the message files.

1. Outside the part marked `data-origin`, no view holds: a rule's id (`logo-type-1`, `color.signature.lime-warm`), a role name (`text.secondary`), a model's id of the engine's own list, a knowledge id (`K-0040`), a check's id (`E1` to `E8`), a confidence number, or a text that the table above moved.
2. Inside it, each of those texts stands at most once for a node.
3. What a person or AI wrote is not judged. It stands in `bdi`, as most views have it today; PR B adds it where one does not.
4. No string of `one-word-1`'s groups holds a retired word.

## Rows per PR

Two PRs. The builder writes each PR's number here before the qa walk.

1. PR A, the form and "คำของคุณ": rows 1-4, 14
2. PR B, everything else: rows 5-14

**PR A can be built as soon as ORV-374 is in `develop`,** also in the cloud: strings, `business-intake.tsx`, `business-text.ts` and their tests, with no engine, server or database change. It makes the form right for the first person who tries round 1 on staging. **PR B is the last PR of the MVP,** because it edits the views that ORV-361, 363, 364, 370, 371, 372, 376, 380, 381 and 383 change.

Files of PR B, all in `packages/design-system/src/examples/` unless named: a new `origin-part.tsx`; `step-panel.tsx`, `business-board.tsx`, `business-graph.ts` (the pairs, exported), `business-node-view.tsx`, `foundation-parts.tsx`, `expression-parts.tsx`, `identity-frame-view.tsx`, `color-view.tsx`, `logo-type-view.tsx`, `logo-mark-view.tsx`, `typography-view.tsx`, `run-line.tsx`, `node-views.test.ts`; `src/i18n/messages/th.ts` and `en.ts`; `catalog/commands/canvas.yaml`. A changed string changes the stored views: update them and read the difference before the commit.

## Rows that render nothing

- Rows: 13

## Bounds

- No engine, server, database or prompt change, and no AI call.
- Three defaults the owner has not decided stand in section 09 of the Master Plan, item 21: the line of row 3, the tab instead of a closed part, and "ตอนนี้ทุกแบรนด์ได้ตัวอักษรชุดเดียวกัน" in plain sight. The words of `one-word-1` are those of the prototype the owner approved (ORV-110 comment 11540).
- Thai and English together. No middle dot and no long dash.

## Out of scope

The labels of the Brand Book's pages (ORV-361, row A7); the look of the board (ORV-356, ORV-379, ORV-380); the brand report of a web address, which is another part of the app; an example for the project name and the web address, which need none.

## Changelog

- v1.2 (2026-12-26), after PR A (c51af32, 85b6f87): row 4 holds in the panel and the guidebook; the card on the board keeps "จากคำตอบของคุณ" / "From your answers" right above the answer. Two lines of ORV-374 change with it: `business.label.aiUnavailableRun`, "AI สรุปคำตอบเหล่านี้ไม่สำเร็จ จึงแสดงตามคำของคุณ" / "AI could not sum up these answers, so they stand in your own words.", and `business.errors.aiFailedRun`, "ขั้นนี้ไม่สำเร็จในครั้งนี้" / "This step failed this time." The label of the logo drafts follows the owner's answer of 26 December (ORV-393 comment 11599): a short mark on every draft, the whole notice once under a round that is seen together, and beside a picked one.
- v1.1 (2026-12-25), after the review of the planning documents (ORV-110 comment 11584): the label of the logo drafts stays on every draft and on the picked one, because ADR 0018 decision 5 says so. Only the line with the model's id moves.
- v1 (2026-12-25): first version, from slice F, the approved prototype and the code of round 1 at `cc2dcc7`.
