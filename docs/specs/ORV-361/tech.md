---
issue: ORV-361
spec: docs/specs/ORV-361/spec.md v3
design: docs/specs/ORV-361/design.md v3
version: 4
author: builder
date: 2026-12-25
---

# ORV-361 tech notes: the record of the 25 pages, in the engine

Contract of `packages/intent-engine/src/business/` `book-pages.ts`, `book-paint.ts`, `book-fit.ts`, `thai-phrases.ts` and `book-ring.ts`. Pure TypeScript: no model, clock or random source; keys and values only, never a sentence. `brand-book.ts` (the 12 pages of v1) stays for today's screens and reads its state and maker rules from `book-pages.ts`; it goes when the screens move over.

## What the record holds

`bookPagesOf(view): BookPages`, worked out on each read, nothing stored. A page draws from this record and from `mock/book.html`: it measures no text of the person's and chooses no colour.

| Field of `BookPages` | Holds                                                                                                                                                      |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`, `theme`      | The working name, else the project's; `BookTheme`                                                                                                          |
| `logo`               | The picked draft, else the carried one; null with none. Its pieces stand at the head of every page                                                         |
| `pages`              | `BookSheet[]`, below                                                                                                                                       |
| `contents`           | `BookColumn[]`: the three chapters, then the pages after them. Every page is listed, with `asks` on one with nothing to show; `from`, `numeral` and `bare` |
| `waiting`            | The number of pages with a mark (the contents says it on screen only)                                                                                      |
| `print`              | The pages with a value, without the opener of a chapter in which every page asks                                                                           |
| `outOfDate`          | Per chapter with a `check` page: the node to open                                                                                                          |
| `sources`            | Who made each part, with rule and model ids and page numbers. Drawn once, on page 51                                                                       |

A `BookSheet` holds `id`, `n`, `proto`, `section`, `ground` (the prototype's name of the ground), `mark`, `by`, `waitsFor`, `opens` (the node of the button), `after`, and:

- `row`: the line at the foot, `{ who, line, nodes, cut }`. `line` is `answerAt`, `goOnAt`, `waits` or `stale`; `nodes` are what it names: three at most, one on a page of several fields, never the kind of logo beside another. Null on the contents, the openers and page 51. A page with `after` also says "waits for page n" in its body.
- `corners`: the ground under each corner of the frame.
- `edition`: "ฉบับร่าง" stands beside the name.
- `logoArt`: the model id of the logo's label, on a page whose body shows the logo (`logo`) or a piece of it (`piece`). Whether there is a piece is what the cut finds (ORV-375), so for `piece` the screen decides.
- `value`: one arm for each page, `BookSheetValue`; null while the page asks. Its `set` holds the sized texts of the person (`BookText`: size, line height, lines, cut, phone size, `high`, runs).

A sentence of ours is sized by the screen with `bookSetIn(text, BOOK_PAGE_BOXES.<box>)` (`ask`, `brief`), or has the fixed size of the mock. The record holds no sentence.

`BOOK_PAGE_SHAPES` (the big shape of a page), `BOOK_FOOT` and `BOOK_PAGE_FOOT` (how wide the two ends of the foot may be) are the mock's measures.

## Parts of single pages

| Page               | What is worked out                                                                                                                             |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 cover            | `hero` (a picked name-alone logo), the name sized beside the symbol (`name`) and with none (`nameAlone`)                                       |
| openers            | `symbol`, `nameAlone`                                                                                                                          |
| 4                  | The notes that hold an answer, from the start, with their `x`                                                                                  |
| 5                  | `fromForm`; `architecture` only when answered; the three fields in their order                                                                 |
| 6                  | `ring` (`bookRingOf`, in a 640 by 539 box) only with colours of theirs and one of the brand's; the page rests on the colour only then          |
| 11                 | The words on one line or the sentence; the five bars; `neverCut`                                                                               |
| 15                 | `sumTop`; the name, and the core idea or else what they sell. With neither the page asks                                                       |
| 18                 | The fields with the logo's ink on each; two while there is no colour                                                                           |
| 22                 | The cases; the last cell's ground, 1.15 to 1.5 from the logo (`bookCloseOf`), and its ink; the typed name, 17, 15 or 13 px on a phone          |
| 23                 | A pick of an older round first; `mark`, ground and line of each column; `column` and `picture` widths                                          |
| 27, 28, 29, 30, 31 | The strip; the reasons and swatches; the pairs with ground, line and `tall`; the six dark values; the rule keys, cautions, proof, shade, lines |
| 32, 33, 34         | One field for each family; six sizes; one line for each script at one size                                                                     |
| 51                 | The pages that hold what was measured, the book's own rule ids                                                                                 |

## Rules

- State and maker: design section 5 over the nodes whose value the page shows. The openers, the contents and page 51 rest on nothing. `colours`, `reads`, `onDark` and `colourRules` rest on the personality too while a grey or the background shows; `grounds` on the colour.
- Colour: `bookThemeOf` gives the grounds, inks and mixes of design section 3 and of the mock's style block 2. `bookGlowInkOf(flood, glows, ink, symbol)` lowers a glow by hundredths until that ink reads 4.5 with the symbol on top. The cover is not measured: its words stand before x .42, on the colour or darker. `bookFieldsIn` orders touching fields and draws a line under 1.5 to 1.
- Value for dark grounds (`brand-color.ts`): a colour at 7 to 1 on `#1C1915` keeps its hex, else the first lighter value of its hue that is at 7 there and 1.5 from the colour.
- Text: `bookSetIn` is `book-fit-1` with `book-lead-1` and the phone steps 88 to 24. Where a Thai line ends is `phrase-first-2` (`thai-phrases.ts`, a port of `mock/phrase-first-2.mjs`); it takes the place of `phrase-first-1` and `thai-keep-1`. The test holds the lists, the pieces and the lines against the mock over every recorded Thai text.
- A `BookRun` of Thai text is a piece: `keep` unless it is wider than its line at the smallest step. In large type `line` says a line starts at it, on the `sheet`, the `phone` or `both`; small texts carry no `line`, and their lines are counted as running text over the pieces. Latin text is cut as before (spaces, the kept name, digits).
- `name-keep-1` and `name-keep-2` hold: a name of 24 letters or less that fits the phone's line at its smallest step is one word; a wider one, and the name alone, break at their groups.
- `book-fit-1` for Thai also asks that a phrase of 8 em or less, and a stretch of 8 em or less (9.4 on a phone), stands on one line, and that a longer stretch takes at most one line for every 8 em of it.
- A box may name its own `phoneSteps`, `face` and `lead`: the typed name of page 22 does.
- A Latin or two-script name of 120 characters fits `cover`, `coverDarkInk`, `coverNoSymbol` and `nameRun`; their last steps are 36 (cover) and 50 (name run).
- AI readings of the answers never reach a value.

