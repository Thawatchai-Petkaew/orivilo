---
issue: ORV-376
spec: docs/specs/ORV-376/spec.md v3
tech: docs/specs/ORV-376/tech.md v1
version: 1
date: 2026-12-25
author: designer
---

# ORV-376 design: the brand's words on the canvas, in the panel and on four pages

For PR 2: U1 is the node, its step and the run (sections 2 and 3), U2 the four pages (section 4). "Book design" is `docs/specs/ORV-361/design.md`, "frame design" is `docs/specs/ORV-380/design.md`, "canvas design" is `docs/specs/ORV-379/design.md`. `E` is `packages/intent-engine/src/business/`, `X` is `packages/design-system/src/examples/`.

## 1. The decision in short

**The words are the thing itself, so on every surface the brand's own sentence is the largest thing.** What we say about it is small and says who wrote it.

- **The node** shows a sentence, the names of the values, one sentence in the voice and the messages, in the frame of ORV-380. While its parts do not all stand alike, each one wears its own mark.
- **The step** is one scroll with four parts in the order of the pages. Each part has its words, its state and its own buttons under them. No button anywhere agrees to more than the part it stands in.
- **The pages** are four more pages of the book: its frame, code, colours, states and phone form. Each is built round what it holds: one sentence, large numerals, four spoken sentences, a few short messages.

**The mock** is two files that open from their folder: `mock/node-and-step.html`, where the buttons work, and `mock/pages.html`. Where this file and the mock differ, the mock is right about a measure and this file about a rule. The words in both are drafts of the second recorded run, word for word. Section 10 says what is made up.

### Where this differs from the page map

The page map (`pages-376.json`) was read from the prototype before the book design was accepted. Where the two disagree the book design holds:

<!-- prettier-ignore -->
| Page | The page map | Here | Because |
| --- | --- | --- | --- |
| 9 | no shape in the place of the glass | the brand's own symbol, low at the start, run off the page | book design, section 1: the symbol stands where the prototype has glass. It is never turned: a tilted logo is a "do not" of page 22 |
| 9 | the missing one asks in its own place | the one that is there takes the large place, the other asks in the small one | six of the 18 recorded brands have a mission alone, and a question in the largest type would read as an empty page |
| 10 | three values: one over two | three columns | no value stands over another, and it is the row of fields of pages 5, 18 and 32 |
| 12 | one line for each word | two: how it sounds, and what is not like it | tech notes, section 2 |
| 13 | the core idea large at the top, the name in the dark block, the one thing to remember under it | the messages are the largest thing, the core idea stands in the dark block, the other two stay on their own pages | book design, rule 4: an answer is told large on one page |
| 9, 13 | "every day" in the mission's line, "three things" in a question | "what this business does, and for whom", "two or three things" | the draft never says how often, and a part takes two to five |

## 2. The node

Title "ถ้อยคำของแบรนด์" / "Brand words", glyph `quote`, kind `direction`, size `md` (320), body `NodeParts`. It rests on Brand personality and Core idea, so it has two text ports in and, until ORV-371 and the Brand Book take from it, none out.

### 2.1 The body: `NodeParts`

Named parts under each other, 12 apart, as a `dl`. The label is 13 / 1.5 / 500 in `text.secondary`, as a field of `NodeQuotes`. It takes no focus and has no hover: the card is the button.

<!-- prettier-ignore -->
| Part | Label on the card | What it shows | Look and limit |
| --- | --- | --- | --- |
| vision and mission | "วิสัยทัศน์และพันธกิจ"; with one of them, its own name | the vision, under it the mission; one alone takes the first place | `lead`: 16 / 1.7 / 500, three lines; the second text 14 / 1.7, three lines as an answer in `NodeQuotes` |
| values | "ค่านิยม" | the titles | `lines`: 14 / 1.7, one line each, all four |
| voice | "น้ำเสียง ประโยคตัวอย่าง", so that nobody takes it for a sentence that was sent | the greeting, else the first sentence there is | `text`: 14 / 1.7, two lines |
| key messages | "สารหลัก" | the messages with their numbers | `numbered`: one line each, up to four; of five, three and "และอีก 2 ข้อ" |

- Every cut text ends with an ellipsis, 2 px over the next line, as the bodies of ORV-380 have it.
- **A Thai line ends between two phrases first.** A phrase is what stands between two spaces; the space before ๆ ends none. On the card, whose width is fixed, one of 26 letters or fewer in the lead and 30 in the rest never breaks. One helper, `PhraseText`, does it for the card and the step; in the step a phrase is a box that breaks inside itself, in even lines, only when it is wider than the part.
- **A part with nothing yet** keeps its label and says "ยังไม่มีร่าง" with the dashed circle of `NodeQuotes`.

### 2.2 A mark on a part, only while the parts differ

While all four stand alike the header says it once. When they do not, each part wears its mark at the end of its label, 14 px, with its word for a screen reader: a pencil "รอให้คุณตรวจ", a check "เสร็จแล้ว", the clock with an arrow "ต้องดูใหม่". So row 5 of the spec shows which part is out of date, and a person who comes back sees what is left. The step follows the same rule.

### 2.3 The states of the node

`standing` decides, as the tech notes have it: the first of changed, draft, person and none that a part has.

<!-- prettier-ignore -->
| Moment | State and word | Tray | Footer: who, second line | Button |
| --- | --- | --- | --- | --- |
| personality or core idea not known | 1 "รอขั้นก่อนหน้า" | "รอ บุคลิกของแบรนด์และแนวคิดหลัก ก่อน" | | เปิดดู |
| nothing drafted, an older board | 1 "ยังไม่มีข้อมูล" | "แบรนด์ของคุณอยากบอกอะไร และพูดแบบไหน" | | เปิดเพื่อตอบ |
| being drafted | 2 "กำลังร่าง" | the four labels with grey lines, the ring, the light in its links | none, its room stays | |
| drafted, a gate still open | 3 "ร่างแล้ว" | the words | AI ร่าง, "รอคุณเห็นชอบจุดยืนและแนวคิดหลัก" | เปิดดู |
| drafted, no gate before it | 3 "รอให้คุณตรวจ" | the words | AI ร่าง; once a part is settled "ตรวจแล้ว 1 จาก 4 ส่วน" | เปิดเพื่อตรวจ, `primary` on its turn |
| all settled | 4 "เสร็จแล้ว" | the words | see below | เปิดดู |
| a part out of date | 5 "ต้องดูใหม่", strip "ขั้นก่อนหน้าเปลี่ยนไป" | the words, with marks by 2.2 | the same | เปิดเพื่อร่างใหม่; with the new draft at hand เปิดเพื่อตรวจ |
| the call failed | 6 "ร่างไม่สำเร็จ" | "ร่างให้ไม่ได้ในตอนนี้ เขียนเองได้เลย" | | เปิดเพื่อลองอีกครั้ง |

