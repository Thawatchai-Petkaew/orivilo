---
issue: ORV-361
spec: docs/specs/ORV-361/spec.md v1
version: 1.0
date: 2026-12-24
author: designer
---

# ORV-361 design: a Brand Book of 12 pages, made by rules

## 1. The decision in short

**Every page is one sheet in two parts.** A narrow white column at the start is the book's own voice: chapter, page number, title, a line of help, who made this, and what still waits for the person. The wide field beside it is the brand: its colour, its words, its logo, its letters, as large as they go, running off the paper. The column never changes its place, so the pages read as one guidelines book. Only the field changes, and it holds nothing but the brand.

The intent behind it: the person has no design background, and will hand this book to a printer, a page admin or a relative. So it is large, has few words, gives a number to point at, and never makes a draft look decided.

Four rules carry the rest:

1. **A chapter opens on its best page, not on a divider.** The card on the board then shows something true about this brand: its idea, its logo, its colours, its letters.
2. **Only large type stands on the customer's colour.** All small type stands on white, on the brand's background or on the dark ground. So every page reads with any colour, and no colour is changed to make it work (section 6).
3. **One page, drawn once.** The card, the viewer, the long page and the paper show the same page at another size. Only a phone gets another arrangement.
4. **Buttons stand beside a page, never on it.** What is on the page is what prints.

**The flow.** The run fills the last nodes, and the stage "Brand Book" fills with them. The person presses a chapter and reads page by page. A page that waits for them has a button to its node; what they change there shows in the book at once. They take the logo picture from page 2.1, and print the book or save it as a PDF from any page. The address of today's guidebook shows the same pages one under the other.

**What comes from the 12 pages** of `docs/specs/ORV-274/design.md` section 05: twelve pages, whole surfaces in the brand's colour, the logo large, numbered parts, a viewer with a pager. What went: the contents page and the three openers (four pages that say nothing about this brand), voice, and the three pages of the brand in use, which wait for ORV-371. What changed: the sheet is A4 and not 1280 by 800, and in the viewer the page is real text that can be read aloud and copied, not a picture.

## 2. The pages

Chapters: 01 Brand (pages 2 to 5), 02 Logo (6, 7), 03 Colour (8, 9), 04 Type (10, 11). The cover and the last page stand outside them.

<!-- prettier-ignore -->
| Page | Code | Name | Field | What it shows | From |
| --- | --- | --- | --- | --- | --- |
| 1 |  | Cover | The colour, over the whole width | The name, as large as it fits. Under it a white foot with "Brand Book" and the page's state | Name |
| 2 | 1.1 | Core idea | The colour | The idea. In the column, "the one thing to remember" | Core idea |
| 3 | 1.2 | The business | White, ruled | What they sell, large. Under it four answers: customers, their problem, what they choose instead, what only you give. In the column, the business type, and the website only when it was given | The person's own answers in the form, never a reading |
| 4 | 1.3 | Positioning | The brand's background | The statement. At the foot, the brand architecture in one line | Positioning, Brand architecture |
| 5 | 1.4 | Personality | White, ruled | The words, one on each line. Five scales with the chosen point as a square in the colour. In the column, how it should never feel | Brand personality |
| 6 | 2.1 | Logo | White | The picture as large as the field, with its label under it. In the column, the logo type in words | Logo mark, Logo type |
| 7 | 2.2 | On three grounds | White, the colour, dark | The same picture at one size on each ground, each with its label | Logo mark, Colour |
| 8 | 3.1 | Brand colours | The colour over the background and dark | A large sample, then for light and for dark: swatch and hex value of the main colour, of the text on it and of the background | Colour |
| 9 | 3.2 | What reads on what | White, five samples | Text on the colour, the colour on white, the colour on dark, text on the background, grey on the background. Each drawn, with its measured contrast and what it can carry | Colour, measured on the page's own values |
| 10 | 4.1 | Typefaces | The brand's background, ruled | Each family's name in its own letters, its role, and the sample line | Typography |
| 11 | 4.2 | Type at work | The brand's background | A headline, a subheading, reading text and small text, set in the brand's own words | Typography; the words of Core idea, Positioning and the form |
| 12 |  | Where this came from | White, ruled | The parts of the book in groups by who made them, each with its page. Rule ids and model ids stand here and nowhere else, but for the logo's label. Last, the line on trademarks and tests with people | Every node |

Where a page holds more than one thing to point at, each has a number: 1.2.1 to 1.2.5, 2.2.1 to 2.2.3, 3.1.1 to 3.1.6, 3.2.1 to 3.2.5, 4.1.1 to 4.1.3, 4.2.1 to 4.2.4. A person can then say "use 3.1.1" to a printer.

Notes on single pages:

- **1.4, the words.** Two to four words or short phrases stand one on each line, with the commas the person typed. A sentence stands as running text.
- **1.4, the scales** show the point as a picture between the two end words; the end the brand leans to is bold. A screen reader gets the words of `axis-words-1` in place of the picture.
- **3.1** also shows the colour's name and its one reason, under the line of help, when the board holds them (ORV-363).
- **4.1** has one row for each family. A brand that writes in one script has fewer rows and a sample in that script; one family alone stands at 232 units.
- Every text of the person is a text node: never markup and never a link, the website too.

**Where each row of the spec is answered:** 1 on 3.1; 2 on 4.1; 3 in sections 10 and 11; 4 in section 11; 5 on 1.2; 6 and 7 on page 12, with the labels of section 3; 8, 11 and 12 in section 3; 9 in section 9; 10 in section 10; 13 in section 11; 14 in sections 3 and 13.

## 3. A value that is missing, a draft, or out of date

A page rests on the nodes of the last column above, but 2.2 rests on the logo only. The colour and the typefaces a page is dressed in do not count: their own pages carry that mark, or every page would.

The state of each node is `standing` of ORV-368. The first line that fits wins:

