---
issue: ORV-380
spec: docs/specs/ORV-380/spec.md (v1)
version: 1
date: 2026-12-25
author: Designer
---

# ORV-380 design: one frame for every node

The owner approved the node frame of the working prototype on 2026-12-25 at 04:44. This file carries that frame over to our own components and tokens. All 17 nodes of the prototype were opened with their tab "สำหรับทีมสร้าง", measured and pictured. Then the frame was built in a scratch app on this branch's own `CanvasBoard`, `NodePort`, `Badge`, `Button`, `Tag` and `DropdownMenu`, and everything below was measured there. The pictures are in `mock/`, and section 16 says what in them is made up.

Section numbers of the spec's rows: rows 1 and 2 in sections 2 and 4, row 3 in 3, rows 4 and 5 in 5, rows 6 to 8 in 6, rows 9 and 10 in 7, row 11 in 11 and 17. The screen round the board is ORV-379's; where the two designs touch, section 19 says which one holds.

## 1. The decision in short

- **One frame.** Header with the kind as a picture, the name, the state and a menu. A tray that holds the thing itself. A footer with who made it and one main action. `CanvasNode` draws it for a node that carries `frame`; every other node stays as it is today.
- **Seven states, one source.** One function gives the state, its word and its mark to the card, the list of steps and the slot in the panel.
- **Two distances.** From zoom 0.65 up the header is read. Under it the name and the state's mark stand over the card at one size on screen, whatever the zoom.
- **Ports say nothing until asked.** A dot with the shape and colour of what flows. Its name comes on hover, on key focus and for a screen reader.
- **Links take the colour of what flows:** text, colour, type or picture. While their target is drafted they carry the AI light, still under reduced motion.
- **Three new catalog components:** `NodeQuotes`, `NodeStatement`, `NodeScales`.
- **The board lays itself out.** One pure rule in code gives every place, the order of the ports and the way of every line. A node of a later card brings its stage, its width and its body, and finds its place.

## 2. The frame

Measured in `mock/frame.png`; ours beside the prototype's in `mock/beside-prototype.png`. All sizes are board px.

<!-- prettier-ignore -->
| Part | Holds | Size | Token |
| --- | --- | --- | --- |
| Card | header, tray, footer, 8 apart | 240, 320 or 480 wide; radius 24; 8 inside; a 1 px edge | `size.node.sm/md/lg`, `node.radius`, new `node.framed-padding`, `node.gap`, `node.border` |
| Kind | a picture of the kind, seen at every zoom | tile 32 x 32, radius 12, glyph 16 | new `node.tile-bg/-fg/-radius` |
| Name | one line, then an ellipsis, the whole name in `title` | 14 / 1.7 / 500 | `node.header-type` (`type.label.md`) |
| State | the mark and its word | `Badge` `sm`: 20 high, 13 / 1.5 / 500, mark 14 | `badge.*` |
| Menu | "เปิดโนดนี้", then where it comes from, then where it goes on to | `Button` `ghost` `sm` icon-only, 32 x 32, `DropdownMenu` | `text.secondary` for the three dots |
| Reason | only in "needs another look": why | 32 high, radius 12, mark 16, 13 / 1.5 | `feedback.warning.*`, `text.primary` |
| Tray | the thing itself | radius 16; 16 inside, 8 for pictures and swatches | new `node.tray-bg/-radius/-padding`, `node.padding-media` |
| Footer | who made it at the start, the one main action at the end | 32 high, 39 with a second line; glyph 14, 13 / 1.5 | `text.secondary`, `Button` `sm` |

- **One line or two in the header.** The state stands on the name's line when both fit whole. When they do not, it goes under the name and the header is 44 high. On the small card it always has a line of its own, from the name's edge to the card's end, so that "Waits for your answer" fits at 240; its header is 52 high.
- **The footer's second line** says what a draft waits for ("รอคุณเห็นชอบจุดยืน"), or that typed text is not saved (`panel.unsavedCard`, in `text.primary`). The unsaved line wins.
- **One main action.** `secondary`. It is `primary` on the one node the next step names, and nowhere else. It takes over from the black tile "Next step", which leaves the board together with the rule that a tile takes a draft's place.
- **The board's ground is `surface.board`** under framed nodes. On today's `surface.canvas` the tray has the ground's own colour and reads as a hole. ORV-379 brings that ground (`ground="window"`); until it is there, the recipe sets the same value while a framed node is on the board.
- **Hover, open, key focus** keep today's look: `node.border-hover`, a 2 px `canvas.selection` edge, `focus.ring` with its halo. The node under the pointer or reached by key stands in front, so no card lies on a port's name.
- **Press.** The whole card opens its step, as today. The main action is a real button inside it whose click goes up to the card, so there is one path and one call. The menu keeps its clicks to itself, its content too: React sends a portal's click up to the node.
- **Keys.** The card stays one Tab stop. Enter opens it, Alt+Left and Alt+Right go to its source and its target as today. The two buttons do nothing the keys cannot, so they take `tabIndex={-1}`: thirteen stops stay thirteen. ORV-381 brings buttons that act and settles the way into a card by key.

### What differs from the approved prototype

<!-- prettier-ignore -->
| Prototype | Ours | Why |
| --- | --- | --- |
| "ยืนยันแล้ว", "เลือกแล้ว", "ล้าสมัย", "รอคิว" | "เสร็จแล้ว", "ต้องดูใหม่", "รอขั้นก่อนหน้า" | the words of a state are ours (envelope, spec row 2) |
| "รอให้คุณเลือก" in an outlined pill, no mark | a filled pill with a pencil | no strokes on our surfaces; a state needs a shape, not only a word (row 3) |
| "กำลังร่าง" on a violet tint, a glow round the card | a neutral pill, the spinner in the AI gradient, the ring of ORV-57 | violet is selection here; the ring already says it |
| buttons that pick, draft again and edit | one button that opens the step | acting on the node is ORV-381 |
| three words in ink pills | `Tag` `md` on `surface.hover` | a filled ink pill is the one main action on our boards |
| four scales on a plain track | five scales with five stops | our personality has five axes and five points |
| Positioning with three labelled lines and a pager | the sentence alone, their own words marked | spec row 7; the pager is ORV-381 |
| personality in orange | text | section 5 |
| hollow ports in the light theme | filled glyphs in both | the port glyphs of ORV-41 |
| an empty node says so in its tray only | mark and word in the header, one line in the tray | one word and one mark everywhere (row 2) |
| a lock beside another state | locked is a state of its own | spec row 2 |
| the name over the card from zoom 0.42 down, the header still drawn | from 0.65 down, in place of the header's words | at 0.42 a name of 14 px is 5.9 px |
| header 28, tile radius 9, gaps 6 | 32, 12, 8 | our control, tile and stack steps |

## 3. What is seen at which zoom

`CanvasBoard` writes `data-far` on its root while the zoom is under 0.65 and the board holds a framed node. At 0.65 the name of 14 px is 9.1 px on screen; under that it is not read.

| On the card            | From 0.65 up         | Under 0.65                                                                    |
| ---------------------- | -------------------- | ----------------------------------------------------------------------------- |
| Kind                   | tile in the header   | the same place, no tile, glyph 24: 10 px on screen at 0.43, 6.5 at 0.27       |
| Name                   | in the header        | over the card, 13 px on screen down to zoom 0.333, 10.6 at 0.273, 9.8 at 0.25 |
| State                  | mark and word        | the mark alone in a round of 20 px on screen, before the name                 |
| Whose turn it is       | the `primary` action | that mark on `action.primary` with `text.on-action`                           |
| Menu, header text      | shown                | hidden; the card is one press target                                          |
| Tray and footer        | shown                | shown, as a picture of the content; nothing is only there                     |
| Ring, open edge, lines | their own width      | their width on screen                                                         |

