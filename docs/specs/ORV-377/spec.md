---
issue: ORV-377
lane: M
version: 1.6
---

# ORV-377: the last seven pages of the Brand Book tell the customer's story

## Acceptance criteria

Rows 1 to 7 keep the card's numbers. Rows 8 to 10 were added while the pages were drawn, row 11 after a review. The measures, the words and the page records are in `design.md`.

| #   | Given                                                                                                                                          | When                                                            | User sees                                                                                                                                                                                                                                                                                                                                                                     | Data effect |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| 1   | A brand with a mood board, brand words, colours and a picked logo                                                                              | They open pages 37, 38, 39, 40 and 42                           | The brand's own pictures and words. Every word about the brand comes from an answer or from a draft on the canvas. The menu, the button and the customer's line are neutral words from the string files. No price, discount, rating, award, date or delivery promise is on them                                                                                               | None        |
| 2   | Any brand                                                                                                                                      | They open page 49                                               | Sixteen icons in the brand's colour, and one line: the free Lucide set, the same for every brand                                                                                                                                                                                                                                                                              | None        |
| 3   | Any brand                                                                                                                                      | They open pages 39, 40 and 42                                   | Each says that it is a sample, and that the site, the talk or the posts do not exist. Nothing in a sample can be pressed or reached with the Tab key                                                                                                                                                                                                                          | None        |
| 4   | The brand has no mood board yet                                                                                                                | They open pages 37, 39, 40 and 42                               | The same pages on the brand's colour with its symbol large. No stand-in photograph. Page 38 asks for the mood board and is not printed                                                                                                                                                                                                                                        | None        |
| 5   | The brand has no brand words yet                                                                                                               | They open pages 37, 39, 40, 42 and 50                           | The core idea stands where the line would, the positioning where the reply and the message would, the personality in the second post                                                                                                                                                                                                                                          | None        |
| 6   | A page of these seven rests on a node that is out of date or empty                                                                             | They read the list, the page and the print                      | What ORV-361 does for every other page: one line that opens the node, and an empty page left out of the print                                                                                                                                                                                                                                                                 | None        |
| 7   | The owner's picture (`9-pages-changed.jpg`) beside the built page                                                                              | The designer signs off                                          | Each of the seven is as good as its picture. A page that falls short is a change request                                                                                                                                                                                                                                                                                      | None        |
| 8   | Any photograph on page 37: pale, dark, busy, black beside white                                                                                | They open the page, wide, on paper or on a phone                | The line, the logo and the four corners read at 4.5:1, by `text-on-picture-1`. The same photograph gives the same page. While the answer is not there, and when the photograph does not load, the page stands in its form of row 4                                                                                                                                            | None        |
| 9   | The recorded AI drafts of `brand-eval/recorded.json` and of ORV-376, and the longest texts a person can type: a name of 60, a core idea of 300 | They open the seven pages in Thai and in English                | Nothing runs out of its box or over another part. A line breaks between phrases and never inside a word, and no tone mark touches the line above. A positioning that does not fit whole is not used on pages 39 and 40: the core idea, or the line and the button alone, take its place. What else cannot fit ends after a whole word with "…", which no recorded draft needs | None        |
| 10  | A logo that is the name alone, or no picked logo                                                                                               | They open pages 37, 39, 40, 42 and 50                           | No symbol is invented. The name stands in its place, and the tiles that need a symbol are left out                                                                                                                                                                                                                                                                            | None        |
| 11  | A mood board with pictures                                                                                                                     | They open pages 37, 38, 39, 40 and 42, on the screen or printed | The label of the mood board (`business.mood.pictureLabel`, as ORV-370 has it: "ภาพจาก AI ไม่ใช่ภาพถ่ายสถานที่ สินค้า หรือคนจริง" / "Made by AI. Not a photo of a real place, product or person.") at the foot of each, beside the label of the logo. A page without a picture does not have it                                                                                | None        |

## Why

The owner wants the customer's Brand Book at the 51 pages of the prototype. Seven of those pages show ORIVILO's own product, which a tea shop does not have. The owner chose what takes their place from pictures on 2026-12-24 at 18:11 ("ใช้ตามภาพเลย").

## Bounds

- **One new key and no other change of a contract.** Each page is one more record in the page list of ORV-361, in the section `inUse` and on a ground of that list (this card adds `inUse` and `photo` when ORV-371 has not), with one component that draws it. The record gains `photos`, true on a page that shows a photograph from AI. No AI call, no price, no storage, no new dependency: the icons are in `lucide-react`, which the repo has.
- **New in the engine,** pure and with tests: what each of the seven pages holds, and `text-on-picture-1` with the case of a black and white checker board.
- The line follows `book-line-1` of ORV-376. Where a line may end is ORV-361's rule. `cut-1` and `logo-room-1` are for these pages. Where ORV-361 or ORV-375 already has a rule for the same thing, theirs holds.
- The person's words are text and never markup.
- Thai and English together. No middle dot and no long dash.

## Order

The seven pages stand without a mood board and without brand words (rows 4 and 5). So this card can start as soon as ORV-361 and ORV-375 are in `develop`, and does not have to be the last one of round 4.

## Rows per PR

One PR when ORV-370 and ORV-376 are in `develop` by then. Else two. The builder writes each PR's number here before the qa walk.

1. First PR: rows 2-6, 9 and 10
2. Second PR, with the pictures and the brand's words: rows 1, 7, 8 and 11, and rows 3 and 9 again

## Rows that render nothing

None.

## Out of scope

A site or a post that can be used, a logo as a vector file, icons drawn for the brand, a choice of which photograph stands on which page, and moving pictures.

## Changelog

- v1.6 (2026-12-26): the design names where the built pages differ from it (section 5b). No row changed.
- v1.5 (2026-12-25), after the first PR (head 1c80be6): a positioning stands whole on pages 39 and 40 or not at all (row 9). The titles of pages 37, 39 and 40 in the contents, the typed name at the head of the sample website for a logo that cannot be cut, and the plain circle in the chat are taken as built.
- v1.4 (2026-12-25), after the review ORV-110 comment 11591 and after reading ORV-361's code: the design says which names of the page record this card may have to add, what the first PR leaves out while ORV-370 and ORV-376 are missing, and which functions of the book it uses. The label of AI photographs is the longer one of ORV-370. No row changed.
- v1.3 (2026-12-25), after the review of the planning documents (ORV-110 comment 11584): row 11, the photographs of the mood board are named as AI's on every page that shows one. `design.md` 1.3 has the place and the words.
- v1.2 (2026-12-25): the pages were filled with the 20 recorded AI drafts, after the look check of ORV-361 (its comment 11558). Six measures changed, listed in `design.md` section 6, and row 9 names the drafts. The rule `phrase-1` is gone: ORV-361's rule for Thai lines holds.
- v1.1 (2026-12-25): page 39 answers with the voice sample `doubt`, else `hello`, never `offer`, and its boxes hold the 160 letters of a sample. The look words of page 38 hold five of 40 letters. Both from operations' answer about ORV-376 and ORV-370.
- v1 (2026-12-25): first version, from the card. Row 4 differs from the card for page 38: without a mood board it has no picture and no word to show, so it leaves the book as every empty page does.
