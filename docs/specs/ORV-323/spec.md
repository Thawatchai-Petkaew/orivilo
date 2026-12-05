---
issue: ORV-323 (https://tpetkaew.atlassian.net/browse/ORV-323)
lane: L, as the card states it (asset licensing, since generated images enter the repo and the images rule of ORV-274 changes); G1 and G2 pass under the owner's POC delegation (ADR 0012 decision 4)
mode: POC mode short spec (`.claude/skills/ovl/SKILL.md`, section "POC mode")
version: 1.8
---

# ORV-323: the prototype's brandbook becomes the ORIVILO brand guidelines v1.6, 51 pages in five parts

## Goal

On 2026-12-02 the owner asked for the Storybook prototype's brandbook to match the published page
"ORIVILO Brand Guidelines Draft" v1.6 (his words are on the card). He called the page complete and
said it holds examples of the UI as it should be. Today the canvas's Brandbook chapter holds the
v1.5 book: 12 pages in four parts. This story replaces it with the page's 51 pages in five parts,
in English and Thai, with every product screen in it composed from live components.

Sources, in this order:

1. The survey of the page against the prototype, sheet by sheet:
   `.claude/generated-images/2026-11-30-orv-323-brand-book/survey.md` (main checkout, untracked).
2. The page itself, the source of every sheet's text:
   `.claude/generated-images/2026-11-30-orv-323-brand-book/brand-guidelines-v1.6.html` (main
   checkout, untracked; 472 lines, 7.8 MB; read with a pattern, never whole).

This spec is not a guard on a tool call, so the guard frame does not apply.

## The whole structure

**The book, top level.** Five parts, 51 pages. The v1.5 book has four parts and 12 pages (cover 2,
logo 3, colour 4, use 3).

| Part               | Pages    | Count | First page |
| ------------------ | -------- | ----- | ---------- |
| Opening            | 01 to 02 | 2     | 01         |
| 01 Brand           | 03 to 13 | 11    | 03         |
| 02 Logo            | 14 to 25 | 12    | 14         |
| 03 Colour and type | 26 to 34 | 9     | 26         |
| 04 In use          | 35 to 51 | 17    | 35         |
| All                | 01 to 51 | 51    |            |

**Per part, against the prototype** (survey section C). Same: the v1.5 book has the same sheet.
Older: the v1.5 book has an older or different version. Elsewhere: the content is on the canvas
outside the book (a node, a board piece or a live page). New: nowhere in the prototype.

| Part               | Same | Older | Elsewhere | New | Pages that are new                 |
| ------------------ | ---- | ----- | --------- | --- | ---------------------------------- |
| Opening            | 0    | 2     | 0         | 0   |                                    |
| 01 Brand           | 0    | 1     | 6         | 4   | 03, 06, 09, 10                     |
| 02 Logo            | 1    | 4     | 5         | 2   | 22, 25                             |
| 03 Colour and type | 1    | 2     | 3         | 3   | 30, 31, 33                         |
| 04 In use          | 0    | 2     | 6         | 9   | 36, 37, 38, 39, 43, 44, 47, 48, 50 |
| All                | 2    | 11    | 20        | 18  |                                    |

W1 and W2 work these numbers.

**Kinds of example in the book.** Four kinds carry pictures or screens; every other page is type
and drawn shapes on a ground.

| Kind                        | Pages                                          | Count |
| --------------------------- | ---------------------------------------------- | ----- |
| Live product screen or part | 12, 24, 28, 30, 31, 36, 38, 39, 40, 41, 42, 49 | 12    |
| Mockup on an AI scene       | 36 (tiles), 41, 43, 44, 45, 46, 48             | 7     |
| Drawn layout                | 45 (share card), 47                            | 2     |
| Glass key visual (rendered) | 01, 03, 04, 07, 09, 14, 26, 35, 36, 37, 47     | 11    |

A page can hold more than one kind (36, 41, 45, 47). Since v1.7 the live product screens are the
pages of design 15.15.3's live frames and page 49 (`book-live-1`).

**Pictures.** The page embeds 21 rasters (16 JPEG, 5 PNG). Under `book-live-1` and `book-scenes-1`
only 9 new files enter the repo: 4 blank AI scenes and 5 glass renders. The 3 screenshots become
live frames, the 4 composites are rebuilt from live pieces on their scenes, and the 5 thumbnails
of page 36 are crops of the records (survey, "Estimated size of the update").

## What is real

- **Live:** every product screen and product part in the book is the catalog component or the
  canvas's own page-local drawing rendered in the story (`book-live-1`).
- **Copied by hand:** every sheet's text, from the page, word for word in English; the Thai is
  written for this story (`book-text-1`). The brand data stays ORIVILO's sample brand data.
- **Rendered by a committed script, no image model:** the five glass key visuals, from the mark's
  geometry (`book-glass-1`).
- **Made with AI, outside the repo:** the four new blank scenes and the seven pictures the canvas
  already holds. Every artwork and screen on a scene is live and laid on (`book-scenes-1`).
- **Computed at render:** the contrast ratios of page 29, the hue of page 06, the glass values of
  page 38 and the times of pages 25 and 50 (W8 to W12).
- **Simulated:** the canvas flow. Nothing in the book is interpreted, generated, screened, tested
  or exported by ORIVILO. The book is a draft and says so on every page (`book-labels-1`).
- **No model call** anywhere in this story.

## Rules

Each rule is defined here once; other sections name it.

### book-structure-1

The book is the `BOOK` records of `orivilo-canvas.data.ts`: 51 pages numbered 1 to 51, each at
1280 x 800, in five parts with the ids `opening`, `brand`, `logo`, `colour`, `use` and the page
ranges of "The whole structure". The page order and each page's title are the page's. The contents
page, every opener's page list, the furniture page number and the preview captions read their
numbers from the records, never from a typed number. The book's preview sequence `book` has 51
pages; the eight sequences have 6, 3, 2, 6, 8, 51, 2 and 3 pages, 81 in all (W3). The four book
nodes keep their ids and places and open: `bb-cover` page 1 count 51, `bb-logo` page 14 count 12,
`bb-colour` page 26 count 9, `bb-use` page 35 count 17 (W4); the Brand part is reached from the
cover node and from the contents (open question 4). The board keeps 31 nodes, 36 edges and 14
result nodes. The node titles name v1.6 and the parts' new numerals (open question 12 for the
words).

### book-text-1

Every string on a sheet is the page's text, word for word, in English, and comes from the locale
catalog under `orvCanvas`, with its Thai in `th.ts` under the same key. The Thai is written as
Thai, not translated word by word, with no tracking and no text transform. The page's 16 Thai
samples (pages 04, 05, 12, 13, 33, 34 and 39) render as Thai in both locales, as data. The page's
chrome is not brought: the intro, the toggle button and every capline (title note, mono note and
chip), so no layout reference to another brand (the capline names Lendo, Suno, Caixa, Discord and
Strux) enters the repo. Hex values, sizes, weights, times, version keys and product names are data
and render as written. No middot and no em dash.

### book-labels-1

Every page's footer says "ORIVILO v1.6, draft" with its page number, and the book's preview
caption says v1.6, draft. Each label of this closed list stays on its page, word for word, in both
languages: the survey's list "Honesty and draft texts on the page" for pages 05, 06, 08, 10, 11,
12, 23, 25, 29, 33, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48 and 51. A page that the page
marks draft, proposal, open question, under review or not tested keeps that state; this story
decides no brand matter the page leaves open. Page 36 has no words; its preview caption carries
its label (open question 6). No text says ORIVILO interpreted, generated, screened, tested or
exported anything, and no rating, score, price claim or success state appears without data (page
06 follows `book-market-1`).

### book-live-1

Every page or app screen in the book is a live frame of real components, never a screenshot
(ORV-274 `live-only-1`, ORV-309 `canvas-image-1`). The members:

- Page 12: the four sample nodes are live `CanvasNode`s on a present board.
- Page 24: the two browser tabs are the In use window piece's tab, one light and one dark.
- Page 28: the palette and history nodes are live `CanvasNode`s, as on the Colour chapter.
- Page 30: a live mini screen with `Button`s on the `orivilo` profile, dark.
- Page 31: live `Button`s and feedback parts on the `orivilo` profile, in three frames in the mode
  of the ground each sits on, light, dark, light (row 19).
- Page 36: the board screen of the phone tile, `PhoneBoardScreen` at 390, dark, in the crop of
  `scene-two-phones` (design 15.7 F36).
- Page 38: the live board, dark, in the frame, under a command sheet the page draws from the
  command menu's own recipe classes (`ds-command` and its parts), words and command registry, since
  `CommandMenu` cannot be mounted in a frame (design 15.7, ORV-332 comment 11010).
- Page 39: a drawn notification with a live `Button`, the window piece's tab bar, the app icon
  tile, and the command sheet of page 38 with three rows, with sample content (design 15.7, ORV-332
  comment 11010).
- Page 40: the In use window piece (`TopNavigation` and the live board) at the page's size.
- Page 41: the phone board at 390 (ORV-312) and the drawn home screen of piece C, laid on
  `scene-two-phones` (`book-scenes-1`).
- Page 42: `OriviloLanding`, live, in the canvas's language.
- Page 49: the glyphs of `ICON_SET` from `icons.tsx`, at the stroke `icons.tsx` sets.

Each live frame is `inert` and `aria-hidden`, sets `data-design-profile="orivilo"` and its own
`data-mode` (open question 11 gives the mode per page), and holds no `img`, no `picture` and no CSS
`url()`. A mark is the `Logo` component or SVG from `GEOMETRY`.

### book-action-1

Page 31's rule that violet is the brand's main action is the sample brand's own rule and stays:
the `orivilo` profile keeps its violet action. The Studio's own primary action is ink (ADR 0025 on
the ORV-322 branch); that is the Studio's chrome and does not reach a book page. The book's grounds
follow `book-paper-1`.

### book-paper-1

The book's grounds are the sample brand's own colours (paper #F4F4F0, ink #16151D, violet #7A22C7),
drawn through the tokens of the brand profile `orivilo` (design 2.3 and 2.4), never
through the Studio's set. ORV-322 moved eight light values of the Studio to a grey with no hue
(owner, ORV-322 comment 10942); the brand profile restated no surface and followed it (ORV-52 diff
d-13, a main session decision, ORV-322 comment 10946 decision 3), so the book's paper rendered as
the Studio's #F4F4F4. That decision is withdrawn. The brand profile (`src/profiles/source/orivilo.json`)
restates the light value of these eight tokens with the warm grey step each read before ORV-322
(ORV-322 design R1-B.1); the dark value of each stays the base set's:

<!-- prettier-ignore -->
| Token | Light value |
| --- | --- |
| `surface.raised` | `gray.25` #FCFCFA |
| `surface.canvas` | `gray.50` #F4F4F0 |
| `surface.board` | `gray.100` #F2F1EC |
| `surface.sunken` | `gray.150` #EBEAE4 |
| `surface.hover` | `gray.200` #E3E2DC |
| `surface.disabled` | `gray.200` #E3E2DC |
| `border.control-hover` | `gray.300` #C6C5CC |
| `action.primary-disabled` | `gray.300` #C6C5CC |

So the brand's paper is #F4F4F0 wherever the brand profile draws, while the Studio's own set
(`neutral`) stays hue-free as ORV-322 `uil-brand-1` sets it. The brand profile then overrides 21
tokens (ORV-52 `orv52-tokens-1`) and ORV-52's diff row d-13 is withdrawn. No primitive, no
semantic name and no base value changes. The main session decided this under the owner's POC
delegation (open question 15).

### book-glass-1

The five glass key visuals `glass-front`, `glass-hero`, `glass-close`, `glass-low` and `glass-side`
are images made by the committed script `packages/design-system/scripts/glass-mark.mjs` from the
mark's geometry (ring radius 52.5, stroke 30, opening 110 degrees, dot radius 19; W10), with no
image model. A glass render is atmosphere and never stands in for the logo: where a page shows the
logo as identification, it is `Logo` or SVG from `GEOMETRY`. A glass render carries the label the
page gives it (page 37) and no other. The script runs by hand, reads no absolute path, and writes
files that meet `book-images-1`; run again, it writes the same ids at the same sizes.

### book-scenes-1

An AI scene enters the repo as the blank scene, re-encoded within `book-images-1`; the real artwork
or screen is laid on it live, over the scene's measured quad, by a plain scale and translate (no
`matrix3d`, no `perspective`, as ORV-309 C5). Every picture with a real thing laid on says Mockup,
and every AI picture sits under an AI label, in the words of `book-labels-1`. The four new scenes:
`scene-two-phones` (page 41), `scene-poster` (page 43), `scene-panel` (page 44), `scene-badge`
(page 48). Page 45 uses `brand-hero`; page 46 uses `scene-card` and `scene-sign` with their ORV-308
lockups; page 36's tiles are crops of these records by one scale and one translate, with their
laid-on art (design 15.2.5). Page 48 shows no person's name. The scene `c-light` is not on the page and does not enter (open question 8).

### book-images-1

