---
issue: ORV-379
spec: docs/specs/ORV-379/spec.md v2
version: 1.0
date: 2026-12-25
author: designer
---

# ORV-379 design: the board fills the window

For one PR, lane L. "Panel design" is `docs/specs/ORV-367/design.md`, "run design" is `docs/specs/ORV-368/design.md`. Paths under `examples/` and `components/` are in `packages/design-system/src/`. The drawings are a mock on our own tokens, parts, words and sample data (section 17).

## 1. The decision in short

**The canvas is the page.** It fills the window. What the person steers with floats over it in small solid parts, 12 px from the window and from each other. The look is the prototype's, as the owner approved it. The tokens, the type, the words and what the panels hold are ours.

- **One sum places everything** (section 2). No two parts meet at any width from 360 to 1920 px, so no part ever has to lie over another.
- **One line says where the work stands** (section 6). It takes the place of the violet plane, its button, the alerts and the offer.
- **The board moves for one reason:** to keep the card that matters in the free part (section 5).

Where the prototype gives way, and why:

| In the prototype                                                                                                                                              | Here                                                                                                                                                                                                           | Because                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| At 1280 x 800 with a node open the chat's box has 299 px and runs 9 px under the small map as soon as the node's name is longer, 97 px with the list open too | The map and the name "React Flow" go up over the chat's place. The place is 596 px wide, 480 with the list                                                                                                     | Spec row 1                                       |
| The line that says what the AI is stands on the bare board in 11 px, over whatever node lies there                                                            | It stands inside the chat box's own card, in 13 px                                                                                                                                                             | Spec row 3                                       |
| "React Flow" in 10.5 px on the bare board, and not at all under 1180 px                                                                                       | 13 px on a patch of the board's ground, at every width                                                                                                                                                         | Spec row 5, 4.5 to 1 over a node                 |
| Words of 10.5 to 11.5 px in the pills                                                                                                                         | 13 px at least                                                                                                                                                                                                 | No text under 12 px in the frame                 |
| A rail of seven tools at the left edge                                                                                                                        | Not drawn. Six of its tools come with later cards. The seventh, the list, opens from the head of the parts of the board. The sums hold with a rail of 56 px, so it can come later without moving anything else | One button alone in a rail is not a rail         |
| Under 860 px a panel covers 62% of the height                                                                                                                 | It covers the board, as the panel design settled, under 1024 px                                                                                                                                                | Spec row 3                                       |
| The fourth part "04 Brand Book"                                                                                                                               | Comes with the book's node (ORV-361)                                                                                                                                                                           | There is no such part on the board yet           |
| The line stands at 64 px, the cards at 68                                                                                                                     | All at 68                                                                                                                                                                                                      | One top edge                                     |
| The list always reaches the zoom bar                                                                                                                          | It ends with its last row                                                                                                                                                                                      | It covers less of a tall window                  |
| Bars have no shadow in the dark                                                                                                                               | A small one, seen only where a node lies under                                                                                                                                                                 | A bar and a node have one ground, `surface.card` |
| Share, tour, round labels, "spent of the limit", tabs in the panel                                                                                            | Not drawn                                                                                                                                                                                                      | Other cards, or none                             |

| Row of the spec | 1     | 2   | 3        | 4          | 5   | 6   | 7          | 8   | 9   | 10  |
| --------------- | ----- | --- | -------- | ---------- | --- | --- | ---------- | --- | --- | --- |
| Sections here   | 2, 11 | 5   | 3, 8, 11 | 4, 6, 7, 8 | 11  | 12  | 13, 14, 18 | 10  | 9   | 10  |

## 2. Where everything stands

All sizes are layout px of the screen's own box, read with `offsetWidth` and a `ResizeObserver`, never `getBoundingClientRect`: two other screens draw this one scaled down (`examples/orivilo-canvas.tsx`, `examples/orivilo-landing.tsx`). The screen fills the box it is given; the app gives it `100dvh`. The page never scrolls.

**S** is where the middle starts: 12, or 356 with the list open. **E** is where it ends: 12 before the window's end, or 12 before the panel.

| #   | Part                               | Place                            | Size                                                                                               |
| --- | ---------------------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------- |
| P1  | Brand                              | start 12, top 12                 | 44 high, as wide as its words, 96 to 232                                                           |
| P2  | List button and parts of the board | 8 after P1                       | 44 high. 542 wide in Thai, 613 in English; 311 with numbers only; 44 the button alone              |
| P3  | Theme, then Brand Book             | end 12, top 12, 8 between        | 44 round, then 139 x 44, or 44 round without its word                                              |
| P4  | The line                           | top 68, centred between S and E  | 44 high in one row, 58 in two, at most 720 wide. A second line stands 8 under it                   |
| P5  | List of steps                      | start 12, top 68                 | 332 wide. Ends with its last row, at most 12 over the zoom bar                                     |
| P6  | Panel of a node                    | end 12, top 68, foot 12          | 420 at first, 400 at least, 640 at most, and never over `width - S - 424`, so the middle keeps 400 |
| P7  | Zoom bar                           | start 12, foot 12                | 216 x 50, or 180 without the map's button, at every zoom (section 21, 10)                          |
| P8  | Small map                          | its end at E, 4 over P9          | 200 x 124                                                                                          |
| P9  | "React Flow"                       | its end at E                     | 80 x 22                                                                                            |
| P10 | The chat's place                   | at the foot, by the rule below   | 400 to 640 wide (336 on a phone), 86 high                                                          |
| P11 | **The free part**                  | what is left, 12 from every part | It ends 12 over the highest of map, chat's place and a lifted name                                 |

**Newer in ORV-385 (its sections 2 and 5).** P10 is 86 px high at rest and measured up to 213 while one types, not 86 always. With the conversation open P11 ends 12 px over it, or is the larger room beside the map and the name that ride on it.

**The foot.** `from` is the end of the zoom bar or of the list, whichever is further, plus 12. `room` is E less `from`. The first that holds wins:

1. **Beside:** `room` is 612 or more with the map, 492 or more without it. Zoom bar, chat's place (centred, at most 640), then map and name, all on the foot.
2. **Under:** `room` is 400 or more. The chat's place takes it; map and name stand 8 over it, at the same end edge.
3. **Raised:** the chat's place goes 8 over the zoom bar and takes S to E. No map. The name stays on the foot.

| Window      | Beside the board           | Chat's place: nothing open, list, node, both   | Free part with a node open, no line  |
| ----------- | -------------------------- | ---------------------------------------------- | ------------------------------------ |
| 360 x 780   | nothing, each covers it    | raised 336                                     | covered                              |
| 640 x 900   | nothing, each covers it    | under 424                                      | covered                              |
| 768 x 1024  | nothing, each covers it    | beside 460                                     | covered                              |
| 1024 x 768  | list or node               | beside 640, beside 564, raised 568             | 568 x 532                            |
| 1180 x 800  | list or node, and the map  | beside 640, beside 600, under 496              | 724 x 464                            |
| 1240 x 800  | list and node, and the map | beside 640, beside 640, under 556, under 440   | 784 x 464, with the list 440 x 464   |
| 1280 x 800  | list and node, and the map | beside 640, beside 640, under 596, under 480   | 824 x 464, with the list 480 x 464   |
| 1440 x 900  | list and node, and the map | beside 640, beside 640, beside 544, beside 428 | 984 x 658, with the list 640 x 658   |
| 1920 x 1080 | list and node, and the map | beside 640 in all four                         | 1464 x 838, with the list 1120 x 838 |

`mock/plan.jpg` draws seven of these. The sums were run for every width from 360 to 1920 at six heights, with and without list, panel, map, line, the later rail (56 px) and the later undo buttons (a zoom bar of 314 px): 1,044,576 frames, no two parts meet, none leaves the window. The drawn mock was measured in 288 screens (18 windows, 8 states, 2 languages): the same, no word cut in a bar, and an open card always whole in the free part.

**Layers.** Nothing on one layer meets, so a layer needs no order inside it.

| Layer         | What                                                                                            | Token                                |
| ------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------ |
| 0 Board       | ground, dots, part lines, links, cards, and inside the board's own stack P7, P8 and P9          | none, React Flow's root is one stack |
| 1 Floating    | P1 to P6 and P10                                                                                | `layer.float`, new, 10               |
| 2 Over it all | the brand's menu, the dialog that covers the board under 1024 px and its scrim, the big picture | `layer.overlay`                      |
| 3 Hints       | tooltips                                                                                        | `layer.tooltip`                      |

## 3. What gives way first

From wide to narrow:

1. The chat's place narrows from 640 to 400 px.
2. The map and the name go up over it.
3. Under 1240 px the list and a node take turns.
4. Under 1180 px, or under 720 px of height, there is no small map and its button is not drawn.
5. The chat's place goes up over the zoom bar.
6. Under 1024 px list and node each cover the board, one at a time.
7. The parts of the board lose their names when their own room is under 616 px, and go when it is under 312 px. The list button stays. With the short name of the drawings, names show from 1005 px in Thai and 1029 in English, numbers from 701 and 725; with the longest name, 232 px, from 1080 and 776.
8. Under 440 px "Brand Book" is its icon alone, with the same name for a screen reader.
9. The brand's name is cut with an ellipsis. Its menu shows it whole.

