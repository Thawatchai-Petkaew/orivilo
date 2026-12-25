---
issue: ORV-381 (https://tpetkaew.atlassian.net/browse/ORV-381)
spec: docs/specs/ORV-381/spec.md v1.6
version: 1.0
date: 2026-12-25
---

# ORV-381 design: acting on the node itself

The button that keeps an answer says "ใช้ตามเดิม" (ORV-374). The pictures here were drawn before that and show an earlier word.

The owner approved the clickable prototype on 2026-12-25 (ORV-110 comment 11540) and asked for its look with the components we have (comment 11542). This record draws the parts of it that this card builds, names the component that carries each, and says what the component still lacks. The words of every part stand here or in `tech.md`, Thai and English.

- `mock/board-dark.webp`, `mock/board-light.webp`: a word in the form was put right, so the person's own answers are out of date. The positioning is picked, with its toolbar
- `mock/top-line-dark.webp`, `mock/top-line-light.webp`: another positioning was picked, so five of AI's drafts are out of date. The line at the top with its two buttons
- `mock/node-states-dark.webp`, `mock/node-states-light.webp`, `mock/node-states-dark-en.webp`: twelve states of a text node
- `mock/tools-dark.webp`, `mock/tools-light.webp`: the toolbar in four forms, the tool rail, both menus. `mock/menu-dark.webp`: the menu on the board
- `mock/search-dark.webp`, `mock/search-light.webp`: found by words on a node, a page of the Brand Book, nothing found. `mock/search-board-dark.webp`: on the board
- `mock/dialog-dark.webp`, `mock/dialog-light.webp`: the dialog before a new draft in its four forms. `mock/dialog-board-dark.webp`: on the board
- `mock/panel-dark.webp`, `mock/panel-light.webp`: the part of the panel that PR S changes, in six states
- `mock/pictures-dark.webp`, `mock/pictures-light.webp`: the logo and the colour (PR B)

**How to read them.** They are drawn with the prototype's colours, radii and type; `docs/context/canvas-prototype-build-map.md` section 8.1 maps those to our tokens. The prototype's buttons are 30 px high and its small words 11.5 px; what is built has 32 px and 12 px (8.2, row 4), and reading text a line height of 1.7 (row 6). The board around the parts, the brand, the texts, the numbers and the costs are examples: which nodes go out of date is for the rules to say. Where ORV-379 or ORV-380 defines a bar, a header, a tray or a badge, theirs holds.

## 1. The line at the top (row 14)

`RunLine` of ORV-374 in the place that ORV-379 gives it. This card adds what it says when no run is on.

| Part      | Measure                                                                                                                                                                     |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bar       | As the run's line: 40 px high, radius 20, padding 4 by 6, 14 before the icon, gap 10                                                                                        |
| Icon      | The clock with an arrow that the badge "ต้องดูใหม่" has, in `feedback.warning.fg`. The bar keeps its own ground: the nodes carry the warm colour, the line only counts them |
| Words     | One line, 13 px. "มี 5 โนดที่ต้องดูใหม่ ยังไม่มีการร่างใหม่เอง"                                                                                                             |
| "ดูโนด"   | Outline, sm                                                                                                                                                                 |
| Paid one  | Dark, sm, with the redraw icon: "ร่างใหม่ 5 โนด ราว US$0.21". Only when every one of those nodes is AI's draft                                                              |
| Mini map  | Nodes that are out of date in the same warm colour, as in the prototype                                                                                                     |
| At 360 px | The words take the first row, the buttons the second                                                                                                                        |

`board-*` is the case without the paid button: the first of the six is the person's own.

With no node out of date and the step list closed, the same bar says one thing at a time: what AI can still draft, with the cost in a dark button; else the next step and its button; at the end how many pages the Brand Book has ("Brand Book พร้อม 31 จาก 51 หน้า") with a check in `feedback.success.fg` and an outline button. They are drawn in the prototype only.

## 2. The toolbar over a node

`NodeToolbar` with the look of the prototype: the stronger hairline, `elevation.overlay`, radius 16, padding 4, gap 2; a button 32 px high, radius 12, icon 16 px in quiet ink, the word 12 px at least in primary ink. **It has the ground of the floating bars of ORV-379:** a person sees them at the same time. In the prototype all of them are solid.

| Form                              | What it holds                                                                      |
| --------------------------------- | ---------------------------------------------------------------------------------- |
| The bar fits the board            | Icon and word                                                                      |
| A narrow board                    | The icon alone, the word in its tooltip                                            |
| A node being drafted (row 6)      | What still works, a thin divider, then "AI กำลังร่างโนดนี้ รอสักครู่" in quiet ink |
| A node that waits for another one | The same with "รอ จุดยืน ก่อน จึงจะร่างได้"                                        |

It stands 12 px over the node, in the middle of it, and under the node when there is no room above. "ร่างใหม่" in the bar opens the dialog of section 6 and carries no cost: the dialog does.

## 3. The menu

The pictures show this card's actions alone. Under them, after a divider, stand the items that ORV-380 gives the same menu: open this node, the nodes it comes from and the nodes it goes on to.

`CanvasContextMenu`: 252 px here (228 to 340), radius 16, padding 6; an item 8 by 10, radius 10, the toolbar's own icon, the key at the end in a frame. The node's name heads the menu in quiet ink. The "…" in the node's header opens the same menu, under the button. On the empty board there is no heading. Nothing in it is grey: what the app does not do is not there.

## 4. The search and the tool rail

- **The search** (`CommandMenu`): 580 px wide, 9 % from the top. The field has the focus shape of every field. A row of a node: icon, name, under it the line that holds the match, at the end the stage. **The match is bold in primary ink and the rest of the line quiet:** no yellow, no violet, because violet means picked and warm means out of date.
- A page of the Brand Book: "หน้า 12" and its title in one line, the chapter at the end.
- Nothing found: one sentence in the middle, and no picture.
- **The rail** (`CanvasControls`, `position="side"`): search and shortcuts in this card, 32 px each with an 18 px icon. ORV-382 and ORV-383 put theirs above them.

## 5. A text node (rows 1, 11, 12, 13)

The body "text" of ORV-380 with a foot. 320 px wide in the drawings.

| Drawn as                             | Badge          | Over the text                                              | Under the text       | Foot, at the end edge                             |
| ------------------------------------ | -------------- | ---------------------------------------------------------- | -------------------- | ------------------------------------------------- |
| A set by AI, nothing picked          | Waits, outline |                                                            | The pager            | "ร่างใหม่" outline, "ใช้ข้อนี้" dark              |
| Looking at the second one            | The same       |                                                            | The pager, "2 จาก 3" | The same                                          |
| Picked                               | Picked, green  |                                                            |                      | "ร่างใหม่" and "เปลี่ยน", both outline            |
| After "เปลี่ยน", at the one in use   | Picked         |                                                            | The pager            | "ใช้อยู่" with a check, no button                 |
| After "เปลี่ยน", at another one      | Picked         |                                                            | The pager            | "ใช้ข้อนี้" dark                                  |
| Out of date, the person's own        | Warm           | "ขั้นก่อนหน้าเปลี่ยนไป ที่คุณเลือกไว้ยังอยู่", warm ground |                      | "ใช้ตามเดิม" outline, "ร่างใหม่" dark             |
| Out of date, and the positioning too | Warm           | "ดู จุดยืน ก่อน โนดนี้อาจไม่ต้องแก้", warm ground          |                      | Nothing                                           |
| A new set on its way                 | Picked         |                                                            | "กำลังร่างชุดใหม่"   | Nothing                                           |
| A failed try, no set                 | Failed, red    | The reason takes the place of the text                     |                      | "ลองอีกครั้ง" dark                                |
| Out of date, AI's draft              | Warm           | "ขั้นก่อนหน้าเปลี่ยนไป"                                    | The pager            | "ใช้ข้อนี้" outline, "ร่างใหม่" dark              |
| A try that ended over an answer      | Picked         | The reason with the alert icon, on the ground of the tray  |                      | As picked                                         |
| Their own words, no set              | Picked         |                                                            |                      | "ให้ AI ร่าง" outline. At the start "คุณเขียนเอง" |

- **One dark button at most,** and it is the way on: use it, draft it, try again. A picked node has none, because nothing waits there.
- **The free way first.** On an answer that is out of date "ใช้ตามเดิม" stands before "ร่างใหม่". It is an outline and not a ghost: a ghost beside a dark button read as a label.
- **The pager** closes the tray: 32 px high, the two arrows at its ends, "ตัวเลือก 1 จาก 3" in the middle in quiet ink. **It stands still:** while it is there the tray is as high as the longest draft of the set, so the arrows never move under the pointer and the card never grows over the one below it. In the prototype they do move.
- **English is wider.** "Keep it as it is" and "Draft again" do not fit beside "Drafted by AI" at 320 px, so the buttons take a row of their own at the end edge (`node-states-dark-en`).
- "ใช้อยู่" is green text with a check, in the place of the button. The state is told by the word and not by the colour.
- A reason that is no fault of a node before it (a limit, the budget) stands on a neutral ground. The warm ground says one thing only: something before this changed.
- `Drafting a new set`: the node keeps its text and its badge, and gets no ring of its own. The ring is for a node that holds nothing yet.
- The words of a failed try are the catalog's (`run.failed`, `run.budget`, `run.limit`). None of them promises that nothing was charged.

## 6. The dialog before a new draft (rows 2, 9, 14)

`Dialog`, 500 px wide, title 16 px, the lead in reading text on 1.7.

| Form                      | Lead                                         | Body                                                                                                      | Button                                                              |
| ------------------------- | -------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| A node that was answered  | "ที่คุณเลือกไว้ยังอยู่ จนกว่าคุณจะเลือกใหม่" | Nothing                                                                                                   | "ร่างเฉพาะ จุดยืน ราว US$0.01"                                      |
| A node that is AI's draft | "ชุดใหม่จะแทนชุดนี้"                         | What the call fills beside it, and how many nodes it marks: an icon and a quiet line for each             | "ร่างเฉพาะ แนวคิดหลัก ราว US$0.02"                                  |
| Two choices (PR B, row 9) | The same                                     | Two frames in the tray's colour: this node alone, with its button; then the list with its button under it | "ร่างโนดนี้ ราว US$0.01" dark, "ร่างทั้ง 7 โนด ราว US$0.44" outline |
| From the line (PR B, 14)  | "ชุดใหม่จะแทนชุดที่ AI ร่างไว้"              | The list                                                                                                  | "ร่างทั้ง 5 โนด ราว US$0.21" dark                                   |

- **The list** takes the whole width: icon, the nodes of one call in one line, the cost at the end in quiet ink, a hairline over each. Numbers are tabular, and the button is the sum of the lines.
- **The small choice is the dark one.** The dearer one is an outline, and it is never chosen for the person.
- The dialog has no "ยกเลิก": the cross, Escape and a press beside it all close it, and nothing is saved or paid.
- The focus goes to the first button, as in the prototype.

## 7. The logo and the colour (PR B)

- **Logo:** one picture large, all four small under it. The one that is looked at has the violet frame, the picked one also a check. "วาดใหม่" and "ใช้ภาพนี้" stand like the buttons of a text node; a picked one has no "เปลี่ยน", because the other pictures are in sight. The line under the pictures is the prototype's. Which text and where is for ADR 0018 (decision 5) and ORV-364 to say; this card takes no label away.
- **Colour:** one set at a time, wide, with its name, its reading check and the sentence that says why; the pager reads "ชุดสี 1 จาก 3". "เปลี่ยน" opens it again after a pick.

## 8. The panel (PR S)

The slot of `NodeSlot` keeps its order: name and state, the lines, the buttons, then the text.

- "ร่างใหม่ ราว US$0.01" is a ghost while nothing waits, and dark when the node is out of date. "ใช้ตามเดิม" stands before it as an outline.
- Under a statement in use come the drafts, "ที่ AI ร่างไว้". The one in use has "ใช้อยู่" in the place of its button.
- After "ใช้ตามเดิม" the line reads "เก็บของเดิมไว้แล้ว", the badge goes back to picked, and the button is gone.

## 9. What the components gain

Each goes into the catalog entry and a story in the same PR.

| Component           | Change                                                                                                                              |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `RunLine`           | The state `stale` with one or two buttons; the offer and the next step while the step list is closed                                |
| `NodeToolbar`       | The word beside the icon; the reason after a divider; on this board the ground of ORV-379's bars. An `edit` board keeps what it has |
| `CanvasContextMenu` | The heading, the icons, the key in a frame                                                                                          |
| `CommandMenu`       | One list in groups; a second line with the match in bold; the word at the end                                                       |
| `CanvasControls`    | `position="side"`                                                                                                                   |
| `OptionPager`       | New                                                                                                                                 |
| `RedrawDialog`      | New, in `src/examples/`, from `Dialog` and `Button`                                                                                 |
| The foot of a node  | From ORV-380. It needs room for two buttons that wrap to a row of their own                                                         |

## 10. Where this leaves the prototype, and why

| In the prototype                                                                                                                   | Here                                                                           | Why                                                                                                               |
| ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| The paid button counts every node that is out of date                                                                              | It is not there while one of them is the person's own                          | Keeping theirs is free and can clear the others (spec, Why, rows 13 and 14)                                       |
| The menu also has "ที่มาของโนดนี้", versions and a second direction                                                                | Not there                                                                      | The first is a tab of the panel (ORV-366), the others come after the MVP                                          |
| The colour node lists its three sets under each other                                                                              | One set at a time, as the palette sheet of ORV-363, with the pager             | Twelve values a set: three sheets would make the node three times as high                                         |
| No way to say "still right"                                                                                                        | "ใช้ตามเดิม"                                                                   | Row 13                                                                                                            |
| "เปลี่ยน" takes the pick back at once; the pager is always there, and turning it changes what is in use                            | "เปลี่ยน" opens the pager; the one in use stays in use until another is picked | Every pick is a saved choice. A look at the others must not put the nodes after it out of date                    |
| The toolbar has a lock and "เชื่อมไปยัง"                                                                                           | No lock; ORV-372 brings the link                                               | Nothing in the MVP locks a node (ORV-384)                                                                         |
| Costs in baht. The line and the dialog say how much of a limit is spent                                                            | US dollars, and no such number                                                 | `formatUsd` everywhere. A limit for each run is after the MVP; the monthly one is told only when it stops a draft |
| "ถาม AI ว่าทำไม" on a failed node                                                                                                  | Not there                                                                      | The chat is not told why a draft failed                                                                           |
| A list of keys of its own                                                                                                          | The keys of the registry, in the tooltips, the menu and the sheet              | One list of commands runs all four parts (`canvas.yaml`)                                                          |
| On a node that is out of date: which node before it changed, that the old one can still be read, that nothing is drafted by itself | "ขั้นก่อนหน้าเปลี่ยนไป ที่คุณเลือกไว้ยังอยู่"                                  | The panel's own words. The line at the top says the rest once                                                     |

## 11. The visual check

Beside the prototype, dark first, at the same zoom, 1440 x 900: the toolbar over a picked node; the twelve states; the menu on a node and on the board; the three searches; the shortcut sheet; the four dialogs; the line with one button and with two. English once for the twelve states and the dialogs, 360 px once for the line and the dialogs. The pairs go on the card (spec, row 10).

## Changelog

- v1.0 (2026-12-25): first version, with 20 pictures.