The canvas uses these 16 images and no other: kept `brand-hero`, `direction-team`,
`direction-making`, `direction-place`, `scene-card`, `scene-sign` and `scene-phone`; new AI scenes
`scene-two-phones`, `scene-poster`, `scene-panel` and `scene-badge`; new glass renders
`glass-front`, `glass-hero`, `glass-close`, `glass-low` and `glass-side` (W6). Each is a WebP at
`packages/design-system/.storybook/static/orv-274/<id>.webp`, at most 400 KB, longest side at most
1600 px (W7), with a record in `orivilo-canvas.data.ts` and, beside the file, its prompt
(`<id>.prompt.md`, the text sent to the image tool, word for word) or, for a glass render, its
maker record (the script path and the view's parameters). Each AI record keeps the fields and the
check of ORV-274 `images-1`; a new scene's prompt bans text and marks on its "Nothing else in the
scene:" line. A glass record has the treatment `render`. Each scene with laid-on art has its quad.
Every `img` carries `width`, `height` and `alt` from `orvCanvas.image.alt.<id>` in both languages.
An image that fails a check is not committed. A missing file shows the missing state and no `img`.

### book-market-1

Page 06 shows the hue ring by colour family, ORIVILO's own hue computed from its violet (W8), and
the page's "Open question" box. A product name shows; a product's price shows only where a
knowledge entry under `docs/knowledge` backs it with a source and a date. Today no entry does (a
search for "Looka" in `docs/knowledge` finds none), so the prices are left out. The owner accepted
this on 2026-12-02 (open question 1, decided). Where each family's name sits on the ring, and
the checks that keep the names clear of the ring's lines (row F8), are `design.md` section 13.6 at
version 1.3; this rule does not restate them.

### book-place-1

The book stays in the canvas's Brandbook chapter (`05 Brandbook`) and its preview sequence; no new
story file and no new page.

## Acceptance criteria

Files: `packages/design-system/src/examples/orivilo-canvas.data.ts`, `orivilo-canvas.tsx`,
`orivilo-canvas.stories.tsx`, `orivilo-canvas.test.ts`; the locale files `en.ts` and `th.ts`; the
static folder `.storybook/static/orv-274/`; the new script `packages/design-system/scripts/
glass-mark.mjs`. A row names a sheet by number and title; its text is the page's, word for word, in
English, with its Thai in the catalog (`book-text-1`). Suggested story names: `PreviewBookOpening`,
`PreviewBookBrand`, `PreviewBookLogo`, `PreviewBookColour`, `PreviewBookInUse` (English), each with
a `...Thai` twin and an `...At360` twin, so no one play pages all 51 pages (CI time). Since v1.3
the Thai twins of Brand and Logo are two stories each, `PreviewBookBrandThai` with
`PreviewBookBrandThaiEnd` and `PreviewBookLogoThai` with `PreviewBookLogoThaiEnd`, which together
read the part's pages, for CI's 60 s test limit. From v1.5, slice S2 adds the stories
`PreviewBrandbookFourth`, `InThaiBrandbookFifth`, `PreviewBookColour`, `PreviewBookColourThai`,
`PreviewBookColourThaiEnd`, `PreviewBookColourAt360`, `PreviewBookColourDark` and
`MissingGlassColour` (design 14.14.3). From v1.5, for every row: a play a Check cell
names may be split into parts when CI's time limit requires it; the row is then read on the parts,
whose ranges `expectRangesMeet` proves cover the row's pages once. From v1.7, slice S3 adds the
stories `PreviewBrandbookFifth`, `PreviewBrandbookSixth`, `InThaiBrandbookSixth`,
`InThaiBrandbookSeventh`, `DefaultSequencesBookThird`, `DefaultSequencesBookFourth`,
`PreviewBookInUse`, `PreviewBookInUseEnd`, `PreviewBookInUseThai`, `PreviewBookInUseThaiSecond`,
`PreviewBookInUseThaiEnd`, `PreviewBookInUseAt360`, `PreviewBookInUseAt360End`,
`PreviewBookInUseDark`, `MissingScenes` and `MissingScenesBadge`, and removes
`PreviewBookPaperEarlierEdition` and `PreviewBrandbookAt360` (design 15.15.3).

From v1.7 the base text of each row, the text outside its "After S1:" and "After S2:" statements,
states the final 51-page book (design section 15, ORV-332 comment 11010). The "After S1:" and
"After S2:" statements describe the interim books of PR 268 (31 pages) and PR 273 (37 pages) and
are not walked on the final book; neither is a sentence of rows 4, 5, 7 and 33 that opens "Since
v1.3" or "On S1's head", which records the plays of PR 268.

<!-- prettier-ignore -->
| # | Given | When | User sees | Data effect | Check | Slice |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | The data module | The unit test runs | Not a screen | `BOOK` holds 51 records numbered 1 to 51, every one a v1.6 page; parts `opening` 1 to 2, `brand` 3 to 13, `logo` 14 to 25, `colour` 26 to 34, `use` 35 to 51; first pages 1, 3, 14, 26, 35; `BOOK_FRAME` 1280 x 800 (`book-structure-1`, W1; design 15.1, 15.15.3). After S1 (design 12.3): `BOOK` holds 31 records numbered 1 to 31; parts `opening` 1 to 2, `brand` 3 to 13, `logo` 14 to 25, `colour` 26 to 28, `use` 29 to 31; first pages 1, 3, 14, 26, 29; `BOOK_FRAME` 1280 x 800. After S2 (design 14.1, 14.14.3): `BOOK` holds 37 records numbered 1 to 37; parts `opening` 1 to 2, `brand` 3 to 13, `logo` 14 to 25, `colour` 26 to 34, `use` 35 to 37; first pages 1, 3, 14, 26, 35; `BOOK_FRAME` 1280 x 800 | The structure test of `orivilo-canvas.test.ts`, holding the 51 records, the parts' ranges and first pages and the frame of design 15.15.3 (design 15.15.1 item 1 gives it no new name). After S1: "holds the interim book: 31 pages numbered 1 to 31 in five parts (spec rows 1 and 2, S1)". After S2: the same structure test holding the 37 records and the parts' ranges of S2 (design 14.14.1 item 1 gives no new test name) | S1 (interim counts), S2 (interim counts), S3 (final) |
| 2 | The data module | The unit test runs | Not a screen | Sequences 6, 3, 2, 6, 8, 51, 2, 3, total 81; `bb-cover` 1/51, `bb-logo` 14/12, `bb-colour` 26/9, `bb-use` 35/17; 31 nodes, 36 edges, 14 result nodes unchanged (W3, W4; design 15.1, 15.15.3). After S1 (W5, design 12.3): sequences 6, 3, 2, 6, 8, 31, 2, 3, total 61; `bb-cover` 1/31, `bb-logo` 14/12, `bb-colour` 26/3, `bb-use` 29/3; 31 nodes, 36 edges, 14 result nodes unchanged. After S2 (W5, W14, design 14.1, 14.14.3): sequences 6, 3, 2, 6, 8, 37, 2, 3, total 67; `bb-cover` 1/37, `bb-logo` 14/12, `bb-colour` 26/9, `bb-use` 35/3; 31 nodes, 36 edges, 14 result nodes unchanged | The three tests of `orivilo-canvas.test.ts` that hold these counts since S1, "has 14 nodes with open and 8 sequences of 6, 3, 2, 6, 8, the book's, 2 and 3 pages", "keeps each open.page inside its sequence, and the book nodes at their part's first page and count" and "opens each book node from its part's records", holding the counts of design 15.15.3. After S1: "has 14 nodes with open and 8 sequences of 6, 3, 2, 6, 8, the book's, 2 and 3 pages", "keeps each open.page inside its sequence, and the book nodes at their part's first page and count" and "opens each book node from its part's records". After S2: the same three tests, holding the counts of S2 | S1, S2, S3 |
| 3 | Story `BrandbookChapter`, English and Thai | Rendering; opening each book node | The four book nodes with v1.6 titles, the new part numerals and their page counts 51, 12, 9 and 17, read from the records; each opens the preview at its first page (design 15.1). After S1: the counts are 31, 12, 3 and 3 (design 1.3). After S2: the counts are 37, 12, 9 and 3 (design 14.1) | Opened pages are `[1, 14, 26, 35]`. Node accessible names carry the counts 51, 12, 9 and 17 (design 15.15.3). After S1: opened pages `[1, 14, 26, 29]`; the counts 31, 12, 3 and 3. After S2: opened pages `[1, 14, 26, 35]`; the counts 37, 12, 9 and 3 (design 14.14.3) | `BrandbookChapter` play and its Thai twin, the counts read from the records (design 15.1, 15.13). After S2: the same two plays, the counts read from the records (design 14.1) | S1, S2, S3 |
| 4 | Story `PreviewBrandbook` | Opening the book; next; last; next again | The count reads "1 / 51", then "2 / 51", then "51 / 51", then wraps as the dialog does today. Each page's caption is its title; the second line names v1.6, draft: on the 50 pages but 36 it reads "ORIVILO brand guidelines v1.6, draft" / "แนวทางแบรนด์ ORIVILO v1.6 ฉบับร่าง", on 36 "ORIVILO brand guidelines v1.6, draft. Mockups: real screens and the logo on AI pictures." / "แนวทางแบรนด์ ORIVILO v1.6 ฉบับร่าง ม็อกอัป: หน้าจอและโลโก้จริงบนภาพที่สร้างด้วย AI" (design 15.1, open question 6). After S1: the count reads "1 / 31", "2 / 31", then "31 / 31"; the second line names v1.6, draft on pages 1 to 25, and on pages 26 to 31, the six v1.5 pages, reads "An earlier page, ORIVILO v1.5. It stays until this part's v1.6 pages arrive." / "หน้าจากฉบับก่อน ORIVILO v1.5 ใช้ไปก่อนจนกว่าหน้าฉบับ v1.6 ของส่วนนี้จะมาแทน", on page 30 "An earlier page, ORIVILO v1.5. Mockups: real screens and the logo on AI pictures." / "หน้าจากฉบับก่อน ORIVILO v1.5 ม็อกอัป: หน้าจอและโลโก้จริงบนภาพที่สร้างด้วย AI" (design 1.2 and 1.6). After S2: the count reads "1 / 37", "2 / 37", then "37 / 37"; the second line names v1.6, draft on pages 1 to 34, and on pages 35 to 37, the three v1.5 pages, reads on 35 and 37 "An earlier page, ORIVILO v1.5. It stays until this part's v1.6 pages arrive." / "หน้าจากฉบับก่อน ORIVILO v1.5 ใช้ไปก่อนจนกว่าหน้าฉบับ v1.6 ของส่วนนี้จะมาแทน", on 36 "An earlier page, ORIVILO v1.5. Mockups: real screens and the logo on AI pictures." / "หน้าจากฉบับก่อน ORIVILO v1.5 ม็อกอัป: หน้าจอและโลโก้จริงบนภาพที่สร้างด้วย AI" (design 14.1) | Captions read `BOOK` titles; the second line is `preview.bookSub` on every page but 36, where it is `preview.bookSubUse`; no `preview.bookSubOld` or `preview.bookSubOldUse` key remains (design 15.1, 15.15.3). After S1: `preview.bookSub` on pages 1 to 25, `preview.bookSubOld` on 26, 27, 28, 29 and 31, `preview.bookSubOldUse` on 30. After S2: `preview.bookSub` on pages 1 to 34, `preview.bookSubOld` on 35 and 37, `preview.bookSubOldUse` on 36 (design 14.14.3) | Seven plays, each a range of `BOOK_WALK`: `PreviewBrandbook` (pages 1 to 8, opened at the colour part's first page, then Home, as since v1.3), `PreviewBrandbookSecond` (9 to 16), `PreviewBrandbookThird` (17 to 24), `PreviewBrandbookFourth` (25 to 31), `PreviewBrandbookFifth` (32 to 38, new), `PreviewBrandbookSixth` (39 to 45, new) and `PreviewBrandbookEnd` (46 to 51); each proves by `expectRangesMeet` that the ranges cover pages 1 to 51 once (design 15.1, 15.15.3). The unit test that reads the second lines (on S2's head "the earlier-edition second lines") holds `preview.bookSub` on every page but 36 and `preview.bookSubUse` on 36 (design 15.1). On S1's head before v1.3, the one `PreviewBrandbook` play. Since v1.3 four plays read together what the one play read, each a range of `BOOK_WALK`: `PreviewBrandbook` (pages 1 to 8, opened at the colour part's first page, then Home), `PreviewBrandbookSecond` (9 to 16), `PreviewBrandbookThird` (17 to 24) and `PreviewBrandbookEnd` (25 to 31); each proves by `expectRangesMeet` that the ranges cover pages 1 to 31 once. After S2: five plays, each a range of `BOOK_WALK`: `PreviewBrandbook` (pages 1 to 8, opened as since v1.3), `PreviewBrandbookSecond` (9 to 16), `PreviewBrandbookThird` (17 to 24), `PreviewBrandbookFourth` (25 to 31, new) and `PreviewBrandbookEnd` (32 to 37); each proves by `expectRangesMeet` that the ranges cover pages 1 to 37 once (design 14.1) | S1, S2, S3 |
| 5 | Every page 1 to 51, English and Thai. After S1: every page 1 to 31. After S2: every page 1 to 37 | Paging per part | The header "Brand guidelines" with the part name, the footer "ORIVILO v1.6, draft" / "ORIVILO v1.6 ฉบับร่าง" and the page number, each on one line, no glyph clipped, on every page 1 to 51; no v1.5 page remains (design 15.1). After S1: so on pages 1 to 25; pages 26 to 31, the v1.5 pages, keep the footer "ORIVILO v1.5" with their page number, and their header names their new part, "03 Colour and type" on 26 to 28 and "04 In use" on 29 to 31 (design 1.2, design 12.4 item 3: a v1.5 page never says it is the v1.6 draft). After S2: so on pages 1 to 34; pages 35 to 37, the v1.5 In use pages, keep the footer "ORIVILO v1.5" with their page number, and their header end names "04 In use" from the part record (design 14.1) | 51 footers, all 51 reading "ORIVILO v1.6, draft" and none "ORIVILO v1.5"; the page number equals the record's `n` (`book-labels-1`; design 15.1, 15.15.3). After S1: 31 footers, 25 reading "ORIVILO v1.6, draft" and 6 reading "ORIVILO v1.5", each page number the record's `n`. After S2: 37 footers, 34 reading "ORIVILO v1.6, draft" (pages 1 to 34) and 3 reading "ORIVILO v1.5" (35, 36, 37), each page number the record's `n` (design 14.14.3) | The five parts' `PreviewBook*` plays and their Thai twins, `expectNoGlyphClip` on the furniture: pages 1 to 25 in `PreviewBookOpening`, `PreviewBookBrand`, `PreviewBookLogo` and the Thai twins `PreviewBookOpeningThai`, `PreviewBookBrandThai` with `PreviewBookBrandThaiEnd`, and `PreviewBookLogoThai` with `PreviewBookLogoThaiEnd`; pages 26 to 34 in `PreviewBookColour` (26 to 34) and its Thai twins `PreviewBookColourThai` (26 to 30) with `PreviewBookColourThaiEnd` (31 to 34); pages 35 to 51 in `PreviewBookInUse` (35 to 42) and `PreviewBookInUseEnd` (43 to 51) and the Thai twins `PreviewBookInUseThai` (35 to 40), `PreviewBookInUseThaiSecond` (41 to 46) and `PreviewBookInUseThaiEnd` (47 to 51), whose Thai ranges `expectRangesMeet` proves cover 35 to 51 once (design 15.15.1 item 3); the footers of 32 to 51 also in `PreviewBrandbookFifth`, `PreviewBrandbookSixth` and `PreviewBrandbookEnd`, and the one-line Thai furniture of 32 to 51 in `InThaiBrandbookSixth`, `InThaiBrandbookSeventh` and `InThaiBrandbookEnd` (design 15.13). After S1: `PreviewBookOpening`, `PreviewBookBrand`, `PreviewBookLogo` and their Thai twins for pages 1 to 25; `PreviewBrandbook` and `InThaiBrandbookEnd` for pages 26 to 31. Since v1.3 the same pages in the split plays: the Thai twins are `PreviewBookOpeningThai`, `PreviewBookBrandThai` with `PreviewBookBrandThaiEnd`, and `PreviewBookLogoThai` with `PreviewBookLogoThaiEnd`; pages 26 to 31 are read by `PreviewBrandbookEnd` (pages 25 to 31), and by `InThaiBrandbookFourth` (21 to 28) with `InThaiBrandbookEnd` (29 to 31). After S2: pages 1 to 25 in the plays and Thai twins named for them after S1; pages 26 to 34 in `PreviewBookColour` (26 to 34) and its Thai twins `PreviewBookColourThai` (26 to 30) with `PreviewBookColourThaiEnd` (31 to 34); pages 35 to 37 in `PreviewBrandbookEnd` (32 to 37) and `InThaiBrandbookEnd` (32 to 37) | S1, S2, S3 |
| 6 | Pages 01 Cover and 02 Contents | Rendering | The cover on ink with the `glass-hero` key visual; the contents with four parts and every page name, as the page: columns 01 to 03 unchanged from the book of PR 273; column 04 starts at "Page 35" and lists the sixteen names of 36 to 51, "At a glance", "Key visual", "Glass", "Product moments", "The board", "Phone and app icon", "Landing page", "Poster", "Station panel", "Photo and share card", "Print", "Stationery", "Staff badge", "Icons", "Motion" and "Not tested yet" / "ภาพรวม", "ภาพหลัก", "กระจก", "ช่วงเวลาในผลิตภัณฑ์", "กระดาน", "มือถือและไอคอนแอป", "หน้าแรก", "โปสเตอร์", "ป้ายในสถานี", "ภาพถ่ายและการ์ดแชร์", "งานพิมพ์", "เครื่องเขียน", "บัตรพนักงาน", "ไอคอน", "การเคลื่อนไหว" and "ยังไม่ได้ทดสอบ", each name from its record (design 15.5, 15.9 "Titles of the part"; 45's contents name is "Photo and share card", design 15.12 item 1). In every column and in both languages, every name's ink ends at least 10 page px (px of the 1280 x 800 page) above the top of its column's numeral glyph, descenders and Thai marks below counted, so column 04's last name "Not tested yet" / "ยังไม่ได้ทดสอบ" stands whole above the "04" (design 15.16, S3-1). After S1: the contents list the names the records hold: under 03, "Palette and proportion" and "Type"; under 04, "Applications" and "Not tested yet" (design 1.2). After S2: columns 01 and 02 as after S1; column 03 starts at "Page 26" and lists the eight names of 27 to 34, "Palette" (27's contents name, its record's title; its subject is "Palette and proportion", design 14.11 item 2), "Why these colours", "Contrast", "Dark set", "Colour rules", "Type", "Scale" and "Thai and Latin"; column 04 starts at "Page 35" and lists "Applications" and "Not tested yet", each name in both languages from its record (design 14.1) | Contents' start pages 03, 14, 26, 35 and every page name come from `BOOK` (`book-structure-1`; design 15.1). After S1: start pages 03, 14, 26, 29. After S2: start pages 03, 14, 26, 35 | `PreviewBookOpening` play; the unit test "names the book's pages by their records: a title in both languages, the contents' names", on the contents of the final book. In `PreviewBookOpening` and `PreviewBookOpeningThai`, the contents branch of the page play holds, for each of the four `[data-contents-column]`: each line's ink is read in page px from glyph metrics (a canvas `measureText` in the line's computed font, on the baseline design 15.16 computes from its box top and line height), a name's ink bottom its baseline plus `actualBoundingBoxDescent`, the numeral's ink top its baseline minus `actualBoundingBoxAscent`; the numeral's ink top minus the largest name ink bottom is at least 10, with a message naming the column and the language; each list box top reads 198 and each numeral box bottom 740, within 0.5 px (design 15.16). After S1 the unit test is "names the book's pages by their records: a title in both languages, the contents' names". After S2: the same play and unit test, on the contents of S2 | S1, S2, S3 |
| 7 | Openers 03, 14, 26 and 35. After S1: openers 03, 14, 26 and 29. After S2: openers 03, 14, 26 and 35 | Rendering, English and Thai | Each on ink with its glass render (front, close, low, side), its numeral, its part name and its page list: 35 is the v1.6 opener with `glass-side`, blurred and sharp (D-35), its numeral "04" from the part record, its name `wall.inUse` "In use" / "การใช้งาน", and its list 36 to 51 in two columns of eight, all read from the records (design 15.1, D-35). After S1: 03 and 14 as written, with `glass-front` and `glass-close`; 26 and 29 are the v1.5 openers with their v1.5 art and no glass, their numerals 03 and 04, their part names "03 Colour and type" / "03 สีและตัวอักษร" and "04 In use" / "04 การใช้งาน", and their lists 27, 28 and 30, 31 (design 1.2). After S2: 03 and 14 as after S1; 26 is the v1.6 opener with `glass-low`, blurred and sharp (design D-26), its numeral "03" from the part record, its name `wall.colourAndType`, and its list 27 to 34 in two columns of four; 35 is the v1.5 In use opener with its v1.5 field art and no glass, its numeral "04", its name "In use" / "การใช้งาน", and its list 36 Applications, 37 Not tested yet, all read from the records (design 14.1) | Each list equals the part's pages in `BOOK`; `expectLabelInkWhole` on numeral and name | 03 and 14 in `PreviewBookBrand` and `PreviewBookLogo` and their Thai twins' first parts `PreviewBookBrandThai` and `PreviewBookLogoThai`; 26 in `PreviewBookColour` (26 to 34) and `PreviewBookColourThai` (26 to 30); 35 in `PreviewBookInUse` (35 to 42) and `PreviewBookInUseThai` (35 to 40); the unit test "gives every part, in order, its numeral and its header, and every page the header of its part" (design 15.15.1 item 3). After S1: `PreviewBookBrand` and `PreviewBookLogo` with their Thai twins for 03 and 14, `PreviewBrandbook` for 26 and 29, and the unit test "gives every part, in order, its numeral and its header, and every page the header of its part". Since v1.3: 03 and 14 in the Thai twins' first parts, `PreviewBookBrandThai` and `PreviewBookLogoThai`; 26 and 29 in `PreviewBrandbookEnd` (pages 25 to 31); the unit test as before. After S2: 03 and 14 as since v1.3; 26 in `PreviewBookColour` (26 to 34) and `PreviewBookColourThai` (26 to 30); 35 in `PreviewBrandbookEnd` (32 to 37) and `InThaiBrandbookEnd` (32 to 37); the unit test as before | S1, S2, S3 |
| 8 | Brand pages 04 Essence, 05 The name, 07 Positioning, 09 Vision and mission, 10 Values, 13 Key messages | Rendering, English and Thai | Each page's text and ground as the page; glass on 04, 07, 09 | Every string resolves from `orvCanvas` in both locales; the Draft chip of 10 and the labels of 05 are present (`book-labels-1`) | `PreviewBookBrand` play and Thai twin. Since v1.3 the Thai twin is two plays that together read the part: `PreviewBookBrandThai` (pages 3 to 7) and `PreviewBookBrandThaiEnd` (8 to 13), whose ranges `expectRangesMeet` proves cover 3 to 13 once | S1 |
| 9 | Page 06 Market | Rendering | The hue ring by colour family, ORIVILO's mark at its hue, the "Open question" box; product names without prices | The hue is computed from the violet's hex and reads 272 (W8). No book string matches `/USD\|\$\s?\d/` (`book-market-1`) | Unit test; `PreviewBookBrand` play | S1 |
| 10 | Pages 08 Audience and 11 Personality | Rendering | Three steps, the first highest; five bars at the page's values with the "Team alignment, not research" note | Step heights descend; bar lengths are proportional to 65, 70, 80, 70, 65, the values `b-pers` reads | Unit test; `PreviewBookBrand` play | S1 |
| 11 | Page 12 Voice and tone | Rendering, English and Thai | Four sample nodes with their Thai samples, the four tone words and the Never line | Four live `CanvasNode`s inside an `inert` frame, zero `img` (`book-live-1`) | `PreviewBookBrand` play | S1 |
| 12 | Pages 15 The idea, 16 Primary logo, 17 Versions, 18 Grounds | Rendering | The equation, the primary logo, the four versions on their grounds, the three grounds with the dot values | Every mark is `.ds-logo` or SVG whose ring `d` and dot equal `GEOMETRY` (`book-glass-1`); the dot hex on each ground equals the palette's | `PreviewBookLogo` play; unit test | S1 |
| 13 | Pages 19 Construction, 20 Clear space, 21 Sizes | Rendering | The blueprint, the clear space and lockup rule, the size ladder on one baseline | Each number shown (grid 150, r 52.5, stroke 30, 110, dot 19, margin 7.5, X 30, gap 40, 96/48/24/16, strokes 30/32/34) is read from `GEOMETRY` or the logo assets, not typed (W10) | Unit test; `PreviewBookLogo` play | S1 |
| 14 | Page 22 Do not | Rendering | Eight tiles, each the logo with one misuse, as the page lists them | Eight tiles, each built from `GEOMETRY` with one change; none is an image | `PreviewBookLogo` play | S1 |
| 15 | Pages 23 History and 25 The dot | Rendering | Five versions on one line, the current one brighter, the lime-dot note; the dot's four steps with "Proposal, not in v1.5" | The four step times read `--op-duration-0`, `-120`, `-200`, `-320` (W12) | Unit test; `PreviewBookLogo` play | S1 |
| 16 | Page 24 App icon | Rendering | Two browser tabs, light and dark, with the mark as favicon and the address; the spec rows | Two tab frames with `data-mode` `light` and `dark`; the icon's mark is `Logo` (`book-live-1`) | `PreviewBookLogo` play | S1 |
| 17 | Pages 27 Palette and proportion and 28 Why these colours | Rendering | Proportion fields at 60, 30, 10 and the lime note; three reasons with the live palette and history nodes. The live nodes keep their titles and the palette's lime note, which the drawn page lacks (design 14.9 difference 27; ORV-331 comment 11002 decision 6), and the board library's attribution line, "React Flow", shows at the frame's foot on page 28 as on page 12 (ORV-331 comment 11002 decision 4) | Field widths in ratio 60:30:10, within 0.5 px (design 14.7); page 28 holds one live frame, `data-mode="dark"`, with two live `CanvasNode`s, `c-pal` and `c-hist`, and zero `img` (design 14.6, frame F28) | `PreviewBookColour` play (pages 26 to 34): page 27's three widths in ratio 60 : 30 : 10 within 0.5 px; page 28's frame mode, two `.ds-node` and zero `img` in the frame (design 14.14.1 items 2 and 3) | S2 |
| 18 | Page 29 Contrast | Rendering | Six pairs, each on its own field with a large ratio, and "Computed, not judged by eye." | Each ratio is computed at render from the pair's hex, rounded to one place, and reads 7.3, 16.4, 6.6, 6.1, 14.7, 7.0 (W9). The book shows the computed 14.7 for the fifth pair; the page's 14.8 is a rounding slip on the page (exact 14.7496), recorded here as a known difference between the book's numbers and the page's (open question 14, which lists the others). Any other mismatch is reported, not typed over | Unit test of the pair records; `PreviewBookColour` play (pages 26 to 34), the ratio play of design 14.7: each field's computed `background-color` and its ratio's `color` equal the pair's two hex values, and the six ratios read as this row gives them | S2 |
| 19 | Pages 30 Dark set and 31 Colour rules | Rendering | A live mini screen with its two buttons and six hex rows; rules 1 to 4 in four quarters, with live buttons and feedback parts in three live frames and Rule 4's misuse drawn. Page 31's four live `Badge`s, "Success", "Warning", "Danger" and "Info" / "สำเร็จ", "คำเตือน", "อันตราย" and "ข้อมูล", are colour specimens that name their roles under Rule 3, "Feedback has its own four colours." (`book.rules.r3`); no state is claimed (`book-labels-1`; ORV-331 comment 11002 decision 5) | Page 30's one frame `data-mode="dark"`. Page 31's three frames each take the mode of the ground it sits on: A on the paper quarter `light`, B on the ink quarter `dark`, C on the white quarter `light` (design 14.6, open question 11); all four frames `orivilo`. The checks of the primary action and the four feedback parts read the two light frames: in A a `Button`'s `--ds-action-primary` equals the `orivilo` light value #7A22C7 (`book-action-1`); in C success, warning, danger and info resolve to four different values. At most one intent button per page, inside an `inert` subtree; Rule 4's pill is no button | `PreviewBookColour` play (pages 26 to 34): the frame modes, zero `img` in every frame, one intent button on 30 and one on 31, the resolved colours of design 14.6; `PreviewBookColourDark` (pages 29 to 31 with the dark toolbar): the grounds and the frame modes as their records (design 14.14.1 items 2 and 3) | S2 |
| 20 | Pages 32 Type, 33 Scale, 34 Thai and Latin | Rendering, English and Thai | Faces and weights as the page; six scale steps with both scripts and the "Under review" flag; the Thai pitch, tagline and five rules | Scale steps 56/1.2, 32/1.25, 24/1.3, 20/1.7, 16/1.7, 14/1.6 are data; no `letter-spacing` and no `text-transform` on a Thai line. Each specimen is drawn through the type token of its step at the size the step names (56, 32, 24, 20, 16, 14), steps 1 to 5 at size times leading. The Small step keeps the page's label 14 / 1.6 and is drawn with the scale's 14 px step `body-sm` at 1.7 (23.8 px), a known difference from the published page like row 18's 14.7 (design 14.9 difference 37, open question 16) | `PreviewBookColour` play (pages 26 to 34) and its Thai twins `PreviewBookColourThai` (26 to 30) and `PreviewBookColourThaiEnd` (31 to 34), whose ranges `expectRangesMeet` proves cover 26 to 34 once; the step play of design 14.7 reads each specimen's computed `font-size` and `line-height`, the Small step at 23.8 px asserted as the known difference, and no `letter-spacing` and no `text-transform` on a Thai specimen line | S2 |
| 21 | Page 36 At a glance | Rendering | Five picture tiles with their laid-on art, a glass tile and an app icon tile, no words; the preview's second line carries the label (row 4, open question 6) | Each picture tile crops its record by one scale and one translate (design 15.2.5): `scene-panel`, `scene-poster` and `scene-badge` by cover crops with their live art; `scene-two-phones` with the left phone's body centred, its height .94 of the tile, not a cover crop, carrying the board screen only; `scene-sign` drawn by `Scene` with its ORV-308 lockup. The page holds 10 `img`, 4 of them glass ids (the glass tile's `glass-front` and the `glass-front` of the panel, poster and badge art), one live frame (the phone tile's board screen, `data-mode="dark"`, zero `img`) and one intent button, inside an `inert` subtree; no new file (design 15.1, 15.2.5, 15.7 frame F36) | `PreviewBookInUse` play (35 to 42): the page's `img` and glass `img` counts, the frame's mode and zero `img`, the one intent button | S3 |
| 22 | Pages 37 Key visual, the glass grounds of 01, 03, 04, 07, 09, 14, 26, 35 and 47, and the glass render in the laid-on art of 36's tiles and of 43, 44 and 48 (ORV-332 comment 11010). After S1: the glass grounds of 01, 03, 04, 07, 09 and 14 only (37, 26, 35 and 47 come in S2 and S3). After S2: the glass grounds of 01, 03, 04, 07, 09, 14 and 26 only (37, 35 and 47 come in S3) | Rendering | The glass mark in close-up under the eyebrow "Key visual, a proposal" / "ภาพหลัก ยังเป็นข้อเสนอ", with its two notes "Not the logo" / "ไม่ใช่โลโก้" and "Real geometry" / "เรขาคณิตจริง"; elsewhere the glass as a ground; on 36's glass tile and in the art of 36's panel, poster and badge tiles and of 43, 44 and 48, `glass-front` (design D-37, 15.2.3, 15.2.5). After S1: the glass as a ground on the six pages. After S2: the glass as a ground on the seven pages, 26 with `glass-low` blurred and sharp (design D-26) | Each glass `img` is one of the five glass ids; no glass `img` is the only mark on a page that names the logo (`book-glass-1`). 26 glass `img` on 14 pages, 01, 03, 04, 07, 09, 14, 26, 35, 36, 37, 43, 44, 47 and 48, 2, 2, 2, 2, 1, 2, 2, 2, 4, 2, 1, 1, 2 and 1 of them (design 15.1, 15.15.3; ORV-332 comment 11010). After S1: 11 glass `img` on pages 01, 03, 04, 07, 09 and 14, 2, 2, 2, 2, 1 and 2 of them (design 2.5, 12.3). After S2: 13 glass `img` on pages 01, 03, 04, 07, 09, 14 and 26, 2, 2, 2, 2, 1, 2 and 2 of them (design 14.1, 14.14.3) | The unit test over `BOOK` that counts the glass renders per page (after S1 its title names the pages), holding the 14 pages and the counts of design 15.15.3, every one a glass id; the plays `PreviewBookOpening`, `PreviewBookBrand`, `PreviewBookLogo`, `PreviewBookColour` (26 to 34), `PreviewBookInUse` (35 to 42) and `PreviewBookInUseEnd` (43 to 51). After S1: the unit test "lays the renders on pages 1, 3, 4, 7, 9 and 14: 2, 2, 2, 2, 1 and 2 images, every one a glass id"; `PreviewBookOpening`, `PreviewBookBrand` and `PreviewBookLogo` plays. After S2: the same unit test over pages 1, 3, 4, 7, 9, 14 and 26 with 2, 2, 2, 2, 1, 2 and 2 images, every one a glass id; the three plays of S1 and `PreviewBookColour` (pages 26 to 34) | S1, S2, S3 |
| 23 | Pages 38 Glass and 39 Product moments | Rendering | On 38 the glass table, "Blur", "Opacity", "Edge", "Used on" and "Fallback" / "ความเบลอ", "ความทึบ", "ขอบ", "ใช้กับ" and "ทางสำรอง", beside the live board, dark, under the command sheet the page draws, with the label "Real screen: the command menu over the board, dark mode." / "หน้าจอจริง: เมนูคำสั่งบนกระดาน โหมดมืด". On 39 four tiles on ink: a drawn notification with the live button "See what changes" / "ดูสิ่งที่เปลี่ยน", the window piece's tab bar, the app icon tile, and the command sheet with the rows "Add node", "Search the board" and "Zoom to fit" / "เพิ่ม node", "ค้นหาบนกระดาน" and "ซูมให้เห็นทั้งกระดาน"; the label "Drawn from the product's own parts, with sample content." / "วาดจากชิ้นส่วนจริงของผลิตภัณฑ์ ใช้เนื้อหาตัวอย่าง" | Blur and opacity are computed from the system's glass tokens, read from `--ds-elevation-glass-blur` and `--ds-elevation-glass-opacity` in the frame's dark scope, and show 20 px and 88% (W11; design 14.10, 15.8). The page prints 14 px and 72%: a known difference from the published page, listed with open question 14. The command sheet is page-local and draws the command menu's recipe classes (`.ds-command` and its parts), its words and the command registry's rows, since `CommandMenu` cannot be mounted in a frame; where the page shows a screenshot of the menu, this is a known difference listed with open question 14 (design 15.7, 15.11 differences 42 and 43; ORV-332 comment 11010). Frames: one on 38, `data-mode="dark"`; three on 39, the notification `light`, the tab bar `dark` and the command sheet `dark` (design 15.15.3). Frames hold zero `img` and zero `picture` (`book-live-1`). F38 (38's frame), F39-A (the notification) and F39-D (39's command sheet) each hold at least one `.ds-button`, `.ds-menu` or `.ds-command` (ORV-332 comment 11010); F39-B, the tab bar, holds no button, menu or sheet: no `.ds-button`, `.ds-menu` or `.ds-command` (design 15.7). The notification's `Button` resolves `--ds-action-primary` to the `orivilo` light value #7A22C7 (`book-action-1`, design 15.7) | `PreviewBookInUse` play (35 to 42): 38's two values read "20 px" and "88%" and equal the frame's resolved tokens (design 15.8); the frame modes; zero `img` and zero `picture` in each frame; a `.ds-command` in the command sheets of 38 and 39 and a `.ds-button` in 39's notification | S3 |
| 24 | Pages 40 The board and 42 Landing page | Rendering, English and Thai | The app in a browser and the landing page, live, with the page's captions: on 40 "The app in a browser" / "แอปในเบราว์เซอร์" over "Mockup: the real board screen with ORIVILO's own example board." / "ม็อกอัป: หน้ากระดานจริง กับกระดานตัวอย่างของ ORIVILO เอง"; on 42 "Landing page" / "หน้าแรก" over "Real screen, English and Thai. The lime button is the one intent action." / "หน้าจอจริง ภาษาอังกฤษและไทย ปุ่มสีเขียวมะนาวคือปุ่ม intent ปุ่มเดียว" | 40's frame is the window piece, `data-mode="dark"`, zero `img`; 42 is `OriviloLanding` with `lang` following the canvas, `data-mode="dark"`, one intent button, `inert`, and only the band `img`, `direction-making` (design 15.1, 15.7 frames F40 and F42) | `PreviewBookInUse` play (35 to 42) and its Thai twins `PreviewBookInUseThai` (35 to 40) and `PreviewBookInUseThaiSecond` (41 to 46) | S3 |
| 25 | Page 41 Phone and app icon | Rendering | Two phones on violet: the node board at 390 on one, the home screen with the real mark on the other, with the page's three labels "The node board drawn at 390, with sample data." / "กระดาน node ที่วาดกว้าง 390 ใช้ข้อมูลตัวอย่าง", "A drawn home screen with the real mark." / "หน้าจอโฮมที่วาดขึ้น พร้อมเครื่องหมายจริง" and "AI photograph of two blank phones. The screens and the mark are real and laid on." / "ภาพถ่ายจาก AI ของโทรศัพท์เปล่าสองเครื่อง หน้าจอและเครื่องหมายเป็นของจริงที่วางทับ" (each Thai line break where design 15.9 sets it) | One `img`, `scene-two-phones`; no `img` on either screen. The record holds `devices`, two devices, the left for the board and the right for the home screen, each with its body, screen, radius and island (design 15.2.4); each screen is clipped to its device's screen box by scale and translate (`book-scenes-1`). The board screen is `data-mode="dark"` with one intent button inside an `inert` subtree; the home screen is `data-mode="light"` (design 15.7 frames F41-L and F41-R) | `PreviewBookInUse` play (35 to 42); `PreviewPhoneBoardBrandbook` and its Thai twin, opened at 41 with the count "41 / 51" (design 15.1); unit test of the boxes: each screen inside its body, both screens on one top and one height, each screen's page box equal to design 15.2.4's table within 1 px | S3 |
| 26 | Pages 43 Poster, 44 Station panel, 48 Staff badge | Rendering | Each blank scene with the real artwork laid on its face, under the page's AI label: on 43 "AI photograph of a blank poster case. The poster is real artwork, laid on." / "ภาพถ่ายจาก AI ของกรอบโปสเตอร์เปล่า โปสเตอร์เป็นงานออกแบบจริงที่วางทับ"; on 44 "AI photograph of a blank panel. The artwork is real, laid on." / "ภาพถ่ายจาก AI ของป้ายเปล่า งานออกแบบเป็นของจริงที่วางทับ"; on 48 "AI photograph of a blank badge. The artwork is real, laid on. No name is shown because no person is named here." / "ภาพถ่ายจาก AI ของบัตรเปล่า งานออกแบบเป็นของจริงที่วางทับ ไม่แสดงชื่อ เพราะที่นี่ไม่ได้ระบุชื่อใคร" (each Thai line break where design 15.9 sets it) | Two `img` per page: the scene and the glass render its art carries, `glass-front` (design 15.1; ORV-332 comment 11010). The art is live inside the quad (corners within 1 px at the page's scale), the badge's art clipped to its face less the clip's hole (design 15.2.2); page 48 holds no person's name: the badge says "Team" / "ทีม" and "Studio" / "สตูดิโอ" | `PreviewBookInUseEnd` play (43 to 51); unit test of the quads: each an upright rectangle within 0.01 percent, and the art box from the quad at the page's scale equal to design 15.2.2's table within 1 px | S3 |
| 27 | Pages 45 Photo and share card (the survey's "Photograph and share card", design 15.12 item 1) and 46 Print | Rendering | The brand photograph and the share card; the business card and the sign; the labels "AI image. The mark on the sweatshirt was generated from the real mark and checked." / "ภาพจาก AI เครื่องหมายบนเสื้อ สร้างจากเครื่องหมายจริงและตรวจแล้ว" and "Drawn from the logo geometry." / "วาดจากโครงสร้างของโลโก้" on 45, and "Mockup: AI scene, the logo laid on." / "ม็อกอัป: ฉากว่างจาก AI โลโก้วางทับ" on each half of 46 (each Thai line break where design 15.9 sets it) | 45 uses `brand-hero`, its one `img`, and the live share card, no `img`; 46 uses `scene-card` and `scene-sign` with the ORV-308 lockups unchanged, four `img`: the two scenes and their two lockup SVGs (design 15.1, 15.2.6) | `PreviewBookInUseEnd` play (43 to 51) | S3 |
| 28 | Pages 47 Stationery, 49 Icons, 50 Motion, 51 Not tested yet | Rendering | Drawn stationery over glass with its label "Stationery. Drawn layouts, not photographs. Nothing here is printed yet." / "เครื่องเขียน เลย์เอาต์ที่วาดขึ้น ไม่ใช่ภาพถ่าย ยังไม่มีชิ้นใดพิมพ์จริง"; the icon grid, 16 glyphs in 4 x 4, beside the table Set "Lucide", Stroke "2.4", Grid "24"; three arcs for three times, 120, 200 and 320 ms; on 51 the lead "This logo is a direction until it passes these four checks. An open loop is a check that has not run." / "โลโก้นี้ยังเป็นทิศทาง จนกว่าจะผ่านสี่ข้อนี้ วงที่ยังไม่ปิดคือข้อที่ยังไม่ได้ทดสอบ", four open checks, "Mark similarity", "A lineup with 3 outsiders", "Print at 8 mm" and "Name check with DIP and WIPO" / "ความคล้ายของเครื่องหมาย", "ให้คนนอกทีม 3 คนดู", "พิมพ์ที่ 8 มม." and "ตรวจชื่อกับ DIP และ WIPO", and under "Tested so far" / "ทดสอบแล้ว" only "Contrast of every pair" / "ความต่างของสีทุกคู่" and "The favicon at 16 px" / "ไอคอนแท็บที่ 16 px" | 47 holds two `img`, `glass-front` and `glass-side` on the cards. 49's glyphs are 16 distinct names of `ICON_SET`, `Search`, `Plus`, `Upload`, `Copy`, `Note`, `Chat`, `Eye`, `Group`, `Cursor`, `Hand`, `Undo`, `Redo`, `Knowledge`, `Send`, `Trash` and `Fit` (design 15.8; ORV-332 comment 11010), each glyph's `stroke-width` equal to the table's "2.4", the `icons.tsx` value. 50's arc sweeps are 120, 200 and 320 degrees from the duration tokens, in ratio 120:200:320 (W12). 51's four checks keep their open state, and "Tested so far" holds the two items a record backs and no other (design 15.8; ORV-332 comment 11010; open question 17) | `PreviewBookInUseEnd` play (43 to 51): each glyph's `stroke-width`, each arc's end at its computed point within 0.5 view units and its label the token's number, the four open loops and the two items; unit test: the 16 names distinct members of `ICON_SET`, the sweeps' ratio (design 15.8) | S3 |
| 29 | The image records | The unit test runs | Not a screen | Exactly the 16 ids of `book-images-1` (12 after S1: the seven kept and the five glass ids); each file at most 400 KB, longest side at most 1600, its prompt or maker record beside it, `alt` in both locales, each AI check passing. The four new scenes are WebP files at 1536 x 1024, each prompt file a byte copy of its `v1.prompt.md`, and each record names the tool Codex CLI, built-in image generation, the date 2026-11-30, and the check by the main session on 2026-12-05; none is made again (open question 7; design 15.2.1; ORV-332 comment 11010) | The image-list test of `orivilo-canvas.test.ts` holding the 16 ids, and for each of the four scenes a per-id test of its file, size, prompt file, `alt` in both languages and check (design 15.15.1 item 1 gives neither a new name). After S1: "holds exactly the 12 ids: the seven kept and the five glass renders (book-images-1)", with the per-id tests "`<id>`: file, size, header, prompt, alt, check" (the seven kept) and "`<id>`: a WebP of the record's size within 400 KB and 1600 px, its maker file, its alt in both languages" (the five glass ids) | S1 (12 ids), S3 (16) |
| 30 | The PR diffs of S1 and S3, and the glass script. After S1: PR 268's diff and the script | Reading the diff; the unit test runs | Not a screen | Under the static folder S1 adds only the 5 glass WebP files and their 5 maker files, S3 only the 4 scene WebP files and their 4 prompt files, each added (`A`), nothing changed. `scripts/glass-mark.mjs` exists, holds no absolute path, and its ring radius, stroke, opening, dot radius and dot offset equal `GEOMETRY` (W10). After S1: the S1 half and the script | `git diff --name-status origin/develop...HEAD -- packages/design-system/.storybook/static`; unit test reading the script. On S3's head the diff lists 8 lines, each `A`: `scene-two-phones.webp`, `scene-two-phones.prompt.md`, `scene-poster.webp`, `scene-poster.prompt.md`, `scene-panel.webp`, `scene-panel.prompt.md`, `scene-badge.webp` and `scene-badge.prompt.md` (design 15.15.2). After S1: the diff on PR 268's head lists 10 lines, each `A`; the unit tests "reads its ring, stroke, opening, dot radius and dot place from the logo's geometry (W10)" and "holds no absolute path and adds no dependency" | S1, S3 |
| 31 | Every page 1 to 51. After S1: every page 1 to 31. After S2: every page 1 to 37 | Reading the text, English and Thai | The labels of `book-labels-1` on their pages: the members of the closed list on pages 05, 06, 08, 10, 11, 12, 23, 25, 29 and 33 as in the book of PR 273, and on 37 to 48 and 51 the cells marked **Label** in design 15.9 (design 15.5 gives them per page); page 36's label is its preview's second line `preview.bookSubUse` (row 4); no earlier-edition line remains (design 15.1). After S1: the members of the closed list on pages 05, 06, 08, 10, 11, 12, 23 and 25 (the members on 29 and later come in S2 and S3), and the two earlier-edition lines of row 4 on 26 to 31, which design 1.2 makes labels for S1 and S2. After S2: the members of the closed list on pages 05, 06, 08, 10, 11, 12, 23, 25, 29 and 33 (29's `book.contrast.computed`, 33's `book.scale.underReview` and `book.scale.flag`; the members on 37 and later come in S3), and the earlier-edition lines on 35 to 37: `preview.bookSubOld` on 35 and 37, `preview.bookSubOldUse` on 36 (design 14.1, 14.14.3) | Each label of the closed list is found on its page in both locales; the `HONESTY` regex finds nothing on the 51 pages (design 15.15.3). After S1: the members on 05 to 25 found on their pages; the regex finds nothing on the 31 pages. After S2: the members on 05 to 33 found on their pages in both locales; the regex finds nothing on the 37 pages | The unit tests under "the labels of the book keep their pages, word for word (ORV-323 book-labels-1)", with the members on 37 to 51 added; the `HONESTY` scan of `DefaultSequencesBook` (pages 1 to 13), `DefaultSequencesBookSecond` (14 to 25), `DefaultSequencesBookThird` (26 to 34, new), `DefaultSequencesBookFourth` (35 to 42, new, opens `bb-use`) and `DefaultSequencesBookEnd` (43 to 51, opens the dialog at 43 by its `preview` arg), which together read pages 1 to 51 of the open book, their windows `BOOK_SEQUENCE_WINDOWS` proved by `expectRangesMeet` to cover 1 to 51 once; `DefaultHygiene` runs the same scan on the board with every dialog closed (design 15.1, 15.15.3). The In use plays `PreviewBookInUse` (35 to 42) and `PreviewBookInUseEnd` (43 to 51) and their Thai twins `PreviewBookInUseThai` (35 to 40), `PreviewBookInUseThaiSecond` (41 to 46) and `PreviewBookInUseThaiEnd` (47 to 51) read, on each page of their range, each label design 15.9 marks **Label** for that page as rendered text on the page, in the play's language: on 37 `book.keyVisual.eyebrow`, `book.keyVisual.geometry` and `book.keyVisual.geometryText`; on 38 `book.glass.caption`; on 39 `book.moments.caption`; on 40 `use.windowSub`; on 41 `book.phone.boardText`, `book.phone.iconText` and `book.phone.note`; on 42 `book.landing.caption`; on 43 `book.poster.label`; on 44 `book.panel.label`; on 45 `book.photo.heroSub` and `use.shareSub`; on 46 `book.print.sceneSub`; on 47 `book.stationery.caption`; on 48 `book.badge.label`; on 51 `wall.openLead` and `book.open.loop`; 49 and 50 hold none (19 labels, design 15.9). A label is absent only in the missing-picture stories, where row 32 hides it. After S1: the unit tests under "the labels of the book keep their pages, word for word (ORV-323 book-labels-1)"; the `HONESTY` scan of `DefaultSequencesBook` (pages 1 to 13), `DefaultSequencesBookSecond` (14 to 25) and `DefaultSequencesBookEnd` (26 to 31), which together read pages 1 to 31 of the open book, their windows `BOOK_SEQUENCE_WINDOWS` proved by `expectRangesMeet` to cover 1 to 31 once; `DefaultHygiene` runs the same scan on the board with every dialog closed. After S2: the same label unit tests with the members on 29 and 33 added; the `HONESTY` scan of `DefaultSequencesBook` (pages 1 to 13), `DefaultSequencesBookSecond` (14 to 25) and `DefaultSequencesBookEnd` (26 to 37), which together read pages 1 to 37 of the open book, their windows `BOOK_SEQUENCE_WINDOWS` proved by `expectRangesMeet` to cover 1 to 37 once; `DefaultHygiene` as after S1 | S1, S2, S3 |
| 32 | Stories `MissingImages`, `MissingScenes`, `MissingScenesBadge` and `MissingPhonePicture` | Rendering with the book's files missing | Each image slot shows the missing state, the image id over "This image is not here yet" / "ยังไม่มีภาพนี้"; art laid on a missing scene is not shown; its AI label is not shown; a page whose glass render is missing keeps its ground and its text. With the four scenes missing: 36's scene tiles show their ground and the missing line, the phone tile no screen and no intent button; 41 shows the violet ground and the missing line, no screen, its three labels hidden and its two titles kept; 43, 44 and 48 show their ground and the missing line, no art, the label hidden and the title kept (design D-36, D-41, D-43). After S1: the glass half; with the five glass ids missing, pages 01, 03, 04, 07, 09 and 14 keep their ground, footer and text. The scene clauses are for the four scenes of S3; the seven kept images keep the missing states `MissingImages` checks today. After S2: with the five glass ids missing, page 26 also keeps its ground, footer and text (design 14.1, D-26) | No `img` for a missing file; no intent button in a missing scene's slot. With the five glass ids missing, no `img` of a glass id on any page, and 35, 37 and 47 keep their ground, footer and text (design 15.1). After S1: no `img` on the six glass pages. After S2: no `img` on the seven glass pages, 01, 03, 04, 07, 09, 14 and 26 | `MissingScenes` (opens at 36, walks to 44) and `MissingScenesBadge` (48) for the four scenes; `MissingPhonePicture` for 41 with `scene-two-phones` missing; `MissingGlass` (01, 03, 04, 07, 09 and 14) and `MissingGlassColour` (26) for the glass pages of S1 and S2; `MissingImages` for the kept images, unchanged (design 15.1, 15.15.1 item 3). The design names no play for 35, 37 and 47 with the glass ids missing: a play must hold that each keeps its ground, footer and text and shows no glass `img`. After S1: the `MissingGlass` play for the glass half and the `MissingImages` play for the kept images. After S2: the `MissingGlass` play for pages 01, 03, 04, 07, 09 and 14, unchanged; the new `MissingGlassColour` play, which opens at 26 (one page, no walk from 14); the `MissingImages` play for the kept images (design 14.1, 14.14.1 item 3) | S1, S2, S3 |
| 33 | Thai | Eight stories, each paging its range: `InThaiBrandbook`, `InThaiBrandbookSecond`, `InThaiBrandbookThird`, `InThaiBrandbookFourth`, `InThaiBrandbookFifth`, `InThaiBrandbookSixth` (new), `InThaiBrandbookSeventh` (new) and `InThaiBrandbookEnd` (design 15.1). On S1's head before v1.3, stories `InThaiBrandbook` and `InThaiBrandbookEnd` paging their ranges. Since v1.3 five stories, each paging its range: `InThaiBrandbook`, `InThaiBrandbookSecond`, `InThaiBrandbookThird`, `InThaiBrandbookFourth` and `InThaiBrandbookEnd`. After S2: six stories, `InThaiBrandbook`, `InThaiBrandbookSecond`, `InThaiBrandbookThird`, `InThaiBrandbookFourth`, `InThaiBrandbookFifth` (new) and `InThaiBrandbookEnd` | Every sheet in Thai, Anuphan headings, Sarabun body, no glyph clipped | `THAI_BOOK_RANGES` cover 1 to 51 with no gap, eight ranges, 1 to 6, 7 to 13, 14 to 20, 21 to 25, 26 to 31, 32 to 37, 38 to 44 and 45 to 51 (design 15.1, 15.15.3); every book key exists in both locales with the same placeholders. After S1: `THAI_BOOK_RANGES` cover 1 to 31 with no gap (two ranges, 1 to 16 and 17 to 31; since v1.3 five ranges, 1 to 6, 7 to 13, 14 to 20, 21 to 28 and 29 to 31). After S2: `THAI_BOOK_RANGES` cover 1 to 37 with no gap, six ranges, 1 to 6, 7 to 13, 14 to 20, 21 to 25, 26 to 31 and 32 to 37 (design 14.1, 14.14.3) | The eight plays, each proving by `expectRangesMeet` that `THAI_BOOK_RANGES` cover 1 to 51 once; `inkChecked` with 37 and 44 added (design 15.1); check-i18n. On S1's head before v1.3, the two plays; check-i18n. Since v1.3 the five plays, which together read what the two read, each proving by `expectRangesMeet` that `THAI_BOOK_RANGES` cover 1 to 31 once; check-i18n. After S2: the six plays, each proving by `expectRangesMeet` that `THAI_BOOK_RANGES` cover 1 to 37 once; check-i18n | S1, S2, S3 |
| 34 | Light and dark | The book opened in the light and in the dark toolbar mode, in the stories the Check cell names | The book's pages look the same in both toolbar modes | Each page's computed ground equals its record's paint in both modes; each live frame keeps its own `data-mode` (`book-action-1`, `book-live-1`). 17 live frames: page 12's one, page 24's two (`light`, `dark`), page 28's one (`dark`), page 30's one (`dark`), page 31's three (`light`, `dark`, `light`), page 36's one (`dark`), page 38's one (`dark`), page 39's three (`light`, `dark`, `dark`), page 40's one (`dark`), page 41's two (`dark`, `light`) and page 42's one (`dark`), each with zero `img` but 42's band (design 15.1, 15.15.3). After S1: the live frames are page 12's one frame and page 24's two, `light` and `dark`. After S2: eight live frames, page 12's one, page 24's two (`light`, `dark`), page 28's one (`dark`), page 30's one (`dark`) and page 31's three (`light`, `dark`, `light`), each with zero `img` (design 14.14.3) | `PreviewBookDark` (01 and 13) and `PreviewBookDarkEnd` (25), unchanged; row 40's play on the paper page 08 in both modes; `PreviewBookLogo` for page 24's two frames; `PreviewBookColour` for the frame modes of 28, 30 and 31, and `PreviewBookColourDark` for the grounds and frame modes of 29, 30 and 31 with the dark toolbar; `PreviewBookInUse` (35 to 42) for the frame modes of 36 and 38 to 42; `PreviewBookInUseDark` for the grounds and frame modes of 38, 41 and 45 with the dark toolbar (design 15.1, 15.13). After S1: the `PreviewBookDark` play on pages 01, 13 and 25 (since v1.3 split in two: `PreviewBookDark` on 01 and 13, `PreviewBookDarkEnd` on 25), row 40's play on the paper page 08 in both modes, and the `PreviewBookLogo` play for page 24's two frames. After S2: the plays of S1, the `PreviewBookColour` play for the frame modes of 28, 30 and 31, and `PreviewBookColourDark` for the grounds and frame modes of 29, 30 and 31 with the dark toolbar | S1, S2, S3 |
| 35 | At 360 | The six `PreviewBook*At360` stories: `PreviewBookOpeningAt360`, `PreviewBookBrandAt360`, `PreviewBookLogoAt360`, `PreviewBookColourAt360`, `PreviewBookInUseAt360` (35 to 42) and `PreviewBookInUseAt360End` (43 to 51); `PreviewBrandbookAt360` leaves (design 15.1, 15.15.3). After S1: `PreviewBookOpeningAt360`, `PreviewBookBrandAt360` and `PreviewBookLogoAt360`. After S2: those three and `PreviewBookColourAt360` | Each page scaled as one image, nothing cut off | The frame's `scrollWidth` equals its `clientWidth` on every page of the part, so on every page 1 to 51. After S1: on pages 1 to 25; pages 26 to 31 are v1.5 pages that S2 and S3 replace. After S2: on pages 1 to 34; pages 35 to 37 are v1.5 pages that S3 replaces | The six plays. After S1: the three plays. After S2: the four plays | S1, S2, S3 |
| 36 | Every page | Querying the DOM | Not a screen | At most one `.ds-button[data-variant="intent"]` per page, inside an `inert` subtree (ORV-309 `intent-once-1`): one on each of 30, 31, 36 (the phone tile's board screen), 41 (the board screen) and 42 (the landing), none on the other 46 pages (design 15.1, 15.15.3). After S1: none on pages 1 to 25; at most one on each of 26 to 31, as in v1.5. After S2: one on page 30 and one on page 31, each inside an `inert` subtree; none on the other pages 1 to 34; at most one on each of 35 to 37, as in v1.5 (design 14.14.3) | Unit test of the page records; the plays `PreviewBookOpening`, `PreviewBookBrand`, `PreviewBookLogo`, `PreviewBookColour`, `PreviewBookInUse` and `PreviewBookInUseEnd`. After S1: the unit test of the page records and the `PreviewBookOpening`, `PreviewBookBrand` and `PreviewBookLogo` plays. After S2: the unit test of the page records and the `PreviewBookOpening`, `PreviewBookBrand`, `PreviewBookLogo` and `PreviewBookColour` plays | S1, S2, S3 |
| 37 | The locale catalog and the data module | check-i18n, the copy check and the unit test run | Not a screen | No middot, no em dash; none of the names Lendo, Suno, Caixa, Discord, Strux in any book string or record (`book-text-1`) | check-i18n; copy check; unit test | S1, S2, S3 |
| 38 | Each PR head against `develop` | Reading the diff | Not a screen | No change under `packages/design-system/src/components/`, `src/tokens/`, `src/recipes/`, `src/profiles/` or `apps/web/`, except that S1 changes `src/profiles/source/orivilo.json` and `src/profiles/orivilo.test.ts` under `book-paper-1`; `docs/context/brand/orivilo-brand-spec-v1.1.md` unchanged | `git diff --stat origin/develop...HEAD -- <the six paths>` is empty on the heads of S2 and S3; on S1's head it lists only `src/profiles/source/orivilo.json` and `src/profiles/orivilo.test.ts` | S1, S2, S3 |
| 39 | Each PR head | Quality gate | Not a screen | `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` and `pnpm contrast` pass; the contrast output is unchanged, except on S1's head the `orivilo` set's light ratios that `book-paper-1` changes (in the report lines, and in the lowest line if it names `orivilo` light); 0 under floor | Gate output | S1, S2, S3 |
| 40 | The brand profile `orivilo`, the neutral set, and page 08 Audience, a `paper` page (design 2.4) | The unit test runs; the book opens at page 08 in light and in dark toolbar mode | Page 08's ground is the brand's paper in both modes | Under `orivilo` the light `surface.canvas` resolves to #F4F4F0, under the neutral set to #F4F4F4; the eight tokens of `book-paper-1` read their light values there; ORV-52's diff list holds no d-13 (`book-paper-1`) | A unit test in `src/profiles/orivilo.test.ts` reads `orivilo`'s light `surface.canvas` as #F4F4F0 and the neutral set's as #F4F4F4, and its `COLOUR_DIFFS` holds no d-13; a play reads page 08's computed ground as `rgb(244, 244, 240)` in both modes (W13) | S1 |

## Rows that render nothing

- Rows: 1, 2, 29, 30, 36-39

## Rows per PR

- PR 268: rows 1-16, 22, 29-40

PR 268 is slice S1. A row of this line is walked on the 31-page interim book with the values its own cells give after S1; where a row covers pages of several slices, its cells name the pages S1 answers. Rows 17 to 21 and 23 to 28 describe pages of S2 and S3 only.

## Slices

Three PRs, each a vertical piece of the book that ships whole. The book's numbers come from the
records (`book-structure-1`), so each PR's interim counts follow from its pages (W5). The staging
release waits for S3 by default (open question 13).

<!-- prettier-ignore -->
| Slice | Pages built | Book after the PR | Rows |
| --- | --- | --- | --- |
| S1 | Structure, Opening 01 to 02, Brand 03 to 13, Logo 14 to 25; the 5 glass renders and the glass script; the brand profile's paper (`book-paper-1`); v1.5 pages 1 to 5 and 9 leave | 31 pages: 25 new, then v1.5 pages 6, 7, 8, 10, 11, 12 renumbered 26 to 31; sequences total 61; 12 image ids | 1 to 16, 22 (01, 03, 04, 07, 09, 14), 29 and 30 (glass), 31 to 40 |
| S2 | Colour and type 26 to 34; v1.5 pages 6, 7, 8 leave | 37 pages: 34 new, then v1.5 pages 10, 11, 12 as 35 to 37; total 67 | 1 to 4 (interim counts), 5, 6, 7 (26), 17 to 20, 22 (26), 31, 32 (26), 33 to 39 |
| S3 | In use 35 to 51 and the 4 AI scenes; v1.5 pages 10, 11, 12 leave | 51 pages; total 81; 16 image ids | 1 to 7 (final), 21 to 39 |

S1 carries the most strings (25 of the 51 pages; the page has about 440 distinct strings in all,
survey section A). Each PR will pass 400 changed lines
through its locale lines alone; the reviewer reads the code and the data, and checks the copy
through rows 31, 33 and 37.

**The designer decides before each build:**

- S1: the page layouts for 01 to 25 (most are new `BookLayout` kinds); how 51 pages read in the
  preview dialog (count, captions, the contents as the way in) and at 360; the Thai of parts
  Opening, Brand and Logo; the copy of open question 12; which glass render and crop each of pages
  01, 03, 04, 07, 09 and 14 takes, as the page sets them.
- S2: the layouts for 26 to 34; the live frames' boxes on 30 and 31; the Thai of the part.
- S3: the layouts for 35 to 51; the measured quads of the four new scenes on the re-encoded files;
  the artwork laid on the poster, the panel and the badge; the crops of page 36's tiles; the glass
  placements; the Thai of the part.

## Out of scope

- The page's intro, its toggle button and its caplines (`book-text-1`).
- Any edit to `docs/context/brand/orivilo-brand-spec-v1.1.md` (open questions 2 and 3).
- Settling any draft, proposal, open question, under-review or not-tested item of the page.
- The scene `c-light` and any new AI image beyond the four scenes of `book-scenes-1`.
- The rest of the canvas: the direction and In use boards, the logo, palette and type sequences,
  the design system sheets and the product pages stay as they are.
- A book outside the canvas (a story or a page of its own; `book-place-1`).
- Any change to a shared component, a token, a recipe or a profile, and `apps/web`, except the
  brand profile's eight light values of `book-paper-1`.
- The Studio look of ORV-322 (PR 265); this story builds on `develop` and takes that look when it
  merges.

## Open questions (option, impact, default)

1. **Page 06's competitor names, prices and icon colours** (owner). Decided. The page gives no
   source. Options: (a) show them as the page does; (b) names and colour families only, prices only
   with a knowledge entry; (c) colour families only. Impact: a price without a source is a claim
   without data. Default (b), as `book-market-1`. The owner accepted the default on 2026-12-02, in
   his words "ตามแนะนำ ทำต่อได้เลย" (ORV-323 comment 10948).
2. **Thai heading line height on page 33.** The page's flag says Thai heading marks leave the line
   box at 56, 32 and 24 px and that about 1.4 clears; brand spec §6 sets 1.2 and §8 says no
   clipping. Default: the book shows the page's text with its own "Under review" label; the brand
   spec is not edited by this card.
3. **Type weights on page 32.** The page gives Inter 400 500, Anuphan 500, Sarabun 400 500; brand
   spec §6's table agrees, but §8's specimen row says "400/500/600" and the v1.5 book page 8 shows
   "400 500 600" for every face. Default: the book shows the page's text; the brand spec is not
   edited by this card.
4. **A node for the Brand part.** Options: (a) a fifth book node `bb-brand` opening page 3, which
   changes the node, edge and result counts and the chapter layout; (b) keep four nodes, with the
   cover node opening the whole book. Default (b), as `book-structure-1`.
5. **The caplines' chips.** Some chips say a sheet is new, recomposed, a proposal or still draft.
   Default: not shown (`book-text-1`); the draft and proposal states they name are already on the
   sheets themselves (10, 25, 33, 37) and stay under `book-labels-1`.
6. **Page 36's label.** The page shows no words on page 36, but its tiles are AI pictures with real
   things laid on. Options: (a) a label on the sheet; (b) the preview's second line. Default (b):
   "ORIVILO brand guidelines v1.6, draft. Mockups: real screens and the logo on AI pictures." /
   "แนวทางแบรนด์ ORIVILO v1.6 ฉบับร่าง ม็อกอัป: หน้าจอและโลโก้จริงบนภาพที่สร้างด้วย AI", the
   v1.6 form of `preview.bookSubUse`; the designer may rewrite it.
7. **The record of the four new scenes.** Answered (ORV-332 comment 11010). The prompts are in
   `scenes/<name>/v1.prompt.md`; the tool, the date and the terms were not recorded beside them.
   The four blank scenes exist (design 15.2.1), so none is made again. Each record gives the tool
   Codex CLI, built-in image generation, the date 2026-11-30, and the check by the main session on
   2026-12-05 (row 29).
8. **The scene `c-light`.** It is a direction trial image; the survey's list of the page's rasters
   names no picture made from it. Default: left out.
9. **The glass script's home and its three.js.** The script loads three.js 0.160.0 from a CDN when
   it runs. Default: `packages/design-system/scripts/glass-mark.mjs`, run by hand only, the version
   pinned in the script, no new dependency, never run in CI or a test.
10. **v1.5 content the page drops.** Page 10's field of three live screens and page 11's
    Applications composite leave the book; the voice page's content moves to page 12. Default: they
    leave; the In use board keeps its seven pieces and `scene-phone`.
11. **The mode of each live frame.** Default: on an ink ground the frame is dark, on paper light;
    page 24 shows both; page 38 is dark as its label says; page 42's landing is dark by its own
    profile. The designer may change a page's mode at the layout step.
12. **Copy the page does not give.** Defaults, which the designer may rewrite: `node.book`
    "Brandbook v1.6" / "แบรนด์บุ๊ก v1.6"; `preview.book` "ORIVILO brandbook v1.6" / "แบรนด์บุ๊ก
    ORIVILO v1.6"; `preview.bookSub` "ORIVILO brand guidelines v1.6, draft" / "แนวทางแบรนด์
    ORIVILO v1.6 ฉบับร่าง"; the part names "01 Brand" / "01 แบรนด์", "02 Logo" / "02 โลโก้", "03
    Colour and type" / "03 สีและตัวอักษร", "04 In use" / "04 การใช้งาน"; the opening's name from the
    page's contents label "เปิดเล่ม", in English "Opening"; the footer in Thai "ORIVILO v1.6
    ฉบับร่าง".
13. **Releases between slices.** Default: no staging release from `develop` to `main` while the
    book is part v1.5 and part v1.6 (after S1, before S3).
14. **Page 29's fifth ratio** (a note for the owner). The page prints 14.8 for `#F2F1EC` on
    `#1E1D26`; the ratio computes to 14.7 (exact 14.7496, W9). Default: the book shows the computed
    value, as row 18. Known differences of the same kind between the book and the published page,
    each kept by its row and not typed over: page 29's fifth ratio (this question, row 18); page
    33's Small step, labelled 14 / 1.6 and drawn at 1.7 (question 16, row 20); page 38's glass
    values, which the book computes from the system's glass tokens as 20 px and 88 percent where
    the page prints 14 px and 72 percent (row 23, W11, design 14.10, decided by the main session
    under the owner's POC delegation, ORV-331 comment 11002); page 38's command menu, a screenshot
    on the page, which the book draws as a command sheet in the product's own command recipe, words
    and registry, solid where the screenshot is translucent, and page 39's notification, tab and
    menu, which the book draws from the product's parts with a live `Button` (row 23, design 15.11
    differences 42 and 43); page 51's "Tested so far", which shows two of the page's four items
    (row 28, open question 17). The last three were decided by the main session under the owner's
    POC delegation (ORV-332 comment 11010).
15. **The brand's paper after the Studio's grey changed** (main session, for the owner to change).
    Decided by the main session on 2026-12-02 under the owner's POC delegation (ADR 0012 decision
    4). Options: (a) the brand profile restates the eight light surface values with the warm steps
    they had, so the book keeps the brand's paper and the Studio stays hue-free; (b) keep ORV-52's
    d-13, so the book's paper shows the Studio's grey, which the published brand guidelines and the
    brand spec do not hold; (c) give the book a paint of its own outside the profile, a per-page
    colour value that the design-system rules forbid. Impact: (a) changes the brand profile, its
    test and ORV-52's diff list in S1 (rows 38 to 40); (b) shows a colour the brand does not have.
    Decided: (a), as `book-paper-1`. The owner was told on 2026-12-02 that the sample brand's own
    colours stay while the Studio's grey changes.
16. **Page 33's Small step leading** (a note for the owner). The page labels the Small step
    14 / 1.6, as brand spec §6 does; the design system's 14 px body step `body-sm` reads 1.7 since
    ORV-192 row 18 (ORV-52 diff d-8), and the brand profile renders that. Default in force: the
    label as the page prints it, the specimen drawn with the token, so its line box is 23.8 px
    (row 20, design 14.9 difference 37, decided by the main session under the owner's POC
    delegation, ORV-331 comment 11002). Which leading the brand's Small has is the owner's call;
    the brand spec is not edited by this card.
17. **Page 51's "Tested so far"** (a note for the owner). The page lists four items; a record on
    this branch backs two (design 15.8). Options: (a) show the two backed items and leave the
    other two out until a record backs them; (b) show all four as the page does; (c) show the name
    screen in its record's words. Impact: (b) claims a test without data. Decided (a) by the main
    session under the owner's POC delegation (ORV-332 comment 11010): the book shows "Contrast of
    every pair" and "The favicon at 16 px" (row 28). Two items wait for a record: "The avoid list",
    whose run for ORIVILO has no record in `docs/`, and "First name screen: no exact match, six
    near names", whose record (brand spec §8) names four near names and does not say "no exact
    match". A knowledge entry under `docs/knowledge` with a source and a date brings an item back.

## Impact list

**Rules of other specs that change** (their files are not edited by this story; this spec holds
for the book):

- ORV-274 `images-1`: "seven images and no other" (already eight in ORV-309 R5, seven in code
  since `colour-reference` left). New reading: `book-images-1`, 16 ids.
- ORV-274 `structure-1`: "the 12 brandbook pages" and the sequence of 12. New reading:
  `book-structure-1`.
- ORV-274 `live-only-1`: "Image files are only the photographs and scenes of `images-1`". New
  reading: also the glass renders of `book-glass-1`; the rest of the rule stands.
- ORV-274 `honest-1`: in the book, a label sits on its page as the page places it, not only on the
  caption line (`book-labels-1`).
- ORV-274 row 30 (a 12-page book, paging 1 to 12, four parts) and row 33 (the image records). New
  reading: rows 1 to 7 and 29 of this spec.
- ORV-309 row 10 (sequences with 12, 42 in all), row 12 (pages 10 and 11, "The book keeps 12
  pages", `bb-use` at page 10 with a count of 3, `preview.bookSubUse` at v1.5), row 13 (the image
  list) and W2 (expected `14 8 42`). New reading: rows 2, 21, 25 and 29 of this spec, W3.
- ORV-309 `canvas-image-1`: stands; `book-live-1` names the book's live frames.
- ORV-312: the phone board on brandbook page 11 moves to page 41.
- ORV-52 `orv52-tokens-1` (13 overrides) and its diff row d-13 (the brand profile's light
  `surface.canvas` renders #F4F4F4). New reading: 21 overrides, d-13 withdrawn (`book-paper-1`;
  ORV-52 spec v1.5, edited in the same task).
- ORV-322: the main session's decision 3 of comment 10946 (d-13) is withdrawn; its impact list's
  ORV-52 line points here (ORV-322 spec v2.5). Its row 12 and its Profiles impact line still read
  13 overrides and d-11 to d-13, unedited.

**Files and tests that change:**

- `orivilo-canvas.data.ts`: `BookPart`, `BookLayout`, `BookArt`, `BookPageRecord.n`, `SECTIONS`,
  `BOOK`, `BOOK_CAPTIONS`, `ImageId`, `IMAGES`, the `open` of `bb-cover`, `bb-logo`, `bb-colour`,
  `bb-use`, and the comment "the brandbook (12 pages)".
- `orivilo-canvas.tsx`: the book page components (Cover, Contents, Opener, Construction4, Grounds,
  PaletteFields, TypePage, VoicePage, Applications, Checks) and new ones.
- `orivilo-canvas.test.ts`: "keeps each open.page inside its sequence, and the book parts at 1, 3, 6
  and 10" (lines 126 to 143), the sequence counts (lines 122 to 123), page 11's second line (800 to
  813), page 10's field (815 to 823), page 11's placements, "holds 12 book pages" (847 to 855), the
  images block (858 onward, "holds exactly the 7 ids"), and the source slices of the
  `canvas-image-1` guard where book pages move.
- `orivilo-canvas.stories.tsx`: the counts "/ 12" (`DefaultSequencesBook`, `PreviewBrandbook`,
  `PreviewPhoneBoardBrandbook`, its Thai twin, `MissingImages`), `THAI_BOOK_RANGES`, the first
  pages `[1, 3, 6, 10]` in `BrandbookChapter`, `PreviewBrandbookAt360` (pages 10 to 12), and the
  new `PreviewBook*` stories. Since v1.3 (CI's 60 s test limit) long walks are split, each part
  proving by `expectRangesMeet` that its walk's ranges cover every page once: the book's sequence
  in `DefaultSequencesBook`, `DefaultSequencesBookSecond` and `DefaultSequencesBookEnd`
  (`BOOK_SEQUENCE_WINDOWS`); `PreviewBrandbook` with `PreviewBrandbookSecond`,
  `PreviewBrandbookThird` and `PreviewBrandbookEnd` (`BOOK_WALK`); `THAI_BOOK_RANGES` in five
  stories, `InThaiBrandbook` to `InThaiBrandbookEnd`; and the new stories `DefaultSequencesLines`,
  `DefaultSequencesProduct`, `PreviewBookBrandThaiEnd`, `PreviewBookLogoThaiEnd` and
  `PreviewBookDarkEnd`. From v1.5 (slice S2, design 14.1 and 14.14.3): `BOOK_WALK` in five
  ranges and `THAI_BOOK_RANGES` in six, with the new stories `PreviewBrandbookFourth`,
  `InThaiBrandbookFifth`, `PreviewBookColour`, `PreviewBookColourThai`,
  `PreviewBookColourThaiEnd`, `PreviewBookColourAt360`, `PreviewBookColourDark` and
  `MissingGlassColour`. From v1.7 (slice S3, design 15.15.3): `BOOK_WALK` in seven ranges,
  `THAI_BOOK_RANGES` in eight and `BOOK_SEQUENCE_WINDOWS` in five, with the new stories
  `PreviewBrandbookFifth`, `PreviewBrandbookSixth`, `InThaiBrandbookSixth`,
  `InThaiBrandbookSeventh`, `DefaultSequencesBookThird`, `DefaultSequencesBookFourth`,
  `PreviewBookInUse`, `PreviewBookInUseEnd`, `PreviewBookInUseThai`,
  `PreviewBookInUseThaiSecond`, `PreviewBookInUseThaiEnd`, `PreviewBookInUseAt360`,
  `PreviewBookInUseAt360End`, `PreviewBookInUseDark`, `MissingScenes` and `MissingScenesBadge`;
  the stories `PreviewBookPaperEarlierEdition` and `PreviewBrandbookAt360` leave.
- `en.ts`, `th.ts`: `orvCanvas.node.book`, `preview.book`, `preview.bookSub`,
  `preview.bookSubUse`, `wall.*`, the new book keys and `image.alt` for the 9 new ids.
- `.storybook/static/orv-274/`: 9 WebP files and their 9 prompt or maker files.
- `packages/design-system/scripts/glass-mark.mjs`: new.
- `packages/design-system/src/profiles/source/orivilo.json`: the eight light values of
  `book-paper-1`, and its `$description`, which says the profile renders the base look.
- `packages/design-system/src/profiles/orivilo.test.ts`: the override count (13 to 21) and its
  test name, `COLOUR_DIFFS` and the row 7 list without d-13, and the reads of row 40.
- `packages/design-system/src/profiles/generated.css`: expected unchanged, since the brand profile
  gets no CSS block (ORV-52 `orv52-scope-1`) and renders as a runtime profile; the tokens build
  confirms it.
- The `pnpm contrast` output: the `orivilo` set's light ratios (row 39).
- `docs/specs/ORV-52/spec.md` v1.5 and `docs/specs/ORV-322/spec.md` v2.5 (edited in the same task).

## Depends on

- The survey and the page named in "Goal"; the scene prompts and the glass script in the same
  folder.
- `docs/specs/ORV-274/spec.md` v2.6: `live-only-1`, `structure-1`, `copy-1`, `honest-1`,
  `images-1`.
- `docs/specs/ORV-309/spec.md` v1.3: `canvas-image-1`, `intent-once-1`, `in-use-1`, C5.
- ORV-312 (the phone board), ORV-308 (the scene lockups), ORV-322 and PR 265 (the Studio look, ADR
  0025 on its branch).
- ORV-322 comment 10942 (the owner's hue-free Studio grey), comment 10946 decision 3 (d-13, now
  withdrawn), `uil-brand-1`, and `docs/specs/ORV-322/design.md` R1-B.1 (the warm steps of
  `book-paper-1`); `docs/specs/ORV-52/spec.md` v1.5 (`orv52-tokens-1`, the diff table).
- `packages/design-system/src/components/logo/geometry.ts` (`GEOMETRY`),
  `src/components/icons.tsx` (`ICON_SET`, the stroke), `src/tokens/generated.css` (glass and
  duration tokens).
- `docs/context/brand/orivilo-brand-spec-v1.1.md` §5 to §8, read only.
- `DESIGN.md`; `.claude/rules/design-system.md`; ADR 0012 decision 4 (the main session's defaults
  under the owner's POC delegation, open to his change).

## Worked examples

Not run by this role, no shell. The main session ran W1 to W12 on 2026-12-02 (W13, added in v1.2, W11 as revised in v1.5, W14, added in v1.5, W7 as restated in v1.7 and W15, added in v1.7, are not run yet): all matched but W9,
which printed 14.7 for the fifth pair where v1.0 expected the page's 14.8; W9 now expects the
computed value. Each runs from the repo root with `node -e`. Every output is an
integer or a list of integers, with no rounding, unless the example states its form or rounding
(W7 to W15).

W1. Pages per part and first pages (`book-structure-1`). Input: the page's part labels "2 หน้า",
"11 หน้า", "12 หน้า", "9 หน้า", "17 หน้า" (survey section A). Expected `51 1 3 14 26 35`.

```bash
node -e 'const p=[2,11,12,9,17];let f=1;const s=p.map(n=>{const a=f;f+=n;return a});console.log(p.reduce((a,b)=>a+b),...s)'
```

W2. The comparison table. Input: survey section C, statuses per page, counted per part as Same,
Older, Elsewhere, New. Expected `2 11 12 9 17` (pages per part) and `2 11 20 18` (per status).

```bash
node -e 'const t=[[0,2,0,0],[0,1,6,4],[1,4,5,2],[1,2,3,3],[0,2,6,9]];console.log(...t.map(r=>r.reduce((a,b)=>a+b)));console.log(...[0,1,2,3].map(i=>t.reduce((a,r)=>a+r[i],0)))'
```

W3. Sequences (`book-structure-1`). Input: `orivilo-canvas.test.ts` line 122, `[6, 3, 2, 6, 8, 12,
2, 3]`, with the book's 12 made 51. Expected `8 81`.

```bash
node -e 'const s=[6,3,2,6,8,51,2,3];console.log(s.length,s.reduce((a,b)=>a+b))'
```

W4. The book nodes' opens, as first page, count and last page. Input: W1's first pages and counts.
Expected `1/51/51 14/12/25 26/9/34 35/17/51`.

```bash
node -e 'console.log(...[[1,51],[14,12],[26,9],[35,17]].map(([a,c])=>a+"/"+c+"/"+(a+c-1)))'
```

W5. Interim books (section "Slices"). Input: 42 pages over the other seven sequences less the
book's 12; S1 keeps six v1.5 pages, S2 three. Expected `31 61 37 67 51 81`.

```bash
node -e 'const o=42-12;console.log(25+6,o+25+6,34+3,o+34+3,51,o+51)'
```

W6. The image list (`book-images-1`). Input: 7 ids in `ImageId` today, 4 new scenes, 5 glass
renders. Expected `16 9`.

```bash
node -e 'console.log(7+4+5,4+5)'
```

W7. A scene's size after re-encoding (`book-images-1`; restated in v1.7, not run, no shell).
Input: the four blank scenes, each 1536 x 1024, and their WebP bytes on the scratch copy, 18,412,
297,102, 148,900 and 29,062 (design 15.2.1, the blank sources table and the re-encoded table). Method:
a side is scaled down only when the longest side passes 1600, so the scale is the smaller of 1 and
1600 over the longest side; the largest file is compared with 400 KB, read as 400 x 1024 bytes, as
the design's "297,102 (290.1 KB)" reads a KB. Expected `1536 1024 297102 true`: the blanks keep
their size (the scale is 1, so the rounding to the nearest pixel changes nothing), the largest is
297,102 bytes, and `true` says it is at most 400 KB. The former expected `1600 1067` came from the
page's 3072 x 2048 composites, which do not enter (design 15.2.1).

```bash
node -e 'const w=1536,h=1024,s=Math.min(1,1600/Math.max(w,h)),b=Math.max(18412,297102,148900,29062);console.log(Math.round(w*s),Math.round(h*s),b,b<=400*1024)'
```

W8. ORIVILO's hue on page 06 (`book-market-1`). Input: the violet `#7A22C7` (palette; page 06
"ORIVILO at 272°"). Method: the HSL hue. Expected `272`, rounded to the nearest degree.

```bash
node -e 'const [r,g,b]=[0x7a,0x22,0xc7].map(v=>v/255),M=Math.max(r,g,b),m=Math.min(r,g,b),d=M-m;const h=M===r?((g-b)/d)%6:M===g?(b-r)/d+2:(r-g)/d+4;console.log(Math.round(h*60))'
```

W9. Page 29's six ratios (row 18). Input: the six pairs on line 467 of the page, text on ground:
`#FFFFFF` on `#7A22C7`, `#16151D` on `#F4F4F0`, `#7A22C7` on `#F4F4F0`, `#16151D` on `#B07FEE`,
`#F2F1EC` on `#1E1D26`, `#A9A7B3` on `#1E1D26`. Method: WCAG 2 relative luminance. Expected
`7.3 16.4 6.6 6.1 14.7 7.0`, each by `toFixed(1)`. The fifth is exactly 14.7496 with either sRGB
threshold (0.03928 or 0.04045); the page prints 14.8 (row 18).

```bash
node -e 'const L=h=>{const c=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4);return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2]};const R=(a,b)=>{const x=L(a),y=L(b);return((Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)).toFixed(1)};console.log(...[["FFFFFF","7A22C7"],["16151D","F4F4F0"],["7A22C7","F4F4F0"],["16151D","B07FEE"],["F2F1EC","1E1D26"],["A9A7B3","1E1D26"]].map(([f,g])=>R(f,g)))'
```

W10. The glass script's geometry against the logo (`book-glass-1`, rows 13 and 30). Input:
`geometry.ts` lines 79 to 87, the ring `M 57.04 28.17 A 52.5 52.5 0 1 0 127.5 77.5` (centre 75,
77.5, the arc from 110 degrees round to 0) and the dot at 105.11, 34.49; the script's dot at
`30.11, 43.01` from the centre. Method: the arc start at 110 degrees, the dot in the middle of the
gap at 55 degrees, on the ring's centreline. Expected `57.04 28.17 30.11 43.01 105.11 34.49`, each
by `toFixed(2)`.

```bash
node -e 'const cx=75,cy=77.5,r=52.5,a=110*Math.PI/180,d=55*Math.PI/180;console.log(...[cx+r*Math.cos(a),cy-r*Math.sin(a),r*Math.cos(d),r*Math.sin(d),cx+r*Math.cos(d),cy-r*Math.sin(d)].map(v=>v.toFixed(2)))'
```

W11. Page 38's glass values (row 23; revised in v1.5, not run, no shell). Input: the system's glass
tokens in the dark scope, `src/tokens/generated.css` line 187 `--op-blur-glass: 20px` and line 217
`--op-opacity-glass-dark: 0.88`, which line 688 maps to `--ds-elevation-glass-opacity` in dark (the
brand profile `orivilo` restates neither; design 14.10). Expected `20 px 88%`: the opacity times
100, rounded to the nearest whole percent. The page prints 14 px and 72 percent (open question 14).

```bash
node -e 'console.log(parseFloat("20px")+" px",Math.round(0.88*100)+"%")'
```

W12. The motion times of pages 25 and 50 (rows 15 and 28). Input: `generated.css` lines 187 to 190,
`--op-duration-0` to `--op-duration-320`. Expected `0 120 200 320` and the arc ratios `0.375 0.625
1.000` by `toFixed(3)`.

```bash
node -e 'const t=[0,120,200,320];console.log(...t);console.log(...t.slice(1).map(v=>(v/320).toFixed(3)))'
```

W13. The paper and the counts of `book-paper-1` (row 40). Not run, no shell (added in v1.2).
Input: the paper's hex `#F4F4F0` (`docs/specs/ORV-322/design.md` R1-B.1, `gray.50`); the brand
profile's overrides, 10 identity and 3 action tokens (`orivilo.test.ts`, `IDENTITY_TOKENS` and
`ACTION_TOKENS`), plus the 8 tokens of the rule; the 19 light rows of brand spec §5 less the 5 light
colour diffs d-1, d-2, d-3, d-11 and d-12 (ORV-52 row 7). Method: each hex pair to a whole number,
as a computed style prints it. Expected `rgb(244, 244, 240) 21 14`, integers, no rounding.

```bash
node -e 'const h="F4F4F0";console.log("rgb("+[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)).join(", ")+")",10+3+8,19-5)'
```

W14. The interim book after S2 (rows 1, 2, 5, 20, 22, 33 and 34). Not run, no shell (added in v1.5).
Input: `docs/specs/ORV-323/design.md` 14.1 and 14.14.3: S1's 31 records less the three v1.5 colour
records plus the nine records 26 to 34; the sequences 6, 3, 2, 6, 8, 37, 2, 3; the glass `img`
per page 2, 2, 2, 2, 1, 2, 2; the Thai ranges 1 to 6, 7 to 13, 14 to 20, 21 to 25, 26 to 31,
32 to 37; the live frames per page 1, 2, 1, 1, 3; the footers 34 and 3; the Small step 14 px at
1.7. Expected `37 67 13 37 8 37 23.8`: integers with no rounding, the last by `toFixed(1)`.

```bash
node -e 'const s=a=>a.reduce((x,y)=>x+y,0);console.log(31-3+9,s([6,3,2,6,8,37,2,3]),s([2,2,2,2,1,2,2]),s([[1,6],[7,13],[14,20],[21,25],[26,31],[32,37]].map(([a,b])=>b-a+1)),s([1,2,1,1,3]),34+3,(14*1.7).toFixed(1))'
```

W15. The final book after S3 (rows 1, 2, 4, 22, 31, 33 and 34). Not run, no shell (added in
v1.7). Input: `docs/specs/ORV-323/design.md` 15.15.3, copied as lists: the parts 1 to 2, 3 to 13,
14 to 25, 26 to 34, 35 to 51; the sequences 6, 3, 2, 6, 8, 51, 2, 3; the glass `img` per page 2,
2, 2, 2, 1, 2, 2, 2, 4, 2, 1, 1, 2, 1; the live frames per page 1, 2, 1, 1, 3, 1, 1, 3, 1, 2, 1;
`THAI_BOOK_RANGES` 1 to 6, 7 to 13, 14 to 20, 21 to 25, 26 to 31, 32 to 37, 38 to 44, 45 to 51;
`BOOK_WALK` 1 to 8, 9 to 16, 17 to 24, 25 to 31, 32 to 38, 39 to 45, 46 to 51;
`BOOK_SEQUENCE_WINDOWS` 1 to 13, 14 to 25, 26 to 34, 35 to 42, 43 to 51. Method: a list of numbers
is summed; a list of ranges is a cover when its first range starts at 1, each next one starts one
page after the last ended and the last ends at 51, and then prints its count of ranges and its
pages, else `gap`. Expected `5/51 81 26 17 8/51 7/51 5/51`: the five parts cover 51 pages, the
sequences total 81, 26 glass `img`, 17 live frames, eight Thai ranges, seven walks and five
sequence windows, each covering the 51 pages once; each value an integer or two integers joined
by a slash, with no rounding.

```bash
node -e 'const s=a=>a.reduce((x,y)=>x+y,0),c=r=>r.every(([a],i)=>a===(i?r[i-1][1]+1:1))&&r[r.length-1][1]===51?r.length+"/"+s(r.map(([a,b])=>b-a+1)):"gap";console.log(c([[1,2],[3,13],[14,25],[26,34],[35,51]]),s([6,3,2,6,8,51,2,3]),s([2,2,2,2,1,2,2,2,4,2,1,1,2,1]),s([1,2,1,1,3,1,1,3,1,2,1]),c([[1,6],[7,13],[14,20],[21,25],[26,31],[32,37],[38,44],[45,51]]),c([[1,8],[9,16],[17,24],[25,31],[32,38],[39,45],[46,51]]),c([[1,13],[14,25],[26,34],[35,42],[43,51]]))'
```

## Changelog

- v1.0 (2026-12-02): first version, task ORV-323-spec, from the owner's ask of 2026-12-02 on the
  card, the survey and the page v1.6. Rules `book-structure-1`, `book-text-1`, `book-labels-1`,
  `book-live-1`, `book-action-1`, `book-glass-1`, `book-scenes-1`, `book-images-1`,
  `book-market-1`, `book-place-1`; rows 1 to 39; slices S1 to S3; 13 open questions with defaults;
  W1 to W12. To review downstream: the designer envelope for each slice (layouts, Thai, quads,
  open questions 6, 11 and 12), the builder envelopes S1 to S3, the qa envelope (every row; no PR
  number yet).
- v1.1 (2026-12-02): task ORV-323-spec-v1-1, corrections, no new requirement. W9 and row 18 expect the computed 14.7 for page 29's fifth pair (the page's 14.8 is a rounding slip; open question 14 added as a note); the lane is L as the card states it; open question 1 decided by the owner (ORV-323 comment 10948), `book-market-1` says so; the worked examples record the main session's run. To review downstream: the S2 builder and qa envelopes (row 18), the designer envelope for S2 (page 29's copy), the G1 and G2 packets (lane L).
- v1.2 (2026-12-02): task ORV-323-spec-v1-2. (1) New section `## Rows per PR` with the line for slice S1's PR 268 (rows 1 to 16, 22 and 29 to 40); rows 1 to 7, 22 and 29 to 36 state in their own cells the values of the 31-page interim book after S1 beside the final values (design 1.2, 1.3 and 12.3), and name the tests and plays that hold them on the branch; no final value changes and no row is renumbered. (2) New rule `book-paper-1` and new row 40 (S1): the brand profile restates the light value of eight surface tokens with their warm steps, so the book's paper is the brand's #F4F4F0 while the Studio stays hue-free; ORV-52's d-13 is withdrawn (a main session decision, open question 15). `book-action-1` points to it for the grounds; rows 38 and 39, "Out of scope" and the slice table allow S1's change to the brand profile; the impact list and "Depends on" gain the profile files, the contrast output and ORV-52 and ORV-322; W13 added. To review downstream: the builder envelope of `book-paper-1` (`orivilo.json`, `orivilo.test.ts`, the paper play), the qa envelope of PR 268 (the PR line and the S1 values), `docs/specs/ORV-52/spec.md` v1.5 and `docs/specs/ORV-322/spec.md` v2.5 (edited in this task), and `docs/specs/ORV-322/tech.md` and `design.md`, which still say the profile restates no surface (not edited).
- v1.3 (2026-12-03): task ORV-323-spec-v1-3, no requirement changes, no row added, removed or renumbered. Rework round 5 (commit a327b50) split the long page walks so each play fits CI's 60 s test limit (the two walks of 31 pages took 60.7 and 61.3 s there; the owner granted the rounds, ORV-323 comment 10980). The Check cells of rows 4, 5, 7, 8, 33 and 34, row 33's When cell and its range list, the story names before the table and the impact list's stories line name the parts, each with its page range, and say that together they read what the one play read; `book-market-1` points to `design.md` section 13.6 at version 1.3 for where page 06's family names sit and their checks (row F8). Review downstream: the qa envelope of PR 268 (the plays it runs for rows 4, 5, 7, 8, 33 and 34).
- v1.4 (2026-12-03): task ORV-323-spec-v1-4, finding F6-1 of review ORV-323-s1-review-6, no requirement changes, no row added, removed or renumbered. Row 31's Check cell no longer names the `Default` play, which holds no `HONESTY` scan; it names `DefaultSequencesBook` (pages 1 to 13), `DefaultSequencesBookSecond` (14 to 25) and `DefaultSequencesBookEnd` (26 to 31), whose windows `BOOK_SEQUENCE_WINDOWS` are proved by `expectRangesMeet`, and `DefaultHygiene` for the board with every dialog closed; the label unit tests stay as named. Review downstream: the qa envelope of PR 268 (the plays it runs for row 31).
- v1.5 (2026-12-05): tasks ORV-331-spec-s2 and ORV-331-spec-s2-b, for the build of slice S2 (pages 26 to 34) under its slice card ORV-331, whose G2 passed under the owner's POC delegation with six decisions of the main session (ORV-331 comment 11002); values from `design.md` section 14 (14.1, 14.6, 14.7, 14.10, 14.14.3). No row added, removed or renumbered. Rows 5, 7, 22, 31 and 33 to 36 state the values of the 37-page interim book after S2 in "After S2:" statements beside their "After S1:" statements. Row 17: page 28's one dark frame with two `CanvasNode`s. Row 19: page 31's three live frames in the mode of the ground each sits on (light, dark, light), the checks of the primary action and the four feedback parts read on the two light frames. Row 20: the Small step keeps the label 14 / 1.6 and is drawn at the scale's 1.7, a known difference (new open question 16). Row 23 and W11: page 38's glass values are computed from the system's glass tokens and read 20 px and 88 percent, where they said 14 px and 72 percent (design 14.10). Row 18's data effect calls its 14.7 "a known difference" in place of "the one known difference", and open question 14 lists the three. The Check cells of rows 17 to 20 name the S2 plays as design 14.14.1 item 3 names them; the sentence above the table says a play may be split into parts for CI's time limit, the row then read on the parts. W14 works the S2 counts. Task ORV-331-spec-s2-b: rows 1, 2, 3, 4, 6 and 32 gain "After S2:" statements too (the 37 records and the parts' ranges; sequences total 67; the book nodes' page and count and the opened pages; the count "1 / 37" to "37 / 37" and the second lines of 35 to 37 in the five `BOOK_WALK` plays; the contents' columns after S2; page 26's glass in `MissingGlassColour`), their Slice cells name S2, and the slice table's S2 line lists them; `book-live-1`'s page 31 line names the three frames light, dark, light, as row 19; row 17 states decisions 4 and 6 of ORV-331 comment 11002 (the board library's attribution on page 28 as on page 12, the live nodes' titles and lime note) and row 19 decision 5 (page 31's four Badges are colour specimens naming their roles, no state claimed); the story names before the table and the impact list's stories line name S2's new stories; W14's row list adds rows 1 and 2. Review downstream: `docs/specs/ORV-331/spec.md` (the slice spec, rows copied from this version), the S2 builder envelopes, and the qa envelope of S2's PR (no `## Rows per PR` line until its number exists). S3's rows 21 to 28 keep their text except row 23.
- v1.6 (2026-12-05): task ORV-331-spec-s2-c, finding QA-1 of the acceptance walk ORV-331-pr273-qa-1, no requirement change, no row added, removed or renumbered. Row 6's "After S2:" statement names the first name of contents column 03 "Palette", the record's title, where it said "Palette and proportion", and says that this is 27's contents name and "Palette and proportion" its subject (design 14.11 item 2); row 6's "After S1:" statement and row 17's Given cell keep their text. Review downstream: `docs/specs/ORV-331/spec.md` (row 6, edited in the same task), and the qa re-walk of PR 273 (row 6).
- v1.7 (2026-12-05): tasks ORV-332-spec-s3 and ORV-332-spec-s3-b. Task ORV-332-spec-s3, for the build of slice S3 (pages 35 to 51, the final book) under its slice card ORV-332, whose G2 passed under the owner's POC delegation with seven decisions of the main session (ORV-332 comment 11010); values from `design.md` section 15 (15.1, 15.2, 15.7, 15.8, 15.15.1, 15.15.3) as its 15.15.5 item 7 lists them. No row added, removed or renumbered; every "After S1:" and "After S2:" statement kept word for word. The base text of rows 1 to 7 and 21 to 36 states the final 51-page book: the records, first pages and counts; the second line of 36; the footers; the contents' column 04 and opener 35; the seven `BOOK_WALK` plays, eight Thai ranges and five sequence windows; 26 glass `img` on 14 pages, with the glass render in the scene art allowed (rows 22 and 26); 17 live frames; intent buttons on 30, 31, 36, 41 and 42; the six At 360 stories; the stories `MissingScenes`, `MissingScenesBadge` and `MissingPhonePicture` (row 32); row 34's When names the two toolbar modes where it named the stories `Default` and `Dark`, which design 15 does not name for the book. Row 21: the phone tile is a body-centred crop, not a cover crop. Row 23 and `book-live-1`'s lines for 38 and 39: a command sheet the page draws in the command menu's recipe, words and registry, and a drawn notification with a live `Button`; row 23 accepts `.ds-command`. Row 25: the record's two `devices`. Row 28: page 49's 16 glyphs of `ICON_SET` and page 51's two backed "Tested so far" items (new open question 17). Row 29: the scene records' tool, date and check (open question 7 answered). Row 30: the eight files of S3's diff. The Check cells name the tests and plays as design 15.15.1 and 15.15.3 name them, and say what a test must hold where the design names none; row 27 names page 45 by its contents name. Rows 4 and 6 add S3 to their Slice cells and the slice table's S3 line lists rows 1 to 7 and 21 to 39. The text above the table says the base text is walked on the final book and the interim statements are not, and names S3's new and leaving stories. Open question 14 lists the differences of pages 38, 39 and 51. Review downstream: `docs/specs/ORV-332/spec.md` (the slice spec, rows copied from this version, written in the same task), the S3 builder envelopes, and the qa envelope of S3's PR (no `## Rows per PR` line until its number exists). Task ORV-332-spec-s3-b, five points of task ORV-332-spec-s3's report that the main session accepted, no acceptance row cell changed: (1) `book-live-1` gains the line for page 36, the board screen of the phone tile, `PhoneBoardScreen` at 390, dark, in the crop of `scene-two-phones` (design 15.7 F36); (2) `book-scenes-1` says page 36's tiles are crops of the records by one scale and one translate, with their laid-on art (design 15.2.5), where it said cover crops; (3) W7 is restated for the four blank scenes, 1536 x 1024, which keep their size, the largest WebP 297,102 bytes within 400 KB (design 15.2.1), where it expected `1600 1067` from the page's composites; (4) W15 works the final counts of design 15.15.3 (51 pages in five parts, sequences 81, 26 glass `img`, 17 live frames, eight Thai ranges, seven walks, five sequence windows) for rows 1, 2, 4, 22, 31, 33 and 34; (5) the impact list's stories line names S3's new and leaving stories (design 15.15.3), and the kinds table in "The whole structure" lists 36 and 41 among the live product screens (12 pages) and 41 among the pages of more than one kind. The worked examples' note names W7 and W15 as not run. Review downstream: the S3 builder envelopes (W7, W15, `book-live-1`'s page 36 line), and the main session's run of W7 and W15; `docs/specs/ORV-332/spec.md` stays as written, since no row cell changed.
- v1.8 (2026-12-05): task ORV-332-spec-s3-c, findings R3 and R1 of review ORV-332-s3-review-1 and finding S3-1 of sign-off ORV-332-s3-signoff (PR 274), no row added, removed or renumbered; every "After S1:" and "After S2:" statement kept word for word. Row 23 (R3): the data effect says that F38, F39-A and F39-D each hold at least one `.ds-button`, `.ds-menu` or `.ds-command` and that F39-B, the tab bar, holds none, where it said every frame of 38 and 39 holds one (design 15.7). Row 6 (S3-1): what a person sees adds that on the contents page every name of every column ends at least 10 page px above its column's numeral, in English and Thai, and the Check cell adds the assert of the contents branch of the page play in `PreviewBookOpening` and `PreviewBookOpeningThai`, with the list tops at 198 and the numeral bottoms at 740 (design 15.16). Row 31 (R1): the Check cell adds that the In use plays and their Thai twins read each **Label** of design 15.9 on pages 37 to 51 as rendered text on its page, in the play's language, the 19 listed per page, and that a label is absent only where row 32 hides it. Review downstream: `docs/specs/ORV-332/spec.md` (rows 6, 23 and 31, edited in the same task, v1.1), the rework builder envelope of S3 (R1 in the In use plays, S3-1 in the contents page and its play), and the qa walk of PR 274 (rows 6, 23 and 31).