Steps 7 and 8 are container queries on the slot and on the frame, not sums. Long lists and panels scroll inside; nothing gives way for height but the map.

**A finger** (`pointer: coarse`): the look stays and the hit area grows. A control's area reaches the outer edge of its bar and the middle of the gap to its neighbour, so it is 44 px high; the X of a side card gets the same. The calendar's arrows already do this (`.ds-calendar__nav > .ds-button::after`). The buttons of the zoom bar are 44 themselves, without padding, so that bar is 46 high and 232 px wide with the map's button (measured), 188 without it (4 x 44 or 3 x 44, the figure and the line).

## 4. Where today's page goes

Nothing the page holds today is lost but one sentence and one word.

| Today                                                                                                     | From here on                                                                                                                                     |
| --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Site header: logo, "แบรนด์ของคุณ", "บัญชี", language                                                      | The mark, the list page and the language stand in the brand's button and menu. The account is reached from the list page, which keeps its header |
| Large heading with the brand's name                                                                       | The brand's button, still the page's `h1`                                                                                                        |
| "สร้างจากสิ่งที่คุณเล่า ..." and "ดูอย่างเดียว"                                                           | Leave                                                                                                                                            |
| "บันทึกเมื่อ ..." and the button to the list page                                                         | The brand's menu                                                                                                                                 |
| "เปิดคู่มือแบรนด์"                                                                                        | "Brand Book", top right                                                                                                                          |
| "AI อ่านคำตอบของคุณแล้ว ..."                                                                              | A note in the list                                                                                                                               |
| The alert that AI did not read the answers, with its reason                                               | A note in the list. The same words stay in the panel of each card the person filled in                                                           |
| Violet plane: next step, reason, button                                                                   | The line                                                                                                                                         |
| Violet plane: chosen by a rule, or that AI waits when the page is closed                                  | A note in the list                                                                                                                               |
| The run: what is made, how many are filled, usual time, stop and go on, no answer, refused, the hand-over | The line                                                                                                                                         |
| A step that failed, a press that was not taken, the offer with its cost                                   | A second line. The words in the step's slot and on its card stay                                                                                 |
| The second button of a stopped run, which opens the next step                                             | Its row in the list, "ขั้นต่อไป", and its card. A line has one button                                                                            |
| List of nine steps with marks and "ยังไม่ได้บันทึก"                                                       | The list, with the four nodes the person told                                                                                                    |
| Rounded board box with a dock at its foot                                                                 | The window, the zoom bar at the start of the foot                                                                                                |
| Panel beside the board, and the dialog on a narrow window                                                 | The panel at the end side, and the same dialog                                                                                                   |

## 5. The board

**Ground.** `surface.board`, dots of `canvas.grid`, 2 px across, 24 px apart on the screen at every zoom. No line and no radius. A part of the board is no longer a grey ground but a dashed 1 px line in `canvas.grid`, 40 px round its cards and 84 over them, radius twice a card's (48). Number and name stand inside its top corner in `type.heading.sm`, never under 13 px on the screen.

**Feel.** Today a drag on the empty board draws a selection box that does nothing, and a scroll zooms (tried on the present board). On a canvas that is the page the hand must move it:

| The person                                                     | The board                                                         |
| -------------------------------------------------------------- | ----------------------------------------------------------------- |
| drags the empty board, or a card by 4 px or more               | moves with the hand, opens nothing                                |
| presses a card, also with a slip of up to 3 px                 | opens it                                                          |
| scrolls with two fingers                                       | moves                                                             |
| pinches, holds Ctrl or Cmd and scrolls, or turns a mouse wheel | zooms round the pointer                                           |
| presses a button of the zoom bar                               | zooms round the middle of the free part, or shows all of it there |

In React Flow: `panOnDrag`, no `selectionOnDrag`, `paneClickDistance` and `nodeClickDistance` 4, `panOnScroll`, `autoPanOnNodeFocus={false}`. A wheel step is `deltaMode` 1, or no sideways part and 100 px or more; React Flow cannot tell it apart, so that one case is ours.

**When it moves.** 200 ms in a straight line, the run's own glide 600 ms (run design M4), 0 with reduced motion. **The board never moves by itself while a person is in the middle of something on a card** (a card is in hand, ORV-380). The run's frame and a first view worked out again wait and look again 2 s later; a window of another size is still framed at once. A move of the person's own drops a waiting first view.

**A card is in hand** when a card's menu is open, or when a card or a control of one holds focus that the person came to by key.

| The person                                                                | In hand                                                  |
| ------------------------------------------------------------------------- | -------------------------------------------------------- |
| has a card's menu open, however they opened it                            | yes                                                      |
| came to the card by key (Tab, Enter, Shift+F10)                           | yes, while the focus stays on it                         |
| closes a menu with Escape after coming by key                             | yes, the focus is still theirs by key                    |
| closes a menu by a press beside it or on its button, mouse, finger or pen | no, though the browser puts the focus back on the button |
| closes with Escape a menu they opened by a press                          | no                                                       |
| leaves the cards with Tab, or presses anywhere                            | no                                                       |

The last thing that takes a person somewhere decides: a press (mouse, finger, pen) or a key. Escape, a modifier, a shortcut with Ctrl or Cmd and the keys used inside an open menu decide nothing. A step that was opened, by any of the three, makes the view the person's for good, so closing it moves nothing (V3).

| #   | When                                                                                 | The board                                                                                                                                     |
| --- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| V1  | A card is pressed on the board                                                       | Keeps its zoom and moves the least that brings the card whole into the free part. A card larger than the free part shows its top start corner |
| V2  | A node is opened from the list, from the line or from "next step" in the panel       | Card to the middle of the free part. Zoom is the present one held between 0.8 and 1, less only if it would not fit                            |
| V3  | The panel or the list closes                                                         | Nothing moves                                                                                                                                 |
| V4  | With a node open, the list opens or the panel was made wider                         | The least move, once the handle is let go                                                                                                     |
| V5  | A card takes focus from the keyboard                                                 | The least move, or it could have focus under the list or the panel                                                                            |
| V6  | A part of the board is pressed, or "คำตอบจากแบบฟอร์ม" in the menu                    | Its cards are framed as a first view                                                                                                          |
| V7  | A save, a draft that lands, a line that comes or goes, a change of theme or language | Nothing moves, but for the run's own frames                                                                                                   |
| V8  | The window changes size                                                              | A first view is framed again. A view that is the person's stays, and an open card is moved by V1                                              |

**When the board moves by itself, as one rule (ORV-374 D37 with ORV-380).** A frame of the run or of the end comes only while the view is the board's: it is the person's after their own pan, zoom, key or jump, after any view the board did not set, and after a card takes the focus during a glide. It waits, and looks again 2 s later, while a card is in hand. A glide has ended when the board says so, never by the clock, and a hidden tab takes its place with no glide.

**The run on the framed nodes.** ORV-374's table (its design section 11) speaks of parts the old card had. Each has one place now:

| The old card had                             | The framed node carries it                                                                                                                                                            |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the state line                               | the header's word and mark; who made it and what it waits for in the footer                                                                                                           |
| "drafting" with the person's own answer kept | header "drafting" and the ring; the tray keeps their words                                                                                                                            |
| "could not connect" (D19)                    | the header's word; the tray keeps what it held; where it was out of date also that mark, strip and maker. The footer only opens. The row keeps its own glyph, or the out of date mark |
| "waits for an earlier step" (D31)            | the tray's reason of a failed step, else the footer's second line; the action only opens or checks                                                                                    |
| "waits for your pick" over new ideas (D28)   | the footer's action, "open to pick", under "out of date"                                                                                                                              |
| the next tile, and its words (D33)           | the one action in ink; where the step holds no AI act it reads "write your own" (Positioning) or "open to check" (logo)                                                               |
| the tile in place of a draft (D38)           | nothing: every node has its room, and unsaved words are the footer's second line                                                                                                      |
| the price of an act                          | not on the card, whose action only opens the step; on the slot's button, the alert and the line                                                                                       |
| the slot's first line                        | the card's own pill. The pill's mark is the one thing in those lines that turns, also while a pressed button loads (ORV-380 section 4: `mark.making` has no user left)                |

**Newer in ORV-385 (its section 2).** V1, V2, V4 and V5 read the free part with the conversation, a view of many cards reads it as folded, and V9 (a send, the conversation opens or folds, the field grows) moves nothing.

The pane no longer changes size when a panel opens, so the part of `BoardFollows` that held the cards in place goes.