## One book on every machine

`Intl.Segmenter` gives the words, and its dictionary belongs to the engine that runs it. The record is made by `bookPagesOf` on the server, and a person's text travels as pieces and marked lines; what draws the record puts them down and cuts nothing again. So `bookPagesOf` must stay on the server, also for the board's cards and the viewer (B3): the browser takes its result as data. Our own large sentences (the question of a page that asks, the brief of a logo) are sized the same way: `bookSaysOf(book)` (`brand-book-says.ts`, no `"use client"`) gives them as `BookText` for both languages, the route calls it beside `bookPagesOf`, and `BrandBookScreen` and `BrandBookPage` take the result as `says`. The viewer (B3) has to be handed both. The rows of the mock and the sweep of recorded texts run in CI on the server's Node, so a new dictionary shows there.

## Version 3 of the design: what the pages task takes in

| Value                               | Meaning, and what the page does with it                                                                                             |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `run.line`                          | A line starts at this run on the named form: the page puts its break there, and `<wbr>` between two pieces stays for a narrow phone |
| `text.high`                         | The text starts 12 units (12 px on a phone) lower under a label; on page 34 its box is 12 less high                                 |
| `note.size`, `note.maxLines` (p. 4) | 18 in three lines, else 16 in four; with four in one, the notes start at .705                                                       |
| `set.words` (page `personality`)    | No comma; half a size between two words, nothing after the last; drawn in pieces, one `phoneSize` for all                           |
| `value.close` (page `doNot`)        | The ground and ink of the last cell; with seven cases that cell takes two places and the corner its ink                             |
| `pairs[].tall`, `corners` (`reads`) | Up to three pairs are all tall, in one row                                                                                          |
| `fields[].share` (`colours`)        | Null unless background, text and main colour all stand: then no numeral                                                             |
| `row.nodes` (`history`)             | The first step alone                                                                                                                |
| `sizes[].text` (`typeSizes`)        | Always fits its row; `sizes[].cut` is gone                                                                                          |
| `value.nameFits` (`colourRules`)    | False: the sheet shows the sample letters in the bar in place of the name                                                           |
| `lines` (page `thaiLatin`)          | One size, both lines within 300 units, 288 under a high mark                                                                        |