- **"4 ส่วน" counts the parts that hold something,** so a part with no draft never keeps the step from being done.
- **Who made it,** when the parts do not agree: "AI ร่าง" while one of them is nobody's; "AI ร่าง คุณเป็นคนเลือก" when all were picked as drafted; "คุณเขียนเอง" when all were written; else "AI ร่าง คุณเป็นคนแก้ไข".
- In the list of steps and from far the same function gives the mark and the word.

### 2.4 Its place

One more node of stage 02 with the room of its body, **704**: the longest words with four messages, out of date, stand 698 high. Most cards are 530 to 600. The rule of ORV-387 does the rest. Tried with today's 13: it stands alone in a column after Core idea and Name, at 2080, 592, and stage 03 moves one column. The board becomes 3232 by 1784, with one crossing. Columns and crossings are the same for any room from 336 to 720. At 0.7, the nearest a view that asks to be read may go (ORV-380, decision 5), the tallest card takes 493 px and stands whole on a screen of 1280 by 800.

While Colour is made, the words' column stands between it and the two cards it rests on, so at 1280 by 800 the camera shows the Colour card whole, never under 0.7 and clear of every floating part, and takes those two in only where all three fit at that zoom.

It stands sixth on the path, after Core idea: "ขั้นที่ 6 จาก 10". **It never holds the path up:** the walk names it while a part is a draft or out of date ("ตรวจถ้อยคำที่ร่างไว้"), and passes it by when nothing was drafted, since nothing waits for this node and it cannot be skipped. Out of date behind an earlier step that is out of date too, the words are counted in the line of ORV-368 and not named; once they are the first, the walk names them.

## 3. The step

In the panel of the canvas design: 420 px wide, 400 at the least; a dialog under 1024 px. Head, slot, body and foot are those of every step. New is the body, `VerbalView`. It adds no tab, no fold and no list to jump with: the parts stand under each other as the ideas of Core idea do.

### 3.1 A part

A `Panel as="section"` for each, 12 apart, in page order: vision and mission, values, voice and tone, key messages. Their names are the names of the pages.

<!-- prettier-ignore -->
| Row | What | Look |
| --- | --- | --- |
| Name | `title`; at the end of its line, while the parts differ, `NodeStateMark` with its word, in the new slot `end` of `Panel` (section 7) | `h3`, 14 / 500. The mark is centred on it, so the head is as high with it as without: nothing moves when a part is settled |
| Words | the thing itself, whole and never cut | vision, mission, a value's title, a message, a word of the personality: `type.body.lg`. A value's line, a sentence, how a word sounds: `type.body.md` |
| Rests on | under each value and each message: "อิงจากคำของคุณ:", the quote in quotation marks, the field it stands in | the block of the core idea's step, taken out of it as `RestsOn` for the three steps that show it |
| Voice alone | first "ประโยคตัวอย่างให้เห็นน้ำเสียง ยังไม่เคยส่งให้ใคร", then the sentences under their moments, then each word with how it sounds and "ไม่ใช่แบบนี้: ..." | notes in `type.body.sm`, `text.secondary` |
| Who | "AI ร่าง", "AI ร่าง คุณเป็นคนเลือก", "AI ร่าง คุณเป็นคนแก้ไข", "คุณเขียนเอง"; under it, while the parts differ, why it needs another look. While all four stand alike the slot says it once | the same note |
| Buttons | under the words, so that a press comes after the reading | `Button` md. One is `primary`: the first part that waits, a draft or the person's own out of date |

**No press agrees to a part that is not on screen.** There is no button for all four. Each button stands inside its part and its name says so to a screen reader ("ใช้ส่วนนี้ ค่านิยม"). After a save the view does not move and focus goes to the name of the part that was saved, so a second press can never land on the next part. While a save is on its way every other button takes no press.

### 3.2 The states of a part

<!-- prettier-ignore -->
| `is`, `by` | Mark | Under the words | Buttons |
| --- | --- | --- | --- |
| `draft`, ai | รอให้คุณตรวจ | AI ร่าง | **ใช้ส่วนนี้**, แก้ไขส่วนนี้ |
| `person` | เสร็จแล้ว | who | แก้ไขส่วนนี้; with other drafted words at hand also "ดูที่ AI ร่างไว้", which opens them under the part with their own "ใช้ส่วนนี้" |
| `changed`, person | ต้องดูใหม่ | who, "ขั้นก่อนหน้าเปลี่ยนไป ที่คุณเลือกไว้ยังอยู่" | **ยังใช้ได้**, แก้ไขส่วนนี้. With a new draft at hand it stands open under the part, "ร่างใหม่จาก AI", with its own "ใช้ส่วนนี้". Both times the other words are one row tile (`RowList`, `Row`), as the ideas of Core idea are |
| `changed`, ai | ต้องดูใหม่ | AI ร่าง, "AI ร่างไว้ แต่ขั้นก่อนหน้าเปลี่ยนไปแล้ว" | ใช้ส่วนนี้, แก้ไขส่วนนี้, neither of them `primary`: the new draft in the slot comes first (row 5) |
| `none`, the draft lacks it | ยังไม่มีร่าง | the page's question, "คำตอบที่มียังไม่พอให้ AI ร่างส่วนนี้ เขียนเองได้เลย", and the empty fields, open | บันทึกส่วนนี้ |
| `none`, no draft at all | none, the slot says it | the page's question | เขียนเอง |

One of vision and mission missing: its place says "คำตอบของคุณยังไม่ได้บอกเรื่องนี้ เพิ่มเองได้".

### 3.3 The same part as fields

"แก้ไขส่วนนี้" puts the fields in the place of the words, as an idea of Core idea does it, filled with what stood there. "บันทึกส่วนนี้" is `primary`, "ยกเลิก" beside it. In the open fields of a part the draft lacks it is `secondary` until the first letter is typed: then that part is the one being edited. While one part is edited the others show no button. What was typed stays when the person leaves the step, and the card says "มีข้อความที่ยังไม่ได้บันทึก".