**First view.** The framed set is today's: what the next step names with what feeds it, the run's frames, or all 13 cards where they fit at 0.6 or more. It is fitted whole into the free part, in the middle, zoom 1 at most. **A view that asks the person to read never goes under 0.7,** where a card's words are 9.8 px (D9): when the set does not fit at that, it holds fewer cards, the named one first, then what feeds it. Only a view of the brand as a whole and the whole board on a press may go down to 0.3. Since ORV-394 the end of a run and a press on "whole board" show all fourteen cards down to 0.25 where they fit clear of the floating parts, else the brand set down to 0.25 clear of them (ORV-394 design 1.5 to 1.7). **With the run over, or no step next** (done or stopped), a wide board shows the six brand cards whole and, with them, the card whose turn it is when there is one; a phone shows one card, the logo at the end of a run, else Colour. **A run that ended on a failed step** (also a limit, a budget or AI not set up) keeps that step's card in view on a phone: Brand personality for the brand step, Logo mark for the logo. A wide board keeps its end frame, which holds the failed cards. A live run glides there 2 s after it ends, like any step of it (ORV-380, `brandFrameIds`). The rule that every other card must be whole or outside goes: it belonged to a box with edges, and here a card that runs under a part or over the window's edge says that the board goes on. So does its search (`wholeCardView`, one pan and zoom at a time). At 1280 x 800 with the list open the zoom rises from 0.62 to 0.78 in the run and from 0.49 to 0.66 at its end.

## 6. The line

One row where there is room: glyph, strong words, quiet words, meter, button. Short of room the quiet words take a second row and the button stays at the end, in the middle of the height. `type.label.md` and `type.body.xs`, secondary ink. All words exist (section 13).

| State                                | Glyph and look                                                                                                                                           | Strong words                              | Quiet words                                                                       | Button                           |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | --------------------------------------------------------------------------------- | -------------------------------- |
| The run is on                        | Spinner in `ai.gradient-start`. The edge runs from `ai.gradient-start` to `ai.gradient-end` and stands still. A meter of 72 px where the line has 544 px | `run.lineOn`                              | what is being made, with its usual time                                           | `run.stop`, secondary            |
| Stop pressed                         | the same                                                                                                                                                 | `run.stopping`                            | `run.stoppingLine`                                                                | `run.go`, primary                |
| Stopped                              | none                                                                                                                                                     | `run.lineStopped`                         | `run.kept`                                                                        | `run.go`, primary                |
| No answer from the server, a refusal | warning, `feedback.danger.fg`                                                                                                                            | `run.offline`, `run.refused`              | `run.offlineLine`, `run.refusedLine`                                              | `run.go`, primary                |
| Ended, nothing agreed yet            | check                                                                                                                                                    | `run.doneTitle`, `run.partTitle`          | `run.doneLine`                                                                    | `next.open`, primary             |
| No run: the next step                | dot                                                                                                                                                      | `next.inView`                             | the action (`nextActionLine`, as today), then the reason where there is one (N12) | `next.open`, primary             |
| Every step done                      | check                                                                                                                                                    | `next.doneTitle`, `next.doneSkippedTitle` | `next.done`, `next.doneSkipped`                                                   | `board.openGuidebook`, secondary |
| This version cannot go on            | dot                                                                                                                                                      | `next.stopped`                            | the node's reason                                                                 | `board.openGuidebook`, secondary |

A step the person asked for while the run has no say (ORV-374 D24) has the spinner and what is being made. On a stopped run with steps left, the quiet words are `run.restStopped` (left out with a node open) and the button is `run.goRest`; else the button is `next.open` for the node being made.

**A second line,** one at most, the first that holds:

- A step that failed, over the run's line: `run.notDrafted` or `run.notDrawn`, the reason, `run.retry`, secondary. Danger for a failure, warning for a limit, the budget or no AI set up; no button when AI is not set up. Several failed: the first one; the others say so on their cards and in the list.
- A press of the person that was not taken: its words, danger, no button.
- The offer on an older board, under the next step's line: `run.offerTitle`, the pictures and **the cost**, `run.offer`, secondary, loading while it is sent.

**Cost** stands where it stands today: in the offer, on "ร่างใหม่ ราว ..." in a step's slot, and on the form's button before a run. A running run shows none, as today.

Under 640 px, where two lines stand, the next step's leaves out its quiet words. The offer keeps its cost.

**With a node open** the line speaks for the run only, as the run design says: no next step, no hand-over, no offer, no failure that the open step's own slot shows, and its buttons are secondary. With nothing to say there is no line, and the free part gets its room. Under 1024 px the line speaks for the run only also while the chat's conversation is open or a phone's keyboard is up (ORV-385 D5).

The run's line is the page's one live status. Stop and go are one button in one place; when the line leaves with focus in it, focus goes where it goes today (`handOver`).

## 7. The list of steps

- **Head:** "ทุกขั้นตอน" / "All steps" (`business.panel.allSteps`, which leaves the panel), and an X.
- **Notes,** `type.body.xs`, secondary, over the rows and scrolling with them. First the one that holds of `run.note` (the run is on) and `next.byRule` (a next step stands). Then what is known of the reading: `board.aiRead`, or `label.aiUnavailable` with its reason.
- **Rows** in the board's three parts, number and name over each. Part 02 and 03 hold today's nine steps in path order with today's glyphs, words, `aria-current` and "ยังไม่ได้บันทึก". **Part 01 is new here:** the four nodes the person told, with a check and "ตอบแล้ว" / "Answered" where one holds an answer, else the dot and its own state line ("ข้ามไว้ก่อน", "ยังไม่มีข้อมูล"). The prototype lists them, and on a phone the list is the way to them.
- Glyphs are 16 px. The open node's row is `selected` and comes into the list's view by the least scroll.
- **Open at first** from 1240 px, closed under it. What the person chose is kept in this browser, key `orv-board-steps`, and read before the cards are drawn, so the list never shows and leaves again.
- From 1024 to 1239 px opening a node hides the list, and closing the node brings it back if it was open. Pressing the list button with a node open closes the node; typed text stays, as today.
- Build trap, tried: a card that ends with its content and scrolls past its room must be a grid (`auto`, then `minmax(0, 1fr)`) under a `max-height`. As a flex column the scroll area does not scroll.

## 8. The panel of a node

What it holds does not change: `NodeSlot`, `StepBody`, `StepFoot` and every view inside are moved, not touched. Only the case around them does.

- **Side:** `Resizable side="end"`, first width 420 in place of 480, same bounds and same key `business-step-panel`. 400 px was checked in every step (panel design L3), so nothing is laid out again.
- **Head:** the title in `type.heading.sm` with an X at the end of its first row, then "ขั้นที่ 7 จาก 9", then the gate line. The button "ทุกขั้นตอน" goes, because the list stands by itself. The X is named "กลับไปที่กระดาน" / "Back to the board" (`business.panel.back`).
- **The handle** stands in the 12 px beside the card and takes none of its width. Its line shows on hover, focus and drag only, 24 px short of both ends, clear of the round corners.
- **Under 1024 px** the step stands in `Dialog size="viewer"`, exactly as the panel design's section 6. The list opens in the same dialog, with the same "กลับไปที่กระดาน" at its foot. A row pressed there changes what the dialog holds. A window that crosses 1024 px keeps the step open.

## 9. The top row

**Brand.** The ORIVILO mark at 24 px, the brand's name in `type.control.md`, a chevron. The name is the page's `h1` and the button's own name; the large heading goes. The menu, 320 px wide, holds:

1. the whole name, wrapped, and "บันทึกเมื่อ {date}";
2. "แบรนด์อื่นของคุณ": up to five other brands, newest first, each a link, cut with an ellipsis; then "แบรนด์ทั้งหมด", the list page. With no other brand only the last one stands;
3. "คำตอบจากแบบฟอร์ม": moves the board to part 01, whose four cards hold the answers (V6). On a phone it frames the first of them;
4. "ภาษา": ไทย, English, as radio items. Not named in row 9, but the switch sat in the header that leaves this page.

**Parts of the board.** First the list button, named "ทุกขั้นตอน" (`aria-expanded`), then "01 สิ่งที่คุณเล่า 4/4" and so on: number, name, and how many of its cards hold something. Pressing one is V6. The part with the step under way, else the next step, is `aria-current` in the selection pair, the look `Button` already has for the shown item of a set. The count is a neutral `Badge`, and green (`success`) only when **the person** settled every card of the part, so a drafted part never looks decided.

**Theme and Brand Book.** The theme button shows where it leads: a sun in the dark, a moon in the light. Brand Book is a link to the guidebook page, in ink in every state as approved: it is the result, always at the same place. Beside it the screen has one more primary at a time, the line's or the open panel's.

Icon-only controls have a `Tooltip` with their name.

## 10. The theme