<!-- prettier-ignore -->
| State | When | Mark at the top of the column | Lines at its foot | Button beside the page |
| --- | --- | --- | --- | --- |
| Not yet | the page's main value is not there | "ยังไม่มี" / "Not yet" | none | "ไปที่{node}" / "Open {node}" |
| Skipped | the person skipped it | "ข้ามไว้ก่อน" / "Skipped for now" | none | the same |
| Check again | one of its nodes is out of date (`changed`) | "ดูอีกครั้ง" / "Check again" | who made it, the out-of-date line, then the waiting line if there is one | the node that is out of date |
| Draft | one of its nodes is a draft, rests on a skipped step, or has a gate not agreed to yet | "ร่าง" / "Draft" | who made it, then "รอคุณตัดสินใจ:" / "Waits for your decision:" and the names, gates first | the first name in that line |
| Settled | the rest | none | who made it | none |

- The mark is a word in white on a solid dark label. It has no colour of its own, so it cannot be read as an alarm or as part of the brand.
- **Not yet:** the field takes the brand's background and holds the page's question in large type, and under it "ตอบได้ที่: {node}" / "Answer it at: {node}". No swatch, no picture, no download, no example. The second page of a chapter says "หน้านี้รอหน้า 2.1 ก่อน" / "This page waits for page 2.1".
- **No name:** the cover holds the question. **No colour at all:** the cover and 1.1 stand on the dark ground with white type, so the book is black and white until there is a colour. A palette held back by its checks counts as no colour.
- **Page 12** never has a mark or a button: it is the list of what is a draft and what is not.
- **Business:** a part with no answer reads "ยังไม่มีข้อมูล" / "Nothing given yet" in grey. The page itself never gets a mark; its button opens the node of the first empty part.
- **Architecture "yes":** the line at the foot of 1.3 is today's `business.architecture.notInVersion`.
- **The picture cannot be loaded:** today's line `business.logoMark.imageFailed` stands in its place, and there is no download button.
- **Loading:** a picture that has not arrived leaves white in its place. No text waits for it.

Who made it, in one short label on every page (`plain-label-1`): written by you; your own choice; drafted by AI, chosen by you; drafted by AI; worked out by rules, not by AI; from the name in your form.

## 4. The sheet

A sheet is 297 by 210 mm, drawn in units: 1188 by 840, so 4 units are 1 mm. One CSS value sets the unit, `calc(100cqw / 1188)`, and every measure is a number of units. The sheet is then right at any width with no script, on the server and on paper.

```
0    52                     380  420                                          1136 1188
+-----------------------------+------------------------------------------------------+
|     01 Brand        [Draft] |                                                      |  40
|                             |    the field: bleeds off the top,                    |
|     1.1                     |    the end and the foot                              | 116
|     Core idea               |                                                      | 250
|     one line of help        |                                                      |
|     a named extra           |                                                      |
|                             |                                                      |
|     who made it             |                                                      |
|     what it waits for       |                                                      |
|     ----------------------- |                                                      |
|     name                  2 |                                                      | 788
+-----------------------------+------------------------------------------------------+ 840
```

- **Grid:** 12 columns of 72 units, 20 between them, 52 at the sides. The column takes four of them. Text on a coloured field starts 52 in, at 472; text on a white field starts on the field's own line, 420. Both end at 1136. A background that is pure white is a white field.
- **Cover:** the colour is 728 high, the white foot 112.
- **Lines** are 1.5 units, in the brand's near-black. No radius, no shadow, no card.

<!-- prettier-ignore -->
| Step | Units | In print | Weight | Used for |
| --- | --- | --- | --- | --- |
| Small | 18, line height 1.7 | 12.8 pt | 400, 600 | labels, marks, lines at the foot, name and page number. Nothing is smaller |
| Reading | 22 and 26, line height 1.7 | 16, 18 | 400, 600 | the line of help, answers, makers |
| Lead | 30, line height 1.5 | 21 | 500 | "Brand Book", subheading, the closing line |
| Hex value | 34 | 24 | 600 | hex values, even digits |
| Title | 50, line height 1.1 Latin and 1.42 Thai | 35 | 600 | the page's title |
| Page code | 116 | 82 | 600 | 1.1, 2.1 and so on, in the colour when it reads |
| The brand | 28 to 264, on the colour 44 at least; line height 1.12 Latin and 1.42 Thai | 20 up | 600 | name, idea, statement, words, samples: sized by section 5 |

- Headings use the brand's heading faces, the rest its reading faces. 600 is the heaviest weight `fonts.css` declares.
- Thai needs its line heights. Measured in the browser: Anuphan's tallest marks (ปี๊) and lowest vowels (ฐุ) take 1.401 em together, so 1.42 clears them; Sarabun's take 1.582, and 1.7 is the rule of DESIGN.md section 4. Letter spacing is -0.02 em, on Latin only.
- Large type hangs out by 0.045 em (page codes 0.035), so the letters stand on the text edge and not their empty side space.

## 5. Long, short, Thai and Latin

All sizes are worked out once, on the server, with the page record. Nothing is measured in the browser, so nothing jumps.

- **`book-fit-1`, the size.** The largest step at which every word fits the line, every Thai phrase of 8 em or less fits one line, and all lines fit the height. Letter widths come from the repo's own font files. Steps: name 264, 236, 212, 190, 170, 152, 136, 120, 106, 94, 82, 72, 62, 54, 44 in 1084 by 480; idea 168 down to 44 in 664 by 640; statement 62 down to 34 in 664 by 560; what they sell 64 down to 28 in 690 by 260.
- **`phrase-first-1`, where Thai breaks.** In large type, each stretch between two spaces is a block of its own. A line breaks between phrases first, and inside one only when it is longer than the line; then the browser balances the lines.
- **`thai-keep-1`, what a Thai line never ends on.** ไม่ ที่ และ หรือ ของ ให้ ใน จาก กับ เพื่อ โดย คือ เป็น แต่ กว่า ทุก ใจ การ ความ นัก ใบ. The word and the first letter after it stand in one span that does not break. No character is added, so a copied text is the person's own text.
- **`name-keep-1`.** The brand's name, up to 24 letters, never breaks inside a text.
- **Fixed Thai strings** carry hand-set break places (section 12).
- **Too long for the sheet:** the text ends at a whole line with an ellipsis, and a line at the foot of the column says where to read the rest. Large text that is cut takes a line height of 1.5: at 1.42 a sliver of the hidden line showed. Most lines: idea 9, statement 10, personality sentence 7, what they sell 6, each of the four answers 3 lines at 26 units, 4 at 22 or 5 at 18, extras in the column 4, website 2, subheading 3. The phone form never cuts, and the name is never cut: the longest a project can have, 120 Thai characters, stands at 62 in five lines.