<!-- prettier-ignore -->
| Part | Fields, with the most letters of each | More |
| --- | --- | --- |
| Vision and mission | two text boxes, 300 | either one is enough |
| Values | for each: its name (60), on the line "ค่านิยมข้อที่ 1" that also holds its arrow and its bin, and what they do or leave undone for it (160) | "เพิ่มค่านิยม" up to four, a bin from three on, an arrow that moves one up |
| Voice and tone | the line about samples; four sentences, 160; under each word of the personality, set as it is read, how it sounds and what is not like it, 160 | the words themselves are changed in Brand personality |
| Key messages | one text box for each, 100, on the line "สารหลักข้อที่ 1" | "เพิ่มสารหลัก" up to five, a bin from three on, an arrow that moves one up: the first short message is the line on a picture (tech notes, `book-line-1`) |

- Too long: "ใช้ไม่เกิน {max} ตัวอักษร" under the field, which takes the focus. An empty field of a value or a message says what is missing the same way. Nothing is sent before the text passes.
- Saved words equal to the draft count as picked, others as edited: the server decides, the screen says what comes back.
- A save that fails: the line stands under the buttons of that part, the typed text stays.

### 3.4 Slot, foot and what AI does

<!-- prettier-ignore -->
| Moment | The slot says, after the pill of the node's state | Its button |
| --- | --- | --- |
| drafted | "รอให้คุณตรวจ", then "ตรวจแล้ว 1 จาก 4 ส่วน"; behind a gate "ร่างแล้ว" and "รอคุณเห็นชอบจุดยืนและแนวคิดหลัก" | none |
| out of date, no draft for what holds now | "ต้องดูใหม่", "ขั้นก่อนหน้าเปลี่ยนไป ที่คุณเลือกไว้ยังอยู่" | "ร่างใหม่ ราว US$0.02" |
| the new draft is there | "ต้องดูใหม่", "มีร่างใหม่ให้ดูแล้ว ที่คุณเลือกไว้ยังอยู่" | none |
| failed, or a limit is met | "ร่างไม่สำเร็จ", "ร่างให้ไม่ได้ในตอนนี้ เขียนเองได้เลย" | "ลองอีกครั้ง", by the rule of ORV-368 for when it can work |
| nothing drafted, an older board | "ยังไม่มีข้อมูล" | "ให้ AI ร่าง ราว US$0.02" |
| the personality or the core idea not known | "รอขั้นก่อนหน้า", "รอ บุคลิกของแบรนด์และแนวคิดหลัก ก่อน" | none; the parts can still be written |
| being drafted | "กำลังร่าง" with the spinner | none; in the body the four names over grey lines |
| all settled | "เสร็จแล้ว" and who made it | none |

- The step opens at the first part that waits, and at a part a page of the book names.
- A draft that arrives fills the parts nobody has settled. It never closes an editor and never moves the view; focus goes to the first name only when nobody is using it (`focusArrived`).
- **The run** (ORV-368) takes the words as they are: "กำลังร่างถ้อยคำของแบรนด์", ten steps in the count, and no usual time until ten runs on staging have given one.
- On a phone the panel is the dialog, one column, the same parts. Buttons wrap, nothing is cut. The slot's button goes under its pill when the two do not fit (360 px in English): the status in `NodeSlot` takes `min-w-min` in place of `min-w-0`, and its first line `min-h-6`, so that the count that joins the pill after the first press moves nothing under it. The pill and the button share one middle line. This holds for the words on a phone too; on every other node a try that gave nothing puts its button under the words there (ORV-374 S4).
- **A used-up budget** adds "เวิร์กสเปซนี้ใช้งบ AI ของเดือนนี้ครบแล้ว" under the line of a failed try, since no button stands.
- **After the try (ORV-374).** The failed line is over once the person has answered the personality or the core idea, or saved a part of the words, after it.

## 4. The four pages

All measures are units of the 1280 by 800 page, as in the book design. The head, the foot, the grounds, the steps of our own voice, the fit and the Thai line rules are the book's; the mock's second style block is its stylesheet as built, cut to the rules these pages use, and its third is what U2 adds.

<!-- prettier-ignore -->
| Page | Ground | What stands where | Sizes and their steps | With less, or nothing |
| --- | --- | --- | --- | --- |
| 9 `vision` | `open-2` | Symbol [-150 326, 640 high], never turned. A logo that is the name alone: the whole name [51 500 480]. Label at 102, the vision [51 138 1040 312]. The mission hung by its lower edge at 690, x 768, 461 wide, its label over it | Vision 84 to 34, mission 32 to 21. Labels 18: grey at the top, the light ink and 600 over the glow | One of the two missing: the other takes the large place under its own label, and the small place asks at 27, then "ยังไม่มีข้อมูล ตอบได้ที่: ถ้อยคำของแบรนด์". It carries the label of the logo |
| 10 `values` | fields, by how many | Two halves, three columns, or four quarters. In each a title, its line 12 under it, and the numeral. The page's name and "สิ่งที่แบรนด์นี้ไม่ยอมแลก" stand once, at 96 in the first field | One pair of sizes for the whole page, see below. Our line 16 | Under two: the part has no draft, and the page asks |
| 12 `voice` | `ink` | Title at 98, under it at 156 the line that these are examples and none was ever sent. Four sentences on flat square blocks in the value for dark, 330 by 176, in two columns from 210, the second column 56 lower; over each its number and moment. From x 769, 460 wide, under lines: each word, how it sounds, and with a cross what is not like it; last, the feeling the brand should never give | Sentences 30 to 18, all one size. A word, how it sounds and what is not like it: 33 21 18, 30 20 18, 27 18 17, 24 17 16: the first at which the column ends by 704 | Three or two sentences close up and keep the order. No personality: no words, the blocks are 577 wide and the sentences 46 to 24 |
| 13 `messages` | the main colour, flat | Title at 98, our line at 160. The messages [589 102 640 602]: rows of one height under lines, a number and the message. The core idea in a dark block [0 432 540 368] that runs off the page | Messages by their number, all one size: two 84 to 36, three 64 to 26, four 48 to 26, five 40 to 22. Core idea 60 to 25. Our line 27 at 500 | Core idea skipped: no block |

**Page 10, a title with its line.** Two texts share one room, so they step down together: the first pair at which every value of the page fits.