- The size over the card is `scale(min(3, max(1, 1 / zoom)))` from the `--_zi` the board writes today. The label may run over the lane beside its card and ends 8 px before the next column, then an ellipsis.
- The kind reads from its glyph and its name, the state from the shape of its mark: dashed circle, turning ring, pencil, check, clock with an arrow, triangle, lock. No two share a shape, so neither needs its colour (spec row 3).
- The far label is `aria-hidden`: the node's own name says "จุดยืน, ทิศทาง, รอให้คุณเลือก" at every zoom.

## 4. The seven states

`mock/states-th-dark.png` and `mock/states-en-light.png` show all 13 nodes in all seven.

<!-- prettier-ignore -->
| State | Mark and pill | Card | Tray | Footer |
| --- | --- | --- | --- | --- |
| 1 empty | dashed circle, no pill, `text.secondary` | as at rest, full strength | no fill, 1 px dashed `node.border-empty`; says what it waits for, else the question that fills it | main action only |
| 2 being drafted | `Spinner` in the AI gradient, neutral pill | the turning ring | grey lines in the shape of the body to come | none, its room stays free |
| 3 waiting for you | pencil, neutral pill, word in `text.primary` | at rest | the draft | who made it, what it waits for, action |
| 4 done | check, success pill | at rest | the thing | who made it, action |
| 5 needs another look | clock with an arrow, warning pill | edge `node.fg-stale` | the reason strip over it; the old content at full strength | who made it, action |
| 6 failed | triangle, danger pill | edge `node.border-error` | ground `feedback.danger.surface`, triangle and the reason in words | action only |
| 7 locked | lock, neutral pill | at rest | the thing | who made it, action |

### Which word when

The words are today's; the keys are under `business.`. First match wins, as `nodeMarkOf` has it.

<!-- prettier-ignore -->
| The engine says | State | Thai | English | Key |
| --- | --- | --- | --- | --- |
| is being made | 2 | กำลังร่าง, logo mark: กำลังวาด | Drafting, Drawing | `next.rail.drafting`, `.drawing` |
| could not be made | 6 | ร่างไม่สำเร็จ, logo mark: วาดไม่สำเร็จ | Not drafted, Not drawn | `mark.notDrafted`, `.notDrawn` |
| out of date | 5 | ต้องดูใหม่ | Out of date | `mark.changed` |
| settled, or a told node with an answer (a colour worked out in part first: its row is below) | 4 | เสร็จแล้ว | Done | `next.rail.done` |
| a draft with an open gate before it, or a rule-made one that waits for an earlier step | 3 | ร่างแล้ว | Drafted | `next.rail.drafted` |
| a draft of Positioning, core idea, logo mark | 3 | รอให้คุณเลือก | Waits for your pick | `mark.choose` |
| a draft of the personality | 3 | รอให้คุณตรวจ | Waits for your check | `mark.check` |
| the name from the form | 3 | รอให้คุณยืนยัน | Waits for your yes | `mark.confirm` |
| a question still open | 3 | รอคำตอบของคุณ | Waits for your answer | `state.needsAnswer` |
| Positioning with its question answered and nothing drafted (`proposed`) | 1 | ยังไม่ได้ทำ | Not done yet | `next.rail.open` |
| a colour worked out in part | 3 | รอคำตอบของคุณ while competitors' colours are missing, else ได้จากกฎที่กำหนดไว้บางส่วน | Waits for your answer, else Partly worked out by fixed rules | `state.needsAnswer`, `state.partly` |
| skipped | 1 | ข้ามไว้ก่อน | Skipped for now | `state.skipped` |
| waits for an earlier step | 1 | รอขั้นก่อนหน้า | Waits for an earlier step | `mark.before` |
| nothing given | 1 | ยังไม่มีข้อมูล | Nothing given yet | `state.empty` |
| not in this version | 1 | ยังไม่มีในเวอร์ชันนี้ | Not in this version | `state.notInVersion` |
| locked, no data for it yet | 7 | ล็อกแล้ว | Locked | `CANVAS_WORDS.status.locked` |

- **"ร่างแล้ว" and its second line.** Behind an open gate the draft is not the person's turn, so the header says it is drafted and the footer names the gate with `mark.waits`; a rule-made draft that waits for an earlier step shows `mark.before` there. Without this split every node of a fresh board would shout "waits for you", and only one does.
- **The same word everywhere.** The list of steps takes the state's mark and word from the same function, the four told nodes too; its next row keeps today's dot and "ขั้นต่อไป". The slot in the panel shows the same pill, the gate spelled out (`waitsFull`) and its reason lines as today. `mark.making` has no user left and goes.
- **The empty tray** never says "empty" twice. It names what it waits for (`state.waiting`), or asks the node's own question (`question.only`, `.person`, `.subBrands`, `.remember`, `.appIcon`, `.lineup`, `.scripts`; `name.give`; `logoMark.draw`). **It never asks what was answered already:** for Positioning `question.only` stands only while `needsValue` is true. Else, `proposed` or skipped, the tray names the step's action (`positioning.draft`, or `positioning.writeOwn`) and the button is `mark.open`.
- **The reason** of state 5 is `panel.sourceChanged`, of state 6 `failureReason`, both today's.

### Who made it, and the main action

- **Who:** a person for `state.fromAnswers`, `mark.form` and `state.given`; a ruler for `mark.rules` and `state.derived`; the sparkle in the AI gradient for `draft.by`, `draft.chosen` and ORV-373's third label "AI ร่าง คุณเป็นคนแก้ไข" / "Drafted by AI, edited by you" (`draft.edited`, on that branch today). The card reads `by`, never the words.

| When                                                | Thai                                                      | English                                                | Key                                      |
| --------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------ | ---------------------------------------- |
| done, drafted, waits for a node, nothing to do here | เปิดดู                                                    | Open                                                   | new `mark.open`                          |
| your pick                                           | เปิดเพื่อเลือก                                            | Open to pick                                           | new `mark.openPick`                      |
| your check                                          | เปิดเพื่อตรวจ                                             | Open to check                                          | `mark.look`                              |
| your yes                                            | เปิดเพื่อยืนยัน                                           | Open to confirm                                        | new `mark.openConfirm`                   |
| a question open, also in an empty node              | เปิดเพื่อตอบ                                              | Open to answer                                         | new `mark.openAnswer`                    |
| out of date                                         | เปิดเพื่อร่างใหม่ or เปิดเพื่อวาดใหม่, else เปิดเพื่อตรวจ | Open to draft again, Open to draw again, Open to check | `mark.draftAgain`, `.drawAgain`, `.look` |
| failed                                              | เปิดเพื่อลองอีกครั้ง; เปิดดู with a time to wait or no AI | Open to try again, else Open                           | `mark.tryAgain`                          |

### Motion

| What moves                | How                                                                                                       | Under reduced motion                                                    |
| ------------------------- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| a node being drafted      | the ring of ORV-57 and the spinner                                                                        | the ring stands still, the spinner turns (system rule, `spin-motion-1`) |
| the links into it         | the gradient with the travelling light of `ds-edge__light`                                                | the gradient, still                                                     |
| a body that arrives       | the fade of `RunFrame` (ORV-368, M2 and M3), card after card, 200 ms apart; the frame has none of its own | at once                                                                 |
| hover, menu, state change | 120 ms as everywhere; a new state swaps without motion                                                    | at once                                                                 |