<!-- prettier-ignore -->
| Name | Size | Lines |
| --- | --- | --- |
| CLANG | 264 | 1 |
| ชาหมอกเช้า | 212 | 1 |
| คลินิกกายภาพบำบัดก้าวพอดี | 120 | 2 |
| ร้านก๋วยเตี๋ยวเรือโบราณสูตรคุณยายริมคลองบางกอกน้อยสาขาสอง | 106 | 3 |

## 6. The customer's colour, `book-paint-1`

The colour is used as it is. It is never lightened, darkened or mixed to make a page work.

<!-- prettier-ignore -->
| Use | Rule |
| --- | --- |
| **As a ground** | Type on it is white or near-black, the one that reads better: the "text on it" of the board. Only type of **44 units or more** (24 px or more on a phone) stands there |
| **As type or page code** on white or background | Only type of 44 units or more, and only when it reaches **3 to 1** on that ground. Else that type is near-black |
| **As the square on a scale** | Always, with a near-black line around it, so a pale colour is seen too |
| **As small type** | Never |
| **Next to another ground or a swatch** | A line of 1 unit in the brand's middle grey when the two are under **1.25 to 1** |
| **Small type** | On white, on the background or on dark, in the near-black and the grey of the brand. These come from the curated greys and reach 6.1 or more |

Why this holds for any colour: the better of white and near-black never falls under **4.25 to 1**, at a luminance of 0.197, where the common brand reds are. Large type needs 3. So no colour has to be refused, and no page needs a second layout. The one thing that changes from brand to brand is whether the page codes are in the colour or in near-black.

<!-- prettier-ignore -->
| Colour | Hex | White on it | Near-black on it | Used | On white | On the background | On dark | Page codes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Tea, soft green | `#5A7D61` | **4.62** | 3.91 | white | 4.62 | 4.17 | 3.78 | colour |
| Food stall, vivid orange | `#FF6A00` | 2.87 | **6.30** | near-black | 2.87 | 2.87 (white) | 6.30 | near-black |
| Clinic, pale blue | `#BFDDF0` | 1.41 | **12.78** | near-black | 1.41 | 1.29 | 12.51 | near-black |
| A mid red (test) | `#E53935` | 4.22 | **4.28** | near-black | 4.22 | 3.83 | 4.28 | colour |
| Navy (test) | `#1B2A4A` | **14.22** | 1.27 | white | 14.22 | 13.02 | 1.24 | colour |
| A near-white yellow (test) | `#FFF6CC` | 1.08 | **16.65** | near-black | 1.08 | 1.01 | 16.09 | near-black |

**On page 3.2** the ratio is shown with two decimals, cut and not rounded, as the board does. 4.5 or more: "ใช้กับตัวอักษรได้ทุกขนาด" / "Text of any size". 3 to 4.49: "ใช้กับตัวใหญ่และไอคอน ไม่ใช้กับตัวเล็ก" / "Large text and icons, not small text". Under 3: "ไม่ใช้กับตัวอักษร ใช้เป็นพื้นสีได้" / "Not for text, but fine as a ground". A sample that does not read is drawn all the same: seeing it is the point. That sample is hidden from a screen reader and is the only thing the contrast check of the stories may leave out, by its own selector.

**Light and dark:** when the board holds two values of the colour (a palette from the rules), 3.1 shows both and 3.2.3 uses the dark one. When it holds one hex (picked, given or carried), the same value stands on both sides. Everywhere else in the book the light value is used.

**With no greys decided** the book uses the middle set of today: near-black `#16151D`, grey `#5B5A66`, background `#F4F4F0`. With no typefaces decided it is set in the app's own three families, and 4.1 and 4.2 ask.

## 7. The logo picture, `book-logo-1`

The logo is a square picture with its own white ground. The book shows what the person really holds:

- It is never cut out, blended, recoloured, turned white or cropped. A white version of the logo does not exist yet, so the book does not draw one.
- **On white** it has no frame. The page and the picture are both white, so only the logo is seen.
- **On the colour and on dark** it stands on a white plate as wide as the picture, 300 units, with its label under it on the same plate. The line in the column says why.
- The picture is the same size on all three grounds, and the three stand on two shared lines.
- Under each picture: "ภาพร่างจาก AI" / "AI draft picture" and the model id, on the screen and on paper (`logo-export-1`). An id breaks after its slash only.

Not known: how pure the white of a real draft is. No recorded picture is in the repo. A ground of `#FAFAFA` or lighter cannot be seen on white; a darker one would show as a faint square on 2.1. ORV-364's run is the place to look.

## 8. Four places, and the phone

<!-- prettier-ignore -->
| Place | The page is | For a screen reader |
| --- | --- | --- |
| Board card | the sheet at 1188 px, scaled to the card | hidden and out of the Tab order; the card has the name |
| Viewer | the whole sheet, as large as the stage lets it. It stops shrinking at 660 px wide and scrolls instead | real text |
| Long page | sheets up to 1120 px wide, 32 px apart | real text |
| Paper and PDF | a sheet as wide as the paper |  |

At 660 px the smallest type is 10 px and the type on the colour is 24 px, which still counts as large.

**The phone form.** Where the stage or the column is under 720 px wide, a page becomes one column, at most 480 px wide: the book's column first, the field under it from edge to edge. 20 px at the sides. Sizes are px and do not scale: 14, 17, 18, 20, 24 for hex values, 32 for the title, 56 for the page code, 28 to 96 for the brand (24 at least on the colour). Light stands over dark on 3.1. There is no page number at the foot: the pager has it. No text is cut. With the browser zoomed to 200 per cent a desktop gets this form too, so the text can always be made larger.

In dark mode only the parts around the pages turn dark. A page is paper: it looks the same in both.

## 9. The board: the stage "Brand Book"

It is there as soon as one of the nine brand nodes holds something, and then with all five cards. Before that there is no stage.