<!-- prettier-ignore -->
| Values | Field | Room | Pairs, title and line | Numeral |
| --- | --- | --- | --- | --- |
| 2 | 640 by 800 | 538 by 236 | 72/30, 66/30, 60/27, 54/27, 48/24, 44/24, 40/22, 36/22, 32/21, 28/20, 26/18 | 350, at the start of the foot |
| 3 | 427 by 800 | 340 by 270 | 52/25, 48/24, 44/24, 40/22, 36/21, 32/19, 28/18 | 280, the same place |
| 4 | 640 by 400 | 392 by 226 | 44/24, 40/22, 36/21, 32/19, 28/18, 26/17 | 243, at the end, as in the prototype |

- Text starts 51 after the page's edge and 44 after another field's (36 in three columns). It starts at 148, in the lower quarters at 46.
- A numeral is Inter 600 with its own widths, moved 0.055 em to the start, so its ink stands on the text edge.

**The boxes for `bookSetIn`.** Texts that stand side by side take the smallest size any of them needs, on a phone too.

<!-- prettier-ignore -->
| Text | Steps | Room in units | On a phone, in pixels |
| --- | --- | --- | --- |
| vision, or a mission alone | 84 76 70 64 58 52 46 42 38 34 | 1040 by 312 | 288 by 240 |
| mission | 32 30 27 24 22 21 | 461 by 208 | always 22, so it stays the quieter of the two |
| sentence of page 12 | 30 27 25 23 21 19 18; with no words beside them 46 42 38 34 30 27 24 | 288 by 132; 505 by 130 | 250 by 116 |
| message, two | 84 76 68 60 54 48 42 36 | 620 by 232 | 288 by 200 |
| message, three | 64 58 52 48 44 40 36 32 29 26 | 620 by 136 | 288 by 160 |
| message, four | 48 44 40 36 32 29 26 | 620 by 92 | 288 by 140 |
| message, five | 40 36 32 29 26 24 22 | 620 by 70 | 288 by 120 |
| core idea on page 13 | 60 54 48 44 40 36 32 28 25 | 440 by 170 | 288 by 160 |
| title of a value on a phone | 44 38 34 30 27 24, its line 18 | the pairs above | 288 by 150 |

On a phone the room of the vision is low on purpose: at 30 px "โดยไม่ต้องต่อคิว" stands on one line, at 44 it broke inside "ต่อคิว".

The column of page 12 counts, for each word, 28 of room, the word at 1.42 and its two texts at 1.6 with 4 between, the second 26 narrower for its cross, and 90 for the feeling: the first sizes at which that stays within 602. At the last, two rows for each text and an ellipsis.

**The grounds of pages 10 and 13.** They follow the book's rule for fields that touch: under 2 to 1 they change, under 1.5 to 1 a line parts them.

<!-- prettier-ignore -->
| Values | Grounds in order | When the colour is under 2 to 1 from the dark ground (navy) |
| --- | --- | --- |
| 2 | main colour, dark | main colour, its value for dark |
| 3 | main colour, dark, background | main colour, its value for dark, background |
| 4 | dark, main colour, value for dark, background | the order whose nearest touching pair is furthest apart: dark, value for dark, background, main colour. Two grounds that are alike then meet only at a corner |

The block of page 13 is dark, and for navy the value for dark. A numeral takes the ink of its field, on dark the value for dark, on the background the colour where it reads at 4.5.

**States.** The table of the book design's section 5 holds as it is; a page's state is that of its part (`parts[].is`), never of the node.

<!-- prettier-ignore -->
| The part | Row 1 of the foot | Row 2 | On the page |
| --- | --- | --- | --- |
| a draft | **AI ร่าง** รอคุณตัดสินใจ: จุดยืน แนวคิดหลัก และถ้อยคำของแบรนด์, the gates still open and then the node. On pages 10 and 13 the foot stands on one field, so it names the first alone | name, ฉบับร่าง | as settled, but our line on 10 and 13 says "AI ร่างไว้ รอคุณตรวจ": a stand-in never stands under a line that says how to use it |
| out of date | **ดูอีกครั้ง** สิ่งที่หน้านี้อิงอยู่เปลี่ยนไปแล้ว | name, ฉบับร่าง | as settled |
| the person's | "AI ร่าง คุณเป็นคนเลือก" or "คุณเขียนเอง", in grey | name | as designed |
| none | **ยังไม่มี** ตอบได้ที่: ถ้อยคำของแบรนด์ | name, ฉบับร่าง | the background, the page's name small, its question large; left out of print |

- Page 12 also shows the personality, and page 13 the core idea, so they rest on those nodes too: a drafted core idea marks page 13.
- The button under a page, "ไปที่ถ้อยคำของแบรนด์", opens the step **at that part**, not at its top. As a link: `?step=verbal-voice`. The board's closed list of ids gains the four.
- **`thai-keep-1` becomes `thai-keep-2`,** for every page of the book. Three faults showed in these drafts:
  - **A word can be cut in two.** The size is chosen by single words, while a small word holds the start of the one after it, so a held piece can be wider than its line and `overflow-wrap: anywhere` cuts it: "อยากแขวน" stood as "อยากแข" and "วน", and the accepted code alone sets "ของคนทำ" over "งาน" on a phone. A small word has to hold the whole next word of the dictionary, and a size fits only when the widest such piece fits its line.
  - "ของอุ่น ๆ" put **ๆ at the start of a line.** The space before it holds.
  - Six more words open what follows and end no line: น้ำ, ต้อง, อยาก, จน, ต่อ, เข้า; so do words that close on one of the old ones ("ทำให้", "ตั้งแต่"). And seven stay whole, though a dictionary cuts them: ตัวเอง, อุปการคุณ, อาบน้ำ, แม่น้ำ, ห้องน้ำ, ริมน้ำ, ถูกต้อง.
- The mock has it. On the sheets of the nine Thai brands it changed where eight texts break, and one page's messages from 68 to 60.

**On a phone,** one column as in the book: page 9 puts the mission under the vision and the symbol behind the foot. Page 10 stacks its fields, each with its numeral at 132, and two that touch there under 1.5 to 1 take the line too (the pale blue has it). Page 12 stacks the four blocks, as high as their words, then the words. Page 13 puts the block between its title and the messages. **On paper** the same page, one sheet each, the ones that ask left out.

## 5. Short and long, few and many