Checked: with reduced motion on, the only running animation on a board that drafts is the spinner's.

## 5. Ports and links

`mock/touch-th-light.png` and `mock/touch-en-dark.png`: a port under the pointer, the node reached by key, the node open, its menu.

- **Port.** `NodePort` with its glyph, 16 px, ringed in the board's ground. The first centre is 32 px under the card's top, on the header; the pitch is 24 (`space.grid-gap`). An output port stands only where a link leaves.
- **Its name:** "จาก {title}: {kind}" / "From {title}: {kind}" for an input, "ส่งต่อ: {kind}" / "Passes on: {kind}" for the output, `kind` from `CANVAS_WORDS.port`. The pill shows for the one dot under the pointer, and for every dot of a node reached by key. On a board that is the window's own ground a dot takes no pointer (ORV-379 design 21.5), so there a card under the pointer shows the names of all its dots. It has no block padding, so two at a pitch of 24 do not touch. The accessible name is the same text.
- `layoutPills` leaves these names alone: today it hides a pill that meets a card, and a name the person asks for must come.

<!-- prettier-ignore -->
| Flows | Nodes that give it | Line | Port | On `surface.board`, light and dark |
| --- | --- | --- | --- | --- |
| text | the four told nodes, Positioning, personality, architecture, name, core idea, logo type; later the wording | `edge.stroke` | circle, `port.text` | 6.0, 8.5 |
| colour | colour | `port.palette` | diamond | 5.6, 11.5 |
| type | typography | `port.type` | triangle | 7.0, 10.2 |
| picture | logo mark; later mood board, brand in use | `port.image` | square | 4.8, 13.7 |

- **On today's 13 nodes only text flows:** nothing stands after colour, typography and logo mark yet. The colours come with ORV-364 (colour into the logo), ORV-370, ORV-371 and ORV-361; `mock/board-20-th-dark.png` shows them.
- **Personality gives text.** The prototype has it in orange. `port.profile` beside `edge.stroke-stale` measures 1.0 in light and 1.3 in dark, so a healthy line would look out of date. Spec row 5 names four kinds and personality is words.
- **Every link is solid.** The dotted "derived" leaves this board: the footer says "ร่างด้วยกฎ", and a dash with a colour would be two codes for two things on one line.
- **Width** 1.5 px on screen, 2.5 on the links of the open node while the others fade, both as today.
- **Way.** A link is a curve between two columns and a level line through each column it passes: `C` with both handles at half the lane, then `L`. It never runs behind a card, because the rule of section 11 gave it a place of its own.

## 6. The three bodies

None of them is a control: they take no focus, have no hover, no disabled and no success state. Their states are default, loading, empty or missing, longest and shortest, each a story in Thai and English. The node says error and success.