<!-- prettier-ignore -->
| Card | Name | Place (board px) | Size | Shows | Opens at |
| --- | --- | --- | --- | --- | --- |
| `book` | Brand Book, 12 pages | 3400, -166 | 792 x 601 | page 1 | page 1 |
| `book-brand` | 01 แบรนด์ / 01 Brand, 4 pages | 4248, -166 | 320 x 267 | page 2 | page 2 |
| `book-logo` | 02 โลโก้ / 02 Logo, 2 pages | 4624, -166 | 320 x 267 | page 6 | page 6 |
| `book-colour` | 03 สี / 03 Colour, 2 pages | 4248, 170 | 320 x 267 | page 8 | page 8 |
| `book-type` | 04 ตัวอักษร / 04 Type, 2 pages | 4624, 170 | 320 x 267 | page 10 | page 10 |

- Stage 04, name "Brand Book" in both languages. Cards are `CanvasNode`, kind `artifact`, `pad: "media"`; the cover is `size: "custom"` with a node width of 792, which makes it as tall as the two rows beside it.
- The page on a card has the light hairline of the viewer's pages (`border.control-hover`), so a white page is seen as a page on a white card.
- **Under the page, one line** in today's state style. First that fits: "มีหน้าที่ต้องดูอีกครั้ง" / "A page to check again"; "ยังขาด: {nodes}" / "Still missing: {nodes}"; "ร่าง" / "Draft"; "ครบทุกหน้าแล้ว" / "Every page is filled".
- **Edges:** three into the cover, from Typography, Colour and Logo mark in that order from the top, meaning "derived", no label. Colour's runs through the gap between the two cards it passes. The chapters are parts of the book and have none.
- **First view.** With the stage added, every card is still whole in every state from N4 to X2 at 1280, 1440, 1920 and 360 px, measured with the board's own search. Only N10 changes its zoom, by 0.01 at 1280 and 0.07 at 1920. New: when every step is done (D1, D2) and the board is wide, the five cards of the book are framed in place of the six brand cards. On a phone nothing changes.
- The words around the board that say "guidebook" say "Brand Book" (section 12). They stay links to the long page. The cards open the viewer.

## 10. The viewer

`Dialog size="viewer"`, named "Brand Book ของ {name}" / "Brand Book, {name}". The title takes one line; a long name ends with an ellipsis.

```
+-----------------------------------------------------------------------+
| Brand Book, name                                                    x |
| +-------------------------------------------------------------------+ |
| |                        the page, whole                            | |
| +-------------------------------------------------------------------+ |
| [Download the logo picture] note        < 6 of 12 >      [Print ...]  |
+-----------------------------------------------------------------------+
```

<!-- prettier-ignore -->
| Control | Where | Notes |
| --- | --- | --- |
| Previous, next | centre of the foot | `Button` icon only, 40 px. Off on page 1 and page 12. When the one with focus turns off, focus goes to the other |
| "6 จาก 12" / "6 of 12" | between them | A screen reader hears "หน้า 6 จาก 12: โลโก้" / "Page 6 of 12: Logo" after each turn |
| "ไปที่{node}" / "Open ..." | start of the foot | By the table of section 3. Closes the viewer and opens that node's step, with the focus rule of ORV-367 |
| Download | start, on 2.1 only | The sentence stands beside it, or under it when there is no room. Also there when the logo is a draft the run carried forward |
| Print | end of the foot | On every page. Prints the whole book from any page |
| Close | top end | Today's X, and Escape. Focus goes back to the card that opened it |

- **Keys:** left and right arrow turn a page, Home and End go to the first and the last. They work from anywhere in the viewer and never with Ctrl, Alt, Shift or Command.
- **Swipe:** one finger, 48 px or more across, and at least 1.5 times further across than down. The stage lets the browser keep scrolling down and pinching.
- A page is replaced at once, at its top. Nothing slides or fades, so there is nothing to switch off for reduced motion.
- Opening puts focus on "next".
- When a step of the run ends while the viewer is open, the page changes in place and its number stays.
- No caption with the page's name: the page says it in large type already.
- Under a 768 px window the foot is a stack: the page's buttons over the full width with the note under them, the pager, then Print as a ghost button. The pager then keeps its place from page to page.
- Under a 720 px high window the stage's padding goes from 16 to 4 px, which keeps the sheet whole on a small laptop.

## 11. The long page, print and download

**The long page** is today's address, with the same sign-in and access notices. Header: "Brand Book", the name under it, then Print as `primary` and "กลับไปที่กระดาน" / "Back to the board" as `secondary`. Then the 12 pages. A page's buttons stand 12 px under it, at its start edge, by the same table. At the end, Print and Back again, both `secondary`. Up to 1168 px wide with 24 px at the sides, 16 on a phone. Page titles are `h2`; in the viewer `h3`.

"ไปที่{node}" is a link to the board with that step open, `/business/<id>?step=<node>`. The board reads it once on load, from its closed list of ids, and ignores anything else. In the viewer it is a button.

**Print**, tried in Chromium from the long page, from the viewer and from a 390 px wide window, 12 sheets each time:

<!-- prettier-ignore -->
| Rule | Why |
| --- | --- |
| `@page` A4 landscape, margin 0; one page on each sheet; the sheet is as wide as the paper | A browser or a printer that ignores the page rule, or has other paper, still prints whole pages, one on each sheet |
| The sheet is 838 units high on paper, not 840 | At 840 the rounding pushed out an empty sheet after each page: 24 sheets |
| `print-color-adjust: exact` on the sheet | Colours and swatches print with the browser's "background graphics" off |
| The page's own ground turns transparent | Else dark mode prints a dark band where the paper is larger than the sheet |
| No header, button, note, link or scroll bar. The app's header is hidden in `layout.tsx` | Row 4 |
| While the viewer is open it keeps a second copy of the 12 pages, shown on paper only | Print then needs no other page and no wait. The copy has no ids and is hidden from a screen reader |
| If the picture has not arrived, Print waits for it, 3 seconds at most | Else page 6 prints white |

**Download:** a link in the shape of a button, to the draft's own address, with the `download` name of `logo-export-1`. The route checks access again.

## 12. Words

Prefix `business.book.` unless a full key is given. `\u200b` marks a hand-set place where a Thai line may break. No middle dot and no long dash.