"AI" is what the checks let through (tech notes, section 2), "the person" what a person may write. Nothing on a page is cut with an AI's longest words, in Thai or in English, at any count. What a person writes past that ends with an ellipsis where the table says so, and the foot adds "อ่านส่วนที่เหลือได้บนกระดาน"; the step never cuts, and a phone cuts nothing.

<!-- prettier-ignore -->
| | Shortest, three letters (a word of the voice, two) | AI's longest | The person's longest |
| --- | --- | --- | --- |
| Card | one line in each part, 431 high in Thai, 440 in English | vision and mission three lines each, a title and a message one, with an ellipsis: 652 and 661, out of date 698 | the same: no text makes the card higher |
| Step | one line each | whole | whole, 300 letters are nine lines |
| Page 9 | 84 and 32 | 140 and 180 letters: 52 and 24 in Thai, 58 and 27 in English | 300 and 300: 34 and 21, the mission cut in Thai |
| Page 10 | 72 with 30 | 40 and 110: 40/22 for two, 32/19 for three, 36/21 for four | 60 and 160: 28/20, 28/18, 26/17, whole |
| Page 12 | sentences at 46, no words beside them | 100, and 90 for each line of a word: 18 and 24/17/16 in Thai, 23 in English | 160: the sentences at 18, cut in Thai; both lines of a word held to two rows |
| Page 13 | 84 | 70: 48 for two, 40 for three, 32 for four (29 in English) | 100: 36, 29, 24 for five, whole; a core idea of 300 is cut |

**How many.** Two, three or four values are two halves, three columns or four quarters. Two to five messages share one height, so two stand like signs, at up to 84, and five like a list, at up to 40. In the recorded run every brand has two or three of each, so two is the page most people will get, and it is the boldest.

**A part with no draft** (3 of 72 in the run): the card says "ยังไม่มีร่าง" under its label, the step opens its fields, its page asks and stays out of print. The other three do not change. In the mock th-06 has no values and no messages, en-05 no values; en-03 and th-i2 have none either, because the values the marks call a claim are left out.

## 6. Every word

New strings, in both catalogs under `business.`. A `~` is a place set by hand where a Thai line of ours may break, as in the book, and it is never shown. The spec gives two of them, the node's name and the line of row 6. No text holds a middle dot or a long dash.

**The node and the path**

<!-- prettier-ignore -->
| Key | Thai | English | Where |
| --- | --- | --- | --- |
| `node.verbal` | ถ้อยคำของแบรนด์ | Brand words | the node, the step, the book's foot |
| `next.checkWords` | ตรวจถ้อยคำที่ร่างไว้ | Check the drafted words | the action of the next step |
| `panel.draftFirst` | ให้ AI ร่าง ราว {amount} | Let AI draft, about {amount} | the slot, with nothing drafted |

**`business.verbal.*`**, the card, the step and the word labels of the pages

<!-- prettier-ignore -->
| Key | Thai | English | Where |
| --- | --- | --- | --- |
| `vision` | วิสัยทัศน์ | Vision | card, step, page 9 |
| `mission` | พันธกิจ | Mission | card, step, page 9 |
| `sampleOf` | น้ำเสียง ประโยคตัวอย่าง | Voice, a sample sentence | card |
| `noDraft` | ยังไม่มีร่าง | No draft yet | card, a part's mark |
| `more` | และอีก {n} ข้อ | and {n} more | card, five messages |
| `checked` | ตรวจแล้ว {n} จาก {total} ส่วน | {n} of {total} parts checked | card, slot |
| `asks` | แบรนด์ของคุณ~อยากบอกอะไร และพูดแบบไหน | What should your brand say, and how should it sound? | card, with nothing drafted |
| `failed` | ร่างให้ไม่ได้ในตอนนี้ เขียนเองได้เลย | We could not draft this now. You can write it yourself. | card, slot; row 6 of the spec |
| `use` | ใช้ส่วนนี้ | Use this part | a drafted part |
| `edit` | แก้ไขส่วนนี้ | Edit this part | a part |
| `keep` | ยังใช้ได้ | Still right | the person's part, out of date |
| `save` | บันทึกส่วนนี้ | Save this part | the fields |
| `required` | ยังว่างอยู่ เขียนก่อนบันทึก | Still empty. Write it before you save. | an empty field |
| `hide` | ซ่อนที่ AI ร่างไว้ | Hide the AI draft | under a settled part |
| `aiDraft` | ที่ AI ร่างไว้ | The AI draft | over the words that opens |
| `newDraft` | ร่างใหม่จาก AI | The new AI draft | over a new draft |
| `newDraftLine` | มีร่างใหม่ให้ดูแล้ว ที่คุณเลือกไว้ยังอยู่ | There is a new draft to look at. What you chose stays. | slot |
| `couldNot` | คำตอบที่มี~ยังไม่พอให้ AI ร่างส่วนนี้ เขียนเองได้เลย | Your answers do not hold enough for AI to draft this part. You can write it yourself. | a part the draft lacks |
| `notTold` | คำตอบของคุณ~ยังไม่ได้บอกเรื่องนี้ เพิ่มเองได้ | Your answers do not tell of this yet. You can add it. | vision or mission missing |
| `samples` | ประโยคตัวอย่างให้เห็นน้ำเสียง ยังไม่เคยส่งให้ใคร | Sample sentences that show the voice. None was ever sent. | step, page 12; row 8 of the spec |
| `hello` | ทักทาย | Saying hello | step, page 12 |
| `offer` | บอกว่าเรามีอะไร | Saying what we offer | step, page 12 |
| `doubt` | ลูกค้ายังลังเล | The customer is not sure yet | step, page 12 |
| `mistake` | เราทำพลาด | We got something wrong | step, page 12 |
| `sounds` | ฟังดูเป็นอย่างไร | How it sounds | the fields |
| `avoid` | ไม่ใช่แบบนี้ | Not like this | step, page 12 |
| `valueN` | ค่านิยมข้อที่ {n} | Value {n} | the fields |
| `messageN` | สารหลักข้อที่ {n} | Message {n} | the fields |
| `valueLine` | สิ่งที่ทำหรือไม่ทำเพื่อค่านิยมนี้ | What you do or leave undone for it | the fields |
| `addValue` | เพิ่มค่านิยม | Add a value | the fields |
| `addMessage` | เพิ่มสารหลัก | Add a message | the fields |
| `countValues` | ใส่ได้ 2 ถึง 4 ข้อ | 2 to 4 of them | the fields |
| `countMessages` | ใส่ได้ 2 ถึง 5 ข้อ | 2 to 5 of them | the fields |
| `up` | เลื่อน{name} ขึ้น | Move {name} up | an arrow's name |
| `drop` | ลบ{name} | Remove {name} | a bin's name |