The table below is the one of the early read. Where it says 44 units after a word, `sizes[i].cut`, or end corners `signature`, the table above holds.

## What the screens read after the early read of the book

Names as in `BookPages`. The record is done; the screens task takes these in.

| Finding     | Value                                                  | Meaning, and what the page does with it                                                                                                                                                                                                                                                     |
| ----------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S2          | `set.words[i].phoneSize` (page `personality`)          | The phone size of the whole row, one for every word: the first of `BOOK_PHONE_STEPS` at which the widest word fits 288 px. It was always 44. The page sets `--bk-sp` from it, not by hand. `set.words` is null when the row, with 44 units after each word and 9 between, does not fit 1178 |
| S6          | `runs` of a `BookText` from `bookSetIn`                | A name too wide for the phone's line comes as several runs, or as plain text. The page draws the runs as given and adds no `nowrap` of its own around the name                                                                                                                              |
| S9          | `value.sumTop`, `value.idea` (page `logoIdea`)         | `sumTop` is where the sum starts, in units: 330 with a brief, 200 without. The stylesheet reads `--bk-top`. `idea` null means there is no brief, so no label of the brief stands either                                                                                                     |
| P8          | `sheet.corners` (page `reads`)                         | With fewer than three pairs both end corners are `signature`, the page's own ground, since no field stands there. The page takes the ink of each corner from this list, as before                                                                                                           |
| P9          | `value.script`, `lines`, `rules` (page `thaiLatin`)    | `thai` gives one Thai line in the `pairLineOne` sizes and the rules `two` and `marks`. The page takes the title `pairing.thai` and counts two scripts only for `thai-latin`                                                                                                                 |
| P10, S5, T2 | `neverCut`, `sizes[i].cut` (new), `row.cut`            | `neverCut`: how it should never feel, set bold, is wider than 960 units. `sizes[i].cut`: a reading row of page `typeSizes` is wider than 914 units. Both make `row.cut` true. The phone form shows these texts whole, so the screens task hides that sentence there                         |
| S3, S4, S7  | `size`, `phoneSize`                                    | Some sizes change: a Latin name of several words is larger, a text with kept runs may be one step smaller, a very long name has smaller steps                                                                                                                                               |
| P1          | `theme`, `value.neutral`, `value.canvas` (page `why`)  | With a colour of the person's and a drafted personality, the grounds and reasons 2 and 3 come from the drafted values (`color.drafted` of the view)                                                                                                                                         |
| P3          | `value.architecture` (page `name`)                     | `single` as soon as "stands alone" is answered, also before positioning is agreed                                                                                                                                                                                                           |
| P4          | `value.by` (page `why`)                                | `draft` only for an AI draft of the personality, current or out of date                                                                                                                                                                                                                     |
| P6          | `value` of page `market`, `measured.rivals`, `sources` | Page 6 asks with no answer and no ring. `rivals` is null when nothing was compared. The sources name no page that holds nothing                                                                                                                                                             |

## The pieces of the logo on a page (decided 2026-12-25)