<!-- prettier-ignore -->
| Key | Thai | English |
| --- | --- | --- |
| `title` | Brand Book | Brand Book |
| `of` | Brand Book ของ {name} | Brand Book, {name} |
| `chapter.brand` | แบรนด์ | Brand |
| `chapter.logo` | โลโก้ | Logo |
| `chapter.colour` | สี | Colour |
| `chapter.type` | ตัวอักษร | Type |
| `page.cover` | ปก | Cover |
| `page.idea` | แนวคิดหลัก | Core idea |
| `help.idea` | ประโยคสั้น ๆ ที่บอกว่า\u200bแบรนด์นี้เกี่ยวกับอะไร | One short line that says what this brand is about. |
| `page.business` | ธุรกิจของคุณ | The business |
| `help.business` | คำของคุณเองจากแบบฟอร์ม | Your own words, from the form. |
| `page.positioning` | จุดยืน | Positioning |
| `help.positioning` | แบรนด์นี้มีไว้เพื่อใคร\u200b และให้อะไรที่ที่อื่นไม่ให้ | Who the brand is for, and what it gives that others do not. |
| `page.personality` | บุคลิก | Personality |
| `help.personality` | ถ้าแบรนด์นี้เป็นคน\u200b คนอื่นจะบรรยายเขา\u200bด้วยคำเหล่านี้ | The words people would use if this brand were a person. |
| `page.logo` | โลโก้ | Logo |
| `page.grounds` | บนพื้น\u200bสามแบบ | On three grounds |
| `help.grounds` | ภาพนี้มีพื้นขาวติดมาด้วย\u200b บนสีและบนพื้นเข้ม\u200bจึงวางบนกรอบขาว | The picture carries its own white ground, so on colour and on dark it keeps a white square. |
| `page.palette` | สีของแบรนด์ | Brand colours |
| `help.palette` | สามสีที่ใช้คู่กัน\u200b ทั้งบนพื้นสว่าง\u200bและบนพื้นเข้ม | Three colours that go together, on light and on dark. |
| `page.pairs` | สีไหน\u200bอ่านออก | What reads on what |
| `help.pairs` | ตัวเลขยิ่งมากยิ่งอ่านง่าย\u200b ตัวเล็กต้องได้ 4.5 ขึ้นไป\u200b ตัวใหญ่ต้องได้ 3 ขึ้นไป | The higher the number, the easier to read. Small text needs 4.5 or more, large text 3 or more. |
| `page.faces` | แบบ\u200bตัวอักษร | Typefaces |
| `help.faces` | เวอร์ชันนี้ทุกแบรนด์\u200bใช้แบบตัวอักษรชุดเดียวกัน | In this version every brand gets the same typefaces. |
| `page.atWork` | ตัวอักษร\u200bเวลาใช้จริง | Type at work |
| `help.atWork` | คำของแบรนด์คุณเอง ในสี่ขนาด | Your brand's own words, at four sizes. |
| `page.sources` | ที่มา | Where this came from |
| `help.sources` | รวบรวมด้วยกฎ\u200bจากกระดานของคุณ\u200b ไม่ได้ใช้ AI รวบรวม | Put together by rules from your board. No AI put it together. |
| `mark.draft` | ร่าง | Draft |
| `mark.check` | ดูอีกครั้ง | Check again |
| `mark.open` | ยังไม่มี | Not yet |
| `by.own` | คุณเขียนเอง | Written by you |
| `by.choice` | คุณเลือกเอง | Your own choice |
| `by.rules` | คำนวณด้วยกฎ\u200b ไม่ได้ใช้ AI | Worked out by rules, not by AI |
| `by.form` | มาจากชื่อในแบบฟอร์ม | From the name in your form |
| `waits` | รอคุณตัดสินใจ: {nodes} | Waits for your decision: {nodes} |
| `stale` | สิ่งที่หน้านี้อิงอยู่\u200bเปลี่ยนไปแล้ว\u200b ตรวจหน้านี้อีกครั้ง | Something this page rests on has changed. Check it again. |
| `cut` | ข้อความที่ลงท้ายด้วย … ยาวเกินหน้านี้\u200b อ่านเต็มได้บนกระดาน | Text that ends in … is longer than this page. Read all of it on the board. |
| `answerAt` | ตอบได้ที่: {node} | Answer it at: {node} |
| `goOnAt` | ทำต่อได้ที่: {node} | Go on at: {node} |
| `waitsForPage` | หน้านี้รอหน้า {code} ก่อน | This page waits for page {code} |
| `ask.name` | แบรนด์ของคุณ\u200bชื่ออะไร | What is your brand called? |
| `ask.idea` | ถ้าคนจำแบรนด์คุณได้\u200bอย่างเดียว\u200b อยากให้จำอะไร | If people remember one thing about you, what is it? |
| `ask.positioning` | ลูกค้าได้อะไรจากคุณ\u200bที่ที่อื่นไม่มี | What do customers get from you that they cannot get elsewhere? |
| `ask.personality` | ถ้าแบรนด์ของคุณเป็นคน\u200b เขาเป็นคนแบบไหน | If your brand were a person, who would they be? |
| `ask.logo` | โลโก้ของคุณ\u200bหน้าตาเป็นแบบไหน | What does your logo look like? |
| `ask.colour` | สีไหนคือ\u200bสีของแบรนด์คุณ | Which colour is yours? |
| `ask.type` | แบรนด์ของคุณจะเขียน\u200bด้วยอักษรอะไรบ้าง | Which scripts will your brand be written in? |
| `architecture` | แบรนด์เดียว\u200b ไม่มีแบรนด์อื่น\u200bอยู่เหนือหรืออยู่ใต้ | One brand, with no other brand above or under it |
| `aiPicture` | ภาพร่างจาก AI | AI draft picture |
| `ground.white` | บนพื้นขาว | On white |
| `ground.colour` | บนสีหลัก | On the main colour |
| `ground.dark` | บนพื้นเข้ม | On dark |
| `side.light` | บนพื้นสว่าง | On light |
| `side.dark` | บนพื้นเข้ม | On dark |
| `colour.main` | สีหลัก | Main colour |
| `colour.onMain` | ตัวอักษรบนสีหลัก | Text on it |
| `colour.background` | พื้นหลัง | Background |
| `pair.onMain` | ตัวอักษรบนสีหลัก | Text on the main colour |
| `pair.mainOnWhite` | สีหลักบนพื้นขาว | Main colour on white |
| `pair.mainOnDark` | สีหลักบนพื้นเข้ม | Main colour on dark |
| `pair.onBackground` | ตัวอักษรบนพื้นหลัง | Text on the background |
| `pair.greyOnBackground` | ตัวอักษรสีเทาบนพื้นหลัง | Grey on the background |
| `reads.all` | ใช้กับตัวอักษร\u200bได้ทุกขนาด | Text of any size |
| `reads.large` | ใช้กับตัวใหญ่และไอคอน\u200b ไม่ใช้กับตัวเล็ก | Large text and icons, not small text |
| `reads.none` | ไม่ใช้กับตัวอักษร\u200b ใช้เป็นพื้นสีได้ | Not for text, but fine as a ground |
| `face.anuphan` | อนุพันธ์ | อนุพันธ์ |
| `face.sarabun` | สารบรรณ | สารบรรณ |
| `role.headingThai` | หัวเรื่อง ภาษาไทย | Headings, Thai |
| `role.readingThai` | เนื้อความ ภาษาไทย | Reading text, Thai |
| `role.latin` | ภาษาอังกฤษและตัวเลข | Latin letters and numbers |
| `role.latinOnly` | หัวเรื่องและเนื้อความ | Headings and reading text |
| `sample.thai` | กขค อักษรของแบรนด์ Aa 123 | กขค อักษรของแบรนด์ Aa 123 |
| `sample.thaiOnly` | กขค อักษรของแบรนด์ | กขค อักษรของแบรนด์ |
| `sample.latin` | Aa Bb Cc 123 | Aa Bb Cc 123 |
| `sample.pair` | Aa กข, or only the half the brand writes in | the same |
| `level.headline` | หัวเรื่อง | Headline |
| `level.subheading` | หัวเรื่องรอง | Subheading |
| `level.reading` | เนื้อความ | Reading text |
| `level.small` | ตัวเล็ก | Small text |
| `answers` | คำตอบเรื่องธุรกิจ | Business answers |
| `end` | ฉบับร่างนี้ยังไม่ได้ตรวจเครื่องหมายการค้า\u200b และยังไม่ได้ทดสอบกับผู้คน | This draft is not checked for trademarks and not tested with people. |
| `download` | ดาวน์โหลดภาพโลโก้ | Download the logo picture |
| `downloadNote` | ภาพร่างจาก AI ยังไม่ใช่ไฟล์เวกเตอร์ และยังไม่ได้ตรวจเครื่องหมายการค้า | An AI draft picture, not a vector file, and not checked for trademarks. |
| `print` | พิมพ์หรือบันทึกเป็น PDF | Print or save as PDF |
| `previous` | หน้าก่อน | Previous page |
| `next` | หน้าถัดไป | Next page |
| `count` | {page} จาก {count} | {page} of {count} |
| `countLong` | หน้า {page} จาก {count}: {title} | Page {page} of {count}: {title} |
| `card.check` | มีหน้าที่ต้องดูอีกครั้ง | A page to check again |
| `card.missing` | ยังขาด: {nodes} | Still missing: {nodes} |
| `card.filled` | ครบทุกหน้าแล้ว | Every page is filled |
| `business.board.stage.book` | Brand Book | Brand Book |
| `business.board.openGuidebook` | เปิด Brand Book | Open the Brand Book |
| `business.next.done` | ดูทั้งหมดได้ใน Brand Book | See it all in your Brand Book. |
| `business.next.doneSkipped` | เปิด Brand Book ได้เลย ขั้นที่ข้ามไว้กลับมาทำเมื่อไรก็ได้ | Open your Brand Book now, or come back to a skipped step any time. |
| `business.next.path` | ทางสู่ Brand Book | Your path to the Brand Book |

