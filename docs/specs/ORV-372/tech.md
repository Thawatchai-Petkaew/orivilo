---
issue: ORV-372
spec: docs/specs/ORV-372/spec.md v1
adr: docs/adr/0009-ai-through-openrouter.md and docs/adr/0018-image-generation-provider.md, one addition each, proposed in section 7
version: 1
author: architect
date: 2026-12-25
---

# ORV-372 tech notes: links that a person draws

Read on `feature/ORV-374-run-on-board` at `cc2dcc7` and on the comments of ORV-363, ORV-364 and ORV-370, whose code was not pushed yet. Section 0 of `docs/specs/ORV-382/tech.md` holds here too (start from `develop` with round 1, ask for the migration number, follow the guards by hand). This card builds on ORV-382's server PR: the door `POST /api/board`, the page's queue and history.

**Check when the code of rounds 3 and 4 is in `develop`,** and correct these notes first: the pairs marked "to check" in section 2, the shape and the length cap in `business/linked-texts.ts` (ORV-363), the frame's key for such texts (ORV-364), the mood board's node id (ORV-126 calls that node `look-feel`), and that the evaluation sets of all three hold a linked text and one that holds an order.

## 1. Decisions in short

| #   | Point                          | Choice                                                                                                                                                                   |
| --- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| K1  | The rule                       | One closed list of pairs and one function in the engine. The page asks it quietly while a link is dragged and in words on the drop; the server asks it again (section 2) |
| K2  | Storage                        | One table, `board_link`: a row for each link that stands. Linking inserts it, removing deletes it (section 3)                                                            |
| K3  | Door                           | Two more changes, `link` and `unlink`, on `POST /api/board`. No new route, queue or limit (section 3)                                                                    |
| K4  | What the draft gets            | The server makes the text itself, from the stored rows, at the moment of drafting (section 4)                                                                            |
| K5  | Out of date                    | No new mechanism: the texts join what a result already records, and are compared as the rest is (section 5)                                                              |
| K6  | A link that cannot be used now | Stays on the board and says so before the press. It is never left out in silence (section 4)                                                                             |
| K7  | Other brands' names            | Competitive frame into no picture; a text with a name from the person's own list of competitors into no picture; and we say plainly what code cannot see (section 4)     |
| K8  | Board                          | The variant `arrange` of ORV-382 gains `onLink`, and the whole card of a node takes the drop (section 6)                                                                 |
| K9  | Order                          | Three PRs: rules and storage, the drafts, the board and the panel                                                                                                        |

## 2. The rule

`packages/intent-engine/src/business/links.ts`, pure.

**What each node can take** (`link-pairs-1`). "Used": the node's draft reads it already.

| From, into                             | Mood board              | Colour   | Logo mark                                       |
| -------------------------------------- | ----------------------- | -------- | ----------------------------------------------- |
| Business core, Audience, Positioning   | to check                | to check | takes it                                        |
| Personality                            | to check, probably used | used     | takes it                                        |
| Core idea                              | to check                | to check | used                                            |
| Competitive frame                      | names other brands      | used     | names other brands                              |
| Mood board                             | itself                  | used     | used                                            |
| Colour                                 | circle                  | itself   | used                                            |
| Logo mark, In use, Brand Book          | circle                  | circle   | itself; circle for the other two                |
| Name, Logo type, Typography            | no use                  | no use   | used                                            |
| Starting situation, Brand architecture | no use                  | no use   | no use                                          |
| Brand words (ORV-376)                  | to check                | to check | no use: a slogan would be drawn beside the name |

- **How "to check" is settled, and stays true:** a pair is in the list exactly when the request of the target, built with no link, does not hold the source's text. A test puts a marker word into each source, builds the request of each target, and walks all pairs. So a later prompt that starts to read a node breaks the test until the pair leaves the list.
- **Brand words** are in the list only if their step runs before the target's. Otherwise a first run would never see them and the target would be out of date the moment it is made.
- **Notes and reference pictures** are no source: they go to no AI.

**Why a link is refused,** first match wins:

| `why`       | When                                                                           | Words (proposals, but for `empty` and `full`, which are the card's)                                                                                                           |
| ----------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `self`      | The same node                                                                  | "เชื่อมโนดเข้าหาตัวเองไม่ได้" / "A node cannot be linked to itself."                                                                                                          |
| `not-taken` | The target is none of the three                                                | "{target}รับเส้นที่ลากเองไม่ได้ ลากเข้าได้ที่ {targets}" / "{target} takes no links of your own. {targets} do."                                                               |
| `used`      | The brand's own link joins them, or the target's draft reads the source        | "{target}ใช้{source}อยู่แล้ว เส้นนี้จะไม่เปลี่ยนอะไร" / "{target} already uses {source}. This link would change nothing."                                                     |
| `circle`    | The target comes before the source, along the brand's links and the drawn ones | "{source}ใช้{target}อยู่ก่อนแล้ว ถ้าเชื่อมกลับจะวนเป็นวง" / "{source} already rests on {target}. A link back would go in a circle."                                           |
| `brands`    | Competitive frame into a picture                                               | "{source}พูดถึงแบรนด์อื่น จึงใช้วาดภาพไม่ได้" / "{source} is about other brands, so it cannot go into a picture."                                                             |
| `no-use`    | The pair is not in the list                                                    | "{target}ยังใช้{source}ไม่ได้" / "{target} cannot use {source} yet."                                                                                                          |
| `exists`    | This link stands already                                                       | "คุณเชื่อมเส้นนี้ไว้แล้ว" / "You have already drawn this link."                                                                                                               |
| `empty`     | The source has no text (section 4)                                             | "{source}ยังไม่มีข้อมูลให้ใช้" / "{source} has nothing to use yet."                                                                                                           |
| `names`     | Its text holds a competitor's name and the target is a picture (section 4)     | "{source}พูดถึง {name} ซึ่งอยู่ในรายชื่อคู่แข่งของคุณ จึงใช้วาดภาพไม่ได้" / "{source} mentions {name}, which is on your list of competitors, so it cannot go into a picture." |
| `full`      | Three links into the target stand                                              | "เชื่อมเพิ่มได้ไม่เกินสามโนด เอาเส้นหนึ่งออกก่อน" / "You can link up to three nodes. Remove one first."                                                                       |

- `linkProblem(links, from, to)` answers all but `empty`, `names` and the one case of `used` in section 4 from the nodes and the links alone. **The server asks this one,** under the project lock.
- The page also asks for the source's text, before it says `full`. When the server drafts, it looks at the text again, so a link stored with an empty source does no harm.
- The circle walk uses the very list the board draws the brand's links from (`BUSINESS_EDGES`, `FOUNDATION_EDGES` and what rounds 3 and 4 add), so the two cannot disagree. A test holds that.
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
- The list of pairs stands in the engine and not in the database, so a new pair needs no migration. A stored pair that is no longer in the list is left out on read, with one `warn` line, as an unknown node id is.

**Two more values of `do`** in `boardSaveSchema`, both with `from` and `to` from `BOARD_NODES`:

| `do`     | The link stands         | It does not                                     |
| -------- | ----------------------- | ----------------------------------------------- |
| `link`   | Nothing: it is a repeat | Inserts, or refused with the `why` of section 2 |
| `unlink` | Deletes                 | Nothing                                         |

- A link's id in the queue, in the history and in `refused` is `<from>><to>`. It stands once in a list, like every other id.
- A list applies its removals first (`docs/specs/ORV-382/tech.md` section 3). So a list that takes one link away and adds another is never refused as `full`, whatever order the queue put them in.
- The project row lock makes the count of three hold when two tabs save at the same moment.
- A refused pair does not lose the rest of the save. The page takes the link off the board and out of the history, and says why.
- The order of the door, the one `not-found`, the `board-save` limit and the log line do not change. `OpenedProject` gains `links: BoardLink[]`, read in the same transaction as `board`.

## 4. What a linked node gives the draft

`linkedText(view, link)` in `links.ts` (`linked-text-1`): what the node holds, the person's first.

| Source        | Text, one part on each line                               | When the person gave none of it       |
| ------------- | --------------------------------------------------------- | ------------------------------------- |
| Business core | The answer on what they sell                              | Does not happen: the form requires it |
| Audience      | The answer on the customer, then the one on their problem | What AI read for these two fields     |
| Positioning   | The statement that stands (`positioningNow`)              | Option 1 of the stored draft          |
| Personality   | What the brand is like, in the person's words             | The three words of the stored draft   |

- **One text has one status.** What the person gave is never mixed with what AI read: if they answered only one of the two questions on the audience, the text is that answer.
- **No text** for a step the person skipped, also when a stored draft holds one, and none from a reading under the floor (`belowFloor`), which the board itself calls too uncertain to use.
- **Scales only.** The words of a personality are optional and its scales are not. Without words the text is the ends the person leans to (point 1 or 2 the first end, 4 or 5 the second, 3 neither), in the English words of `BRAND_SYSTEM_PROMPT`, so that it does not change with the language of the screen. The panel shows the same ends from `business.axis.*`.
- **Left out on purpose:** why they do it, because the form does not ask and only a reading has it; and what the brand never is, because the pairs with Personality go into pictures, and a picture model easily draws what it is told to avoid. Google's guide for its image models says the same: describe what you want, not what you do not (web search on 2026-12-25; the page itself cannot be opened from a cloud session).
- **Never twice.** When the target's own request already holds the text word for word, the answer is `used`. Today that is one case: a logo whose core idea was skipped draws from the answer on what they sell (ORV-364 comment 11505), so Business core adds nothing there until there is a core idea.
- Each text carries its status, the person's or a draft, in the form `linked-texts.ts` has for it. It is cut to that file's cap at the end of a whole letter (`Intl.Segmenter`, because a Thai letter can be several characters), and the panel says when it was cut: "ใช้เฉพาะช่วงต้นของข้อความนี้" / "Only the first part of this text is used."
- **The server makes it.** Every door that drafts reads the project, its links and its answers itself. The caller names a project and nothing else.
- **Order:** by node number, so the order in which somebody drew the links changes nothing. The mood board's words come first, as ORV-370 puts them.
- **One view for page and doors.** `viewOfOpened` (`apps/web/app/business/data.ts`) passes `links`. `drawLogoDrafts` builds the same input a second time today and would leave the links out without a sound: it calls `viewOfOpened` from now on, and so do the doors of ORV-363 and ORV-370. In `SavedBusiness` the key is optional like its neighbours (some 240 calls, almost all in tests, pass none), so no type check finds a caller that forgets it. A test does: of the files of `apps/web` that are not tests, only `data.ts` imports `toBusinessView`.
- **A link that cannot be used now.** A source can lose its text, or gain a competitor's name, after it was linked. The link stays. The next draft goes without it, and the link and the panel say so before the press: "ร่างครั้งถัดไปจะไม่ใช้เส้นนี้" / "The next draft will not use this link." with the words of `empty`, `names` or `used`.
- **The chat** does not read links. `chatBoardOf` stays as it is.

**Other brands' names.** ADR 0009 point 6 wants no other brand's name in a request for a picture, and ADR 0018 decision 3 asks the same of a note that a person writes for one. No code does it today, not even for the core idea. For linked texts:

1. Competitive frame is in no pair with a picture.
2. A text that holds a name from the colour node's list of competitors is not sent into a picture. Compared without regard to capitals, names of three characters or more, Latin letters only at the edges of a word.
3. The prompt's own part for linked texts says that they are facts about the brand, never something to draw, copy or write in the picture. **Check that line in ORV-364 and ORV-370 before their last recorded run,** because a change after it means a new run.

The answer about competitors is not used for point 2: people answer it with "กาแฟ" or "ทำเอง" as often as with a brand, and the most natural link of all, Audience into Logo mark, would then be refused for a common word. So a brand that is only named in running text gets through to the model. That is written down in the ADR addition, and the app claims no more.

**Personal data.** The answer about one customer can name a real person. It goes to the text models today; with a link it also goes to the picture model, under the same terms (zero retention and no data collection, ADR 0018 addition of ORV-342, section 3). The panel says what a link does: "ข้อความของโนดที่คุณเชื่อมจะส่งให้ AI ที่ร่างโนดนี้ด้วย" / "The text of a node you link is also sent to the AI that drafts this node."

## 5. The record, and the mark

- **Logo mark and mood board:** the texts go into the frame's optional key. **Colour:** into its `on`. Each entry holds the node, the text as it was sent, and its status.
- **Compared** by node and text, not by status: a person who agrees to a drafted sentence as it stands has changed nothing in the picture. An absent key counts as an empty list, so no result from before this card is marked by it.
- `drawnDiffers` in `standing.ts` and its likes for the colour and the mood board gain that one comparison. `again`, the offer with its cost, the picks and "keep the old one" stay as ORV-363, 364, 368 and 370 have them.
- **What rests on the target** (row 4) is marked when the target's own value changes, as after every other change since ORV-368. A mood board that is out of date but not drawn again still has the words the logo was drawn from. The choice of ORV-381 names those nodes with their costs before the press.
- **A colour the person typed** rests on nothing, so it gets no mark. The link counts from the next time they ask for offers.
- **A link drawn before the first draft** is used by the run too (ORV-374). The run's order holds, because every source in the list is made before its target. The cost line does not change.
- **Before a draft starts** from a press, the page sends what waits in the queue and waits for the answer. If that fails, nothing is drafted and the board says that it is not saved yet. Otherwise a draft could miss the link the person has just drawn, and be paid for.
- **The marks come with the next view:** a saved list that holds a link refreshes the page once, as every other save does. What still waits in the queue is laid over what the server says.

## 6. The board and the panel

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
- **One input for extra sources.** The three nodes get one more input port, named "ใช้ข้อมูลจากโนดอื่นด้วย" / "Also use another node". The host draws the link there, whatever part of the card took the drop.

| While a link is dragged     | Look and words                                                                                                                                                                                              |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A node that can take it     | The ring of the prototype, and "รับเส้นนี้ได้" / "Can take this link" on the card                                                                                                                           |
| Every other node            | Steps back, and can still be read                                                                                                                                                                           |
| At the pointer, over a node | One line: the reason, or "ปล่อยเพื่อให้{target}ใช้{source}ด้วยในร่างครั้งถัดไป" / "Drop, and {target} uses {source} too in its next draft." The status region says it once for each node, not for each move |
| Dropped on the empty board  | Nothing changes, and one line says where a link can go                                                                                                                                                      |

- **The person's own link** has a dash of its own (not the dash of `reference`, which has a meaning), the words "คุณเชื่อมเอง" / "Linked by you" at rest, and one button on it, "เอาเส้นจาก{source}ไป{target}ออก" / "Remove the link from {source} to {target}". Delete on a selected link does the same through `onRemove`.
- **Keyboard:** `node.connect` (key C) joins `ARRANGE_ALLOWED` when the host passes `canConnect`. The arrow keys go through the nodes that can take the link, nearest first, Enter links, Escape stops. With no such node the status line gives the reason of the nearest of the three.
- `edit` and `present` do not change. Stories: a link while dragged, over a node that takes it, over one that refuses, the person's link beside the brand's, a link that is not used now; Thai and English, both modes. The catalog entries of `CanvasBoard` and `CanvasEdge` change in the same PR.

**The panel** of the three nodes gets a part "ใช้ข้อมูลจากโนดอื่นด้วย" / "Also use another node": the person's links, each with its text's first line and a remove press, and a menu with only the nodes that `linkProblem` and `linkedText` let through. At three the menu gives way to the words of `full`. The line about what is sent stands under it.

**Undo** gains two rows in ORV-382's table: drawing a link (`unlink`, and `link` to do it again), "ย้อนกลับการเชื่อมโนด" / "Undo linking"; and removing one, "ย้อนกลับการเอาเส้นออก" / "Undo removing a link".

## 7. The decision records

The builder of the second PR adds these, dated on the day, with the names of the tests in the Confirmation line.

**ADR 0009:**

> Addition (ORV-372): a person may add a node's text to a draft by drawing a link. Until now code alone chose what a draft reads, and a draft fed another prompt only from a closed list of pairs. From here on a person may add a source to the mood board, the colour or the logo mark, when all of these hold: the pair is in the closed list of the engine; at most three such links go into one node and none in a circle; the link is stored, and the server reads it, judges it again and makes the text itself; a text that is a stored draft was parsed and checked again on read, belongs to the newest intake, and is option 1 while the person has picked none; the text goes in as one JSON value with its status and a length cap, in the data part of the prompt and never in the system prompt; the result records the node and the text, and is marked when either changes. No job, model, price, retention setting or limit changes. Competitive frame goes into no picture, and neither does a text that holds a name from the person's own list of competitors. Code cannot tell every brand's or artist's name in running text, so such a name can reach the model, and the app does not say otherwise.

**ADR 0018, decision 3:**

> Addition (ORV-372): "filled only from node records" now includes the texts of up to three nodes that the person linked to the logo mark or the mood board (ADR 0009, addition of the same day), in the same data block as the name and the core idea. Only code writes the prompt. The person's link chooses a source and nothing else, and no model chooses any. This is not the concept note, which stays out: nobody writes these texts for the picture. The prompt versions stay, because their evaluation runs already held such texts.

## 8. Builder tasks

PR 1, rules and storage, after ORV-382's server PR. It needs nothing of rounds 3 and 4.

| Task | Files                                                                                                                                      | Test files                                                  | Overlaps         |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- | ---------------- |
| L1   | `packages/intent-engine/src/business/links.ts` (`LINK_PAIRS`, `linkProblem`, `boardLinkSchema`), `board.ts` (the two changes), the exports | `links.test.ts`, `board.test.ts`                            | ORV-382          |
| L2   | `packages/db/src/schema/board.ts`, `workspace.ts`, `classification.ts`, one migration                                                      | `access.test.ts`, `classification.test.ts`                  | ORV-382, ORV-383 |
| L3   | `packages/auth/src/board.ts`, `business.ts` (`open`)                                                                                       | `board.integration.test.ts`, `business.integration.test.ts` | L1, L2           |
| L4   | `apps/web/client/board-queue.ts`, `apps/web/client/board-history.ts`                                                                       | One beside each                                             | ORV-382          |

PR 2, the drafts, after ORV-363, ORV-364 and ORV-370.

| Task | Files                                                                                                                          | Test files                               | Overlaps |
| ---- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------- | -------- |
| L5   | `links.ts` (`linkedText`), `view.ts` (`links` in, and on the three nodes whether each is used), the pairs that were "to check" | `links.test.ts`, `view.test.ts`          | None     |
| L6   | `logo-image.ts` (`logoFrameOf`), `standing.ts`                                                                                 | `logo-image.test.ts`, `standing.test.ts` | L5       |
| L7   | The input and the comparison of the colour and of the mood board                                                               | Their own tests                          | L5       |
| L8   | `apps/web/app/business/data.ts`, `logo-actions.ts`, the doors of the colour and the mood board, the two texts of section 7     | One beside each                          | L6, L7   |

PR 3, the board and the panel, after ORV-382's board PR.

| Task | Files                                                                                                                                                             | Test files                                                             | Overlaps         |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ---------------- |
| L9   | `canvas-board/CanvasBoard.tsx`, `graph.ts`, `canvas-edge/CanvasEdge.tsx`, `catalog/commands/canvas.yaml`, its generated module, both catalog entries, the stories | `CanvasBoard.test.ts`, `graph.test.ts`, `tests/check-commands.test.ts` | ORV-382          |
| L10  | The panel's part, its stories, the messages of both languages                                                                                                     | Its story tests                                                        | None             |
| L11  | The board page: the port and the links in the graph, `canConnect`, `onLink`, the queue before a draft                                                             | `ProjectBoard.test.tsx`, one e2e walk of rows 1, 2, 3, 4, 6 and 10     | ORV-382, ORV-383 |

## 9. Tests and reviews

| Row  | Test                                                                                                                                                                                                                                         |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | 30 pointer moves ask `canConnect` once for each node and draw no node body again. The words over a node that takes the link and over one of each refusal                                                                                     |
| 2    | A drop on a corner, on the text and on the picture of a card lands on the one input                                                                                                                                                          |
| 3    | e2e: link, reload, the same link with its words. The brand's links have no remove control                                                                                                                                                    |
| 4, 6 | A link, a changed source and a removed link each mark the target; the value put back clears it; an agreed draft with the same words changes nothing. No request goes out before the press                                                    |
| 5    | For every pair in the list: a marker word in the source is in the request once, inside the data part, and in the record; without the link it is not. The frame the door draws from equals the frame of the page's view                       |
| 7    | Every circle of section 2 in the rule, and one through the door                                                                                                                                                                              |
| 8    | An empty source, one that is emptied or skipped after linking, one that only a reading under the floor fills, and one that gains a competitor's name: not in the request, and the view says why. A personality with scales only is not empty |
| 9    | Two saves at once for the third place: one stands, one is `full`. A list that removes one link and adds one passes at three, in either order                                                                                                 |
| 10   | The walk with keys only and with the panel only, axe on both                                                                                                                                                                                 |
| 11   | The recorded cases of the three evaluation sets that hold an order. A text that looks like the end of the data block, with each kind of line break                                                                                           |
| 12   | An unknown id, another workspace's project and a session with no workspace: the same 404 body, no row                                                                                                                                        |

**What `security` checks in round 0.** PR 1: the pairs are judged on the server and not only on the page; the three links hold under two saves at once; the one 404; row security and grants of the new table. PR 2: no caller can hand a door a text or a node; only texts of the closed list go in, only in the data part, escaped as the name is, under the cap; a draft that was not checked on read goes nowhere; the names rule and what it does not see; no text in a log line; the result records exactly what was sent.

## 10. Where this reads the card its own way

1. A link is a row that stands or does not, not a list of insert-only rows (section 3).
2. What rests on the target is marked when the target's own value changes, not at the moment of linking (section 5).
3. Three PRs in place of two, so that the first one does not wait.
4. A name check on the list of competitors only (section 4).

## 11. Known limits

- A brand's or an artist's name in running text reaches the model.
- Another person's link shows after a reload.
- A new pair needs a line in the list, a case in the target's evaluation set, and no migration.
- An app from before this card ignores the table and draws without the links; a result drawn with them still opens, as long as the frame's key is known to it (ORV-364).