**`business.book.*`**, the pages. The step takes the names of its parts and its questions from here, so one thing has one name

<!-- prettier-ignore -->
| Key | Thai | English | Where |
| --- | --- | --- | --- |
| `page.vision` | วิสัยทัศน์และพันธกิจ | Vision and mission | page 9, contents, the step's part |
| `page.values` | ค่านิยม | Values | page 10, contents, the step's part |
| `page.voice` | น้ำเสียงและท่าที | Voice and tone | page 12, contents, the step's part |
| `page.messages` | สารหลัก | Key messages | page 13, contents, the step's part |
| `ask.vision` | ถ้าธุรกิจนี้~ไปได้ไกลอย่างที่หวัง ชีวิตลูกค้า~จะดีขึ้นอย่างไร | If this business gets as far as you hope, how will life be better for your customers? | page 9 empty, the step |
| `ask.mission` | ธุรกิจนี้ทำอะไร และทำให้ใคร | What does this business do, and for whom? | page 9 with a vision alone |
| `ask.values` | เรื่องไหนที่คุณไม่ยอมเปลี่ยน ถึงจะขายได้น้อยลง | What would you not change, even if it meant selling less? | page 10 empty, the step |
| `ask.voice` | เวลาคุยกับลูกค้า แบรนด์ของคุณ~พูดแบบไหน | When your brand talks to customers, how does it sound? | page 12 empty, the step |
| `ask.messages` | ถ้าลูกค้าเล่าเรื่องคุณต่อได้~แค่สองสามเรื่อง อยากให้เล่า~เรื่องอะไร | If a customer could pass on only two or three things about you, what should they be? | page 13 empty, the step |
| `values.lead` | สิ่งที่แบรนด์นี้ไม่ยอมแลก | What this brand will not trade away | page 10 |
| `messages.lead` | เรื่องที่อยากให้ลูกค้า~ได้ยินซ้ำ ๆ | What customers should hear again and again | page 13 |
| `drafted` | AI ร่างไว้~ รอคุณตรวจ | Drafted by AI, for you to check | pages 10 and 13, a draft |

**Strings of today, used as they are:** `draft.by`, `.chosen`, `.edited`, `.see`, `.drafting`; `positioning.by.own`, `.restsOn`, `.writeOwn`, `.cancel`, `.saving`; `mark.before`, `.check`, `.changed`, `.notDrafted`, `.waits`, `.waitsFull`, `.look`, `.draftAgain`, `.tryAgain`, and `.open`, `.openAnswer` of ORV-380; `next.rail.done`, `.drafted`; `next.inView`; `state.empty`, `.waiting`; `panel.sourceChanged`, `.keeps`, `.draftChanged`, `.draftAgain`, `.stepOf`, `.back`, `.unsavedCard`; `field.*` under a quote; `intake.tooLong`; `run.*`; in the app `errors.failed` ("ทำไม่สำเร็จ ลองอีกครั้ง") for a save that fails.

## 7. The component benchmark: `NodeParts`, and one slot of `Panel`