**Words that exist and are used as they are:** the names of the nodes (`business.node.*`), of the answers (`business.field.*`: `offer`, `customers`, `problem`, `alternatives`, `value`, `industry`, `website`, `remember`, `never`), the ends of the scales (`business.axis.*`), `business.state.empty`, `business.state.skipped`, `business.next.open`, `business.guidebook.backToBoard`, `business.logoType.symbolPlusName` and `.wordmark`, `business.logoMark.alt` and `.imageFailed`, `node.pages`; from ORV-373 `business.draft.by`, `business.draft.chosen`, `business.identity.leans` and `.between`.

**The two Thai typefaces are named in Thai letters** because the font files in the repo hold no Latin letters for them: "Sarabun" would be drawn in Inter, and row 2 would not hold. The Latin name stands beside the role in small type, for a person who searches for the font. Both Thai names are the makers' own: สารบรรณ on Google Fonts, อนุพันธ์ on Cadson Demak's page (read 2026-12-24).

## 13. What it needs from the cards before it

<!-- prettier-ignore -->
| Card | What the book reads | Without it |
| --- | --- | --- |
| ORV-368 | `standing` of each node, `drafted` of the rule-made ones, the carried colour and logo, and `/business/<id>` refreshed as steps end | Rows 11, 12 and 14 cannot be shown |
| ORV-363 | The picked or given hex as the main colour. Its name and its one reason, shown under the line of help on 3.1 when the board holds them | Today's rule-made colours show, light and dark |
| ORV-364 | A picture in the colour | The black and white picture shows, marked "check again" when the colour came later |
| ORV-367 | A way to open a node's step | Today's dialog opens |
| ORV-373 | The labels of drafts, and the words of a personality point | The same words are added here |

## 14. Components and files

`CanvasNode`, `CanvasBoard`, `Dialog size="viewer"`, `ScrollArea`, `Button`, `PageHeader`: with the props they have. No token, recipe or shared component changes. The sheet is a part of this screen and lives in `examples`, as the panel does.

The sheet needs a stylesheet, for the unit, the phone form and print: `packages/design-system/src/recipes/book.css`, imported once in `src/tokens/orivilo.css` after `recipes.css`. It holds no colour and no font name: the brand's values arrive as local properties set from the record, everything else reads `--ds-*`. Its sizes are numbers of the sheet's own unit (D8).

