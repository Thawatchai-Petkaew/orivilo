---
issue: ORV-361
spec: docs/specs/ORV-361/spec.md v2
version: 1
author: builder
date: 2026-12-24
---

# ORV-361 tech notes: the record of the 51 page book, in the engine

Contract of `packages/intent-engine/src/business/book-pages.ts`, `book-paint.ts` and `book-fit.ts`. Pure TypeScript: no model, clock or random source; keys and values only, never a sentence. `brand-book.ts` (the 12 pages of v1) stays for today's screens and now reads its state and maker rules from `book-pages.ts`; it goes when the screens move over.

## Entry and record

`bookPagesOf(view: BusinessView): BookPages`, worked out on each read, nothing stored.

`BOOK_PAGES: BookPageRecord[]` is the list: `id`, `proto`, `section` (`brand`, `logo`, `colourType` or null), `opener`, `ground` (the prototype page's ground, ORV-323 design 2.4; 26 takes `open-2`, 28 `board`, the other later slices `panels`, `paper` or `ink`), `nodes`, `asks`, `after`, `own`, `read`. A later page is one more record. A page number is its place in the list.

| Field of `BookPages` | Holds                                                                                                       |
| -------------------- | ----------------------------------------------------------------------------------------------------------- |
| `name`               | The working name, else the project's name                                                                   |
| `theme`              | `BookTheme` of the brand's colour and greys                                                                 |
| `pages`              | `BookSheet[]`: `id`, `n`, `proto`, `section`, `ground`, `mark`, `by`, `waitsFor`, `opens`, `after`, `value` |
| `contents`           | Per chapter: the opener's number and the pages that are there                                               |
| `closing`            | The pages that are there after the chapters (`notTested`)                                                   |
| `print`              | Ids of the pages that hold a value                                                                          |
| `outOfDate`          | Per chapter with a `check` page: the node to open (the first such page's)                                   |
| `sources`            | Who made each part, with its rule and model ids and page numbers. Drawn once at the end                     |

`value` is null while the board holds nothing: the page stays on screen with `mark` `open` or `skipped` and `opens`; `after` names the page it waits for (`primary`, `colours`, `typefaces`).

## Pages

| Proto, id         | Rests on                            | Empty while             | Value                                                               |
| ----------------- | ----------------------------------- | ----------------------- | ------------------------------------------------------------------- |
| 1 `cover`         | name, logo-mark                     | no name                 | name, logo, nameAlone                                               |
| 2 `contents`      | none                                | never                   | none: read `contents`                                               |
| 3, 14 openers     | logo-mark, only when a symbol shows | never                   | symbol, nameAlone                                                   |
| 4 `idea`          | core-idea                           | no idea                 | idea, remember, offer, industry                                     |
| 5 `name`          | name, architecture                  | no name                 | name, architecture                                                  |
| 6 `market`        | color, only for the own dot         | no answer and no lineup | alternatives, industry, lineup, crowded, lineupThin, own            |
| 7 `positioning`   | positioning                         | no statement            | statement, customers, problem, alternatives, value                  |
| 8 `audience`      | none                                | no answer of the three  | customers, problem, value                                           |
| 11 `personality`  | identity-frame                      | none held               | words, never, points                                                |
| 15 `logoIdea`     | logo-mark                           | no picture              | logo, idea, letter, name, coreIdea, offer (the picture's own frame) |
| 16 `primary`      | logo-mark, logo-type                | no picture              | logo, reasons                                                       |
| 18 `grounds`      | logo-mark                           | no picture              | logo, drawnColour                                                   |
| 22 `doNot`        | logo-mark                           | no picture              | logo, name                                                          |
| 23 `history`      | logo-mark                           | no drafts               | drafts, pickedId, carriedId, logo (the pick)                        |
| 26 `colourOpener` | none                                | never                   | name, script                                                        |
| 27 `colours`      | color                               | no colour               | palette, name                                                       |
| 28 `why`          | color, identity-frame               | no colour               | from, palette, name, reason, quote, neutral, canvas, points         |
| 29 `reads`        | color                               | no pair                 | pairs: fg, bg, ratio, verdict                                       |
| 30 `onDark`       | color, core-idea, name              | no colour               | palette, name, idea, offer                                          |
| 31 `colourRules`  | color                               | no colour               | palette, ratio, status                                              |
| 32 `typefaces`    | typography                          | none                    | rows, script                                                        |
| 33 `typeSizes`    | typography, core-idea               | no typeface             | rows, name, idea, offer                                             |
| 34 `thaiLatin`    | typography, core-idea, positioning  | no typeface             | rows, script, name, idea, statement, offer                          |
| 51 `notTested`    | color                               | never                   | hasLogo, ratios, compared                                           |

## Rules

- State and maker: the rules of design v1 section 3 (`bookStateOf`), over the nodes whose value the page shows. `market` and `audience` are `by: own`. An empty part sends `opens` to its step when no mark does.
- `palette` is `brand-palette-1` as the board holds it: a part it lacks is null and no default is listed. `theme` dresses a page and may use the middle greys; it is never listed as a value.
- `nameAlone` is true for a wordmark: no symbol is made up, the name stands there.
- AI readings of the answers never reach a value.

## Paint (`book-look-2`)

`bookThemeOf` maps violet to `signature`, lilac to `signatureDark`, ink to the grey set's `text.primary` (`ink`), the deepest ground to its dark `surface.sunken` (`deep`), paper to the background (`canvas`). `bookInkOf(ground)`: white, else `#16151D`, else black, the first at 4.5. `bookLargeOn(ground, colour)`: large type and shapes, 3 to 1. `bookFieldsOf(grounds)`: the order of a row of two to four fields (kept while every pair is 2 to 1) and the thin lines (under 1.25). `bookRatioOverGlow` and `bookGlowInkOf`: the ink over the whole run of a glow; where no ink reads at the page's share, the share is lowered until one does.

## Fit

`bookSetIn(text, room, name)` with `room = { steps, width, height, phoneHeight }`, the Thai rules as before. `BOOK_PAGE_BOXES` holds the boxes of the 1280 by 800 pages, from the page map's shares; a design table may replace the numbers. Smallest step 14 or more. The screens size a value's string; the record holds it unsized.

## Impact

New exports of the engine index; nothing removed or renamed there. No schema, database, route or screen changes. Left for the screens task: the words, the hue bands of page 6, the logo cut-out (ORV-375), and page 24.