Read on 2026-12-25 for the frame design. Untitled UI: [typography](https://www.untitledui.com/react/docs/typography), [activity feeds](https://www.untitledui.com/react/components/activity-feeds). shadcn/ui: [typography](https://ui.shadcn.com/docs/components/typography), [item](https://ui.shadcn.com/docs/components/item). Neither has it; the rows name what is nearest.

<!-- prettier-ignore -->
| Item | Detail |
| --- | --- |
| Untitled UI | Lists in `prose`, their numbers and bullets in the tertiary ink; a list has no name and no limit. `FeedItem` in sm and md, with labels as badges |
| shadcn/ui | A list: `my-6 ml-6 list-disc`, one size. `Item`: title, description, media and actions, in an `ItemGroup` |
| Ours | `NodeQuotes` is for the person's own answers and its bar says so. `RowList` is for records one can press |
| Add | parts with a name each; four looks (one lead sentence, lines, one text, numbers); a limit with a sign for each look; a mark on a part while the parts do not stand alike; a part with nothing yet; loading |
| Do not copy | bullets and indents: 270 px have no room for them. A badge in each part: the header has the one pill. A bar at the start: it means "your own words", and these are drafts |

The prototype calls this body a list. It is not named `NodeList`, because the browser has a type of that name.

**`Panel` gains one slot, `end`,** the name `Row` uses for it: a mark or a badge at the end of the head, centred on it. `meta` stays what it is, a count after the title on its baseline. Untitled UI puts a badge beside the heading of a [card header](https://www.untitledui.com/react/components/card-headers) and its menu at the end; shadcn/ui has `CardAction` at the end of [`CardHeader`](https://ui.shadcn.com/docs/components/card). Not taken: a menu or a button there, since each part has its buttons under its words.

## 8. Tokens and contrast

No semantic token, profile, recipe of today or colour of the book changes. New component names, each on a semantic one: `node-parts.label` and `.number` (`text.secondary`), `.mark-waiting` (`text.primary`), `.mark-done` (`feedback.success.fg`), `.mark-changed` (`node.fg-stale`). Lowest value over the four sets in both modes, by the package's own pair script:

<!-- prettier-ignore -->
| Text, floor 4.5 | Lowest | Shape, floor 3 | Lowest |
| --- | --- | --- | --- |
| words in the tray | 14.0 | mark of a part that waits | 14.0 |
| label, number, "ยังไม่มีร่าง" in the tray | 5.1 | mark of a settled part | 5.7 |
| words and notes in a part of the step | 13.5, 4.6 | mark of a part out of date | 4.9 |
| the line of a failed save | 5.5 | | |

The pages take every colour from `BookTheme`. Text on them, measured on the pixels: see section 10.

## 9. The builder's tasks

After ORV-363, 364, 374, 380, 387 and 361 are in, as the tech notes say. Files are named as they stand on those branches on 2026-12-25; where a branch moves one, its new home counts.

### U1. The node, its step and the run (rows 1 to 6, 8)

<!-- prettier-ignore -->
| Part | Files | Tests |
| --- | --- | --- |
| The view | `E/view.ts` (the arm `verbal` of the tech notes, section 7: `parts` with `is`, `by`, `label`, `words`, `drafted`, and a quote's `labelKey`), `E/standing.ts`, `E/foundation-marks.ts`, `E/run.ts` (step `verbal`), `E/chat-board.ts` (leaves `verbal` out) | `view.test.ts`, `standing.test.ts`, `foundation-marks.test.ts`, `run.test.ts`, `linked-texts.test.ts`, `chat-board.test.ts` |
| The body | `components/node-parts/NodeParts.tsx`, its story, `catalog/application/node-parts.yaml`, a line in `coverage.md`, `components/index.ts`; `tokens/source/component.json` and the generated file, `recipes/recipes.css`, `recipes/pairs.ts` | story in Thai and English: default, each look at its limit, marks, a part with nothing, loading, "Recipes and modes"; `recipes.test.ts`; the longest state no taller than its room |
| The panel's mark | `components/panel/Panel.tsx` (slot `end`), its story, its catalog entry, `recipes/recipes.css` | story: a long Thai title with a mark, the head as high with it as without |
| Phrases | `components/node-parts/PhraseText.tsx`, read by the body and by `VerbalView`: a Thai phrase of so many letters stays on one line, or, with no number, is a box of its own; every other text as it is | unit: one under, one over the bound, Latin text, a text with no space, a line break in it |
| The card | `X/business-graph.ts` (stage 02, `md`, the room, two links), `X/board-card.tsx` or where the bodies of ORV-380 stand (section 2.1), `X/node-mark.tsx` (states and words of 2.3, `madeBy` for parts that do not agree) | `business-graph.test.ts` (14 nodes, places from the rule), `node-mark.test.ts`: every line of 2.3, `business-board.stories.tsx` |
| The step | `X/verbal-view.tsx` (new, section 3), `X/foundation-view.tsx`, `X/foundation-parts.tsx` (`RestsOn`, out of `core-idea-view.tsx` and `business-node-view.tsx`, which both read it from there), `X/business-text.ts` | `verbal.stories.tsx` (new), with a play for each of the seven lines under this table; `node-views.test.ts` |
| The path | `X/next-step.ts`: sixth of ten, `next.checkWords`, never `stopped` on this node | `next-step.test.ts`: a draft, half agreed, nothing drafted, all settled |
| The run and the app | `apps/web/server/run-step.ts`, `apps/web/app/business/data.ts`, `ProjectBoard.tsx`: the door, `onEnter` for the four, `?step=verbal-voice` and its three sisters | `run-step.test.ts`, `run-actions.test.ts`, `data.test.ts`, `ProjectBoard.test.tsx` |
| Words | `i18n/messages/th.ts`, `en.ts`: section 6 | `business-strings.test.ts`, `business-text.test.ts`, `knowledge-node-map.test.ts` |

The seven plays of `verbal.stories.tsx`:

1. Agree to one part: one entry with that part's words and the draft's id, the other three as they were, focus on its name, the part where it stood on the screen, and a second press at once sends nothing.
2. Edit a value: only the four fields of that part, the others show no button; saved, "คุณเป็นคนแก้ไข"; the quotes of the value left alone stay.
3. Move a message up, take one out, add one: two is the least and five the most.
4. Out of date: the words stay, the slot says why, the price stands on the button; then the new draft beside the old words, picked by its own button; a part nobody agreed to takes the new words at once.
5. The call failed: the line of row 6, and a part written by hand still saves.
6. The line that the sentences were never sent, in Thai and English, in the words and in the fields.
7. A draft that lacks two parts: their fields are open, and the other two can be agreed to.

### U2. The four pages (rows 4, 5, 8, 9)

<!-- prettier-ignore -->
| Part | Files | Tests |
| --- | --- | --- |
| The record | `E/book-pages.ts`: four ids, four arms of `BookSheetValue`, four records (9 and 10 after `audience`, 12 and 13 after `personality`), their corners, `BOOK_PAGE_SHAPES.vision`, `BOOK_PAGE_FOOT.values`; a page rests on a part, so `BookPageNode`, `bookValuesOf`, `bookHeldOf` and `bookByOf` learn the four entry nodes; the sources name them | `book-pages.test.ts`: each page with its part none, a draft, changed and the person's, whatever the others hold; the page of the part that was saved follows and the other three do not; ink and grounds for five colours |
| The fit | `E/book-fit.ts`: the boxes of section 4, `bookPairOf` (a title with its line), `bookTonesOf` (the column of page 12), `thai-keep-2` in place of `thai-keep-1`, if ORV-361 has not taken it in | `book-fit.test.ts`: the pair steps at two, three and four values; nothing of an AI's longest words is cut; in every Thai text of the 18 brands no piece starts or ends inside a word of the dictionary; "อยากแขวน", "น้ำผึ้ง", "ของตัวเอง" and "อุ่น ๆ" unbroken; a line may end on "อาบน้ำ"; no piece is wider than its line |
| The grounds | `E/book-paint.ts`: `bookHoldsOf(theme, n)`, the grounds of page 10 with their lines on a sheet and stacked on a phone, and the block of page 13 | `book-paint.test.ts`: the four brands and a grid of colours |
| The pages | `X/brand-book-brand.tsx`: `Vision`, `Values`, `Voice`, `Messages`; `X/brand-book-page.tsx` (the switch), `X/brand-book-text.ts` (questions by part, the button's part), `recipes/book.css` (the mock's third style block), the string files | `brand-book.stories.tsx` and `brand-book-stress.stories.tsx`: a group of these four for each brand, language and form, in every state, with the longest words, four values and five messages, through `expectPagesRead`; `FIELDS` of the audit gains `.hold`, `.moment > .f` and `.origin` |
| Fixtures | `X/brand-book-fixtures.ts`: the words of th-01, th-03, en-01 and en-02 as the mock has them, with the run and the case named beside them (the engine exports no recorded run) | `brand-book-text.test.ts` |
| Paper | none | `apps/web/e2e/brand-book.print.spec.ts`: four more sheets with all four parts, none without |

Class names `values`, `value` and `sample` are taken in `book.css` by pages 30 and 32: these pages use `holds`, `hold`, `moments`, `moment`, `tones`, `origin` and `messages`.

## 10. The mock, its pictures and what was checked

<!-- prettier-ignore -->
| In `mock/` | What it is |
| --- | --- |
| `node-and-step.html` | The card and its step beside each other, in our own tokens and recipes. Brand, moment, language and theme are chosen at the top; the buttons act: a part is agreed to, edited, saved, drafted again. `?part=voice` opens the step at one part |
| `pages.html` | The four pages. Brand, look, language and state are chosen at the top. In a window under 768 it is the phone form, and it prints |
| `pages-two-brands.jpg` | The four pages for two brands: soft green in Thai, vivid orange in English |
| `pages-other-looks.jpg`, `pages-states.jpg`, `pages-lengths.jpg`, `pages-phone.jpg` | A name alone and a navy; the states of section 4; two to four values and two to five messages, the shortest and the longest; 360 wide |
| `node-beside-prototype.jpg`, `node-states.jpg`, `node-lengths.jpg` | The card on the real frame of ORV-380, drawn by `NodeParts` in React |
| `screens.jpg`, `step-parts.jpg`, `step-fields.jpg` | The card with its step at 1280 by 800 and 360 by 760; the step whole in six moments; its fields |

**What is real and what is made up.**

- The words are drafts of the second recorded run of `verbal-draft`, letter for letter, read by the job's own reader. An item the marks call a claim is left out; so en-03 and th-i2 show no values.
- The brands are the 18 made-up ones of the evaluation set, each with its own name, personality and core idea. Their colours, greys and logos are the four looks of the Brand Book's mock (th-01 with the soft green, en-02 with the orange, th-03 with the pale blue, en-01 with the navy). That pairing is the mock's alone.
- The eight choices per language under the brands ("four values and five messages", "the shortest words", "AI's longest", "the person's longest") are put together from pieces of those drafts, because no draft has four values, more than three messages or a text at its bound. They read as filler and are for measuring.
- In "A new draft beside the old words" the old words are the first recorded run's for the same brand.
- US$0.02 is the estimate of the tech notes, section 8. No AI was called for this design.

**Checked by script on the two files as they stand here,** in Chromium, on the pixels:

- **The pages,** 230 books, 920 pages: the four looks in both languages, settled, drafted, out of date and empty, with the logo cut and not cut; all 18 brands; the 16 filler cases; five more colours (red, pale yellow, violet, black, blue); a name of 58 letters. Each as a sheet and in a window of 328. **No finding.** Lowest ratio 4.63, white on the soft green. Smallest type 14 on a sheet; on a phone 13, the label under a logo, as the book design has it. No text over another or past its field, no letter-spacing on Thai, no Thai word cut in two, no line that ends on a small word or starts with ๆ. Only the person's longest are cut, and their foot says so.
- **On paper:** th-01 and en-02 print four sheets of 1280 by 800, th-06 two, without the pages that ask.
- **The card and the step,** 284 views: every moment in both languages, dark and light, at 1280 and 360; every brand and filler case; each part as fields, a save on its way, two parts agreed to. **No finding.** Lowest ratio 4.94, "ต้องดูใหม่" in light. The panel's sizes are those of today, 13 and up.
- **By pressing the buttons,** 32 claims, all as designed: one part is agreed to and the other three stay as they were, it stands where it stood, a second press at once saves nothing, two is the least and four and five the most, an empty or too long text is not saved, a new draft leaves the person's words, a part written by hand saves after a failed call, exactly one main button.
- **By eye:** every picture of the folder, and the card beside the approved prototype.
- **Not checked:** Safari, Firefox, a screen reader, a real phone, a printed sheet. The step is drawn by templates on the markup our components print, not by the app.

## 11. Visual QA

At 1280 by 800 and 1920 by 1080, 1024, 1023 and 360 wide, Thai and English, dark and light.

- [ ] The node in every moment of 2.3 beside Positioning and Core idea: one header, one tray, one foot. No line of the vision ends on "โดย" or "ที่".
- [ ] Half agreed: a check and a pencil, told apart by their shape in a grey picture too. All agreed: no mark on a part.
- [ ] Zoom 0.66 and 0.64: the name moves over the card; from far the four parts still read as four blocks.
- [ ] The step at 400 and 640 px: name and mark of a part on one line; buttons under the words; exactly one `primary`.
- [ ] "ใช้ส่วนนี้" pressed twice in half a second: one part saved, the view did not move, focus on its name.
- [ ] Tab through the step: the two buttons of a part, then the next part's, each named with its part. In the fields from top to bottom, the arrow before the bin.
- [ ] Page 10 with two, three and four values in soft green, orange, pale blue and navy: no two fields that melt into one, the numerals on the text edge.
- [ ] Pages 9 and 13 beside pages 4 and 7 of the same book: the same head, foot, start edge and weight.
- [ ] Page 12: the line that nothing was ever sent reads before the first sentence, on a sheet, a phone and paper.
- [ ] A drafted book: no page tells the reader to use a word nobody agreed to.
- [ ] A brand with a mission alone: page 9 is a finished page with one small question.
- [ ] The four pages printed once in colour on A4.

## 12. Decisions for the main session

**Settled on 2026-12-25 as recommended, under the owner's delegation (ORV-360 comment 11541).** D6 goes into ORV-361's next task, so the rule is mended for all 51 pages before the book goes out; U2 here only checks that it is there. D7 comes with U2, in this card's pull request.

- **D1. Page 9 with one of the two.** The one that is there takes the large place (section 1). The tech notes say "its place asks". Recommended: as drawn. Six of 18 brands would otherwise open on a question in the largest type.
- **D2. Page 13 does not show the core idea large at the top,** where the prototype has its tagline, but in the dark block. It follows rule 4 of the book design. If the owner misses the tagline there, the two can change places without another size.
- **D3. Three values stand in three columns.** The page map has one over two.
- **D4. The node stands on the path as step 6 of 10 and never holds it up.** The tech notes count ten nodes for the run and say nothing about the path. Recommended: as in 2.4, so a brand whose words were never drafted can still finish.
- **D5. The step's address names a part** (`?step=verbal-voice`), four more ids on the board's closed list. Without it page 12's button lands three screens above what it is about.
- **D6. A fault in the accepted book: `thai-keep-1` can cut a word in two** ("อยากแข" and "วน"), and ๆ can start a line. Section 4 has the rule that mends both, `thai-keep-2`, with six more small words. It reaches all 51 pages, so the pictures and stories of ORV-361 run again. Recommended: mend it before ORV-361 goes out, or first in U2.
- **D7. The catalog gains `NodeParts`, and `Panel` the slot `end`,** both public (lane L). The first is the fourth of the later bodies ORV-380 left to their own cards.
