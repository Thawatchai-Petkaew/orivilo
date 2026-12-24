---
issue: ORV-361
lane: L
version: 4
---

# ORV-361: the customer's Brand Book on the canvas, 51 pages, that the person can take away

Slice A of `docs/specs/ORV-360/spec.md` v2.1. Rows 1 to 8 are its rows A1 to A8, where "the guidebook" is now this Brand Book. Rows 9 to 14 come from the owner's direction of 2026-12-24 (ORV-360 comments 11487 and 11489): the book is nodes on the canvas, about 12 pages from the brand's own data, read page by page, printed or saved as a PDF. It takes over ORV-311 (visual specimens).

**Since 2026-12-24, 17:49:** the owner wants the book at the 51 pages of the Storybook prototype, not 12 ("Brand book 51 น่าไม่ใช่ 12"), and at 18:11 chose its look from pictures ("ใช้ตามภาพเลย"): `mock/target-pages-same.jpg` and `mock/target-pages-changed.jpg`. The rules are those of ORV-361 comment 11516, written out below. This card holds the book itself and the 25 pages that today's nodes fill by rules: 1 to 8, 11, 14, 15, 16, 18, 22, 23, 26 to 34 and 51. The other 26 come from ORV-375, ORV-371, ORV-376 and ORV-377.

## Acceptance criteria

| #   | Given                                                              | When                                                                  | User sees                                                                                                                                                                                                                                                                                                | Data effect                                                          |
| --- | ------------------------------------------------------------------ | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| 1   | A brand with a colour, picked, given or drafted                    | The colour pages open                                                 | A swatch and its hex value, light and dark, for the signature, the text colour on it, and the page background                                                                                                                                                                                            | None; read from the view                                             |
| 2   | The brand's typefaces                                              | The type pages open                                                   | Each name set in its own typeface, with "กขค อักษรของแบรนด์ Aa 123" as the sample                                                                                                                                                                                                                        | None                                                                 |
| 3   | A picked logo draft, or one the run carried forward                | The person presses "ดาวน์โหลดภาพโลโก้" / "Download the logo picture"  | A file named by `logo-export-1`. Beside it: "ภาพร่างจาก AI ยังไม่ใช่ไฟล์เวกเตอร์ และยังไม่ได้ตรวจเครื่องหมายการค้า" / "An AI draft picture, not a vector file, and not checked for trademarks."                                                                                                          | One read through the existing draft route, which checks access again |
| 4   | The book is open                                                   | The person presses "พิมพ์หรือบันทึกเป็น PDF" / "Print or save as PDF" | The browser's print window with every page on its own 16:10 sheet, grounds, swatches and logo printed in colour, and no button or link; the logo is labelled by `logo-export-1`                                                                                                                          | None                                                                 |
| 5   | Business answers were given                                        | The business page opens                                               | The person's own words, not "ยังไม่ได้ยืนยัน". A part with no answer reads "ยังไม่มีข้อมูล" / "Nothing given yet"                                                                                                                                                                                        | Only the person's answers go to the page; no AI reading does         |
| 6   | Any book                                                           | The person reads to the end                                           | One line: "ฉบับร่างนี้ยังไม่ได้ตรวจเครื่องหมายการค้า และยังไม่ได้ทดสอบกับผู้คน" / "This draft is not checked for trademarks and not tested with people."                                                                                                                                                 | None                                                                 |
| 7   | Any book                                                           | The person looks for internal text                                    | Labels follow `plain-label-1`; rule ids and the ids of text models stand once, in "ที่มา" / "Where this came from" on the last page. The logo's own label with its model stands on each page that shows the logo                                                                                         | None                                                                 |
| 8   | No colour, logo or name yet                                        | The book opens                                                        | That page keeps its question and says which node to fill; no empty swatch, no download button                                                                                                                                                                                                            | None                                                                 |
| 9   | A board with at least one filled brand node                        | The board opens                                                       | A last stage "Brand Book" with one node for the book and one per chapter, each showing its first page as it will look                                                                                                                                                                                    | None; worked out on each read                                        |
| 10  | A chapter node                                                     | The person opens it                                                   | The book in the large viewer at that chapter's first page; pages turn by button, by arrow key and by swipe, and it says "6 จาก 31", the number of pages the list holds. Escape closes it and focus returns to the node                                                                                   | None                                                                 |
| 11  | A page rests on a draft, or on a gate the person has not agreed to | The page shows                                                        | "ร่าง" / "Draft" on that page, and which step waits for the person. Nothing reads as decided                                                                                                                                                                                                             | None                                                                 |
| 12  | A page rests on a node marked out of date                          | The page shows                                                        | One line on the page and on its chapter's node on the board, and a press that opens the node it rests on. Before printing, one line names these chapters; the person can print anyway, and the line is not printed                                                                                       | None                                                                 |
| 13  | The address of today's guidebook                                   | It opens                                                              | The same book, one page under the other, with the print and download buttons. Links to it keep working                                                                                                                                                                                                   | None                                                                 |
| 14  | The run after the form (ORV-368) reaches its end                   | The last nodes fill                                                   | The Brand Book nodes fill from the drafts, with no paid step                                                                                                                                                                                                                                             | None                                                                 |
| 15  | Any page                                                           | It shows                                                              | The ground of the page with the same number in the prototype, in the customer's own colours. Fields that touch may change places when a very pale or very dark colour could not be told from its neighbour. The book's words stand on that ground, with no white column and no white box around the logo | None                                                                 |
| 16  | A page whose node is still empty                                   | The book is read, then printed                                        | On screen the page stays in the list and says what fills it, with a press that opens that node. Print and the PDF leave it out                                                                                                                                                                           | None                                                                 |
| 17  | Any book                                                           | The contents page opens                                               | The pages that are there, by chapter, each with its number. A number is the same on screen and on paper                                                                                                                                                                                                  | None                                                                 |
| 18  | A colour where small white or dark type would not reach 4.5 to 1   | A page stands on that colour                                          | Type that reads, on every ground: the ink is chosen by measuring, also over the lightest and darkest part of a glow                                                                                                                                                                                      | None                                                                 |