Every text of a person or a model stands in `bdi`, wraps anywhere and is never read as markup. A text that is cut ends with an ellipsis on its last line, 2 px above the box, so no top mark of the next Thai line shows (`clip-path: inset(-4px 0 2px)`). The sentence of `NodeStatement` ends 1 px above its box instead, with its underline 1 px thick so that it stands clear of that cut (at 1.5 px its dots shared the last pixel with the tips of the hidden line's tone marks): 2 px there cuts the dotted line under the person's words on the last line. SPECK_RULE The whole text is in the panel, one press away.

### 6.1 `NodeQuotes`: situation, market, business core, audience

Their own answers, field by field, as a `dl`.

| Part          | Look                                                                                           |
| ------------- | ---------------------------------------------------------------------------------------------- |
| Field name    | 13 / 1.5 / 500, `text.secondary`                                                               |
| Answer        | 14 / 1.7, `text.primary`, 12 px in from a 2 px bar in `border.control-hover`                   |
| Missing       | the bar dashed, a dashed circle and "ยังไม่มีข้อมูล" in `text.secondary`; the field name stays |
| Long          | three lines an answer, then an ellipsis: 36 lines of answers are six in a node                 |
| Short         | one line; the tray shrinks, the node keeps its place                                           |
| Loading       | three grey lines                                                                               |
| Between pairs | 12 px                                                                                          |

**Which fields.** Every field the person answered, then the ones still to ask (`stillToAsk`) as missing: situation has the type of business and the website when given, market what customers choose instead, business core the offer and why it exists, audience the customers and their problem. Two at the most. **Situation always has the type of business,** as missing when it is null, and the website only when it was given: neither is ever in `stillToAsk`, and a node with no field at all would be an empty box.

**What AI read is not a quote.** A field that only a reading fills (`why`, `category`, `name`) is neither shown nor called missing here: a reading is a proposal, and the panel shows it as one. So the footer's "จากคำตอบของคุณ" stays true for every word in the tray.

### 6.2 `NodeStatement`: Positioning, core idea, name

One large sentence in a `p`, the size worked out from its length in graphemes, not from the node.

| Length   | Type                                          | Lines                           | Where it is seen                                                |
| -------- | --------------------------------------------- | ------------------------------- | --------------------------------------------------------------- |
| up to 24 | `type.heading.md` at the line of `heading.sm` | 2                               | a name, a short idea                                            |
| up to 90 | `type.heading.sm`, 20 / 1.7 / 500             | 4                               | more than half of the 27 recorded Thai positionings (median 74) |
| over 90  | `type.body.md` at weight 500, 16 / 1.7        | 7, core idea 5; `lines` says so | the rest: Thai up to 151, English up to 243, median 160         |

- **Loading** is three grey lines, the last at three fifths. With nothing to say the node is empty and its tray asks.
- **Their own words** carry a dotted underline, 1 px `text.secondary`, 0.36 em under the line so that it clears the lower marks of Thai. Not a colour, not a fill. A run of 14 characters or less never breaks over two lines.
- **The legend is its own example:** "จากคำตอบของคุณ", underlined the same way, 8 px under the sentence. No legend when nothing is marked.
- **Which words.** A pure rule, `ownWordsOf(sentence, answers, locale)`: runs of whole words, by `Intl.Segmenter`, that stand letter for letter in one of the person's answers, at least two words and six letters together. No model and no guess. It reads the answers and not the draft's quotes, because the quotes leave the view once a draft is agreed to and the marks must stay. On 27 recorded Thai positionings half have 80 percent or more of the sentence marked; of 30 recorded core ideas in each language four in Thai and 13 in English have none, and then none is claimed.
- **For a screen reader** the sentence is followed by a hidden line: "จากคำตอบของคุณ: ริมคลอง, คนทำงาน". `mark` alone is not announced.
- The name has no marks: it is theirs, or the footer says who gave it.

### 6.3 `NodeScales`: personality

| Part           | Look                                                                                                                                                                                  |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Three words    | `Tag` `md` (32 high) on `surface.hover`, 500; two rows when they are long                                                                                                             |
| A whole answer | text that is not up to five parts of 24 graphemes each, or whose parts would take more than two rows of tags, is quoted instead: 16 / 1.7 / 500, the bar of `NodeQuotes`, three lines |
| To avoid       | "ความรู้สึกที่แบรนด์ไม่ควรให้" at 13 / 500 `text.secondary`, the feeling at 14 / 1.7 under it, two lines                                                                              |
| Five scales    | rows of end, track, end (1fr 88 1fr, 8 apart, 4 between rows); five stops of 4 px, the point 12 px in `text.primary`; the side it leans to in 500 and ink                             |
| Middle point   | neither end is heavier                                                                                                                                                                |
| Missing        | the three words or the feeling not given: the field's name stays, with the dashed circle and "ยังไม่มีข้อมูล", as on a told node                                                      |
| Whose words    | the bar of a quote stands beside the person's own words only; a draft quoted whole has none                                                                                           |
| No scales      | the words and the feeling alone; no empty track                                                                                                                                       |
| Loading        | three pills and five lines                                                                                                                                                            |

The two ends need words short enough for 78 px. They stand in a table of their own; the panel keeps its long ones.

| Axis         | Low end, high end   | English           |
| ------------ | ------------------- | ----------------- |
| `playful`    | จริงจัง, ขี้เล่น    | Serious, Playful  |
| `expressive` | เรียบนิ่ง, โดดเด่น  | Quiet, Bold       |
| `structured` | อิสระ, เป็นระเบียบ  | Loose, Orderly    |
| `warm`       | สุขุม, อบอุ่น       | Reserved, Warm    |
| `premium`    | เข้าถึงง่าย, หรูหรา | Everyday, Premium |

A row is an `li` with hidden text and its picture hidden: `identity.axisLegend`, then `axisPointName`. So it says which scale it is in the middle too, and not ten words.

## 7. The two small nodes, and today's colour, type and logo

- **Architecture and logo type** take `size: "sm"`, 240 wide. A drawing of 120 x 56 in `currentColor` over one word at 14 / 500, both centred. Architecture: a rounded box with one dot and one bar, "แบรนด์เดียว หน่วยเดียว". Logo type: dot and bar, "สัญลักษณ์คู่กับชื่อ", or the bar alone, "ชื่ออย่างเดียว". The drawings are parts of the example view, not a component: two nodes use them.
- **Colour** (tray padding 8). With both candidate families crowded a draft holds no signature, and the tray says so (`color.noSignature`). A draft: one swatch 80 high in its `Panel`, the colour's family, "ยังไม่ได้เทียบกับสีคู่แข่ง" where so. Settled: today's strip of five, 80 high. ORV-363 brings the swatches with codes.
- **Typography.** The two faces under their field names, 24 and 20 px, as today. ORV-361 brings the samples.
- **Logo mark** (tray padding 8). The picture that goes on large, the others in a column beside it, 107 to 33; a picked one alone. ORV-364 and ORV-381 bring the picking.

## 8. The component benchmark

Read on 2026-12-25. Untitled UI: [typography](https://www.untitledui.com/react/docs/typography), [activity feeds](https://www.untitledui.com/react/components/activity-feeds), [section headers](https://www.untitledui.com/react/components/section-headers), [sliders](https://www.untitledui.com/react/components/sliders), [tags](https://www.untitledui.com/react/components/tags), [radar charts](https://www.untitledui.com/react/components/radar-charts), [progress indicators](https://www.untitledui.com/react/components/progress-indicators). shadcn/ui: [typography](https://ui.shadcn.com/docs/components/typography), [item](https://ui.shadcn.com/docs/components/item), [slider](https://ui.shadcn.com/docs/components/slider), [badge](https://ui.shadcn.com/docs/components/badge). Neither library has one of the three; the rows name what is nearest.

### 8.1 `NodeQuotes`

<!-- prettier-ignore -->
| Item | Detail |
| --- | --- |
| Untitled UI | Quote styles in `prose`: default with a 2 px start line in the brand colour, with avatar, centred, minimal; the text 20 px, 500, italic, with quote marks; a `figcaption` for the source. Activity feed: divided, connected or spaced rows with a person, a time and a message |
| shadcn/ui | `blockquote`: `border-l-2 pl-6 italic`, one size. `Item`: variants default, outline, muted; sizes default, sm, xs; slots media, content, title, description, actions, header, footer |
| Ours | `CanvasNode` prints one field and one answer as plain text. `Row` and `RowList` are for records one can press |
| Add | several field and answer pairs, an answer that is missing, a length limit with a sign, a loading state, `dl` semantics, text of either direction |
| Do not copy | italic and typed quote marks: Thai has no italic and uses neither. The brand-coloured line: colour on the board means what flows. Avatar, time, actions: the answers have one author, and acting is the footer's |

### 8.2 `NodeStatement`

<!-- prettier-ignore -->
| Item | Detail |
| --- | --- |
| Untitled UI | "Feature text" in `prose`: a tinted box with a heading and 18 px text. `SectionHeader.Heading` and `Subheading` with one size each |
| shadcn/ui | `lead` (20 px, muted), `large` (18 px, 600), h1 to h4; one fixed size each, no limit and no states |
| Ours | type roles by name, and `line-clamp` classes typed per card: 16 px for Positioning, 20 for core idea, 40 for the name |
| Add | a size that follows the length, a limit with a sign, words marked as the person's own with a legend, a loading state |
| Do not copy | the tinted box: the tray is the box already. Negative letter-spacing of the headings: never on Thai. A muted lead: this is the thing itself, not a line under a title |

### 8.3 `NodeScales`

<!-- prettier-ignore -->
| Item | Detail |
| --- | --- |
| Untitled UI | `Slider`: label hidden, bottom or floating, one or two thumbs, `labelFormatter`. `TagGroup`: sm, md, lg, count, remove, checkbox. Radar chart on Recharts with legend and tooltip. `ProgressBar` with the value right, under or floating |
| shadcn/ui | `Slider`: single, range, several thumbs, vertical, disabled, controlled. `Badge`: default, secondary, destructive, outline, ghost, link |
| Ours | `Slider` and `RangeSlider` for input, `Tag` for a chosen label. The panel shows the five axes as rows of text |
| Add | a scale one reads and does not move: two named ends, five stops, the side it leans to in weight; the words and the feeling to avoid over it; the person's own sentence in place of the words |
| Do not copy | a slider that is only disabled: it is announced as a control and looks broken. A radar chart: the area of five unrelated axes means nothing, and it needs a chart library. A percent or a filled track: 3 of 5 is a place between two words, not an amount |

## 9. Public API

```ts
// canvas-board/graph.ts, JSON only as the rest of the graph
export type NodeFrameState =
  "empty" | "drafting" | "waiting" | "done" | "changed" | "failed" | "locked";

export interface NodeFrame {
  /** The kind as a picture: flag, compass, gem, users, target, smile, network, lightbulb, tag,
   *  droplet, type, shapes, hexagon, quote, grid, devices, book. */
  glyph: NodeGlyph;
  state: NodeFrameState;
  /** The state in words, from the caller's own list. */
  word: string;
  /** Why: the strip of `changed`, the tray of `failed`. */
  reason?: string | undefined;
  made?: { by: "answers" | "person" | "rules" | "ai"; word: string } | undefined;
  /** The line under who made it; `strong` for text that is not saved. */
  note?: { word: string; strong?: boolean | undefined } | undefined;
  /** `turn` marks the one node whose turn it is. */
  action?: { label: string; turn?: boolean | undefined } | undefined;
}

// NodeContent gains
frame?: NodeFrame | undefined;
// EdgeContent gains the level stretches of its way, from left to right
way?: readonly { x1: number; x2: number; y: number }[] | undefined;
// BoardContextValue gains
openNode: (id: string) => void;
jumped: (id: string) => void;
// CanvasBoardProps gains: a jump chosen in a node's menu
onNodeJump?: ((id: string) => void) | undefined;
// NodePortProps gains: the port's place in its side's list
index?: number | undefined;
```

```ts
interface NodeQuotesProps {
  fields: readonly { id: string; label: string; text: string | null }[];
  /** The words of a field with no answer. */
  missing: string;
  loading?: boolean;
}
interface NodeStatementProps {
  text: string;
  /** Runs of the text that are the person's own, in UTF-16 offsets. */
  own?: readonly { start: number; end: number }[];
  /** Needed with `own`. */
  ownLabel?: string;
  lines?: 5 | 7;
  loading?: boolean;
}
interface NodeScalesProps {
  traits: readonly string[];
  said?: { text: string; own: boolean } | null; // a whole sentence in place of the words
  wordsLabel: string; // the field name shown where there are no words
  avoid: { label: string; text: string | null }; // text null: not given
  missing: string;
  scales: readonly ScaleRow[] | null; // { id, low, high, point: 1 to 5, label }
  loading?: boolean;
}
```

- **What a framed node reads:** `title`, `kind`, `size`, `pad`, `open`, `inputs`, `outputs` and `frame`. `status`, `steps`, `basis`, `source`, `missing`, `error` and `collapsed` belong to the other look. One helper says a node runs, `status === "running"` or `frame.state === "drafting"`, and `aria-busy` and the light of the links read it.
- **The look follows `frame`, not the board's variant,** so that ORV-382 can move framed nodes without a third look.
- **What stays.** No `frame`: the node, its stories and its catalog rules do not change. The stories that draw a board or a node today, none of them touched: `CanvasNode` 34, `CanvasBoard` 49, `NodePort` 10, `CanvasEdge` 16, `NodeGroup` 6, `NodeToolbar` 7, `BlockLibrary` 12, `MissingInputsPrompt` 7, `Inspector` 12, `CanvasContextMenu` 8, `CanvasControls` 10, `CommandMenu` 7, `CanvasChat` 53, `TaskBar` 29, `LoadingState` 8, `MiniMap` 4, `ShortcutSheet` 4, account 18, landing 7, the ORIVILO canvas 114. Those that draw the business board change (section 14).

## 10. Places kept for later cards

The right half of `mock/frame.png`.

| Comes with                       | Its place                                                                                                                                                                    |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ORV-363, 364, 361, 370, 371, 376 | the tray, through `renderBody`: swatches and pictures with `pad: "media"`, type samples and lists with `text`; wider bodies with `size: "lg"` (480) or a `width` on the node |
| ORV-381, the other drafts        | one row at the foot of the tray, 12 under the body, 32 high                                                                                                                  |
| ORV-381, a second button         | in the footer before the main action; when three things do not fit, the buttons go to a line of their own                                                                    |
| ORV-381, the toolbar             | 44 high, 8 over the card; the 72 between two cards holds it; hidden from far                                                                                                 |
| ORV-381, the right-click menu    | the items of the header's menu, its own added over them                                                                                                                      |
| ORV-382, dragging                | by the header, the two buttons and the tray left out; a moved card's links drop `way` and take the plain curve                                                               |

## 11. The rule that lays the board out

`placeBoard({ stages, nodes, links })` in `canvas-board/place.ts`. Pure: no clock, no random source, no measuring, so the same board gives the same places on every machine.

1. **Columns.** A node stands in the column after its last source, and a stage starts after the last column of the stage before it.
2. **A link that passes a column gets a place in it,** like a card with no height.
3. **Order.** The one with the fewest crossings. Eight fixed starts: path order with the odd, the even, both or no columns turned round, and the long links laid longest first or last. In each, every item tries every place of its column and every long link takes its cheapest way column by column, until a round brings nothing, eight rounds at the most. The first of the best wins.
4. **Heights.** Every item as near to the ports it hangs on as the least distances let it: least squares that keeps the order (pool adjacent violators). Six rounds from the sources and back from the targets, twelve from both. Between two passing points of one link the pull is 8 times a card's, so a long line stays straight; then it runs level where there is room.
5. **Out.** Places on a grid of 8, the order of each node's input ports from top to bottom as the lines arrive, and the level stretches of every link. A level line within 12 px of a port takes the port's height, and a card narrower than its column sends its line level to the column's edge.

| Distance                                        | Board px                     |
| ----------------------------------------------- | ---------------------------- |
| Lane between two columns                        | 96                           |
| Between two cards                               | 72 or more                   |
| Between a card and a passing line               | 24 under a card, 72 over one |
| First port under the card's top, then the pitch | 32, 24                       |

- **A card with no link** stands in rows under the last column of its stage.
- **A node's place reads its room, not its height.** The room is the most its body ever takes, so nothing moves when a body fills. Rooms belong to the kind of body, and a story per body holds its longest state against its room. The told nodes are the person's own and never go out of date, so their rooms leave the reason strip out.

<!-- prettier-ignore -->
| Body | Tallest measured | Room |
| --- | --- | --- |
| Quotes, one field (market) and two | 246, 353 | 248, 360 |
| Sentence of seven lines, of five, a name | 416, 361, 300 | 416, 368, 304 |
| Scales, the words or a draft quoted whole | 496 | 496 |
| Picture of a kind | 290 | 296 |
| Logo mark, colour, type | 367, 302, 296 | 376, 320, 304 |
| Later, set by their own cards. Used here to try the rule | | wording 336, mood board 360, brand in use 560 wide and 360, book 480 wide and 416, a chapter 264 |

### Tried on 13 and on 20 nodes

`mock/board-13-th-dark.png`, `mock/board-13-en-light.png`, `mock/board-20-th-dark.png`, `mock/board-20-th-light.png`. The 20 are today's 13 and seven to come: brand words (ORV-376), mood board (ORV-370), brand in use (ORV-371), the Brand Book and three chapters (ORV-361), with ORV-364's link from colour to logo mark.

<!-- prettier-ignore -->
| | 13 nodes, 20 links | 20 nodes, 32 links |
| --- | --- | --- |
| Columns, board with stages | 7, 2864 x 1544 | 10, 4512 x 2152 |
| Crossings | 0 | 5 |
| A line behind a card | none | none |
| Least distance of two cards, by their rooms | 72 | 72 |
| Zoom that shows all at 1280 x 800, 1440 x 900, 1920 x 1080 | 0.43, 0.49, 0.64 | 0.27, 0.31, 0.42 |
| Processor time, first call and later | about 35 ms, 9 ms | about 16 ms after the first |

- Drawn and measured on 40 boards (the 13 in four moments of the run and the 20 in one, in Thai and English, in windows of 1280 x 800 to 2560 x 1318): no label, card or stage name lies on another, and no line runs under a card.
- 500 made-up boards of 5 to 25 nodes, seeded: none with a fault.
- **13 nodes, the places the built rule gives** (2026-12-25, on the measured rooms): situation 0, 896; market 416, 352; audience 416, 672; business core 416, 1104; Positioning 832, 728; personality 1248, 312; architecture 1248, 1064; core idea 1664, 480; name 1664, 920; colour 2080, 0; typography 2080, 392; logo type 2080, 984; logo mark 2496, 832. No crossing, no line behind a card and 72 between two cards; the cards take 2816 x 1464 board px. The pictures in `mock/` and the zooms in the table above are of the tried places.
- **What a new node needs:** a stage, a width, its body's room, and its links in the engine. No coordinates, no port order. `BUSINESS_POSITIONS` keeps its name and its keys in path order and is worked out once when the module loads; `INPUT_ORDER` and `DERIVED_TARGETS` go.
- **The lines round the parts of the board** are ORV-379's (`stage-lines.tsx`, dashed, 40 px round the cards, the name inside). Two of them fit in a lane of 96 with 16 to spare. This layout asks two things of them: the line of a link that passes a part lies inside it, and under zoom 0.65 the top edge stands high enough for the far name of the first card (24 px on screen) and the part's own name over it. The pictures here draw them closer, with the name outside.
- **The frames of the run get smaller, because the cards now hold the work.** Positioning with the four told nodes is 1152 x 1006 with the sample's answers; today it is about 1264 x 640. In ORV-379's free part, with the line and the small map there:

| Framed set                          | 1280 x 800 | 1440 x 900 | 1920 x 1080 |
| ----------------------------------- | ---------- | ---------- | ----------- |
| Positioning and the four told nodes | 0.48       | 0.57       | 0.75        |
| Personality, core idea, Positioning | 0.74       | 0.89       | 1           |
| The six nodes of the run's end      | 0.40       | 0.49       | 0.64        |
| All 13, the list closed             | 0.36       | 0.43       | 0.57        |

Recommended for ORV-379's sums: a frame never goes under 0.65 while the node it is about stays whole. It centres on that node, and the others run on under a part or the window's edge, which that design allows already (section 15, decision 5).

## 12. Tokens and contrast

The prototype's colours against ours: board `#060606` and `#F1F1F1` are `surface.board`, card `#1E1E1E` and white are `surface.card`, tray `#161616` and `#F4F4F4` are `surface.canvas`, raised is `surface.sunken`, hover is `surface.hover`, its violet is `canvas.selection`, its grey lines are `edge.stroke`. Radii 24, 16 and 12, distances 4 to 24, type 13 to 24: all there. Its strong outlines become our fills.

**One thing is missing: a shadow for a node.** The approved light card stands on a soft one, and `elevation.shell` is none. White on `#F1F1F1` is 1.1 to 1, and without the shadow thirteen white cards are hard to tell from a light board. ORV-379 proposes `elevation.float` with the same light value for its bars, so one name serves both. Whoever builds first adds it, the other takes it.

| Token                                                       | Light                                                              | Dark                          | Contrast        |
| ----------------------------------------------------------- | ------------------------------------------------------------------ | ----------------------------- | --------------- |
| `elevation.float`, primitives `shadow.float`, `.float-dark` | `0 1px 2px rgb(22 22 22 / 0.05), 0 10px 28px rgb(22 22 22 / 0.07)` | `0 4px 16px rgb(0 0 0 / 0.5)` | carries nothing |

Tried on the nodes in the dark: nothing on screen changes by more than 14 of 255.

Component tokens, each on a semantic one: `node.framed-padding` (`space.inset.sm`), `node.framed-shadow` (`elevation.float`), `node.tile-bg` (`surface.sunken`), `node.tile-fg` (`text.secondary`), `node.tile-radius` (`shape.tile.radius`), `node.tray-bg` (`surface.canvas`), `node.tray-radius` (`shape.media.radius`), `node.tray-padding` (`space.inset.md`), `node.turn-bg` (`action.primary`), `node.turn-fg` (`text.on-action`); `node-quotes.bar` (`border.control-hover`), `.label` (`text.secondary`); `node-statement.underline` and `.label` (`text.secondary`); `node-scales.tag-bg` (`surface.hover`), `.track` (`border.control-hover`), `.stop` (`text.disabled`), `.point` (`text.primary`).

Worst value of each pair over the four sets (neutral, professional, friendly, orivilo) in both modes, by our own script:

<!-- prettier-ignore -->
| Text, floor 4.5 | Worst | Shape, floor 3 | Worst | Reported, no floor | Worst |
| --- | --- | --- | --- | --- | --- |
| name on the card | 10.2 | kind on its tile | 4.6 | card on the board | 1.1 |
| who made it on the card | 5.5 | their underline | 5.1 | tray on the card | 1.1 |
| text in the tray | 14.0 | point of a scale | 14.0 | dashed tray | 1.7 |
| label in the tray | 5.1 | stop of a scale | 3.4 | bar of a quote | 1.6 |
| waiting pill | 13.5 | mark in the reason strip | 4.9 | | |
| drafting and locked pill | 4.6 | mark in the failed tray | 5.9 | | |
| done, changed, failed pill | 5.8, 4.9, 5.9 | edge failed, changed, open | 5.5, 4.5, 6.1 | | |
| reason strip, failed tray | 14.7, 15.0 | the four lines | 5.7, 5.3, 6.6, 4.6 | | |
| three words on their tag | 6.8 | the sparkle | 4.1 | | |
| name over the card, from far | 14.0 | mark of done, from far | 5.8 | | |
| mark whose turn it is | 4.6 | | | | |

Nothing with no floor carries a meaning alone: the card has its edge or its shadow, an empty tray its words, a quote its place under a field name.

**Impact of the contract change:** one new semantic name, shared with ORV-379, and new component names. No value of today changes, so no story without a framed node looks different. Every profile takes the new name from the base; the profiles restate `elevation.glass.*` only.

## 13. Words

New, in both catalogs. Everything else in this file is a string of today.

| Key                            | Thai                       | English                  |
| ------------------------------ | -------------------------- | ------------------------ |
| `node.menu.label`              | เมนูของ {title}            | Menu of {title}          |
| `node.menu.open`               | เปิดโนดนี้                 | Open this node           |
| `node.menu.from`               | มาจาก                      | Comes from               |
| `node.menu.to`                 | ส่งต่อไปที่                | Goes on to               |
| `port.from`                    | จาก {title}: {kind}        | From {title}: {kind}     |
| `port.passesOn`                | ส่งต่อ: {kind}             | Passes on: {kind}        |
| `graph.nodeFrameLabel`         | {title}, {kind}, {state}   | {title}, {kind}, {state} |
| `business.mark.open`           | เปิดดู                     | Open                     |
| `business.mark.openPick`       | เปิดเพื่อเลือก             | Open to pick             |
| `business.mark.openConfirm`    | เปิดเพื่อยืนยัน            | Open to confirm          |
| `business.mark.openAnswer`     | เปิดเพื่อตอบ               | Open to answer           |
| `business.logoType.nameAlone`  | ชื่ออย่างเดียว             | Name alone               |
| `business.identity.end.<axis>` | the ten words of section 6 | the same                 |

Gone: `business.mark.making`. "Next step" on the card goes with its tile; the string stays for the panel.

## 14. Plays, tests and snapshots that change

`node-views.test.ts.snap` is the one snapshot file near this work. It holds the words of the panel and does not change.

ORV-379 moves Values, Tile, LeadWord, DraftedCards and PressAnywhere to `board-card.stories.tsx` (its T0) and writes First view, Wide zoom, Stages, Fit, Tab order and Next again. Those are its own; the table names what changes for the node.

<!-- prettier-ignore -->
| File | What reads today's card, and what it reads next |
| --- | --- |
| `board-card.stories.tsx` | **Content to the three bodies:** `leadValuesPlay`, `strategyValuesPlay`, `identityValuesPlay`, `nameClampPlay`, `expectOwn`, `expectStripReads`, `draftGridPlay`. **State line to header:** `quietCardsPlay`, `draftedCardsPlay`, `leadWordPlay`. **The tile to the primary action:** `tilePlay`. `gesturesPlay` stays as proof that a press anywhere opens once |
| `business-board.stories.tsx` | `expectStateLine`, `expectStateAlignment`, `expectFoundationCard(s)`, `hostilePlay` read the header and the tray. `expectPortPills` becomes names on demand. `expectTitlesWhole`, `smallestTextOnScreen`, `cardWithLabel`, `cutCards`, `cardsTooNear` read the name in the header or over the card. `expectBoard`, `waitsForPositioning` read the new places and solid links |
| `business-run.stories.tsx` | `markOf`, `noCutTitles`, `fadesOf`, `ringed`; Start, Brand, Done, Limit, NotSetUp, LogoOutOfDate, DraftedPictureGoesOn, FillsLeftToRight |
| `core-idea.stories.tsx`, `logo-mark.stories.tsx`, `foundation.stories.tsx`, `expression.stories.tsx` | the few lines that read a card (`cardOf`, `stateLineOf`, `expectCard`); the panel's stay |
| `node-mark.stories.tsx`, `node-mark.test.ts` | the first line of a card; words from the one function |
| `business-graph.test.ts` | places, port order and labels, size `sm`, link kinds, no `derived`; `BUSINESS_STAGES` stays |
| `run-frame.test.ts`, and `next-step.test.ts` or what ORV-379 makes of it | boxes built from `BUSINESS_POSITIONS`: new sizes, and the far name's 24 px in place of a label |
| `business-strings.test.ts` | the new keys, and `mark.making` out |
| `recipes.test.ts`, `pairs.ts`, the token tests | the pairs of section 12, the new names |
| `CanvasBoard.test.ts`, `pill-layout.test.ts`, `graph.test.ts` | `data-far`, names left alone, the name with its state |

New stories: `CanvasNode` with a frame in seven states, three sizes, near and far, ports by pointer and by key, menu, long Thai name, 360 px, matrix; one file per body.

## 15. Decisions for the main session

**Settled on 2026-12-25 (G2: the owner approved the look at 04:44 and handed over the approvals at 04:53, ORV-360 comment 11541).** 1 to 4 as recommended; ORV-379 drops its key `next.rail.answered`. 5: a view that asks to be read never goes under **0.7**, so that personality, core idea and Positioning stay whole at 1280 x 800 (0.74); the set then holds fewer cards, the node it is about first. The end of a run and the whole board may go lower. 6: both stay in ink. 7 as it is.

**After the bodies were built (2026-12-25, 08:40):** the room of two quoted fields is 360 and not 352, because the business core in English is 353 high with a header of two lines and an unsaved text. The personality is quoted whole when its words would take more than two rows of tags, so the node keeps its room of 464; task B1 works that out from the words, not by measuring.

- **8. The typeface of a node's one-line labels** follows the approved prototype, Inter with loopless Anuphan: the name, the state and its pill, who made it, the main action, the labels of a field and of a scale. The token is `font.chrome`, which ORV-379 adds (its section 14, D8); size, weight and line height stay as section 2 has them. Quotes and other reading text stay Sarabun at 1.7. The pictures in `mock/` still show Sarabun in those places.
- **9. The rule of section 11 is a card of its own,** ORV-387: `canvas-board/place.ts` with its tests, from `develop`, so that it is built and reviewed beside this one. Task B1 takes it from there.

1. **A shadow under nodes** against the rule "no shadow in the shell". Recommended yes, with ORV-379's `elevation.float`: it is in the approved look, for nodes on the board only. Left out, the frame still works and the light board is flatter.
2. **Personality as text** (section 5) where the approved prototype has a fifth colour. Recommended: text.
3. **The ten short words of the scales** (section 6.3): new copy for a scale the panel names in longer words. Recommended as they stand.
4. **One word for a told node.** Recommended "เสร็จแล้ว" / "Done", a word of today; ORV-379 then drops `next.rail.answered`.
5. **How near the board stands in the run** (section 11). Recommended: never under 0.65 while the node it is about stays whole. Otherwise the first minute at 1280 x 800 is seen at 0.48, where names and marks are read and answers are not.
6. **Two buttons in ink for one step.** Today the region's button and the card's tile share the ink on purpose. Recommended: keep that, the line's button and the node's. If only one may stay, it is the node's, as approved.
7. **20 nodes at 1280 x 800** show whole at 0.27 with nothing floating over them, so not in ORV-379's free part. The small map and the parts at the top carry the whole there.

**After an early read of A1 to A3 (2026-12-25, 10:40).** Four readers, each checked by a second one; their points stand on the card. What they change here, beside the lines of sections 4, 6 and 11 that are already put right:

- **10. The person's own words stay as they wrote them:** line breaks stay in every body, the dotted line under their words is whole on the last line too, and two runs that share words print them once.
- **11. A press does one thing.** While a node's menu is open, the press that closes it opens no card, by mouse and by finger. From far the place of the hidden menu belongs to the card. The main action lets a drag through to the board (it is `nodrag`, not `nopan`); the menu's button keeps both.
- **12. From far what is asked for can be read:** the name of the port under the pointer or the key stands at its size on screen, and the lines of a focused card and of a link into a drafted node keep their width.
- **13. The menu has a key:** Shift+F10 on a focused card, until ORV-381 settles the way into a card. Its button takes 44 px under a coarse pointer and never less than 24 on screen.
- **14. A jump from the menu is the person's move:** the board tells its host, and B1 leaves the camera alone from then on.
- **15. Words a person has typed and not saved** are said in the footer also while the node is drafted.
- **While drafted the footer also draws who made what still stands,** when the caller passes it, with no button (ORV-370 design 6.4, for the mood board).
- **16. The rooms are measured again** on each node's own longest name, state, maker and action, in both languages, with the quoted personality and the unsaved line where a node can have them. Two quoted fields have 360 everywhere. Measured so (2026-12-25): market 248, two fields 360, a sentence of seven lines 416, of five 368, a name 304, scales 496; section 11 holds them. The longest case of each is Out of date in English with words not saved. This replaces the 464 of the note above, and the zoom sums of section 11 were worked out on the older rooms.
- **17. A failed or out of date card keeps its edge under the pointer.**
- **18. The small map of ORV-379 reads a framed node's state too:** drafted, failed and out of date in their colours.

## 16. Pictures

The scratch app draws this branch's own components with a scratch recipe on our tokens; only the shadow of section 12 is typed in, because its token is not there yet. The project is the engine's own example and its drafts are fixtures: no AI call was made. **The seven states of the contact sheets are set by hand,** because the engine cannot bring every node into every state; the boards show what the engine's own moments give. Bodies that later cards bring are grey blocks, nothing floats over the boards, and the lines round the parts are stand-ins for ORV-379's.

<!-- prettier-ignore -->
| File | Shows |
| --- | --- |
| `states-th-dark.png`, `states-en-light.png` | **the contact sheet:** every node in every state |
| `frame.png` | the frame with its measures, and the places kept for later cards |
| `beside-prototype.png` | four nodes of the approved prototype over ours, dark and light |
| `board-13-th-dark.png` (1440 x 900), `board-13-en-light.png` (1280 x 800) | today's 13 nodes after the run, whole |
| `board-20-th-dark.png` (1920 x 1080), `board-20-th-light.png` (1440 x 900) | 20 nodes with the four link colours |
| `after-first-pick-en-light.png` (2000 x 1160) | the headers near enough to read, Positioning agreed to, the turn at the personality |
| `run-th-dark.png`, `run-near-th-light.png` | personality and core idea being drafted; Positioning from near |
| `failed-th-dark.png` | a run that failed at two nodes |
| `long-th-light.png`, `long-en-dark.png` | the longest texts, three Thai words that need two rows, a long Thai name |
| `touch-th-light.png`, `touch-en-dark.png` | a port under the pointer, the node by key, open, its menu |
| `phone-360.png` | four nodes in a pane of 360 px |

## 17. Visual QA

At 1280 x 800 and 1920 x 1080, Thai and English, dark and light.

- Header: the name, the state and the menu on one line or the state whole under the name, never a cut state. A small card at 240 with "Waits for your answer".
- All seven states on Positioning, architecture and logo mark. In grey scale each still reads from its mark.
- Zoom 0.66 and 0.64: the name moves from the header over the card, once and in one step. Zoom 0.3: no name on another card, no name under a line.
- A sentence of 24, 90, 91 and 300 characters; a name of 120 Thai letters without a space; answers of 36 lines. Every cut ends with an ellipsis, with no loose mark under it.
- Thai marks whole: "ชื่อ", "ปั้น", "ผู้", at 24, 20, 16 and 14 px, with the underline clear of "ู" and "ุ".
- A port by pointer and by key: its name whole, in front of the next card. No name at rest.
- While a node is drafted: ring and links move, one light per link; with reduced motion both stand still.
- The one `primary` action on a node is the next step's. Nothing else on the board is filled in ink.
- A press on the card, on its button and on Enter opens the step once. The menu opens nothing but itself.
- Tab goes through 13 cards in path order.
- Architecture, logo type, colour, typography and logo mark: today's content whole, no word lost against the board before.

## 18. The builder's tasks

Two envelopes in this order. A is package work that no screen uses yet. B puts it on the board, on top of ORV-379's T0, the one commit that only moves `CardRest` and its parts to `board-card.tsx` and `StageLayer` to `stage-lines.tsx`.

**A1. Tokens, glyphs, recipe.** `tokens/source/{primitives,semantic,component}.json` and both generated files (`elevation.float` only if ORV-379 has not added it), `components/icons.tsx` (Flag, Gem, Users, Target, Smile, Network, Lightbulb, Tag, Droplet, Type, Hexagon, Quote, LayoutGrid, MonitorSmartphone, Ruler; the rest are there), `recipes/recipes.css`, `recipes/pairs.ts`. Tests: token build, `recipes.test.ts`, `pnpm contrast`.

**A2. The frame.** `canvas-board/graph.ts`, `context.ts`, `CanvasBoard.tsx` (beside `--_zi` the attributes `data-framed`, while a framed node is on the board, and `data-far`; `openNode`; the name with its state), `pill-layout.ts`, new `canvas-node/FramedNode.tsx` that `CanvasNode` returns for `frame`, `NodePort.tsx` (names), `CanvasEdge.tsx` (`way`), the message files, stories, `catalog/application/{canvas-node,canvas-edge,node-port,canvas-board}.yaml`. Tests: the path of a way, the name of a node, `data-far` at 0.64 and 0.66, a press on the button opens once, a press on a menu item opens nothing, a jump from the menu lands the focus on the other card.

**A3. The three bodies.** `components/node-quotes/`, `node-statement/`, `node-scales/`, each with its component, its story in Thai and English for every state and the "Recipes and modes" matrix, its entry in `catalog/application/`, its line in `coverage.md`, its export. Tests: the size at 24, 25, 90 and 91 graphemes, marks at the offsets given, hostile text as text, each longest state no taller than its room.

**A4. The layout** (ORV-387). `canvas-board/place.ts` and `place.test.ts`: the places of the 13, no line behind a card and no two cards nearer than 64 on 13, on 20 and on 500 seeded boards (72 less the grid's rounding), crossings 0 and 5, the same result twice, keys in path order.

**B1. The business board.** `business-graph.ts` (the 13 nodes as stage, width and body, places, ways, port kinds and names from the rule, a room per body), `board-card.tsx` (state, word, footer and body of a node; `CardRest`, `NextTile` and `nextTileReplacesDraft` go), new `own-words.ts`, `node-mark.tsx` (header, list and slot from one function), the message files. Tests: section 14, and `own-words.test.ts` on Thai and English with words that only look alike.

**B2. The contract.** `DESIGN.md`: `elevation.float` in 3.1 and 3.3 with the nodes named beside the bars, the node in the section "The canvas screen" that ORV-379 writes, the catalog lines of section 12, the change log.

## 19. Beside ORV-379

Read against its design of 2026-12-25, 06:16.

<!-- prettier-ignore -->
| Task | Beside ORV-379 |
| --- | --- |
| A1 | Yes, in blocks of its own. Both add to `recipes.css`, `component.json`, `icons.tsx`; the generated CSS is built again at the merge. `elevation.float` once |
| A2 | Yes, but for the root of `CanvasBoard.tsx`: ORV-379 adds `ground`, `corner` and `free`, this card adds `data-far`, `openNode` and the node's name. Both add keys to `th.ts` and `en.ts` |
| A3, A4 | Yes. New files only |
| B1 | After its T0. From there on this card owns `board-card.tsx`, `business-graph.ts` and `node-mark.tsx`, and ORV-379 owns `business-board.tsx`, `stage-lines.tsx`, `next-step.ts`, `frame-view.ts` and `run-frame.tsx` |
| B2 | Last of all: it adds to a section ORV-379 writes |

- **What holds where the two touch.** The board's window, its ground, what floats, the free part, the lines round the parts: ORV-379. The node, its states and words, the places: this design.
- **What ORV-379's sums need from here.** A card has no label over it any more. Under zoom 0.65 its name takes 24 px on screen over it, so that belongs to its box there. The places come from `BUSINESS_POSITIONS`, whose name and keys stay.
- **The list's word for the four told nodes.** Its section 13 adds "ตอบแล้ว" / "Answered"; the card here says "เสร็จแล้ว" / "Done". Spec row 2 wants one (decision 4).
- **Two buttons in ink for one step:** the line's "ไปที่จุดยืน" and the node's "เปิดเพื่อเลือก" (decision 6).
- **The other branches.** ORV-363 moves four places by hand, and ORV-361 and ORV-371 give their nodes places by hand. With this card they drop them and give a stage, a width and a room.

## 20. What an early read of the built board changed (2026-12-25)

- **A draft only while the mark says so.** A skipped step shows no draft AI still holds; its tray names the step's action.
- **The person's words** are those they wrote. A personality they picked or edited from a draft is neither marked as theirs nor given their bar.
- **Positioning with its question open** is the person's turn: "Waits for your answer", not "Skipped for now".
- **A tray never asks what was answered.** An answered architecture question says "not in this version". Colour with its lineup given names what it still needs.
- **A logo round with no picture** is open to draw again. An empty personality or core idea is open to answer.
- **Who made it:** a picked logo stays AI's when it is out of date; a stale Positioning names nobody; a colour the person gave is theirs.
- **Colour's room is 320**, and the board is laid out again (section 11).
- **One word, one mark.** "Not drawn" is state 6 also for a round that came back with no picture, with the reason (`logoMark.errors.aiFailed`) in the tray and "Open to draw again".
- **The 8 px inset is for pictures and swatches only.** A tray of words alone, empty or failed, keeps 16 on every node.
- **The drawings** of Brand architecture and Logo type are in `text.primary`, like the word under them.
- **Buttons name their card.** The main action reads "{action}: {title}" to a screen reader, and the card whose turn it is ends its name with "your turn".
- **Hands on a card.** The board never moves by itself while a card's menu is open or a card holds the key focus (ORV-379 design section 5).
- **The end** is ORV-379 design section 5: the brand whole, with the card whose turn it is.
- **First views** come from `firstView` (ORV-379 design section 5): 0.7 or more, 0.6 for all cards at the end of a run. The whole-or-outside search and its check (`cutCards`) are gone.