| #   | Rule                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T1  | One cookie, `orv-canvas-theme`: `dark` or `light`, one year, path `/`, `SameSite=Lax`, `Secure` in production. Missing or anything else reads as dark. On the press the page writes it, so the look changes at once, and a server action then sets the same cookie again for the year (section 21, 1). No account data                                                                                                                                                                                                                                                                                                                                                                                    |
| T2  | The root layout reads it on the server, as it reads the language, so the first HTML is already in the theme. No script, and with JavaScript off the page is still right                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| T3  | `ShellTheme`, a client part in the layout, holds the value and gives the root boundary its mode: the canvas's theme on `/business/new` and `/business/<id>`, `system` everywhere else. It reads the route's segments, as `ShellHeaderGate` does, so page and theme change in one paint, and it reads the cookie again when the route changes (section 21, 3)                                                                                                                                                                                                                                                                                                                                              |
| T4  | **The form** (row 10): header, ground and fields take the theme when the form opens. Nothing changes colour when the board follows. The form has no theme button                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| T5  | **The browser's own ground.** `:root` says `color-scheme: light` in our tokens, so on a light device Chromium paints white behind a dark page wherever the page has not painted, a meta tag notwithstanding (tried: 255 against 18). So the element with `data-page` also carries `data-shell-theme`, one rule in `globals.css` says `:root:has([data-shell-theme="dark"]) { color-scheme: dark; }`, and `generateViewport` on both pages gives `colorScheme` and `themeColor`, the page's ground read from the design system's `tokens`, the neutral set (the neutral profile has no `Profile`, so `profileById("neutral")` answers nothing): `surface.canvas` on the form, `surface.board` on the board |
| T6  | The press changes the mode only. The open panel, typed text and the board's view stay (tried), and focus stays on the button                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| T7  | The two routes have no `loading.tsx`. If one is ever added it draws `surface.board` in the same theme                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

The board's header goes through `ShellHeaderGate`: two segments, `business` and an id that is not `new`. The page draws `ShellHeader` itself where it has no board to show (signed out, not allowed, not set up), as `/account` does, and the route gets its own `not-found.tsx` with the header over today's 404 and the board's own viewport (section 21, 4).

## 11. The foot

**The chat's place** is a slot of the frame, `chat`. In this card it is empty: `aria-hidden`, no words, no pointer, the board shows through. What ORV-385 gets with it:

- its width from section 2, and a height that is measured, so a line under the field that needs a second row pushes map, name and free part up (tried with 108 px);
- the rule that the box and the line that says what the AI is stand on **one** solid card, the line inside it under the field. So it reads over a node as over the empty board, 7.01 to 1 in the dark and 6.79 in the light, and no bar can cover it, because a place is never shared.

**Small map.** 200 x 124. Cards in `text.tertiary`, the open one in `canvas.selection`, one being made in `status.running`, a failed one in `feedback.danger.fg`, one out of date in `status.stale`; the view is a 1.25 px line in `text.primary` with no shade round it. The map repeats what cards and list say in words, so its colours carry nothing alone. Its button in the zoom bar shows and hides it; the choice lasts for the visit.

**Zoom bar.** Out, the figure (100 percent on a press), in, the whole board, the map. All are commands that exist.

**"React Flow"** stays the library's own link, in `text.secondary` on a patch of `surface.board`, 6 px of room at its sides. Nothing may lie on it; the board under it cannot make it unreadable.

## 12. Keyboard and screen reader

The order in the page is the order of Tab. Every part is a landmark with a name:

| #   | Region                           | Name                                                                                                                                                                                   |
| --- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `nav`: brand, list button, parts | "แบรนด์และส่วนของกระดาน" / "Brand and parts of the board"                                                                                                                              |
| 2   | theme, Brand Book                | "ธีมและ Brand Book" / "Theme and Brand Book"                                                                                                                                           |
| 3   | the line                         | "สถานะของงาน" / "Where the work stands". The live status inside stays in the page while it is empty, or its next words are not read out; the region has its name only with words in it |
| 4   | the list                         | its title. The scroll region inside is `business.next.path`                                                                                                                            |
| 5   | **the canvas**                   | "กระดานธุรกิจ" (exists): the cards in today's order, the links, the name, the zoom bar "เครื่องมือกระดาน"                                                                              |
| 6   | **the panel**                    | "แผงของขั้นตอน" (exists), and in it the dialog that is not modal, named by its title: X, body, foot, handle                                                                            |
| 7   | **the chat's place**             | none until ORV-385                                                                                                                                                                     |

- **Escape closes one thing:** an open menu, dialog or picture first, by itself. Then the part that has the focus: the list from inside the list, the chat's answers from inside the chat (ORV-385). From anywhere else it closes the node's panel. With no panel open it does nothing on the canvas. An input method that is composing keeps its Escape, as today.
- **Focus on opening** is the panel design's section 7: from a card the panel's scroll region, from the list, the line or the foot the step's action.
- **On closing the panel** focus goes back to the node's card and the view stays. If that card is out of sight, focus goes to the canvas itself, because V3 wins.
- **On closing the list** focus goes to the list button. From the menu's "คำตอบจากแบบฟอร์ม" it goes to the first card of part 01.
- The board's status line stays for a screen reader and is not drawn: on this ground it would stand under the list, and the zoom bar shows the figure.

## 13. Words

**New,** `business.frame.*` and one row word. No middle dot, no long dash, Thai without letter-spacing.

| Key           | Thai                                      | English                                  |
| ------------- | ----------------------------------------- | ---------------------------------------- |
| `otherBrands` | แบรนด์อื่นของคุณ                          | Your other brands                        |
| `allBrands`   | แบรนด์ทั้งหมด                             | All brands                               |
| `answers`     | คำตอบจากแบบฟอร์ม                          | Your answers from the form               |
| `language`    | ภาษา                                      | Language                                 |
| `top`         | แบรนด์และส่วนของกระดาน                    | Brand and parts of the board             |
| `part`        | ไปที่{part} เติมแล้ว {filled} จาก {total} | Go to {part}, {filled} of {total} filled |
| `tools`       | ธีมและ Brand Book                         | Theme and Brand Book                     |
| `toLight`     | เปลี่ยนเป็นธีมสว่าง                       | Switch to the light theme                |
| `toDark`      | เปลี่ยนเป็นธีมมืด                         | Switch to the dark theme                 |
| `book`        | Brand Book                                | Brand Book                               |
| `line`        | สถานะของงาน                               | Where the work stands                    |
| `closeSteps`  | ปิดรายการขั้นตอน                          | Close the list of steps                  |

**Changed,** so that one screen has one name for the book (decision D1):

| Key                            | Thai                                                      | English                                                            |
| ------------------------------ | --------------------------------------------------------- | ------------------------------------------------------------------ |
| `business.board.openGuidebook` | เปิด Brand Book                                           | Open the Brand Book                                                |
| `business.next.done`           | ดูทั้งหมดได้ใน Brand Book                                 | See it all in your Brand Book.                                     |
| `business.next.doneSkipped`    | เปิด Brand Book ได้เลย ขั้นที่ข้ามไว้กลับมาทำเมื่อไรก็ได้ | Open your Brand Book now, or come back to a skipped step any time. |
| `business.next.path`           | ทางสู่ Brand Book                                         | Your path to the Brand Book                                        |

**Gone** with what they stood in: `business.board.lede`, `business.run.title`, `business.run.count`, `business.run.stopped`.

**Kept, at a new place,** word for word from the catalog:

| Key, under `business.`  | Thai                                                             | English                                                                                |
| ----------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `run.lineOn`            | AI กำลังร่าง เติมแล้ว {filled} จาก {total}                       | AI is drafting, {filled} of {total} filled                                             |
| `run.drafting`          | กำลังร่าง{nodes}                                                 | Drafting {nodes}.                                                                      |
| `run.drawing`           | กำลังวาดโลโก้สี่แบบ                                              | Drawing four logos.                                                                    |
| `run.usual.positioning` | ปกติราวสิบวินาที                                                 | Usually about ten seconds.                                                             |
| `run.usual.logo`        | ปกติราวครึ่งนาที                                                 | Usually about half a minute.                                                           |
| `run.stop`              | หยุดก่อน                                                         | Stop                                                                                   |
| `run.stopping`          | กำลังจะหยุด                                                      | Stopping                                                                               |
| `run.stoppingLine`      | ขั้นที่ทำอยู่จะทำจนเสร็จก่อน                                     | The step under way finishes first.                                                     |
| `run.go`                | ร่างต่อ                                                          | Go on drafting                                                                         |
| `run.lineStopped`       | หยุดไว้ที่ {filled} จาก {total}                                  | Stopped at {filled} of {total}                                                         |
| `run.kept`              | ที่ร่างไว้ยังอยู่ครบ ให้ AI ร่างต่อเมื่อไรก็ได้                  | What is drafted stays. AI can go on any time.                                          |
| `run.offline`           | เชื่อมต่อไม่ได้                                                  | Could not connect                                                                      |
| `run.offlineLine`       | ที่ร่างไว้ยังอยู่ครบ ตรวจอินเทอร์เน็ตแล้วกดร่างต่อ               | What is drafted stays. Check your internet, then go on.                                |
| `run.refused`           | ไปต่อไม่ได้ในตอนนี้                                              | Could not go on                                                                        |
| `run.refusedLine`       | ที่ร่างไว้ยังอยู่ครบ โหลดหน้านี้ใหม่แล้วลองอีกครั้ง              | What is drafted stays. Load this page again, then go on.                               |
| `run.doneTitle`         | ร่างแบรนด์ครบแล้ว                                                | Your brand is drafted                                                                  |
| `run.partTitle`         | ร่างได้ {filled} จาก {total} ขั้น                                | {filled} of {total} steps drafted                                                      |
| `run.doneLine`          | ต่อไปเป็นตาคุณ เริ่มที่{node}                                    | Your turn: start with {node}.                                                          |
| `run.notDrafted`        | ยังร่าง{nodes}ไม่ได้                                             | Could not draft {nodes}                                                                |
| `run.notDrawn`          | ยังวาดโลโก้ไม่ได้                                                | Could not draw the logos                                                               |
| `run.failed`            | ที่ร่างไว้ยังอยู่ครบ ลองอีกครั้งได้เลย                           | What is drafted stays. You can try again.                                              |
| `run.limit`             | ใช้ AI ครบจำนวนแล้ว ลองได้หลังเวลา {time} น.                     | AI limit reached. Try again after {time}.                                              |
| `run.budget`            | งบ AI ของเดือนนี้หมดแล้ว ที่ร่างไว้ยังอยู่ครบ                    | This month's AI budget is used up. What is drafted stays.                              |
| `run.notSetUp`          | ที่นี่ยังไม่ได้ตั้งค่า AI                                        | AI is not set up here.                                                                 |
| `run.retry`             | ลองอีกครั้ง                                                      | Try again                                                                              |
| `run.offerTitle`        | ให้ AI ร่างขั้นที่ยังว่าง                                        | Let AI draft the empty steps                                                           |
| `run.offerPictures`     | รวมภาพโลโก้สี่แบบ                                                | Four logo pictures included.                                                           |
| `run.offerCost`         | ใช้งบ AI ของเดือนนี้ราว {amount} ที่คุณบันทึกไว้ไม่เปลี่ยน       | It uses about {amount} of this month's AI budget. What you saved stays.                |
| `run.offer`             | ให้ AI ร่าง                                                      | Let AI draft                                                                           |
| `next.inView`           | ขั้นต่อไป: {node}                                                | Next step: {node}                                                                      |
| `next.open`             | ไปที่{node}                                                      | Open {node}                                                                            |
| `next.doneTitle`        | ครบทุกขั้นแล้ว                                                   | Every step is done                                                                     |
| `next.doneSkippedTitle` | ครบทุกขั้นแล้ว ข้ามไว้ {count} ขั้น                              | Every step is done or skipped ({count} skipped)                                        |
| `next.stopped`          | เวอร์ชันนี้ไปต่อจาก{node}ไม่ได้                                  | This version cannot go on from {node}.                                                 |
| `run.note`              | เปิดการ์ดที่ร่างแล้วมาแก้ได้เลย ถ้าปิดหน้านี้ AI จะรอจนคุณกลับมา | You can open a drafted card now. If you close this page, AI waits until you come back. |
| `next.byRule`           | เลือกขั้นนี้ตามกฎที่ตั้งไว้จากสิ่งที่อยู่บนกระดาน ไม่ได้ใช้ AI   | Picked by fixed rules from your board, not by AI.                                      |
| `board.aiRead`          | AI อ่านคำตอบของคุณแล้ว ดูสิ่งที่อ่านได้ในแต่ละการ์ด              | AI has read your answers. Open a card to see what it read.                             |
| `label.aiUnavailable`   | AI ไม่ได้อ่านคำตอบเหล่านี้ จึงแสดงเฉพาะคำของคุณเอง               | AI did not read these answers, so only your own words are shown.                       |
| `board.savedAt`         | บันทึกเมื่อ {date}                                               | Saved {date}                                                                           |
| `board.stage.told`      | สิ่งที่คุณเล่า                                                   | What you told us                                                                       |
| `board.stage.strategy`  | กลยุทธ์แบรนด์                                                    | Brand strategy                                                                         |
| `board.stage.identity`  | หน้าตาแบรนด์                                                     | Visual identity                                                                        |
| `panel.allSteps`        | ทุกขั้นตอน                                                       | All steps                                                                              |
| `panel.back`            | กลับไปที่กระดาน                                                  | Back to the board                                                                      |

The words of the nine rows (`next.rail.*`, `mark.*`), of the panel (`panel.*`) and of the zoom bar and the map are today's, where they are today.

## 14. Parts and tokens

**Components.** No new catalog component, so no benchmark table. What is added is a new optional value or prop each time (public, lane L); what exists does not change.

| Part                          | Component we have                                                                                                   | What is added                                                                                                                                                                                                                                                                                                                        |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| List, panel                   | `Card`                                                                                                              | `variant="float"`: solid `surface.card`, `rim.float`, `elevation.overlay`, padding 16, gap 12. A row tile straight on it takes the card's own value, so the list stays quiet; nothing in a node's panel is such a row (checked in 13 nodes)                                                                                          |
| Brand, parts, theme, the line | `Card variant="float"`, `Button` inside                                                                             | `shape="bar"`: at least `size.touch` (44) high, radius 22 also when the words take more rows, `elevation.float`, gap 4 so a focus halo clears its neighbour, padding 5 round a 32 px control or 1 round a 40 px one, and the hit area of section 3 for a finger. `live` draws the edge from `ai.gradient-start` to `ai.gradient-end` |
| The board                     | `CanvasBoard`                                                                                                       | `ground="window"` for a present board (section 5, no read-only word, status line for a screen reader only); `corner={{ end, bottom }}` for map and name; `free={{ top, end, bottom, start }}` for its fits and zooms                                                                                                                 |
| Zoom bar                      | `CanvasControls`                                                                                                    | `set="view"`: the four view commands and the map's, at the start, without the read-only word                                                                                                                                                                                                                                         |
| Small map                     | `MiniMap`                                                                                                           | 200 x 124 through the primitive's `style`, because it works out its view from it; the view's line at 1.25 px; corners 40; a class by `data.status`                                                                                                                                                                                   |
| Brand's menu                  | `DropdownMenu`                                                                                                      | `DropdownMenuItem href`, a real link. `DropdownMenuContent width="panel"`: `size.panel.default`, labels cut. Without it a long name makes the menu 816 px wide (tried)                                                                                                                                                               |
| Panel's handle                | `Resizable`                                                                                                         | `floating`: the handle of section 8                                                                                                                                                                                                                                                                                                  |
| Meter                         | `Progress`                                                                                                          | `labelHidden`, as `Spinner` has                                                                                                                                                                                                                                                                                                      |
| Icons                         | `icons.tsx`                                                                                                         | `LightModeIcon` (Sun), `DarkModeIcon` (Moon), `StepsIcon` (ListTodo), `BrandBookIcon` (BookOpen), all Lucide                                                                                                                                                                                                                         |
| All else                      | `Button`, `Badge`, `RowList`, `Row`, `ScrollArea`, `Dialog size="viewer"`, `Tooltip`, `Spinner`, `Logo kind="mark"` | nothing                                                                                                                                                                                                                                                                                                                              |

**States,** the same for every part:

| State                   | How it shows                                                                                                                                                                                                        |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Default                 | Words and icons in `text.primary` on the part's own ground                                                                                                                                                          |
| Hover                   | `surface.hover` in the control's own shape; Brand Book takes `action.primary-hover`                                                                                                                                 |
| Focus                   | Line and halo of `focus.ring` round the control's own shape. It never fills                                                                                                                                         |
| Current, open, selected | `selection.bg` with `selection.fg` fills the control: the current part, the list button while the list is open, the map's button while the map shows. The open node's row keeps the look `Row` has                  |
| Disabled                | None in the frame: what cannot act is not drawn. Zoom in and out can still be pressed at their ends, as today, so focus is never lost                                                                               |
| Loading                 | The button of the line while its press is sent (go on, the offer, try again). The page itself opens with its ground and the top row; cards, list and map come together once the cards are measured, with no spinner |
| Empty                   | No other brand: no group. Nothing to say: no line. Nothing told: the row's own state line                                                                                                                           |
| Error                   | The line in danger or warning, the mark in the list, the card in red on the map                                                                                                                                     |
| Success                 | The check on the line at the end of a run; the green count of a part the person settled                                                                                                                             |

`BusinessBoardScreen` takes three new optional props: `brands` (id, name, address), `theme` (mode, what the press calls) and `onLanguage`. Absent, the group or the button is not drawn.

**Tokens we have:**