- **The browser cuts, once for each picture.** One hook, `useLogoKit(src)`, reads the picture through today's same-origin draft route, draws it on a canvas of its own, scaled down to `LOGO_BOUNDS.longSidePx` when it is larger, and calls `cutLogo`. The answer is kept for the life of the page in a map by `src`, so 31 pages, the cards on the board and the viewer share one reading. Nothing is stored and no new route or package is needed.
- **While it works** the page leaves the logo's place empty with the words around it standing, never the picture on white first: a white field that vanishes would read as a fault. After 4 s, or when the picture cannot be read, the `none` form of design section 4 stands.
- **The same kit everywhere on a page:** the big shape, the header's small symbol, the fields. Ink per piece comes from the record (`logo`, `lit`, `ink`), never from the picture.
- **`kit` can be handed in,** so stories and tests draw from `logo-kit-fixtures.ts` with no picture and no canvas.
- **Print and download wait** until the reading has ended, and the button says so when that takes more than half a second.
- A picture that a person may not read any more (404) reads as `none`; no error of the route reaches the page.

## The screens of the pages (task B2)

`BrandBookPage` (`packages/design-system/src/examples/brand-book-page.tsx`) draws one page at whatever width it is given, so the long page, a card and the viewer share it. Props: `book` (`BookPages`), `sheet` (one of `book.pages`), `sources` (a draft's id to its same-origin address), `kits` (kits handed in, for stories and tests) and `heading` (`h2`, or `h3` in the viewer). One file for each chapter (`brand-book-brand`, `-logo`, `-colour-type`, `-closing`); `book.css` holds the mock's rules scoped to `.bk-page`.

`BrandBookScreen` takes `book` and `pictures` (`LogoImages` of `apps/web`: `sources` and the downloadable `picture`).

Values the record gained for the screens:

- `BookPages.logo`, above.
- `BookPages.cuts`: what the cut is told of each picture a page draws, by draft id (`nameAlone` when the frame the picture was drawn from has the logo type `wordmark`, `name` as that frame has it). `useLogoKit(src, kit, about)` hands it to `cutLogo` and keeps one reading for each address and `about` (ORV-375, "What the board knows").
- `BOOK_BRIEF_IDEAS`: the eight ideas of a logo draft, each with a sentence in the two languages (design section 8). A picture from before briefs were kept gives `idea: null`.
- `nameRoom` on page 4: false when the core idea takes the place under it where a logo that is the name alone would stand. Where it can be, the idea is fitted into the 250 units above that place without being cut; else it is set in its full box and the page has no big name.
- The words a colour starts from (page 28) are `carried.quote` of the Colour node, so a pick from an older draft keeps them. `rules` is the only source with a curated value for dark.
- Page 6's ring: a label holds two names at most, each on its own line, then `more`; labels that would stand on each other become one; a name over its room is shortened further; near-black and near-white brands stand three at most with the rest counted (`greysMore`), their row moved down under a label that reaches it. `BOOK_RING_BOX` is 559 high.
- `BOOK_PAGE_FOOT.contents.last` is 262, one column: the label of the logo stands on the contents too, which show a piece of it.

## What the pages do with version 3

- **Lines:** `Runs` puts `data-line` on the piece a line starts at, `book.css` draws the break (`::before`) for the form on screen, and a sized text has no `text-wrap: balance` in Thai.
- **The row at the foot:** `footFitOf` (`brand-book-text.ts`) says from the letter widths what the sheet leaves out; the phone form shows all of it.
- **The logo's reading:** the 4 seconds count from the picture's arrival and a form once taken stays for the life of the browser page. The cut itself is one synchronous call, so the slow form needs a cut that yields.
- **Print** waits for every picture and every cut, 15 s at the most.
- **The board** takes `openStep`; `app/business/[projectId]/page.tsx` accepts `?step=` only when it is the id of a node of the view.
- **Impact:** `BrandBookPage` requires `says`; `BrandBookScreen` requires it with `book`; new export `bookSaysOf`; `BusinessBoardScreen` gained `openStep`. No schema, route, database or token change.

## After the first review (ORV-361-review-1, security-1)

- **Sources** name the architecture only while page 5 tells it.
- **Names** of pages 13 and 24 follow their second form: "On two grounds" (new key `book.page.groundsTwo`) and, with one script, that page's own "Latin letters" or "Thai letters". `titleOf` takes the book.
- **Phone:** a field of page 19 grows with its text; the pages that ask take the ink in an opener's list; the ratio of rule 3 goes under a name it does not fit beside; the sentence about the piece wraps on the cover.
- **The row at the foot** drops a part that fits its room by less than 6%. The history page lets the brand's name in the foot be cut with an ellipsis.
- **The audit** also fails on a parted Latin word and on a cut with no ellipsis. Where two lines of ink meet by 4 px or less, it decides on the pixels: Linux places and bounds glyphs a few pixels apart from a Mac.
- **One read** cuts each Thai text into phrases once (`bookCutOnce`), and `book-cost.test.ts` bounds its time.
- **Room:** a large text may run 5.5% past its box (`.big` in `book.css`), so letters a browser draws wider add no line.
- **Not held** with letters 5% wider than here: on page 19 the ratio touches the sample letters, page 6 can clip a name in the ring, and a numeral of 128 px over a glow reads 4.2.

## After the second review (ORV-361-review-2) and the run on Linux

- **Line heights** follow the fonts' own measures; `design.md` section 8 lists each. `brand-book-lines.test.ts` holds them without a browser, with the hashes of the four Thai font files.
- **Ring:** `BookRing.labels[].line` is new, the distance between the lines of a label (17, or 26 with a Thai name or a line that counts the rest, which is Thai on a Thai page).
- **English:** `book-fit-1` counts a large English line at .945 of its box, the row of words too; `.big` runs past its box only in Thai.
- **The audit** paints a marked `tspan`, and counts a cut from below as said only on a `-webkit-box` with a line clamp.
- **Not seen on Linux.** Run here with every letter spaced .03 em wider and every mark's ink 1 px taller each way: one finding stays, the numeral "02" of the logo opener on a phone reads 4.31 to 1. This does not show Linux's own hinting or line breaks.

## After the second sign-off and the third review (ORV-361-signoff-2, ORV-361-review-3)

- **Room for letters 5% wider** (held by stories that draw every letter .03 em wider, and by tests): a row of page 32 fills 868 of its 914 units at most; on page 24 a rule's words run 12 units into the gap and the margin and its name is one line; a Latin name typed on page 14 has the whole cell on a phone and breaks before it passes it.
- **Page 24's foot and line heights are unchanged**, and so are every `line-height` of `book.css` and the foot: pages built on this book count them.
- **Moved on a sheet:** reasons 2 and 3 of page 18 and their lines 12 units up; the logos of the last row of page 14 are 88 units high (100 before); the closing line of page 25 stands in the start column, 274 wide.
- **Ring:** `labels[].line` is 26 also for a label that counts the rest. **`name-keep-2`** has ริม, so "คุณยายริมคลอง" is one group.
- **Fixtures:** `FIVE_MAKERS` and `SIX_MAKERS`. **Audit:** the note of page 23 stands its line distance under a brief; a word wider than its line is measured with its letter spacing.

## Impact

- Version 3: `BookRun.line` and `BookText.high` are new, `BookTypeSize.cut` is gone, `value.nameFits` of `colourRules` is new, `bookCloseOf`, `bookFitsIn`, `bookSetLinesOf` are new exports, and `BOOK_SMALL_WORDS` left the engine index with `thai-keep-1` (no app or package imported it; the new set of 38 is in `thai-phrases.ts`). Sizes and lines of Thai change everywhere, the older book included: page 4.2 of v1 now cuts the tea brand's third text at three lines.
- Engine index: new `book-ring.ts`. Changed: `BookTheme` (more fields), `BOOK_PAGE_BOXES` (new keys), `bookSetIn` (new line heights and phone steps), `bookGlowInkOf` (takes the ink and the symbol), `BOOK_EDGE_UNDER` 1.5, `BookPages.contents` (was per chapter, with `closing` beside it), the values of `positioning`, `audience`, `primary`, `name` and `colourOpener`. No screen reads any of these yet.
- Seen on today's screens: the value for dark grounds of a person's or a drafted colour is lighter (ORV-363 takes the same rule), the old book draws its line between grounds from 1.5, and "คน" and numbers no longer break.
- No schema, database, route or token changes. Left for the screens task: the words, the pieces of the logo (ORV-375), page 24.