The record, worked out by rules from the view. Keys, values and sizes only, no resolved text:

```ts
type BrandBook = {
  name: string; // the working name, else the project's name
  paint: BookPaint; // section 6
  pages: BookPage[]; // 12, in order
  makers: { by: BookBy; parts: { node: BookNode; page: number }[]; ids: string[] }[]; // page 12
};
type BookPage = {
  id: BookPageId;
  n: number;
  code: string | null;
  chapter: "brand" | "logo" | "colour" | "type" | null;
  mark: "draft" | "check" | "open" | "skipped" | null;
  by: BookBy | null;
  waitsFor: BookNode[];
  opens: BookNode | null; // the node of the page's button
  value: BookValue | null; // one arm for each page; each text with its size and whether it is cut
};
```

It is made on the server, in the two pages, and handed to the screens. The letters are counted there once, and a reading by AI never reaches it.

## 15. Builder tasks

`E` is `packages/intent-engine/src/business/`, `X` is `packages/design-system/src/examples/`, `W` is `apps/web/app/`. Test files stand beside each file.

<!-- prettier-ignore -->
| Task | Files | Rows | Starts after |
| --- | --- | --- | --- |
| **B1. The record** | `E/brand-book.ts` (new), `E/book-paint.ts` (new), `E/book-fit.ts` and `E/book-advances.ts` (new), `packages/intent-engine/src/index.ts` | 1, 3, 5, 7, 8, 11, 12, the data half | ORV-368 PR 1. Paint and fit: now |
| **B2. The sheets, the long page, print** | `X/brand-book.tsx`, `X/brand-book-text.ts`, `X/brand-book-screen.tsx`, `X/brand-book-fixtures.ts`, `X/brand-book.stories.tsx` (all new), `X/index.ts`, `packages/design-system/src/recipes/book.css` (new), `src/tokens/orivilo.css`, `src/i18n/messages/th.ts` and `en.ts`, `src/i18n/business-strings.test.ts`; `W/business/[projectId]/guidebook/page.tsx`, `W/business/data.ts` (the file name, the carried picture), `W/layout.tsx`; `apps/web/e2e/brand-book.print.spec.ts` (new); `docs/adr/0009-ai-through-openrouter.md` point 6 | 1 to 8, 11, 12, 13 | B1. ORV-363 and ORV-364 for the last stories |
| **B3. The board and the viewer** | `X/brand-book-viewer.tsx` and its stories (new), `X/business-graph.ts`, `X/business-board.tsx`, `X/next-step.ts`, `X/business-board.stories.tsx`; `W/business/[projectId]/page.tsx` and `ProjectBoard.tsx` (the record, and `?step=`) | 3, 4, 9, 10, 11, 12, 14 | B2, ORV-367 |
| **B4. The examples that show the old screen** | `X/orivilo-canvas.tsx`, `orivilo-canvas.data.ts`, `X/orivilo-landing.tsx`, `X/logo-mark.stories.tsx` and their tests take the new screen; then `X/guidebook.tsx`, `guidebook-text.ts`, `guidebook-fixtures.ts`, `guidebook.stories.tsx`, `E/guidebook.ts` and the unused `business.guidebook.*` words go | none | B3. Can be its own card (D6) |

B1 and B2 are one pull request: the book at its address, printable. B3 is the second; until it lands, "ไปที่{node}" on the long page opens the board without the step. B2 edits the two string files and B3 the board, so neither runs beside another card that does.

**What the tests must hold:**

- B1: the 12 pages in order; each state of section 3 for each page; in a project of drafts every page but 3 and 12 has a mark; no AI reading in the record. `book-paint-1` on the six colours of section 6, and over all luminances the better ink never under 4.25. `book-fit-1` on the four names of section 5 and on texts of 300 and 2,000 characters.
- B2: a play for each page in both languages, sheet and phone form, for the three brands and two test colours: small text at 4.5 or more and large type at 3 or more on its own ground, no text outside its sheet, no type under 18 units, one start edge in the column, no two texts touching. A page of each state. In Chromium, `page.pdf()` gives 12 sheets, from the long page, from a 390 px window and in dark mode.
- B3: a card opens its page; arrows, Home, End, swipe; focus back on the card; first views whole in all states, with and without the stage; no stage while no brand node holds anything; print from the viewer gives the same 12 sheets.

## 16. The three made-up brands

Test data, written by the designer for the pictures. Not real businesses. Contracts of the values: `packages/intent-engine/src/business/`.

<!-- prettier-ignore -->
|  | Tea (Thai) | Food stall (English) | Clinic (Thai) |
| --- | --- | --- | --- |
| Shows | everything settled | just after the run: drafts, one page out of date | a long name, answers left out, no logo yet |
| Name | ชาหมอกเช้า | CLANG, from the form | คลินิกกายภาพบำบัดก้าวพอดี |
| Business type | ชา | Street food | คลินิกกายภาพบำบัด |
| What they sell | ชาใบเต็มจากไร่เดียวบนดอย ส่งถึงออฟฟิศในกรุงเทพฯ | Wok-fried rice and noodles from one very loud stall | กายภาพบำบัดหลังผ่าตัดเข่าและสะโพก นัดเป็นรายคน ครั้งละหนึ่งชั่วโมง |
| Customers | พนักงานออฟฟิศที่อยากเลิกกาแฟแก้วที่สอง | Office crews and students with half an hour for lunch | คนที่เพิ่งผ่าตัดเข่า และลูกหลานที่พามา |
| Their problem | บ่ายแล้วง่วง แต่กาแฟอีกแก้วทำให้นอนไม่หลับ | They queue for longer than they eat | not given |
| What they choose instead | กาแฟแก้วที่สอง ชานมหวาน หรือชาซองในตู้ของออฟฟิศ | The food court, a box from the convenience store, or a delivery app | not given |
| What only they give | ชาจากไร่เดียวที่เขียนวันเก็บไว้บนซอง | You watch your own plate being cooked, and you hear it before you smell it | นักกายภาพคนเดิมดูแลตั้งแต่ครั้งแรกจนจบ |
| Positioning | สำหรับคนทำงานที่อยากตื่นโดยไม่ใจสั่น ชาหมอกเช้าคือชาใบเต็มจากไร่เดียว ที่เขียนวันเก็บไว้บนทุกซอง | For people with half an hour for lunch, Clang is the wok stall that cooks in front of you and hands it over while it still sizzles. (AI draft) | สำหรับคนที่กำลังหัดเดินใหม่หลังผ่าตัด ก้าวพอดีคือคลินิกที่นักกายภาพคนเดิมดูแลคุณตั้งแต่ครั้งแรกจนจบ |
| Core idea | เช้าที่ไม่ต้องรีบ | Lunch you can hear (AI draft) | กลับไปเดินในแบบของคุณ ไม่ใช่แบบในตำรา (AI draft) |
| To remember | ชาที่บอกวันเก็บ | not given | ที่นี่ไม่เร่งคนไข้ |
| Personality | สงบ จริงใจ สดชื่น | Loud, quick, generous (AI draft) | ใจเย็น ชัดเจน ใส่ใจ |
| Never | เร่งรีบ หรือขายของเก่ง | Fussy or precious | เย็นชาเหมือนโรงพยาบาล |
| Colour, greys | `#5A7D61` picked, warm | `#FF6A00` given, middle, white background | `#BFDDF0` given, cool |
| Scripts | Thai and Latin | Latin | Thai and Latin |
| Logo | a shape drawn in code | letters drawn in code, black, older than the colour | none |