| For                                               | Token                                                                                                                                                               |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ground of the board, patch under "React Flow"     | `surface.board`                                                                                                                                                     |
| Dots, lines round the parts of the board          | `canvas.grid`                                                                                                                                                       |
| Every floating part, and its edge                 | `surface.card`, `rim.float`                                                                                                                                         |
| Strong words, quiet words                         | `text.primary`, `text.secondary`                                                                                                                                    |
| Hover; current, selected or pressed               | `surface.hover`; `selection.bg` with `selection.fg`                                                                                                                 |
| Focus                                             | `focus.ring`, as everywhere                                                                                                                                         |
| Radius: bars, side cards, zoom bar and map, patch | half of `size.touch`, `shape.container.radius` (24), `shape.media.radius` (16), `shape.check.radius` (4)                                                            |
| Shadow: side cards and menu                       | `elevation.overlay`, the prototype's own value                                                                                                                      |
| Distance 12, 8 and 4; padding of a side card 16   | `space.inline.lg`, `space.inline.md`, `space.inline.sm`; `space.inset.md`. The sums read the numbers from the token set, as `INSET_MD` in `orivilo-canvas.tsx` does |
| Type                                              | `type.heading.sm` (20), `type.control.md` and `type.label.md` (14), `type.body.xs` (13)                                                                             |

**The typeface of the frame** (D8). One-line labels of the frame are Inter with loopless Anuphan, as in the approved prototype: the brand, the parts of the board, buttons and counts in a bar, the rows of the list and their state words, the strong words of the line, the menu, the figure of the zoom. One new token holds it, `font.chrome`, the family of the heading styles; inside a floating part (`Card variant="float"`) the control and label styles take it, size, weight and line height stay. Text to read stays Inter with Sarabun at 1.7: notes, the quiet words of the line, everything a panel holds. ORV-380 uses the same token for a card's title, badge and foot.

**Tokens to add or change:**

| Token                                   | Light                                                            | Dark                         | Contrast on `surface.card` | For                                                                       |
| --------------------------------------- | ---------------------------------------------------------------- | ---------------------------- | -------------------------- | ------------------------------------------------------------------------- |
| `elevation.float`, new                  | `0 1px 2px rgba(22,22,22,0.05), 0 10px 28px rgba(22,22,22,0.07)` | `0 4px 16px rgba(0,0,0,0.5)` | carries nothing            | bars, line, zoom bar, map. Primitives `shadow.float`, `shadow.float-dark` |
| `font.chrome`, new                      | the family of `type.heading.sm`                                  | the same                     |                            | one-line labels of the frame and of a card's head and foot                |
| `layer.float`, new                      | 10                                                               | 10                           |                            | layer 1, from `z.raised`                                                  |
| `card.float-*`, new component names     | from the tokens above                                            | the same                     |                            | the two shapes of the float card                                          |
| `minimap.node`, now `text.tertiary`     | #5B5B5B                                                          | #A8A8A8                      | 6.79 and 7.01, floor 3     | was `border.strong`, ink, louder than the work                            |
| `minimap.viewport`, now `text.primary`  | #161616                                                          | #F1F1F1                      | 18.10 and 14.76, floor 3   | was violet, the open card's colour                                        |
| `minimap.node-running`, new             | `status.running` #0C55AB                                         | #7FB3F5                      | 7.23 and 7.68, floor 3     |                                                                           |
| `minimap.node-stale`, new               | `status.stale` #B54708                                           | #F0A060                      | 5.43 and 7.86, floor 3     |                                                                           |
| `minimap.node-failed`, new              | `feedback.danger.fg` #B42318                                     | #F58A80                      | 6.57 and 7.01, floor 3     |                                                                           |
| `minimap.mask-opacity`, now `opacity.0` | 0                                                                | 0                            |                            | no shade; the line says it                                                |

Text pairs of the frame, light and dark, floor 4.5: strong on a part 18.10 and 14.76; quiet on a part 6.79 and 7.01; a row's word on the selected row 5.98 and 6.35; the current part 7.45 and 5.12; a settled count 5.76 and 8.42; "React Flow" on its patch 6.01 and 8.52. A part on the board is 1.13 and 1.22, and the lines round the parts of the board 1.51 and 1.43: reported, no floor. Each new pair goes into `recipes/pairs.ts`.

**Impact.** `minimap.*` and the map's size reach every board that shows a map: the stories of MiniMap, CanvasBoard, TaskBar and CanvasContextMenu. No product screen has one today. The board screen now needs a height from its host: `orivilo-canvas.tsx` gives 800 already, `orivilo-landing.tsx` and the story hosts must. The words of `board.openGuidebook` also stand on a drawn page in `orivilo-canvas.tsx`, so that picture changes with D1.

## 15. The section for `DESIGN.md`

> **13. The canvas screen (ORV-379).** The board's route is a canvas, not a reading page: it fills the window, never scrolls, and opens in the dark. Airy bento does not apply to it. **Small chrome, large work:** everything but the board floats in `Card variant="float"`, solid, 12 px from the window and from every other part; no part ever covers another. Bars are 44 px high (`shape="bar"`, `elevation.float`), side cards are 24 round (`elevation.overlay`). Type in the frame is 13 px at least; a card's title is `type.heading.sm`. Places come from one sum (`examples/board-places.ts`), never from a number in a view; a new part gets its place there first, with the width at which it gives way. The board moves only to bring a card into the free part, and never when something closes. One line says where the work stands; it is the page's one live status. Brand Book is ink in every state; beside it one primary at a time. A word that floats over the board stands on a ground of its own. Under 1024 px one part at a time covers the board.

Section 12 gets a row for the screen, and the change log its line.

## 16. The board's plays

In `examples/business-board.stories.tsx` unless named. A play keeps its languages. The line's button keeps `data-next-step-open` and a row keeps `data-path-node`, so the many plays that open a step through them run as they are.

| Plays                                                                                                                                                                                                                                                                                                                                                                        | What happens to them                                                                                                                                |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| NotConfigured, Viewers, Skipped, UntrustedText, Readings, all Positioning, KeepsView, the Pointer plays, NextStepShowsOption, every play named InView, Whole or AtTop, PanelSavedElsewhere, PanelFailedElsewhere, PanelPictureViewer, PanelOneEmphasis, DraftedPersonalityOpensUnagreed; the stories of `core-idea`, `logo-mark`, `foundation`, `expression` and `node-mark` | **Carry over.** Their host gets a height. UntrustedText counts the links that stand now                                                             |
| Values, Tile, LeadWord, DraftedCards, PressAnywhere                                                                                                                                                                                                                                                                                                                          | **Carry over,** moved to `board-card.stories.tsx` (T0); from then on they are ORV-380's. PressAnywhere with its 2 px slip proves the click distance |
| Board, BoardAt1440, BoardEnglish, BoardOtherLanguage, BoardDark and its two profiles                                                                                                                                                                                                                                                                                         | **Change:** `h1` in the brand's button, saved date in the menu, Brand Book at the top end, ground `window`, no lede, no page header                 |
| Next N, D and X, HeadlineShape                                                                                                                                                                                                                                                                                                                                               | **Written again** as plays of the line, one per state. The shape of a headline on the violet plane goes with the plane                              |
| Open N, OpenByKeys, OpenFromCardAfterControl, NextAfterSave                                                                                                                                                                                                                                                                                                                  | **Carry over** but for what they say of the violet plane                                                                                            |
| Rail                                                                                                                                                                                                                                                                                                                                                                         | **Change:** the nine rows stand in groups; the four told rows are new                                                                               |
| TabOrder, Fit                                                                                                                                                                                                                                                                                                                                                                | **Written again:** section 12's order; every part inside the window                                                                                 |
| FirstView, WideZoom, Stages                                                                                                                                                                                                                                                                                                                                                  | **Written again:** the framed set whole in the free part; a line in place of a ground                                                               |
| Narrow                                                                                                                                                                                                                                                                                                                                                                       | **Change:** the window in place of a 312 px column, the name cut in the button and whole in the menu, focus on a card by V5                         |
| PanelKeepsText, PanelWidths, PanelKeyboard                                                                                                                                                                                                                                                                                                                                   | **Change:** 1023, 1024, 1239, 1240 and 1600 px; the panel comes after the canvas; "free part" is read from the parts                                |
| AiUnavailable, AiNotConfigured, AiRateLimited, AiSpendCap, AiReadTakesNoHeight                                                                                                                                                                                                                                                                                               | **Change:** a note in the list, not an alert in the page                                                                                            |
| `business-run`: Start, Brand, Logo, Done, Stopped, Offline, Offer, StepBesideTheRun, Narrow                                                                                                                                                                                                                                                                                  | **Change** from region to line                                                                                                                      |
| `business-run`: Limit, NotSetUp, LogoOutOfDate, DraftedPictureGoesOn, FillsLeftToRight, ThePersonsView, StepByStep                                                                                                                                                                                                                                                           | **Carry over**                                                                                                                                      |
| `run-line`: the plays of the region, and those of Line, Offer, Failed and At360                                                                                                                                                                                                                                                                                              | The region's go, StopThenGoKeepsFocus is written again for the line. The others stay and gain the quiet words                                       |
| `next-step.test.ts`: `wholeCardView`, `wholePadding`, `stageNameBoxes`, `leastPanTo`, `centreOn`                                                                                                                                                                                                                                                                             | The search and its tests go; the two moves are tested on a free part in `board-view.test.ts`                                                        |
| `run-line.test.ts`, `business-strings.test.ts`, `business-text.test.ts`, `apps/web` `page.test.tsx`                                                                                                                                                                                                                                                                          | The keys of section 13; the first three name words that go, the page test looks for the lede                                                        |