## Why

The walk of 2026-12-23 ended on a text page: colour as a word, no type sample, no way to take anything away (findings W8 to W13). The owner wants the MVP to end at the Brand Book, on the canvas, as in the Storybook prototype.

## Rules

- `logo-export-1` and `plain-label-1` of `docs/specs/ORV-360/spec.md`.
- **What a book page may say:** only values the board holds, and fixed text about how to read them. No invented fact, rule or claim about the customer's brand.
- **It reads as a guidelines book, not as slides** (owner, 2026-11-26 and 2026-11-30): one grid, a chapter and a page number on each, one idea per page at a large size, few words; Thai lines broken at phrase ends; every text run's contrast measured on its ground.

### The look, `book-look-2` (ORV-361 comment 11516, the owner's choice of 2026-12-24)

1. **Ground.** Each page takes the ground of the same page in `docs/specs/ORV-323/design.md` section 2.4 (`paper`, `ink`, `open`, `cover`, `violet`, `panels`) and in its later slices, so dark, light and colour pages follow each other as they do there.
2. **Colour map.** The prototype's violet becomes the brand's signature. Its lilac becomes the signature's value for dark grounds (`brand-palette-1` of ORV-363). Ink becomes the brand's text colour, and one step darker for the deepest grounds. Paper becomes the brand's background. The glow is the signature at the share the page has now.
3. **No white column.** The book's own words stand on the page's ground: a header row (symbol, "Brand Book", chapter), a footer row (name, draft, page number), titles, and notes beside what they explain. Half a page is light only where the prototype's page has a light panel.
4. **No white box around the logo.** Every logo on a page is a piece from ORV-375 in the ink that reads on that ground. Until that function is in, or when it finds no clear ink, the picture stands on a light ground of its own.
5. **The big shapes.** In place of the prototype's glass renders stands the brand's symbol, very large, cropped by the edge of the page, in one colour with low contrast.
6. **One idea a page, big type.** Measures carry over as shares of the page (side margin 0.040, header at 0.048 of the height). The smallest text is 14 px of the 1280 px page, about 9 pt when it is printed on A4.
7. **Contrast.** Text passes 4.5 to 1 on every ground. Where the signature does not, the text is ink.
8. **The page is 16:10, 1280 by 800,** on screen and in the PDF, not A4: `@page { size: 1280px 800px; margin: 0 }`. On A4 paper it prints with a white band above and below. A team default that the owner can still change.
9. **The honest labels stay:** draft, sample picture, not tested.

The design is `design.md` version 2 with its mock `mock/book.html`; its section 16 (D1 to D7) is accepted (G2 under the owner's POC delegation, 2026-12-25).

### The list of pages

- One list of records. Nothing is built that fixes the number of pages. A page whose card is not in yet is not in the list: no empty page and no invented words. A page's number is its place in the list.
- **A logo that is the name alone** gets no invented symbol. Where a page has the big symbol, the name itself stands there, very large. The app icon page (24, ORV-375) leaves the list, so that book has one page less. By default the run drafts a symbol with the name (ORV-368), so most books have one.
- Four chapters, as in the prototype: 01 Brand, 02 Logo, 03 Colour and type, 04 In use. The cover and the contents stand before them. Chapter 04 is in the list from its first page on.

## Bounds

- The book is put together by rules from the view of the board, as `guidebookOf` does today; no AI call and no stored copy.
- The PDF is the browser's own print, not a file we make.
- The customer's colour appears only inside the book's pages and the node that shows them, never on the Studio around them.
- The pages of the brand in use join with ORV-371 and ORV-377; until then the book does not announce them. Page 51, what is not tested, closes the book from the start.
- Asset licensing: a logo picture leaves the product, labelled as an AI draft. It needs an addition to ADR 0009 point 6.
- Text in Thai and English together, from the string files. No middle dot and no long dash.

## Rows per PR

- PR 330: rows 1-8, 11-13, 15-18

PR 330 is the pages, the long page at today's address, print and the download. Rows 9, 10 and 14, the Brand Book on the board and its viewer, come in the next PR, in the node frame of ORV-380 and over the full-screen canvas of ORV-379 (ORV-110 comment 11527).

## Rows that render nothing

None: every row is seen on screen.

## Out of scope

The 26 pages of the other cards, a vector logo, a share link, typefaces per brand, and editing inside the book.

## Changelog

- v4 (2026-12-25): two PRs; the pages do not wait for the new canvas.
- v3 (2026-12-25): rows 7 and 15 follow the design (D1, D4). No other row changed.
- v2 (2026-12-24): 51 pages and the look of the prototype, from the owner's words of 17:49 and 18:11 and ORV-361 comment 11516. Rows 15 to 18 are new; rows 4, 9, 10 and 12 follow. The white column, the A4 sheet and the white plate under the logo of v1 go away.
- v1 (2026-12-24): first version, from slice A of ORV-360 and the owner's direction.
