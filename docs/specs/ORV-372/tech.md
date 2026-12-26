---
issue: ORV-372
spec: docs/specs/ORV-372/spec.md v2.5
design: docs/specs/ORV-372/design.md
adr: docs/adr/0009-ai-through-openrouter.md and docs/adr/0018-image-generation-provider.md, one addition each, proposed in section 7
version: 2.5
author: architect
date: 2026-12-25
---

# ORV-372 tech notes: links that a person draws

Read on `feature/ORV-374-run-on-board` at `cc2dcc7`. What the code of ORV-363, ORV-364, ORV-370 and ORV-376 holds is not pushed yet and comes from the review of operations (`spec-review-382-383-372.md` in the project's shared folder), with file and line there; where that file and this one differ, this one holds.

**Section 0 of `docs/specs/ORV-382/tech.md` holds here too:** start from `develop` with round 1, make the migration again at its merge, follow the guards by hand, open no PR from a cloud session, words in the group `arrange`, no browser walk. This card builds on ORV-382's server PR: the door `POST /api/board`, the page's queue and history.

**Look again when the code of rounds 3 and 4 is in `develop`,** and correct these notes first where they differ: `business/linked-texts.ts`, the mood board's frame and door, the look words, the form of the brand words. The points are marked "check" below.

## 1. Decisions in short

| #   | Point                          | Choice                                                                                                                                                                   |
| --- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| K1  | The rule                       | One closed list of pairs and one function in the engine. The page asks it quietly while a link is dragged and in words on the drop; the server asks it again (section 2) |
| K2  | What takes a link              | The mood board and the logo mark. Not the colour: its request already reads everything a link could bring (section 2)                                                    |
| K3  | Storage                        | One table, `board_link`: a row for each link that stands. Linking inserts it, removing deletes it (section 3)                                                            |
| K4  | Door                           | Two more changes, `link` and `unlink`, on `POST /api/board`. No new route, queue or limit (section 3)                                                                    |
| K5  | What the draft gets            | The server makes the text itself, from the stored rows, at the moment of drafting. One function serves the read, the door and the page (section 4)                       |
| K6  | Out of date                    | No new mechanism: the texts join what a result already records, and are compared as the rest is, with one exception for the look words (section 5)                       |
| K7  | A link that cannot be used now | Stays on the board and says so before the press. It is never left out in silence (section 4)                                                                             |
| K8  | Other brands' names            | Competitive frame into no picture; a name from the person's own list of competitors is taken out of a text; and we say plainly what code cannot see (section 4)          |
| K9  | Board                          | The variant `arrange` of ORV-382 gains `onLink`, and the whole card of a node takes the drop (section 6)                                                                 |
| K10 | Order                          | Three PRs: rules and storage, the drafts, the board and the panel                                                                                                        |

## 2. The rule

`packages/intent-engine/src/business/links.ts`, pure.

**What each node can take** (`LINK_PAIRS`). "Used": the node's draft reads it already.

| From, into                             | Mood board                                    | Logo mark                                       | PR  |
| -------------------------------------- | --------------------------------------------- | ----------------------------------------------- | --- |
| Audience, Positioning                  | takes it                                      | takes it                                        | 1   |
| Personality                            | used                                          | takes its words; with scales only it is used    | 1   |
| Business core                          | used                                          | takes it; used while the core idea is skipped   | 1   |
| Brand words (`verbal`, ORV-376)        | takes it: the values and how the brand speaks | no use: a slogan would be drawn beside the name | 2   |
| Core idea                              | used                                          | used                                            | 1   |
| Competitive frame                      | names other brands                            | names other brands                              | 1   |
| Mood board                             | itself                                        | used                                            | 2   |
| Colour                                 | circle                                        | used                                            | 1   |
| Logo mark                              | circle                                        | itself                                          | 2   |
| In use, Brand Book                     | circle                                        | circle                                          | 2   |
| Name, Logo type, Typography            | no use                                        | used                                            | 1   |
| Starting situation, Brand architecture | no use                                        | no use                                          | 1   |

The last column is the PR that brings the logo mark's cell. The whole column of the mood board comes in PR 2, because its node, `look-feel`, exists only after ORV-370.

**Why the colour takes none.** Every request for colours already holds all the person's answers, the positioning, the personality and the core idea, and with ORV-370 the look words. A link would change nothing. Only the brand words are not in it, and they say nothing about colour that the personality does not. The approved prototype still takes a link there, because it was drawn before that request was fixed. The change is on the owner's list (Master Plan, section 09).

**Why the brand words go into the mood board:** the guided tour of the approved prototype uses exactly this link as its example.

**Why the personality does not:** a line of the brand joins the two already, and the look words come from its scales. A second line between the same two nodes would only confuse.

**What a node's draft reads** is a list of its own, `DRAFT_READS`, because the lines on the board do not say it:

| Node       | Reads                                                                                                                        | PR  |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------- | --- |
| Logo mark  | Name, Core idea, Logo type, Colour, Typography; from ORV-370 on also the mood board, by its look words                       | 1   |
| Mood board | Business core, Core idea, and Personality by its scales                                                                      | 2   |
| Colour     | Starting situation, Business core, Audience, Competitive frame, Positioning, Personality, Core idea; the mood board as above | 2   |

- `used` and `circle` both ask this list together with the brand's own lines (`BUSINESS_EDGES`, `FOUNDATION_EDGES`, and what rounds 3 and 4 add).
- **`FOUNDATION_REQUIRES` does not change.** It also says what a node has to wait for. With the mood board in it, the colour and the logo mark would wait until there are pictures.
- A test holds that every line `boardGraphOf` can draw between brand nodes is in the walk. It does not ask for the two lists to be equal.

**Why a link is refused,** first match wins:

| `why`       | When                                                                                           | Words (proposals, but for `empty` and `full`, which are the card's)                                                                    |
| ----------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `self`      | The same node                                                                                  | "เชื่อมโนดเข้าหาตัวเองไม่ได้" / "A node cannot be linked to itself."                                                                   |
| `used`      | The brand's own line joins them, or the target's draft reads the source                        | "{target} ใช้ {source} อยู่แล้ว เส้นนี้จะไม่เปลี่ยนอะไร" / "{target} already uses {source}. This link would change nothing."           |
| `circle`    | The target comes before the source, along the brand's lines, `DRAFT_READS` and the drawn links | "{source} ใช้ {target} อยู่ก่อนแล้ว ถ้าเชื่อมกลับจะวนเป็นวง" / "{source} already rests on {target}. A link back would go in a circle." |
| `not-taken` | The target is neither of the two                                                               | "{target} ยังรับเส้นที่ลากเองไม่ได้ ลากเข้าได้ที่ {targets}" / "{target} takes no links of your own yet. {targets} do."                |
| `brands`    | Competitive frame into a picture                                                               | "{source} พูดถึงแบรนด์อื่น จึงใช้วาดภาพไม่ได้" / "{source} is about other brands, so it cannot go into a picture."                     |
| `no-use`    | The pair is not in the list                                                                    | "{target} ยังใช้ {source} ไม่ได้" / "{target} cannot use {source} yet."                                                                |
| `exists`    | This link stands already                                                                       | "คุณเชื่อมเส้นนี้ไว้แล้ว" / "You have already drawn this link."                                                                        |
| `empty`     | The source has no text (section 4)                                                             | "{source} ยังไม่มีข้อมูลให้ใช้" / "{source} has nothing to use yet."                                                                   |
| `full`      | Three links into the target stand                                                              | "เชื่อมเพิ่มได้ไม่เกินสามโนด เอาเส้นหนึ่งออกก่อน" / "You can link up to three nodes. Remove one first."                                |

- `{targets}` names only the nodes that take a link **from this source**: from the brand words the mood board alone, from Positioning both. When there is none, the sentence ends after its first part: "{target} ยังรับเส้นที่ลากเองไม่ได้" / "{target} takes no links of your own yet."
- A node's name has a space on both sides, as in the app's other sentences and in the prototype.
- `linkProblem(links, from, to)` answers all but `empty` and the two cases of `used` that hang on a text, from the nodes and the links alone. **The server asks this one,** under the project lock.
- The page also asks for the source's text, before it says `full`. When the server drafts, it looks at the text again, so a link stored with an empty source does no harm.
- **The list stays true by a test** (`links.test.ts`, PR 2). For every pair that no other reason refuses, it changes the source, its words or, where it has none, its choice, and builds the target's request with no link. A pair in `LINK_PAIRS` must leave the request as it was, a pair called `used` must change it. A later prompt that starts to read a node breaks the test until the pair leaves the list. Words are changed in Thai, because the mood board's frame takes out Latin words with a capital.
- The test takes the personality by its scales for the mood board and by its words for the logo mark. It leaves one pair out by name: the audience as AI read it is not in the request for colours, only the answers are; the reading may do no more than restate them, so the pair counts as `used` all the same.
- **Notes and reference pictures** are no source: they go to no AI.
- The idea of one rule asked twice, quietly and then in words, and of refusing a target that is among the source's own sources, is FlowGram's (ByteDance, MIT). No code is taken.

## 3. Storage and the door

`board_link`, workspace data in the form of `board_item`:

| Column                       | Form                                                                  |
| ---------------------------- | --------------------------------------------------------------------- |
| `workspace_id`, `project_id` | As `board_item`: the pair key to `project(id, workspace_id)`, cascade |
| `from_node`, `to_node`       | A node's id (`^[a-z][a-z-]{0,39}$`), and not the same one             |
| `created_by`, `created_at`   | As every table here                                                   |

- **Primary key `(project_id, from_node, to_node)`.** Grants SELECT, INSERT and DELETE to `orivilo_app`, row security with `workspace_rows`, everything revoked from the other roles. `TENANT_TABLES` and `classification.ts` gain the table.
- **Why not insert-only rows, as the card notes.** Those are for what a result has to prove. A result here records the texts it used (section 5), so the link itself is only how the board stands, like a place. This way a project never holds more rows than the list of section 2 has pairs, however often somebody links and unlinks.
- The list of pairs stands in the engine and not in the database, so a new pair needs no migration. A stored pair that is no longer in the list is left out on read, without a log line, as a node the engine does not know is (`docs/specs/ORV-382/tech.md` section 4).

**Two more values of `do`** in the board's save:

| `do`     | The link stands         | It does not                                     |
| -------- | ----------------------- | ----------------------------------------------- |
| `link`   | Nothing: it is a repeat | Inserts, or refused with the `why` of section 2 |
| `unlink` | Deletes                 | Nothing                                         |

- **Its `id` is `<from>><to>`,** for example `audience>logo-mark`: a third form of an id beside a node's and a note's UUID. So a link stands once in a list like everything else, and carries no other field. The same id stands in the queue, in the history and in `refused`. A node this app does not know gives `unknown`.
- A list applies its removals first (`docs/specs/ORV-382/tech.md` section 3). So a list that takes one link away and adds another is never refused as `full`, whatever order the queue put them in.
- **In the queue** the later of a `link` and an `unlink` for one pair takes the place of the one that waits.
- The project row lock makes the count of three hold when two tabs save at the same moment.
- A refused pair does not lose the rest of the save. The page takes the link off the board and out of the history, and says why.
- The order of the door, the one 404, the `board-save` limit and the log line do not change.

## 4. What a linked node gives the draft

`linkedTextsOf(facts, target)` in `links.ts` (`linked-text-1`). It takes the stored rows, as `moodFactsOf` of ORV-370 does, with the links among them, and not the view. What a node holds, the person's first:

| Source        | Text, one part on each line                                                                                            | When the person gave none of it       |
| ------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| Business core | The answer on what they sell                                                                                           | Does not happen: the form requires it |
| Audience      | The answer on the customer, then the one on their problem                                                              | What AI read for these two fields     |
| Positioning   | The statement that stands (`positioningNow`)                                                                           | Option 1 of the stored draft          |
| Personality   | What the brand is like, in words: `personalityNow(...).person`, joined by ", "                                         | The same, from the stored draft       |
| Brand words   | The values by name, then how the brand speaks. Never the messages, slogans or samples: a picture model would draw them | The stored draft (check: ORV-376)     |

- **One text is either the person's or a draft.** What the person gave is never mixed with what AI read: if they answered only one of the two questions on the audience, the text is that answer.
- **An entry is `{ from, text }` and nothing else,** as `linked-texts.ts` has it. No status goes into the request or the record: the form is strict, no prompt explains such a key, and an app from before this card could not open the result. ADR 0009 (ORV-362) asks for a draft to be marked as one when it feeds another job; the addition in section 7 says why this one goes in without.
- **No text** for a Positioning or a Personality that the person skipped, also when a stored draft holds one, and none from a reading under the floor (`belowFloor`), which the board itself calls too uncertain to use. An Audience that was left empty in the form also has the state `skipped` in the view (`place.ts`), but nobody skipped it: there AI's reading is the text.
- **The words of a personality are the same string before and after the person agrees,** joined by ", " as `foundation.ts` stores an agreed draft. Otherwise agreeing would mark the logo out of date though nothing changed.
- **Scales only.** The scales reach the logo already, by the look words of ORV-370. So a personality without words answers `used`. With all five scales in the middle it answers `empty`. (Check: if the look words can be empty while a scale is set, that is `empty` too.)
- **Left out on purpose:** why they do it, because the form does not ask and only a reading has it; and what the brand never is, because a picture model easily draws what it is told to avoid. Google's guide for its image models says the same: describe what you want, not what you do not (web search on 2026-12-25; the page itself cannot be opened from a cloud session).
- **Never twice.** When the target's own request already holds the text word for word, the answer is `used`. Today that is one case: a logo whose core idea was skipped draws from the answer on what they sell (ORV-364 comment 11505), so Business core adds nothing there until there is a core idea.
- **Length:** cut to the cap of `linked-texts.ts` (300 characters) at the end of a whole letter (`Intl.Segmenter`, because a Thai letter can be several characters). At most three links and the look words, four entries, which is what the file allows.
- **Order:** the look words first, as ORV-370 puts them, then by node number. The order in which somebody drew the links changes nothing.

**One function for the read, the door and the page.** The stored pictures that hold now are looked up by the frame of now, inside `open`, before there is a view: the newest with an equal frame. With the links known only to the view, going back to an earlier link would not find the picture that fits it, and the person would be asked to pay for it again. So:

1. `open` (`packages/auth/src/business.ts`) reads the links first, in the same transaction, and hands them to what finds the pictures (`mood.ts`, and the logo's rounds). `OpenedProject` gains `links: BoardLink[]`. Unlike the board of ORV-382 they are read for every caller, because every door that draws needs them.
2. The doors draw from the frame of that same read. `apps/web/server/logo-door.ts` builds the logo's frame with `logoFrameOf(viewOfOpened(opened))`, the line ORV-363 brings. **Whoever merges ORV-363 onto round 1 carries that line over into this file:** it was written in `logo-actions.ts`, from which the door has moved, and taking round 1's side of the conflict loses it without a sound.
3. `viewOfOpened` (`apps/web/app/business/data.ts`) passes the links. In `SavedBusiness` the key is optional like its neighbours (some 240 calls, almost all in tests, pass none), so no type check finds a caller that forgets it. A test does: of the files of `apps/web` that are not tests, only `data.ts` imports `toBusinessView`.
4. The caller of a door names the project, and since ORV-388 it may hand over the person's wish for one round (section 10 of its tech notes). It never hands over a linked text: the door reads those from the store.

**Other brands' names.** ADR 0009 point 6 wants no other brand's name in a request for a picture, and ADR 0018 decides for the mood board that a name is taken out and the rest is drawn. A linked text follows that in both targets:

- **Mood board:** nothing to do. Its frame takes the listed names, and every Latin word with a capital that is not an everyday word, out of all its values (`without-names-1`, ORV-370).
- **Logo mark:** the first rule of `without-names-1`, with the names from the colour node's list of competitors, on the linked texts only. Not a second matcher. The brand's own name stays, because it is what the logo draws.
- The answer about competitors is not used as a list of names: people answer it with "กาแฟ" or "ทำเอง" as often as with a brand. So a brand that is only named in running text can reach the model of the logo. That is written down in the ADR addition, and the app claims no more.

**What the page shows comes from the frame itself,** after the cleaning and the cut: for each link the entry of its node in the frame's `texts`.

| The frame                   | The link and the panel say, before the press                                                                                                               |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Holds the text as it stands | The text                                                                                                                                                   |
| Holds a shorter one, cut    | The text as it is sent, and "ใช้เฉพาะช่วงต้นของข้อความนี้" / "Only the first part of this text is used."                                                   |
| Holds one with a name less  | The text as it is sent, and "ตัดชื่อแบรนด์อื่นออกแล้ว" / "Other brands' names were taken out."                                                             |
| Holds none                  | "ร่างครั้งถัดไปจะไม่ใช้เส้นนี้" / "The next draft will not use this link." with the words of `empty` or `used`. The link stays, and counts again by itself |

The last row also covers a text with nothing left after the cleaning: an audience answered with "SME" only is one for the mood board.

**The chat** does not read links. `chatBoardOf` stays as it is.

**Personal data.** The answer about one customer can name a real person. It goes to the text models today, with zero retention and no data collection. With a link it also goes to the picture model, where Google may keep a prompt that its safety systems flag for up to 90 days (ADR 0018, addition of 2026-12-07, section 6). The panel says what a link does: "ข้อความของโนดที่คุณเชื่อมจะส่งให้ AI ที่ร่างโนดนี้ด้วย" / "The text of a node you link is also sent to the AI that drafts this node."

## 5. The record, and the mark

- The entries go into the frame's optional key `texts`, for the logo mark and the mood board alike. The colour's list keeps the look words alone.
- **The logo is compared in two parts,** because the look words of ORV-370 stand in the same list:
  - the entry of `look-feel` by ORV-370's rule: a result that was made without one is never marked for it;
  - all other entries by this card's: an absent key counts as no entry, so a link into a logo that was drawn before marks it, and no result is marked by the release alone.
- **The mood board's comparison is already built** and reads an absent key as none (`mood-image.ts`, ORV-370). Only its input is filled.
- `drawnDiffers` in `standing.ts` gains the comparison for the logo. `again`, the offer with its cost, the picks and "ใช้ตามเดิม" stay as ORV-364, 368, 370, 374 and 381 have them. The same comparison needs its line in `keptFrameOf` (`keep-1`, ORV-381), so that a logo a person kept is not marked for a link that was there when they kept it.
- **What rests on the target** (row 4) is marked when the target's own value changes, as after every other change since ORV-368. A mood board that is out of date but not drawn again still has the words the logo was drawn from. The choice of ORV-381 names those nodes with their costs before the press.
- **A link drawn before the first draft** is used by the run too (ORV-374). The run's order holds, because every source in the list is made before its target. The cost line does not change.
- **Before every step that drafts, a waiting `link` or `unlink` goes out first and its answer is awaited,** also before the steps the run starts by itself. Otherwise four pictures could be drawn and paid for without the link, and be out of date at once. Places and notes hold nothing up. The page does it in the `runStep` that it hands to `useBrandRun` and to every button. When the save has no answer it throws, which both read as a call without an answer: nothing is drafted, and the run tries again after 3 seconds and stops after three, as it does today.
- **The queue gains the call for that in the third PR,** `linksSaved(): Promise<boolean>` in `board-queue.ts`. With no `link` or `unlink` waiting or on its way it is true at once. Else the queue sends now, without its pause, together with whatever else waits, and the promise answers when the last of those links has its answer: true when each is stored or refused, because a refused link has left the board and a draft without it is what the person sees; false when the send ends with no answer within the queue's own 20 seconds, on a 422, or after `Retry-After`. On false `runStep` throws. A link drawn after the call does not hold it up. A test for each of the three ways to false, and one that a waiting note alone gives true with no request.
- **One press is one step back.** A press that removes notes and links together makes one step of the history, so L11 gives `board-history.ts` one function for both. The first PR has one for each.
- **What the first PR settled** (head 2005950): `exists` and `empty` are the page's own words and no answers of the server. The queue takes the stored links as a third argument. A refused link leaves the board whatever the reason. A stored pair that left the list does not count towards the three, and can be taken away.
- **The page holds its links itself,** as it holds places and notes (`docs/specs/ORV-382/tech.md` section 6). Only the marks come with the next view, so a saved list that holds a link refreshes the page once.

## 6. The board and the panel

The look of everything below, with every measure and what each component gains: `design.md`.

**`CanvasBoard`, variant `arrange`.** `canConnect` and `own` are in ORV-382's notes, section 8. One prop is missing there:

```ts
/** `arrange` only. Once, when `canConnect` let a link through: at the drop, or from the keyboard. */
onLink?: (link: { source: string; target: string }) => void;
```

- **When it asks.** `canConnect` is called once for every node when a drag or a keyboard connect starts, and once more at the end. Not on pointer moves. The host answers with the words of section 2 or null.
- **The whole card takes the drop** (row 2). Read in the code of `@xyflow/system` 0.0.83, the version `@xyflow/react` 12.12.0 brings:
  - the library takes the handle that lies under the pointer before the nearest one, so one target handle over the whole card is enough;
  - it has to be on every node from the start, without pointer events until a link is dragged: the library knows only handles it has measured, and one that appears during the drag has no node behind it;
  - over such a handle a refusal reads as "no answer" (`isValid` is null, not false), so the node under the pointer is read from `toNode`.
- **Ports.** In `arrange` every brand node but the Brand Book has an output port, as in the prototype. Today a node has one only when a line of the brand leaves it (`business-graph.ts`, `portsOf`), so nobody could start a link at the logo mark, the colour or the typography, and row 7 could not be met. The mood board and the logo mark get one more input port, named "ใช้ข้อมูลจากโนดอื่นด้วย" / "Also use another node". The host draws the link there, whatever part of the card took the drop.

| While a link is dragged     | Look and words                                                                                                                                                                                                     |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A node that can take it     | The ring of the prototype, and "รับเส้นนี้ได้" / "Can take this link" on the card                                                                                                                                  |
| Every other node            | What stands on it steps back and can still be read; its ground stays solid                                                                                                                                         |
| At the pointer, over a node | One line: the reason, or "ปล่อยเพื่อให้ {target} ใช้ {source} ด้วยในการร่างครั้งถัดไป" / "Drop, and {target} uses {source} too in its next draft." The status region says it once for each node, not for each move |
| Dropped on the empty board  | Nothing changes, and one line says where a link can go                                                                                                                                                             |

- **The person's own link** has a dash of its own (not the dash of `reference`, which has a meaning), the words "คุณเชื่อมเอง" / "Linked by you" at rest, at the first place on the line that no card covers (`own-pill-1`, `design.md` section 2), and one button on it, "เอาเส้นจาก {source} ไป {target} ออก" / "Remove the link from {source} to {target}". Delete on a selected link does the same through `onRemove`.
- **Keyboard:** `node.connect` (key C) joins `ARRANGE_ALLOWED` when the host passes `canConnect`. The arrow keys go through the nodes that can take the link, nearest first, Enter links, Escape stops. With no such node an answer at the top centre (`docs/specs/ORV-382/design.md` section 5) gives the reason of the nearer of the two targets.
- `edit` and `present` do not change. Stories: a link while dragged, over a node that takes it, over one that refuses, the person's link beside the brand's, a link that is not used now; Thai and English, both modes. The catalog entries of `CanvasBoard` and `CanvasEdge` change in the same PR.

**The panel** of the two nodes gets a part "ใช้ข้อมูลจากโนดอื่นด้วย" / "Also use another node": the person's links, each with its text as section 4 shows it and a remove press, and a menu with only the nodes that would change something. At three the menu gives way to the words of `full`. The line about what is sent stands under it.

**Undo** gains two rows in ORV-382's table: drawing a link (`unlink`, and `link` to do it again), "ย้อนกลับการเชื่อมโนด" / "Undo linking"; and removing one, "ย้อนกลับการเอาเส้นออก" / "Undo removing a link".

## 7. The decision records

The builder of the second PR adds these, dated on the day, with the names of the tests in the Confirmation line. **Check** the two quoted lines and the sentence on what was tried against the files of that day.

**ADR 0009:**

> Addition (ORV-372): a person may add a node's text to a request for pictures by drawing a link. Until now code alone chose what a draft reads. From here on a person may add a source to the mood board or the logo mark, when all of these hold: the pair of nodes is in the closed list of `business/links.ts`; at most three such links go into one node, and none in a circle; the link is stored, and the server reads it, judges it again and makes the text itself from the stored rows; the text goes in as one entry, the node and the text, under a length cap, as JSON in the data part of the prompt and never in the system prompt; the result records the entry, and is marked when it changes.
>
> **Pairs of jobs,** opened by such a link and by nothing else: `business-read` (the audience as AI read it, when the person answered neither question) and `positioning-draft` (option 1, while the person has picked none), each into `logo-image` and `mood-image`; `brand-draft` (now also the words of the personality) into `logo-image`; and `verbal-draft` (the values by name and how the brand speaks) into `mood-image`. A stored draft goes in only when it was parsed again on read and belongs to the newest intake. It goes in without the mark "draft" that the addition of 2026-12-24 (ORV-362) asks for: that mark keeps a job that writes words from taking a draft for a fact, and a picture states none. What a person sees stays marked: every picture is labelled as AI's, and its round keeps each linked text. Any other pair needs its own addition.
>
> **Two earlier lines hold from here on for a request without a link:** for the logo "The drafted personality reaches the picture only as a colour family that fixed rules choose, never as text", and for the mood board "No positioning draft and no colour draft goes in". The tests that hold them, `logo-image.test.ts` and `mood-image.test.ts`, say so and gain the case with a link.
>
> No job, model, price, retention setting or limit changes. Competitive frame goes into no picture. For the logo mark a name from the person's own list of competitors is taken out of a linked text; for the mood board ADR 0018 already takes names out. Code cannot tell every brand's or artist's name in running text, so such a name can reach the model, and the app does not say otherwise.

**ADR 0018, decision 3:**

> Addition (ORV-372): "filled only from node records" now includes the texts of up to three nodes that the person linked to the logo mark or the mood board (ADR 0009, addition of the same day), in the same data block as the name and the core idea. Only code writes the prompt. The person's link chooses a source and nothing else, and no model chooses any. This is not the concept note, which stays out: nobody writes these texts for the picture. Where the addition of ORV-370 lists the positioning among what never enters the prompt, that holds without a link.
>
> A link sends more of the person's own words to the picture model: about their customers, their positioning, and their brand's character or values. A customer they describe can be a real person. Google may keep a picture prompt that its safety systems flag for up to 90 days (addition of 2026-12-07, section 6), so the privacy notice's sentence on picture prompts covers these texts too.
>
> The prompt versions stay: their words and the form of the data block do not change. What was tried before this shipped: for the logo mark one text at a time, from Audience, and one that held an order; for the mood board what the second run of ORV-370's set holds.

**That second run** (ORV-370, waiting for the owner's yes) can hold the two missing cases at no extra cost, because they go into brands that are drawn anyway: an ordinary Audience text of one or two sentences, about people, into M1; all three texts the mood board can take, Audience, Positioning and Brand words, into M2. M5 stays the order. So far M5's text, the order itself, is the only linked text that was ever drawn for the mood board.

## 8. Builder tasks

PR 1, rules and storage, after ORV-382's server PR. It holds the logo mark's pairs and needs nothing of rounds 3 and 4.

| Task | Files                                                                                                                                                                                               | Test files                                                  | Overlaps         |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ---------------- |
| L1   | `packages/intent-engine/src/business/links.ts` (`LINK_PAIRS` and `DRAFT_READS` for the logo mark, `linkProblem`, `boardLinkSchema`), `board.ts` (the two changes, the third form of an id), exports | `links.test.ts`, `board.test.ts`                            | ORV-382          |
| L2   | `packages/db/src/schema/board.ts`, `workspace.ts`, `classification.ts`, one migration                                                                                                               | `access.test.ts`, `classification.test.ts`                  | ORV-382, ORV-383 |
| L3   | `packages/auth/src/board.ts`, `business.ts` (`open`)                                                                                                                                                | `board.integration.test.ts`, `business.integration.test.ts` | L1, L2           |
| L4   | `apps/web/client/board-queue.ts` (the later of two takes the place), `apps/web/client/board-history.ts`                                                                                             | One beside each                                             | ORV-382          |

PR 2, the drafts, after ORV-363, ORV-364, ORV-370 and ORV-376.

| Task | Files                                                                                                                                                                   | Test files                                                    | Overlaps |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | -------- |
| L5   | `links.ts`: the mood board's pairs, `DRAFT_READS` for the mood board and the colour, `linkedTextsOf`; `view.ts`: the links in, and for each what section 4's table says | `links.test.ts` (with the marker test), `view.test.ts`        | None     |
| L6   | `logo-image.ts` (`logoFrameOf`: the entries, the first rule of `without-names-1`), `standing.ts` (the comparison in two parts)                                          | `logo-image.test.ts`, `standing.test.ts`                      | L5       |
| L7   | `mood-image.ts`: only its input is filled                                                                                                                               | `mood-image.test.ts`                                          | L5       |
| L8   | `packages/auth/src/business.ts`, `mood.ts`; `apps/web/server/logo-door.ts`, the mood board's door, `apps/web/app/business/data.ts`; the two texts of section 7          | `business.integration.test.ts`, one beside each door and file | L6, L7   |

PR 3, the board and the panel, after ORV-382's board PR.

| Task | Files                                                                                                                                                                                                                                                                                                            | Test files                                                                                                                                                                         | Overlaps         |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| L9   | `canvas-board/CanvasBoard.tsx`, `graph.ts`, `canvas-edge/CanvasEdge.tsx`, `catalog/commands/canvas.yaml`, its generated module, both catalog entries, the stories                                                                                                                                                | `CanvasBoard.test.ts`, `graph.test.ts`, `tests/check-commands.test.ts`                                                                                                             | ORV-382          |
| L10  | The panel's part, its stories, the messages of both languages                                                                                                                                                                                                                                                    | Its story tests, the strings test of `arrange`                                                                                                                                     | None             |
| L11  | `apps/web/client/board-queue.ts` (`linksSaved`), `apps/web/client/board-history.ts` (one step for notes and links together); the board page: the ports and the links in the graph, `canConnect`, `onLink`, the `runStep` that saves links first (`linksSaved`, section 5), one step of the history for one press | `board-queue.test.ts`: the three ways to false, and a waiting note alone. `board-history.test.ts`: the one step there and back. `ProjectBoard.test.tsx`: rows 1, 2, 3, 4, 6 and 10 | ORV-382, ORV-383 |

## 9. Tests and reviews

| Row  | Test                                                                                                                                                                                                                                                                                                                                                         |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1    | 30 pointer moves ask `canConnect` once for each node and draw no node body again. The words over a node that takes the link and over one of each refusal                                                                                                                                                                                                     |
| 2    | A drop on a corner, on the text and on the picture of a card lands on the one input                                                                                                                                                                                                                                                                          |
| 3    | The saved rows handed to the board page draw the same link with its words. The brand's links have no remove control                                                                                                                                                                                                                                          |
| 4, 6 | A link, a changed source and a removed link each mark the target; the value put back clears it and finds the old pictures again; an agreed draft with the same words changes nothing. A logo from before ORV-370 is not marked for its look words, and is marked for a link. No request goes out before the press                                            |
| 5    | For every pair in the list: a marker word in the source is in the request once, inside the data part, and in the record; without the link it is not. The frame the door draws from equals the frame of the page's view. A step of the run waits for a link that is not saved yet, and calls no model when the save has no answer                             |
| 7    | Every circle of section 2 in the rule, and one through the door                                                                                                                                                                                                                                                                                              |
| 8    | An empty source, one that is emptied or skipped after linking, one that only a reading under the floor fills, and one with nothing left after its names are taken out: not in the request, and the view says why. An audience left empty in the form uses AI's reading. A personality with scales only is `used`, one with all five in the middle is `empty` |
| 9    | Two saves at once for the third place: one stands, one is `full`. A list that removes one link and adds one passes at three, in either order. It can only happen at the logo mark, which has four pairs; the mood board has three                                                                                                                            |
| 10   | The walk with keys only and with the panel only, axe on both                                                                                                                                                                                                                                                                                                 |
| 11   | The recorded cases of both evaluation sets that hold an order. A text that looks like the end of the data block, with each kind of line break                                                                                                                                                                                                                |
| 12   | An unknown id, another workspace's project and a session with no workspace: the same 404 body, no row                                                                                                                                                                                                                                                        |

**What `security` checks in round 0.** PR 1: the pairs are judged on the server and not only on the page; the three links hold under two saves at once; the one 404; row security and grants of the new table. PR 2: no caller can hand a door a linked text or a node, and the one text a caller may send is the bounded wish of ORV-388, which the door checks again; only texts of the closed list go in, only in the data part, escaped as the name is, under the cap; a draft that was not checked on read goes nowhere; the names rule and what it does not see; no text in a log line; the result records exactly what was sent.

## 10. Where this reads the card its own way

1. A link is a row that stands or does not, not a list of insert-only rows (section 3).
2. What rests on the target is marked when the target's own value changes, not at the moment of linking (section 5).
3. Three PRs in place of two, so that the first one does not wait.
4. The colour takes no link (section 2). The card named it before its request was fixed.
5. A competitor's name is taken out of the text; the link itself is not refused (section 4).

## 11. Known limits

- A brand's or an artist's name in running text reaches the model of the logo. The mood board's rule catches those with a capital Latin letter, and no name in Thai that is not on the list.
- Another person's link shows after a reload.
- A new pair needs a line in the list and a case in the target's evaluation set; when it joins two jobs that no addition of ADR 0009 names, also an addition. No migration.
- **After going back to an app without links,** a newer page that is still open and sends one has its whole list refused, places and notes with it. Nothing stored is lost; what is not saved stays on that page and goes with it. So a fault here is mended forward first. Read this again before the first release to production. (A reason that an older page does not know is no such case: it reads it as `invalid`, ORV-382 tech notes section 3.)
- An app from before this card ignores the table and draws without the links. A result drawn with them still opens there, because an entry has the form it knows (ORV-364).