**New plays,** each its own story, because a play of more than 10 s here times out on CI:

- no two parts meet and none is nearer than 12 px to the edge, at 360, 640, 768, 1023, 1024, 1180, 1240, 1280, 1440 and 1920 px, for nothing open, list, node, both, run on, failed and offer;
- open from the board, the list and the line, then close with the same view;
- Escape from canvas, list and panel; Tab to a card that lay under the list;
- drag, slip and scroll; the theme with typed text; a finger at 360 px;
- the menu with a 120 letter Thai name; the first view in each phase of the run.

## 17. Pictures

In `mock/`. The prototype's pictures are of the approved prototype, untouched. Ours are drawn with the real list, panel, views, words and fixtures inside a mock of the frame. **The cards on the board are stand-ins** drawn after the prototype (ORV-380 makes the real ones), and the logos are drawn by hand. No AI wrote or drew anything. The chat's place is outlined where a picture is about places; the build shows nothing there.

| File                                                                    | Shows                                                                                                               |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `contact-sheet.jpg`                                                     | the frame in thirteen states and sizes                                                                              |
| `plan.jpg`                                                              | the places and sizes of section 2 at seven windows                                                                  |
| `prototype-1280.jpg`, `prototype-narrow.jpg`                            | the approved look: the run, a node open, where it touches, a failure in the light; 1024, 768 and 360 px             |
| `frame-1280-both-th-dark.jpg`, `frame-1280-node-en-light.jpg`           | row 1: a node open with the list and without, the chat's place clear of the map                                     |
| `frame-1280-run-th-dark.jpg`, `frame-1280-failed-th-light.jpg`          | the line while AI works; a step that failed over the hand-over                                                      |
| `frame-1280-long-name-th-light.jpg`, `frame-1280-menu-th-dark.jpg`      | a long Thai name with a node open in the run; the brand's menu                                                      |
| `frame-1024-node-th-dark.jpg`, `frame-768.jpg`, `frame-360.jpg`         | the narrow windows, with a finger at 768 and 360; the list and a node that cover; a long name, a failure, the offer |
| `frame-1920-both-th-dark.jpg`, `form-1280-th-dark.jpg`, `close-ups.jpg` | a wide window; the form in the canvas's theme; focus beside selected, Thai marks, the working line                  |

Measures of the prototype that are kept: 12 px edges, 8 px between bars, bars 44, side cards 24 round, list 332, panel 420, map 200 x 124, chat's box 640 at most, dots 24 apart.

## 18. Visual QA

- [ ] 1280 x 800, 1240, 1239, 1180, 1024, 1023, 768 and 360, Thai and English, dark and light, for: nothing open, list, node, both, run on, stopped, failed, offer, every step done. No part covers another.
- [ ] One start edge for brand, list and zoom bar; one end edge for Brand Book, panel and map; one top edge at 68. Bars of one height in a row.
- [ ] The line in one, two and three rows: same shape, button in the middle of its height, no Thai mark cut.
- [ ] "React Flow" over an empty board and over a card, dark and light.
- [ ] Focus on the brand, the list button, a part, the current part, theme, Brand Book, a row, the handle, the X, the name: line and halo whole, never mistaken for selected.
- [ ] A 120 letter Thai name in the brand, its menu and the other brands.
- [ ] A light device, no cookie: open the form, send it, and watch the change to the board; reload the board; pull the page past its end on a phone. No white at any moment.
- [ ] Reduced motion: every move is a jump; the working line's edge stands still in both cases.
- [ ] The list with 13 rows at 720 px of height scrolls, and the open node's row is in view.
- [ ] The landing page and the prototype canvas still draw the board screen whole at their scale.

## 19. Decisions for the main session

**Settled on 2026-12-25 (G2: the owner approved the look at 04:44 and handed over the approvals at 04:53, ORV-360 comment 11541).** D1 to D7 as recommended. For D3 the names come with the board's first read only, not with each refresh of a run. The small map keeps its place over the chat's place at 1280 x 800: with the sums of section 2 both fit, so it does not have to step aside while a node is open, as the prototype does.

- **D8. The typeface of the frame's labels.** Added by the main session: one-line labels follow the prototype, Inter with Anuphan (section 14). The drawings in `mock/` still show Sarabun there; place and size are right.
- **D9. No first view that asks to be read under 0.7** (section 5), from the sign-off of ORV-374, S9, and as ORV-380 settled it: at 1280 x 800 personality, core idea and Positioning then stand whole (0.74). The set holds fewer cards where it has to, the node it is about first.
- **D10. Brand Book stands alone,** without the bar's ring round it, as in the prototype. The bar of section 14 is for bars that hold more than one thing or a quiet one.

- **D1. One name for the book.** The approved button says "Brand Book"; four strings on this screen and the page behind it say "คู่มือแบรนด์" / "guidebook". Recommended: change the four now (section 13); the page's title follows with ORV-361.
- **D2. T0 is shared with ORV-380.** Recommended: it is made on this branch first and ORV-380 merges it before its builder starts. Without it both cards rewrite `business-board.tsx`.
- **D3. One more read per page.** The menu needs the names of the other brands, so the board's page reads them on every render, also on each refresh of a run. Recommended: the same service call as the list page, five names; the security reviewer sees it.
- **D4. The list has four new rows** and is open at first from 1240 px. Recommended: both, as the prototype lists all nodes and row 1 expects the list beside an open node.
- **D5. The switch of language is in the brand's menu,** an item row 9 does not name. Without it the board's page has none.
- **D6. A stopped run has one button,** "ร่างต่อ". Today a second one under it opens the next step; that act stays in the list and on the card. Recommended, as in the prototype, whose line has one act.
- **D7. The mouse wheel zooms** as in the prototype, by a guess at what a wheel is. A mouse that scrolls smoothly will move the board instead.

## 20. Builder's tasks

In this order. T1 and T2 can be built side by side, and the sums of T3 at the same time.

| #   | Task                                                                                                      | Files                                                                                                                                                                                                                                                                                                                                                                                  | Tests                                                                                                                                                                                                                                                                                                                                                                                                             |
| --- | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T0  | **Move only,** one commit both branches take before they start (D2)                                       | Out of `examples/business-board.tsx`: `board-card.tsx` (`CardRest`, `FoundationValue`, `NextTile` and their parts) and `stage-lines.tsx` (`StageLayer`). Their plays to `board-card.stories.tsx`                                                                                                                                                                                       | Every play green, no other line changed                                                                                                                                                                                                                                                                                                                                                                           |
| T1  | **The app's theme, form and header** (rows 8, 10)                                                         | In `apps/web/app`: `canvas-theme.ts` and `ShellTheme.tsx` (new), `layout.tsx`, `globals.css`, `ShellHeaderGate.tsx`, `business/new/page.tsx`, `business/[projectId]/page.tsx`, `business/[projectId]/not-found.tsx` (new)                                                                                                                                                              | Unit: reading the cookie, mode by route for every route, the header in the three withheld states and on the 404. e2e on a light device with JavaScript off: `/business/new` is served dark, `/business` light; with the cookie `light`, light; the root's `color-scheme` follows. `e2e/pages.a11y.spec.ts` sets the cookie from its scheme, or both its runs on the form and on the board's address would be dark |
| T2  | **Library parts and tokens** (section 14)                                                                 | `tokens/source/*.json` and the generated CSS, `recipes/recipes.css`, `recipes/pairs.ts`, `card`, `canvas-board`, `canvas-controls`, `mini-map`, `dropdown-menu`, `resizable`, `progress`, `icons.tsx`, their catalog entries, the change log of `DESIGN.md`                                                                                                                            | A story in Thai and English for each new value, in both modes; `pnpm contrast`; `expectNoGlyphClip` on the brand's name and the parts; today's stories unchanged but for the map                                                                                                                                                                                                                                  |
| T3  | **The screen** (rows 1 to 7, 9). First the sums, which need nothing; then the parts, which need T0 and T2 | New in `examples/`: `board-places.ts` and `board-view.ts` (sections 2, 3 and 5), `board-parts.tsx` (top row, list, places). Changed: `business-board.tsx`, `run-line.tsx`, `step-panel.tsx`, `board-follows.tsx`, `run-frame.tsx`, `frame-view.ts`, `next-step.ts`, `stage-lines.tsx`, `orivilo-landing.tsx`, `index.ts`, `i18n/messages/th.ts` and `en.ts`. Section 13 of `DESIGN.md` | Unit: every width from 360 to 1920 at six heights in every state, no two parts meet; each threshold on both sides; V1, V2, V5 and the first view. Then section 16: first the changed plays, then the new ones                                                                                                                                                                                                     |
| T4  | **The app's wiring** (rows 8, 9). Needs T1 and T3                                                         | In `apps/web/app/business`: `[projectId]/ProjectBoard.tsx`, `[projectId]/page.tsx`, `data.ts`; `i18n/actions.ts` is called as it is                                                                                                                                                                                                                                                    | `data.test.ts`: the names come through the same service and access check, this brand left out, five at most. `ProjectBoard.test.tsx`: the theme's press writes the cookie, the language's calls the action. `page.test.tsx`: no lede, the brand's name in the `h1`                                                                                                                                                |

