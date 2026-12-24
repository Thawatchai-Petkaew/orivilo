---
issue: ORV-361
lane: L
version: 1
---

# ORV-361: a Brand Book on the canvas that the person can take away

Slice A of `docs/specs/ORV-360/spec.md` v2.1. Rows 1 to 8 are its rows A1 to A8, where "the guidebook" is now this Brand Book. Rows 9 to 14 come from the owner's direction of 2026-12-24 (ORV-360 comments 11487 and 11489): the book is nodes on the canvas, about 12 pages from the brand's own data, read page by page, printed or saved as a PDF. It takes over ORV-311 (visual specimens).

## Acceptance criteria

| #   | Given                                                              | When                                                                  | User sees                                                                                                                                                                                       | Data effect                                                          |
| --- | ------------------------------------------------------------------ | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| 1   | A brand with a colour, picked, given or drafted                    | The colour pages open                                                 | A swatch and its hex value, light and dark, for the signature, the text colour on it, and the page background                                                                                   | None; read from the view                                             |
| 2   | The brand's typefaces                                              | The type pages open                                                   | Each name set in its own typeface, with "กขค อักษรของแบรนด์ Aa 123" as the sample                                                                                                               | None                                                                 |
| 3   | A picked logo draft, or one the run carried forward                | The person presses "ดาวน์โหลดภาพโลโก้" / "Download the logo picture"  | A file named by `logo-export-1`. Beside it: "ภาพร่างจาก AI ยังไม่ใช่ไฟล์เวกเตอร์ และยังไม่ได้ตรวจเครื่องหมายการค้า" / "An AI draft picture, not a vector file, and not checked for trademarks." | One read through the existing draft route, which checks access again |
| 4   | The book is open                                                   | The person presses "พิมพ์หรือบันทึกเป็น PDF" / "Print or save as PDF" | The browser's print window with every page on its own sheet, swatches and logo printed in colour, and no header, button or link; the logo is labelled by `logo-export-1`                        | None                                                                 |
| 5   | Business answers were given                                        | The business page opens                                               | The person's own words, not "ยังไม่ได้ยืนยัน". A part with no answer reads "ยังไม่มีข้อมูล" / "Nothing given yet"                                                                               | Only the person's answers go to the page; no AI reading does         |
| 6   | Any book                                                           | The person reads to the end                                           | One line: "ฉบับร่างนี้ยังไม่ได้ตรวจเครื่องหมายการค้า และยังไม่ได้ทดสอบกับผู้คน" / "This draft is not checked for trademarks and not tested with people."                                        | None                                                                 |
| 7   | Any book                                                           | The person looks for internal text                                    | Labels follow `plain-label-1`; rule ids and model ids stand once, in "ที่มา" / "Where this came from" at the end                                                                                | None                                                                 |
| 8   | No colour, logo or name yet                                        | The book opens                                                        | That page keeps its question and says which node to fill; no empty swatch, no download button                                                                                                   | None                                                                 |
| 9   | A board with at least one filled brand node                        | The board opens                                                       | A last stage "Brand Book" with one node per chapter, each showing its first page as it will look                                                                                                | None; worked out on each read                                        |
| 10  | A chapter node                                                     | The person opens it                                                   | The book in the large viewer at that chapter's first page; pages turn by button, by arrow key and by swipe, and it says "6 จาก 12". Escape closes it and focus returns to the node              | None                                                                 |
| 11  | A page rests on a draft, or on a gate the person has not agreed to | The page shows                                                        | "ร่าง" / "Draft" on that page, and which step waits for the person. Nothing reads as decided                                                                                                    | None                                                                 |
| 12  | A page rests on a node marked out of date                          | The page shows                                                        | One line that says so, and a button that opens the node                                                                                                                                         | None                                                                 |
| 13  | The address of today's guidebook                                   | It opens                                                              | The same book, one page under the other, with the print and download buttons. Links to it keep working                                                                                          | None                                                                 |
| 14  | The run after the form (ORV-368) reaches its end                   | The last nodes fill                                                   | The Brand Book nodes fill from the drafts, with no paid step                                                                                                                                    | None                                                                 |

## Why

The walk of 2026-12-23 ended on a text page: colour as a word, no type sample, no way to take anything away (findings W8 to W13). The owner wants the MVP to end at the Brand Book, on the canvas, as in the Storybook prototype.

## Rules

- `logo-export-1` and `plain-label-1` of `docs/specs/ORV-360/spec.md`.
- **What a book page may say:** only values the board holds, and fixed text about how to read them. No invented fact, rule or claim about the customer's brand.
- **It reads as a guidelines book, not as slides** (owner, 2026-11-26 and 2026-11-30): A4 landscape sheets on one grid, a section number and folio on each, numbered specimens, one idea per page at a large size, few words, no rounded cards; large type in a heavy weight; Thai lines broken at phrase ends; every text run's contrast measured on its ground.

## Bounds

- The book is put together by rules from the view of the board, as `guidebookOf` does today; no AI call and no stored copy.
- The PDF is the browser's own print, not a file we make.
- The customer's colour appears only inside the book's pages and the node that shows them, never on the Studio around them.
- The chapter "In use" and its pictures join with ORV-371; until then the book has no such chapter and does not announce it.
- Asset licensing: a logo picture leaves the product, labelled as an AI draft. It needs an addition to ADR 0009 point 6.
- Text in Thai and English together, from the string files. No middle dot and no long dash.

## Rows that render nothing

None: every row is seen on screen.

## Out of scope

A vector logo, a share link, the 51-page book, brand voice, typefaces per brand, and editing inside the book.

## Changelog

- v1 (2026-12-24): first version, from slice A of ORV-360 and the owner's direction.