## 17. Pictures

In `docs/specs/ORV-361/mock/`. A mock in headless Chromium: a scratch page with the sheet, the viewer and a scratch copy of today's board, on the real components, tokens, fonts and strings. **The logos are shapes drawn by hand in code, not AI work;** their label reads `fixture/drawn-by-hand-1` where a model id will stand. No AI was called.

<!-- prettier-ignore -->
| Files | Show |
| --- | --- |
| `tea-01-cover` to `tea-12-sources` | all 12 pages of the tea brand, 1188 by 840 |
| `stall-01-cover`, `stall-02-core-idea`, `stall-06-logo`, `stall-09-what-reads` | a short name; a draft; a page out of date; near-black page codes and a pair that does not read |
| `clinic-01-cover`, `clinic-03-business`, `clinic-06-logo`, `clinic-08-colours` | a long Thai name; answers not given; no logo yet; a pale colour |
| `board-1280-th-light`, `board-1440-en-dark` | the stage, framed as the done board will frame it |
| `viewer-1280-th-light`, `viewer-1280-en-dark`, `viewer-360-th-light`, `viewer-360-en-dark` | the viewer with the download, and on a draft page |
| `phone-form` | all 12 pages in the phone form, at the width a 360 px window gives |
| `limits` | the longest texts the board can hold, a project with one answer, a mid red, a near-white yellow, a navy |
| `tea-print.pdf` | the PDF of the long page, printed by the browser |

**Checked by script** on eight sets of data (the three brands, the longest texts in navy, one answer only, every kind of maker at once, the mid red, the near-white yellow), in both languages, as sheets and in the phone form, 360 pages in all: no text outside its sheet or past the end margin, no page too long, nothing under 18 units on a sheet or 14 px on a phone. Small text never under 6.14 to 1; large type never under 3.83 (the mid red as a headline on its background). Tried by hand on the mock board: Enter on a card, the arrows, Home, End, a swipe each way, a move down that turns nothing, Escape, focus back on the card.

Not in the pictures: the long page as a whole, the skipped mark, the note about cut text, a picture that fails to load, and the colour's name and reason.

## 18. Visual QA

- [ ] Each page of the three brands, Thai and English: one start edge in the column, nothing past the end margin, no clipped Thai mark.
- [ ] A Thai line in large type ends at a phrase, never on a small word, and never inside the brand's name.
- [ ] Every "Not yet" page: no swatch, no picture, no download; the button opens the node it names.
- [ ] Draft, waiting and out-of-date pages say so on the paper as well as on the screen.
- [ ] Viewer at 1280 by 800, 1366 by 640, 1024 by 768 and 360 by 800, light and dark: the pager keeps its place; the note stands beside the download.
- [ ] The board at zoom 0.5: the five pages are told apart at a glance; the names of the chapters are on one line.
- [ ] Printed on paper once, in colour and in black and white, from Chrome and from Safari on a Mac and an iPhone. Only Chromium was tried here.
- [ ] No violet or lime of ours inside a page.

## 19. Decisions for the main session

- **D1. The Thai typefaces carry their Thai names** (section 12). Recommended. The other way is to add Latin letters of both fonts for two words.
- **D2. A done board opens on the Brand Book** and not on the six brand cards. Recommended: it is what the person came for, and its five pages show the same name, idea, logo, colours and letters. It changes the first view of D1 and D2 and their tests, nothing else.
- **D3. Text too long for a sheet is cut with an ellipsis** and a line that says where the rest is. Recommended over continuation pages: "12 pages" stays true, and few answers are that long.
- **D4. A colour with one value stands the same on light and on dark.** ORV-363 does not say what a picked colour becomes on dark. If it gives a second value, page 3.1 shows it with no change here.
- **D5. The PDF's file name.** The browser takes it from the page's title, which today names the app. Recommended: "Brand Book {name}", set just before the print window opens and put back after. ORV-302 keeps project names out of titles and link previews; this one never leaves the person's browser.
- **D6. When B4 is done.** The prototype and the landing example draw today's guidebook screen. Until B4 they show the old look, and the old files stay.
- **D7. A brand that writes in one script** gets a sample in that script. Row 2 gives one sample, with Thai and Latin in it, which would show letters the brand does not have.
- **D8. The sheet's sizes are numbers in its own stylesheet, not tokens.** Our rule asks for tokens on screens. A sheet is a printed page with its own unit, and the prototype's book is drawn the same way. Recommended, for this one file.

Not part of the design, but seen on the way: agents wait for the quality gate with `until ! pgrep -f quality-gate.mjs`. That pattern also finds the waiting shells of other agents, so two of them can wait for each other for ever. `pgrep -f '^node .*quality-gate[.]mjs'` finds the gate only.