**What can be built beside ORV-380 without meeting it:**

| Task   | Beside ORV-380                                                                                                                                                                     |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T0     | The one meeting point. After it ORV-380 owns `board-card.tsx`, `business-graph.ts` and `node-mark.tsx`; this card owns `business-board.tsx`, `stage-lines.tsx` and the files of T3 |
| T1, T4 | Yes. No shared file                                                                                                                                                                |
| T2     | Yes, in blocks of their own. Both add to `recipes.css`, `component.json`, `icons.tsx` and `DESIGN.md`; the generated CSS is built again at the merge                               |
| T3     | The sums, yes, from today. The rest after T0. Both add keys to `th.ts` and `en.ts`                                                                                                 |

Until ORV-380 lands a card has its title above it: the sums take that label as part of the card, as today, and drop it with ORV-380's frame. ORV-380 lays the board out anew; this card reads positions and sizes and holds no place of a node, so nothing here changes with it.

## 21. What an early read changes (settled 2026-12-25)

Four readers looked at T1 and T2 at `90d4f48`. Each point below is decided; the ids are theirs.

**The theme.**

1. **Safari keeps a script's cookie for 7 days only** (first-paint-1). So the press writes the cookie in the page, as now, and then calls a small server action that sets the same cookie for a year: `dark` or `light` and nothing else is taken, it is not `httpOnly`, and when the call fails the look stays and nobody is told. It needs no session and reads no data. It runs inside the request boundary as `setLocale` does (ADR 0015, decision 6), with the route `canvas/keepCanvasTheme`: one line, `ok`, `refused` for any other value, `failed` when the cookie cannot be set.
2. **The browser's own bar** (first-paint-2). A cookie set in an action renders the page again in the answer, and with it `theme-color`. No `router.refresh()`.
3. **A second tab** (first-paint-3). `ShellTheme` reads the cookie when the route changes (`useSyncExternalStore`, the layout's value as the server's snapshot, the press as the event), not once at the load.
4. **An address with no board** (first-paint-4) is dark from its first byte: `[projectId]/not-found.tsx` exports the board's `generateViewport`. The guidebook, which follows the device, gets a `not-found.tsx` of one line, and `BoardOnly` goes.

**The board as the window.** Only where `data-ground="window"` stands; a board in a box keeps today's ways.

5. **A drag may start on a link or a port** (B1): it moves the board. A link and a port's dot take no pointer there; a link keeps its focus from the keyboard. ORV-380 row 4 (a port tells its name under the pointer) holds: the name shows by the card's own hover, not by the dot's.
6. **The wheel** (B2, S1, B3). The listener stands on `.react-flow__renderer`, so a listener on `.react-flow` hears the wheel first and the view becomes the person's. One gesture keeps its first answer until 150 ms pass without an event. A step of a mouse wheel is also a `wheelDeltaY` that is a multiple of 120 and not three times `deltaY`.
7. **The focus mark** of the whole board is drawn inside the window (B4, S3), on an `::after` over the flow that takes no pointer, line and halo as on a scroll region; the outline and the shadow outside go.
8. **What does not work there is not offered** (B5, B8, B9, S5): no selection box, also not with Shift; no pan and select modes among the commands; no command menu, no shortcut sheet and no caught context menu until ORV-381 and ORV-382 bring what they would hold. Escape on a card with no panel open does nothing.
9. **The run's rule on the view** (S8) counts the zoom commands alone (`board.zoom*`). Showing the small map is no move of the person's.
10. **The zoom bar has one width at every zoom** (B6, S6, T2-6): the figure is `4.15em` wide with no padding of its own. T2's builder measures the width for a finger and writes it into section 3.

**The floating parts.**

11. **The chrome's typeface stays on the chrome** (S2, T2-1): a row on a floating card takes it only when no `Panel` stands between them. The rows of the list take it in the dialog under 1024 px as well.
12. **A finger's 44 px** also for the X at the head of a side card (B10, S9, T2-8).
13. **The open list button** has the selection look inside its bar, by `aria-expanded` (S7, T2-7). The brand's button, which carries the same attribute while its menu is open, does not.
14. **Brand Book** is a pill of its own, 44 px high, outside every bar (S10, D10).
15. **The live line** colours its own ring and not the ring inside its button (T2-3), and its pair stands in `pairs.ts`.
16. **`Resizable` saves what the person sets** and never what a small window did to it (B7, S4): the width is held to its bounds when it is drawn.

**The tests and the papers.** `WindowFeel` ends with `parkPointer()` (T2-2). The width of "React Flow" is asked with at least 10 percent of room, since CI's letters are wider (T2-4). The width of the status line is read after a press on the zoom bar (T2-5). The small map's pairs on glass name the colours it uses (T2-9). `ThePersonsView` turns a wheel by 120 as well. Line 21 of `.claude/rules/design-system.md`, the shell's row in `DESIGN.md` and its title say that the form and the board take the theme of the canvas (T1-1).

**What the sums of T3 leave to the screen.** `firstView` takes the framed ids with the one it is about first; `runFrameIds` is not in that order for the brand's and the logo's step, so the screen orders them. The room for Brand Book is measured, not assumed (139 or 140 px).

**Wired early** (ORV-380, 2026-12-25): `FrameWhole` and `RunFrame` already call `firstView` on the present screen, the run's frames name the card they are about first, and `wholeCardView` is gone. T3 keeps the free part, the top row and the list.

**The order of the work.** First these points, as one task. Then T3 in two parts: the new files (top row, list, their places) with stories of their own, which meet no other card; and the present screen put together from them, once the fixes of ORV-374 are in this branch, because both change `run-frame.tsx`, `run-line.tsx` and `step-panel.tsx`. T4 last.

**The name of a part's button** (decided after T3's first half): it holds what the button shows, then what it does: "01 สิ่งที่คุณเล่า 4/4, ไปที่ส่วนนี้" / "01 What you told us 4/4, go to this part". So a person who speaks to the screen can say what they see, and the rule of axe stays on. This replaces the wording of `part` in section 13.

## 22. What the screen's build settled

- **A card's own menu keeps its key on the window** (ORV-380). Section 21, 8 takes away the board's command menu, not Shift+F10 on a framed card.
- **The pan that follows a key to a card is a view the board did not set** for the run's frames, as section 5 says. A play of the hands therefore reaches its card without passing one out of sight.
- **The line is as wide as its words,** centred, so its button may move when the words change. A second press inside 600 ms still does nothing.
- **Under 640 px the hand-over's quiet words leave too,** not the next step's alone, where two lines stand.
- **A part's name** is not drawn where it would be cut by the window or lie under a floating part (F7 of ORV-380-signoff-1), and a port's name moves in from the window's edge.
- **An opened card on its way into the free part counts as in sight,** so closing the panel at once gives its focus back. One exception: in a window under 1240 px the node list comes back with the close. A card that then lies wholly under it is not in sight, and focus goes to the canvas by point 12.

**After the second read and the sign-off (2026-12-25).**

- **V4 and V8 move the open card only when room is lost:** at a side (the list opens, the panel gets wider, the window gets narrower) or in the window's height. Room that comes back moves nothing. **The list closing moves nothing (V3), also when a panel the person made wide grows back because of it**; this holds until their next key or press, or another window size. The person's wheel or press ends a move to a card that it cuts.
- **Out of sight also means wholly under a floating part:** closing that card's node puts focus on the canvas.
- **The second line has two places.** A failure stands over the first line, on screen and in the page, also over the next step's and also the offer's own failed press. The offer stands under it, outside the box that interrupts, and keeps its button's focus when it moves.
- **The live status is always in the page.** With nothing to say its card takes no place.
- **Under 440 px of frame** a line's card is as wide as the frame and may wrap, rows 4 px apart. The words keep 144 px at least; a button that leaves them less takes its own row at the end.
- **In the list** the state word is `type.body.xs` and a row's gap is 8 px. A ring that turns is 16 px like every glyph.
- **A part's name** keeps 12 px from every floating part or is not drawn, and is read again when a part is added or leaves. Its number stands 0.4em before it. The room over a part's cards is 84 board px, and 48 px on the screen at least.
- **The sums take the finger's zoom bar** (232 or 188 by 46) where the pointer is coarse.
- **The last press of the theme button wins** over the late answer to an older one. A change from another tab is still taken at the next route once no call is open.
- **On a phone a step that fails while the page is open** is framed again, under the lines, after the same 2 s as any step: the failed card is a new aim.
- **The brand's menu** keeps 12 px from the window's edges and scrolls inside.
- **The offer's cost in English:** "About {amount} of this month's AI budget. What you saved stays."
