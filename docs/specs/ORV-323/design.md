---
issue: ORV-323 (https://tpetkaew.atlassian.net/browse/ORV-323)
spec: docs/specs/ORV-323/spec.md v1.1
slice: S1 (the book's frame at 51 pages, the interim book of 31 pages, pages 01 to 25)
task: ORV-323-design-s1
version: 1.3
---

# ORV-323 design, slice S1: a 51-page book in five parts, and pages 01 to 25

The published page "ORIVILO Brand Guidelines Draft" v1.6 is the visual design. The owner called
it complete, so this record does not redesign a sheet. It decides four things:

1. **The frame:** how a book of 51 pages in five parts reads on the canvas and in the preview
   dialog, at 1440 and at 360, and how the interim book of S1 says what it is.
2. **One design row per page 01 to 25:** layout kind, ground, parts in order with their boxes as
   fractions of the 1280 x 800 frame, the token behind every colour, the glass render and crop,
   and every honesty label word for word.
3. **The Thai** of every string of pages 01 to 25 and of the frame, with the English word for
   word from the page and the hand line breaks.
4. **The differences** a repo rule forces, each with its rule; what looks wrong on the page; and
   the build order, files and counts for the S1 builder.

Sources: the page file and the survey named in the spec, read through the browser (DOM text and
computed boxes of the first 25 `.pg` elements). Every box below is measured, not estimated.
Proofs are in the scratch folder `orv-323-design-s1/shots/` (section 11).

Notation used everywhere below:

- A box is `[x y w h]`: x and w as fractions of 1280, y and h as fractions of 800. Example:
  `[.040 .128 .920 .021]` is x 51.2, y 102.4, w 1177.6, h 16.8 px. A box with only `[x y]` is a
  start point; its size is its content. Negative or above 1 means the part bleeds off the page and
  the page clips it.
- A paint is `token(mode)`, the `Paint` of `orivilo-canvas.data.ts`: `surface.canvas(dark)` is
  `INK`, `surface.canvas(light)` is `PAPER`, `brand.signature(light)` is `VIOLET`,
  `brand.signature(dark)` is `VIOLET_ON_INK`. Each resolves in the base set, which is ORIVILO's own
  palette; the `orivilo` profile leaves these values as they are (checked in
  `src/profiles/source/orivilo.json`). No Studio token appears inside a page.
- A type step is a scale style (`display-md`, `body-sm`, ...) or `k n` (display-lg 56 px times n,
  0.8 to 5, the canvas's existing `ArtText` rule). The page's own px follows in brackets.

---

## 1. The book, top down

### 1.1 Parts and pages

| Part               | Record id | Header text (`orvCanvas.wall.part.*`)                   | Pages    | Count | First page | Canvas node                                                                    |
| ------------------ | --------- | ------------------------------------------------------- | -------- | ----- | ---------- | ------------------------------------------------------------------------------ |
| Opening            | `opening` | none (page 01 has no header; page 02's says "Contents") | 01 to 02 | 2     | 01         | `bb-cover` opens the whole book                                                |
| 01 Brand           | `brand`   | 01 Brand                                                | 03 to 13 | 11    | 03         | none; reached from the cover node and by PageDown (open question 4, default b) |
| 02 Logo            | `logo`    | 02 Logo                                                 | 14 to 25 | 12    | 14         | `bb-logo`                                                                      |
| 03 Colour and type | `colour`  | 03 Colour and type                                      | 26 to 34 | 9     | 26         | `bb-colour`                                                                    |
| 04 In use          | `use`     | 04 In use                                               | 35 to 51 | 17    | 35         | `bb-use`                                                                       |
| All                |           |                                                         | 01 to 51 | 51    |            | 4 nodes                                                                        |

Each record carries `n`, `part`, `title` (a copy key, section 10.2), `layout`, `ground`, its own
content, and for an earlier-edition page `edition: "v1.5"`. A part's first page, its count, its
opener list, the contents' columns, the caption of every page and each node's `open` are read
from these records, never typed (`book-structure-1`).

### 1.2 The interim book of S1 (31 pages)

Exactly the spec's slice table:

| Pages    | What they are                           | Part                 | Footer                | Caption second line     |
| -------- | --------------------------------------- | -------------------- | --------------------- | ----------------------- |
| 01 to 25 | the v1.6 pages of this record           | opening, brand, logo | "ORIVILO v1.6, draft" | `preview.bookSub`       |
| 26       | v1.5 page 6, the Colour and type opener | colour               | "ORIVILO v1.5"        | `preview.bookSubOld`    |
| 27       | v1.5 page 7, Palette and proportion     | colour               | "ORIVILO v1.5"        | `preview.bookSubOld`    |
| 28       | v1.5 page 8, Type                       | colour               | "ORIVILO v1.5"        | `preview.bookSubOld`    |
| 29       | v1.5 page 10, the In use opener         | use                  | "ORIVILO v1.5"        | `preview.bookSubOld`    |
| 30       | v1.5 page 11, Applications              | use                  | "ORIVILO v1.5"        | `preview.bookSubOldUse` |
| 31       | v1.5 page 12, Not tested yet            | use                  | "ORIVILO v1.5"        | `preview.bookSubOld`    |

How a reader is told that 26 to 31 are the earlier edition, in three places, none of them new
chrome:

1. **The caption's second line** under every one of these pages: "An earlier page, ORIVILO v1.5.
   It stays until this part's v1.6 pages arrive." Page 30 keeps its AI-picture label in the same
   line: "An earlier page, ORIVILO v1.5. Mockups: real screens and the logo on AI pictures." Both
   are labels under `book-labels-1` for S1 and S2 and leave with the last v1.5 page in S3.
2. **The page's own footer** keeps "ORIVILO v1.5", the edition it was drawn in. Only its page
   number changes (from the record's `n`). It never says "v1.6, draft" (honest-1: a v1.5 page is
   not a v1.6 draft). See section 12, open item 3, for spec row 5.
3. **The header end** shows the new part names ("03 Colour and type", "04 In use"), and the two
   v1.5 openers take their numeral and name from the part record (03, 04) and their page list from
   `BOOK` (26: 27 Palette and proportion, 28 Type; 29: 30 Applications, 31 Not tested yet). Their
   art is unchanged.

The contents page (02) lists what the records hold: in S1, column 03 starts at page 26 and lists
"Palette and proportion" and "Type"; column 04 starts at 29 and lists "Applications" and "Not
tested yet". After S3 it lists the page's names exactly. Proof:
`dialog-1440-light-en-interim-p27.png`, `dialog-1440-light-th-interim-p27.png`.

Interim counts, from the records: parts opening 1 to 2, brand 3 to 13, logo 14 to 25, colour 26
to 28, use 29 to 31; first pages 1, 3, 14, 26, 29; nodes `bb-cover` 1 / 31, `bb-logo` 14 / 12,
`bb-colour` 26 / 3, `bb-use` 29 / 3; sequences 6, 3, 2, 6, 8, 31, 2, 3 = 61 (W5).

### 1.3 The Brandbook chapter on the canvas

Four nodes, same ids, places, kinds, ports and edges as today; the board keeps 31 nodes, 36 edges
and 14 result nodes (`book-structure-1`).

| Node        | Title (copy)                                                 | Opens                 | Count after S1 / S3 | Its stack shows          |
| ----------- | ------------------------------------------------------------ | --------------------- | ------------------- | ------------------------ |
| `bb-cover`  | `node.book` "Brandbook v1.6" / "แบรนด์บุ๊ก v1.6"             | page 1                | 31 / 51             | page 01, the glass cover |
| `bb-logo`   | `wall.part.logo` "02 Logo" / "02 โลโก้"                      | page 14               | 12 / 12             | page 14                  |
| `bb-colour` | `wall.part.colour` "03 Colour and type" / "03 สีและตัวอักษร" | page 26               | 3 / 9               | page 26                  |
| `bb-use`    | `wall.part.use` "04 In use" / "04 การใช้งาน"                 | page 29 (S1), 35 (S3) | 3 / 17              | its first page           |

The stack (`BookStack`) reads the part's first page from the records instead of `FIRST_PAGE`. The
node's accessible name stays `graph.nodeOpenLabel` ("{title}, {count} pages" / "{title} {count}
หน้า"), with the count from the records. The node card keeps today's look; the Studio look of
ORV-322 reaches it when that branch merges (spec "Out of scope").

### 1.4 The preview dialog

The dialog is today's `Preview` with `DialogContent size="viewer"`; only its words and one key
change. Proofs: `dialog-1440-light-en-p01.png`, `dialog-1440-dark-en-p14.png`,
`dialog-1440-dark-th-p01.png`.

| Part                 | Decision                                                                                                                                                                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Title                | `preview.book`: "ORIVILO brandbook v1.6" / "แบรนด์บุ๊ก ORIVILO v1.6"                                                                                                                                                                                          |
| Stage                | the 1280 x 800 page scaled whole to the stage, as today (1104 x 690 at 1440 x 900)                                                                                                                                                                            |
| Caption, first line  | the record's `title`: "Cover", "Contents", the part name on an opener ("01 Brand", "02 Logo"), the contents' name elsewhere ("Essence", "The name", ...). `label-md`, text.primary, as today                                                                  |
| Caption, second line | `preview.bookSub` "ORIVILO brand guidelines v1.6, draft" on 01 to 25; the interim lines of 1.2 on 26 to 31; S3 adds `preview.bookSubUse` v1.6 for page 36 (open question 6)                                                                                   |
| Count                | `{page} / {count}` from the sequence ("1 / 51"; "1 / 31" in S1); screen readers hear `preview.count` "Page 1 of 51" / "หน้า 1 จาก 51"                                                                                                                         |
| Pagers               | previous and next as today: disabled at 1 and at the last page, focus moves to the other pager, no wrap (row 4's "as the dialog does today")                                                                                                                  |
| Keys                 | ArrowLeft, ArrowRight, Home, End as today; **new: PageDown and PageUp go to the next or previous part's first page** (1, 3, 14, 26, 35; in S1 1, 3, 14, 26, 29), in the book sequence only, clamped at both ends, ignored with a modifier key like the others |
| Focus                | as today: opening focuses next (previous on the last page); closing returns focus to the node that opened it                                                                                                                                                  |

**The contents as the way in.** The page is art inside an `inert`, `aria-hidden` `ArtFrame`, and
at 360 it is 246 px wide, so its 13 px names would be 2.5 px targets: the contents page is not
made clickable. The ways in are the four canvas nodes (cover, logo, colour, use), PageDown and
PageUp between parts, Home and End, and the caption, which always names the page. The contents
page shows the whole book at once, with the first page of each part from the records.

**States of the frame.**

| State                | What shows                                                                                                                                   |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Default              | the page, the caption, the count, two pagers                                                                                                 |
| Hover, focus         | pagers as `Button variant="secondary" size="sm" iconOnly`; focus is the button's own focus ring                                              |
| Disabled             | previous on page 1, next on the last page                                                                                                    |
| Loading              | a glass render that has not loaded leaves its box empty over the page's ground; text and drawing are never waiting on it                     |
| Missing (error)      | a glass file that is absent renders no `img`; the page keeps its ground and text (`MissingImages`, row 32)                                   |
| Empty                | not reachable: every page has a record                                                                                                       |
| Reduced motion       | nothing in the book moves; paging changes the page at once, as today                                                                         |
| Reduced transparency | the one glass card (page 07) draws as solid `surface.card(dark)`                                                                             |
| Thai                 | every caption, title and page string from `th.ts`; samples stay as written (section 10)                                                      |
| Dark toolbar mode    | the dialog chrome turns dark; each page keeps its own grounds (`Flood` paints carry a mode) and each live frame its own `data-mode` (row 34) |

### 1.5 At 360 and on the phone board

At 360 the page stays one scaled image (row 35: nothing cut, `scrollWidth` equals `clientWidth`).
It is 246 x 154 px; the caption below it is the readable line. No other form at 360: a zoomed or
reflowed page would redesign the sheets. Proofs: `dialog-360-light-en-p04.png`,
`dialog-360-dark-th-p12.png`, `dialog-360-dark-en-p51.png` (the last count of the full book).

The phone board (ORV-312) is the phone piece on v1.5 Applications. In S1 that page is 30, so
`PreviewPhoneBoardBrandbook` and its Thai twin open page 30 and count "30 / 31"; S3 moves the
phone board to page 41 (spec impact list).

### 1.6 Open question 12, decided

The spec's defaults stand, word for word, with the two interim lines added:

| Key                              | English                                                                           | Thai                                                                         |
| -------------------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `node.book`                      | Brandbook v1.6                                                                    | แบรนด์บุ๊ก v1.6                                                              |
| `preview.book`                   | ORIVILO brandbook v1.6                                                            | แบรนด์บุ๊ก ORIVILO v1.6                                                      |
| `preview.bookSub`                | ORIVILO brand guidelines v1.6, draft                                              | แนวทางแบรนด์ ORIVILO v1.6 ฉบับร่าง                                           |
| `wall.part.*`                    | 01 Brand, 02 Logo, 03 Colour and type, 04 In use                                  | 01 แบรนด์, 02 โลโก้, 03 สีและตัวอักษร, 04 การใช้งาน                          |
| `wall.part.opening`              | Opening (the page's contents label "เปิดเล่ม")                                    | เปิดเล่ม                                                                     |
| `wall.footer`                    | ORIVILO v1.6, draft                                                               | ORIVILO v1.6 ฉบับร่าง                                                        |
| `preview.bookSubOld` (S1, S2)    | An earlier page, ORIVILO v1.5. It stays until this part's v1.6 pages arrive.      | หน้าจากฉบับก่อน ORIVILO v1.5 ใช้ไปก่อนจนกว่าหน้าฉบับ v1.6 ของส่วนนี้จะมาแทน  |
| `preview.bookSubOldUse` (S1, S2) | An earlier page, ORIVILO v1.5. Mockups: real screens and the logo on AI pictures. | หน้าจากฉบับก่อน ORIVILO v1.5 ม็อกอัป: หน้าจอและโลโก้จริงบนภาพที่สร้างด้วย AI |

---

## 2. Shared measures, type and paints

### 2.1 The frame of a v1.6 page

| Measure                         | Page                                           | Book                                                                        |
| ------------------------------- | ---------------------------------------------- | --------------------------------------------------------------------------- |
| Side margin, the one start edge | 4cqw = 51.2                                    | x .040 on every page; every text block starts here or on a panel's own .040 |
| Header row                      | top 3cqw = 38.4, mark 1.5cqw = 19.2, gap .7cqw | top .048; `Logo kind="mark"` height 20; gap 8; text `body-xs`               |
| Footer row                      | bottom 3cqw                                    | bottom .048 (y .931 for a 17 px line); `body-xs`                            |
| Body                            | inset 8cqw / 4cqw / 7cqw                       | top .128 (102.4), bottom edge .888 (710.4)                                  |
| Opener footer                   | number follows the label                       | gap .024 (30.7), not justified                                              |

New constants for the v1.6 layouts only (`V16_TOP` 102.4, `V16_BOTTOM` 89.6, `pad.side` 51.2,
`pad.top` 38.4, `pad.bottom` 38.4). The v1.5 layouts on pages 26 to 31 keep `BODY_TOP` 82 and
`BODY_BOTTOM` 76 until they leave, so S1 does not move them.

**Furniture paints.** The header start sits on the page's start ground; the header end, footer
start and footer end each sit on the ground under them (today's `startPaint` / `endPaint`, made
per corner). On paper and ink the words are `text.secondary` of that ground; on violet
`text.primary(dark)` (the page's lilac `#EADCFB` has no token, section 2.3). On openers (03, 14)
the header end is `text.primary(dark)`. The mark is `tone="full"` in the ground's mode, and
`tone="one-colour"` on violet (the page's `.lv`, `.cqp` rules). Page 01 has no header.

### 2.2 Type: the page's px to the book's steps

| Page px           | Use                                                                | Book step                                           |
| ----------------- | ------------------------------------------------------------------ | --------------------------------------------------- |
| 12.2              | furniture, chips, small captions                                   | `body-xs` 13 / 1.7                                  |
| 12.2 to 13.4 mono | eyebrows, page codes, values in tables                             | `code-md` 14 / 1.6 (the only mono step)             |
| 13.0 to 13.4      | captions, notes, list items                                        | `body-xs` 13 / 1.7; bold titles `label-sm` 13 / 1.5 |
| 14.1 to 14.7      | notes, cap lines, table labels                                     | `body-sm` 14 / 1.7; bold titles `label-md` 14       |
| 16.0 to 16.6      | lead lines                                                         | `body-md` 16 / 1.7                                  |
| 19.2 to 21.8      | mission text, claim, size names                                    | `body-lg` 20 (400) or `heading-sm` 20 (500)         |
| 22.4 to 23.7      | name lines, quote                                                  | `heading-md` 24 / 1.3                               |
| 28.2 to 37.1      | page titles (`.pt`), list messages, bars, step names, value titles | `display-md` 32 / 1.25                              |
| 40.9 to 47.4      | `.big`, vision, personality line                                   | `k 0.8` (44.8) or `k 0.85` (47.6)                   |
| 51.2 and up       | openers, statements, numerals                                      | `k` = page px / 56, rounded to 2 places             |

Thai: headings take Anuphan through the display family, body takes Sarabun, mono lines fall back
to Sarabun through the `code-md` stack. Thai `k` lines take the display leading (1.2) with the
display top pad (DESIGN.md §4); Thai body is 1.7. No letter-spacing and no text-transform on any
line (the page's negative tracking on Latin headings is dropped, section 8).

### 2.3 Paints: each hex of the page and its token

| Page hex                                                                    | Where                                        | Token                                                                                                                                                                                                                                                                |
| --------------------------------------------------------------------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `#16151D`                                                                   | ink ground; ink text on light                | `surface.canvas(dark)`; `text.primary(light)`                                                                                                                                                                                                                        |
| `#F4F4F0`                                                                   | paper ground                                 | `surface.canvas(light)`                                                                                                                                                                                                                                              |
| `#F4F4F0`, `#FFFFFF`, `#F2F1EC`                                             | text, rings and numerals on dark or violet   | `text.primary(dark)` (`#F2F1EC`; also `--cmp-logo-ink` in dark)                                                                                                                                                                                                      |
| `#FFFFFF`                                                                   | white cards and cells (17, 20, 22)           | `surface.card(light)`                                                                                                                                                                                                                                                |
| `#7A22C7`                                                                   | violet ground, dots, numerals on light       | `brand.signature(light)`                                                                                                                                                                                                                                             |
| `#B07FEE`                                                                   | dot on ink, numerals on ink, lilac panels    | `brand.signature(dark)`                                                                                                                                                                                                                                              |
| `#5B5A66`                                                                   | muted text on paper                          | `text.secondary(light)`                                                                                                                                                                                                                                              |
| `#A9A7B3`, `#7C7A87`                                                        | muted text on ink                            | `text.secondary(dark)`                                                                                                                                                                                                                                               |
| `#EADCFB`, `#D8D6DE`                                                        | muted text on violet; soft text on ink       | `text.primary(dark)`                                                                                                                                                                                                                                                 |
| `#3A394A`                                                                   | soft text on white (22 captions)             | `text.primary(light)`                                                                                                                                                                                                                                                |
| `#D9D8D2`                                                                   | hairline on paper                            | `surface.hover(light)` (`#E3E2DC`, fix row F1)                                                                                                                                                                                                                       |
| `#34323E`, `#2A2933`                                                        | hairline on ink                              | `surface.hover(dark)` (`#2B2A36`, fix row F1)                                                                                                                                                                                                                        |
| `rgba(255,255,255,.4)`                                                      | hairline on violet                           | `brand.signature(dark)` (40 % white on `#7A22C7` is `#AF7ADD`; the token is `#B07FEE`)                                                                                                                                                                               |
| `#85838F`                                                                   | strong rule on paper, guides                 | `text.disabled(light)` (`#85838F`, fix row F3)                                                                                                                                                                                                                       |
| `#5B5A66` on ink                                                            | timeline, ring ticks                         | `text.secondary(light)` (a light paint on a dark ground, decorative)                                                                                                                                                                                                 |
| `#A94307`                                                                   | Draft and Open question chips on paper       | `feedback.warning.fg(light)` (`#B54708`)                                                                                                                                                                                                                             |
| `#F0A868`                                                                   | the same chips on ink                        | `feedback.warning.fg(dark)` (`#F0A060`)                                                                                                                                                                                                                              |
| `#0B0A10`, `#100F16`                                                        | deepest ground, tiles, ink dots              | `surface.board(dark)` (`#060509`, fix row F5)                                                                                                                                                                                                                        |
| `#1E1D26`                                                                   | card on ink (23 current column)              | `surface.card(dark)`                                                                                                                                                                                                                                                 |
| `#B42318`                                                                   | the "x" of page 22                           | `feedback.danger.fg(light)`, with `CloseIcon` in `text.on-destructive(light)`                                                                                                                                                                                        |
| `#D8D7D1`, `#C9C8C2`, `#C9A8E8`                                             | page 22 low-contrast tile: ground, ring, dot | `surface.disabled(light)`, `action.primary.disabled(light)`, `text.brand(dark)`                                                                                                                                                                                      |
| `#D9F66F`                                                                   | lime dot (22, 23)                            | the `PALETTE` lime hex, a data colour as on today's palette page                                                                                                                                                                                                     |
| `rgba(30,29,38,.72)`, blur 14, rim white 18 %                               | glass card (07)                              | `surface.card(dark)` mixed at `elevation.glass.opacity`, backdrop blur `elevation.glass.blur`, rim `border.control-hover(dark)` (`#5B5A66`, fix row F1)                                                                                                              |
| `#2A1250`, `#4A1A86`, `#5A1FA6`, `#1B1030`, `#1F1238`, `#9A3DF0`, `#5A14A0` | the grounds' glows                           | `brand.signature` mixed over the flood at the page's share (2.4)                                                                                                                                                                                                     |
| noise SVG overlay                                                           | grain on ink and violet                      | dropped (section 8)                                                                                                                                                                                                                                                  |
| `#0CBCCF`, `#722AEE`, `#5441FF`, `#FD660C`, `#D05DCF`                       | product icon colours on page 06              | not drawn (`book-market-1`); family paints in section 4                                                                                                                                                                                                              |
| teal, orange, magenta family dots                                           | page 06                                      | proposed `port.image(dark)` `#5EEAD4`, `port.profile(dark)` `#FDBA74`, `port.palette(dark)` `#F0ABFC` (the system's only teal, orange and magenta semantics). **The main session confirms before the builder uses them, or the builder stops and asks** (section 12) |

New `ArtToken` names the art needs (a data-module type, no token change): `surface.hover`,
`surface.disabled`, `text.disabled`, `border.control-hover`, `feedback.warning.fg`, `feedback.danger.fg`,
`action.primary.disabled`, `text.on-destructive`, and the three `port.*` names if confirmed.

### 2.4 Grounds

A ground is a flood and at most one glow. The glow's colour is a token; its share and shape are
the page's (data in the record, as a glass placement's opacity is).

| Ground   | Pages                          | Flood                                                        | Glow: colour, share, ellipse at, fade                                                                                |
| -------- | ------------------------------ | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `paper`  | 08, 11, 16, 20                 | `surface.canvas(light)`                                      | none                                                                                                                 |
| `ink`    | 06, 15, 23                     | `surface.canvas(dark)`                                       | `brand.signature(light)` .28, 70 % x 90 % at 86 % 10 %, transparent at 56 %                                          |
| `open`   | 03, 04                         | `surface.board(dark)`                                        | `brand.signature(light)` .60, 56 % x 78 % at 74 % 48 %, .15 at 52 %, transparent at 100 %                            |
| `open-1` | 07, 14                         | `surface.board(dark)`                                        | `brand.signature(light)` .75, 60 % x 80 % at 70 % 30 %, .15 at 54 %                                                  |
| `open-2` | 09                             | `surface.board(dark)`                                        | `brand.signature(light)` .60, 64 % x 70 % at 66 % 62 %, .15 at 52 %                                                  |
| `cover`  | 01                             | `surface.board(dark)`                                        | `brand.signature(light)` .75, 66 % x 90 % at 68 % 46 %, .17 at 50 %                                                  |
| `violet` | 13, 19, 25                     | `brand.signature(light)`                                     | `brand.signature(dark)` .60, 90 % x 110 % at 14 % 0 %, transparent at 46 %; then `surface.canvas(dark)` .30 at 100 % |
| `panels` | 02, 05, 10, 17, 18, 21, 22, 24 | one flood per panel, listed in the page's row                | none                                                                                                                 |
| `board`  | 12                             | the live board's own `surface.board(dark)` and `canvas.grid` | none                                                                                                                 |

The shares rebuild the page's colours from the tokens (for `open`: `#7A22C7` at .60 over
`#060509` is `#4B167B`; the page has `#4A1A86`). The token-only fallback, `elevation.glow-opacity`
.35 for every glow, is drawn in `ground-01.png`, `ground-03.png`, `ground-04.png`,
`ground-06.png`, `ground-13.png`: the openers lose their violet halo and read near black. That is
why this record keeps the page's shares (section 12, open item 2).

### 2.5 Glass renders

Five images from the committed script (`book-glass-1`), each a WebP under the limits of
`book-images-1`, drawn as `img` with `width`, `height` and `alt`, `object-fit: contain`, inside the
page's `ArtFrame`. A blurred copy is the same id drawn a second time with `filter: blur()` at
`elevation.glass.blur` and the page's opacity. A render is never the logo: each page that names
the brand also draws `Logo` or `GEOMETRY` SVG.

| Page | Render                | Box `[x y w h]`          | Opacity | Treatment                           |
| ---- | --------------------- | ------------------------ | ------- | ----------------------------------- |
| 01   | `glass-hero` blurred  | [.020 -.480 1.500 1.500] | .40     | blur                                |
| 01   | `glass-hero`          | [.270 .048 .860 .860]    | 1       |                                     |
| 03   | `glass-front` blurred | [.500 .296 .900 1.440]   | .45     | blur                                |
| 03   | `glass-front`         | [.490 .048 .600 .960]    | 1       |                                     |
| 04   | `glass-low`           | [.390 .032 .740 .947]    | 1       |                                     |
| 04   | `glass-close` blurred | [.600 .456 .740 1.184]   | 1       | blur, fade mask                     |
| 07   | `glass-front` blurred | [.480 .264 .860 1.376]   | .45     | blur                                |
| 07   | `glass-side`          | [.500 .280 .600 .960]    | 1       |                                     |
| 09   | `glass-low`           | [-.200 .320 .820 1.050]  | 1       | turned -14 degrees about its centre |
| 14   | `glass-close` blurred | [.500 .296 .900 1.440]   | .45     | blur, fade mask                     |
| 14   | `glass-close`         | [.400 -.080 .680 1.088]  | 1       | fade mask                           |

The fade mask is the page's: every `glass-close` takes `mask-image: linear-gradient(90deg,
transparent 1 %, black 30 %)`. Pages 04 and 09 add the page's bottom fade: a box [0 .584 1 .416]
from transparent to `surface.board(dark)` at 72 %. Rendered sizes come from the script's views
(front 1400, hero 1600 x 1000, close 1400, low 1500 x 1200, side 1300, the page's own sizes); 11
`img` on six pages. Alt texts, in section 10.3.

### 2.6 Shared parts (page-local, in `orivilo-canvas.tsx`)

| Part                     | What it draws                                                                                                                                                                           | Used on                   |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| `Ground`                 | flood plus glow of 2.4                                                                                                                                                                  | every page                |
| `Glass`                  | one render placement of 2.5, missing state = nothing                                                                                                                                    | 01, 03, 04, 07, 09, 14    |
| `Eyebrow`                | `code-md`, `text.secondary` of the ground (violet: `text.primary(dark)`)                                                                                                                | 04, 06, 07, 11, 15, 25    |
| `PageTitle`              | `display-md`, `text.primary` of the ground                                                                                                                                              | 06, 08, 12, 19 to 24      |
| `NotesRow`               | 2 or 3 notes, each a top hairline (width .260 or the column), a `label-md` title and `body-sm` text                                                                                     | 04, 16, 20, 25            |
| `SpecTable`              | rows of label (`body-sm`, secondary) and value (`code-md`, primary), each with a top hairline, row height .052                                                                          | 06, 19, 24                |
| `Chip`                   | 1 px outline, radius `shape.check`, padding 0 x 8, in one paint; an inline-block whose own line box is `body-xs` 13 / 1.7 (22 px tall), so Thai marks above and below clear the outline | 06, 08, 10, 23            |
| `DrawnMark` (extended)   | the mark from `GEOMETRY` with: `form` (`RING_STROKE` 30, 32, 34), `ring` path (`RING_110`, `RING_80`, or closed), `dotRadius`, ring and dot paints                                      | 15, 19, 21, 22, 23, 25    |
| `BrowserBar` (extracted) | the window piece's tab strip and toolbar, in a mode, painted per fix row F7; `BrowserWindow` uses it                                                                                    | 24 (and the window piece) |

---

## 3. Layout kinds

`BookLayout` after S1. Five names are reused with a new component (their v1.5 pages leave in S1);
five v1.5 kinds stay only for the interim pages 26 to 31 and leave in S3; the rest are new.

| Kind                                                  | Status        | Pages (S1)            | Component                                                                |
| ----------------------------------------------------- | ------------- | --------------------- | ------------------------------------------------------------------------ |
| `cover`                                               | changed       | 01                    | `Cover` rewritten: glass, lockup, title; no giant mark                   |
| `contents`                                            | changed       | 02                    | `Contents` rewritten: four part columns from the records                 |
| `section`                                             | new           | 03, 14 (S2 26, S3 35) | `Section`: numeral, name, two-column list over glass                     |
| `essence`                                             | new           | 04                    | `Essence`                                                                |
| `panels`                                              | new           | 05 (S2 32 reuses it)  | `Panels`: three tall panels with giant letters                           |
| `market`                                              | new           | 06                    | `Market`: spec column and hue ring                                       |
| `positioning`                                         | new           | 07                    | `Positioning`                                                            |
| `audience`                                            | new           | 08                    | `Audience`: quote and three steps                                        |
| `vision`                                              | new           | 09                    | `Vision`                                                                 |
| `quadrants`                                           | new           | 10                    | `Quadrants`: 2 x 2 fields with numerals                                  |
| `personality`                                         | new           | 11                    | `Personality`: bars                                                      |
| `voice`                                               | changed       | 12                    | `VoicePage` rewritten as the live board page                             |
| `messages`                                            | new           | 13                    | `Messages`                                                               |
| `idea`                                                | new           | 15                    | `Idea`: the equation                                                     |
| `primary`                                             | new           | 16                    | `Primary`                                                                |
| `versions`                                            | new           | 17                    | `Versions`: five cells                                                   |
| `grounds`                                             | changed       | 18                    | `Grounds`: captions in two lines, hex from `PALETTE`                     |
| `construction`                                        | changed       | 19                    | `Construction4` replaced by `Blueprint`                                  |
| `clearspace`                                          | new           | 20                    | `ClearSpace`                                                             |
| `sizes`                                               | new           | 21                    | `Sizes`                                                                  |
| `misuse`                                              | new           | 22                    | `Misuse`: 3 x 3 grid                                                     |
| `history`                                             | new           | 23                    | `History`: five columns on one line                                      |
| `appicon`                                             | new           | 24                    | `AppIcon`                                                                |
| `dot`                                                 | new           | 25                    | `DotSteps`                                                               |
| `opener`, `palette`, `type`, `applications`, `checks` | v1.5, interim | 26 to 31              | unchanged, but the opener's numeral, name and list come from the records |

---

## 4. Design rows, pages 01 to 25

Each row lists the ground, the furniture, then the parts in reading order. Copy keys are in
section 10; a key in quotes below is shown in English only for reading. Labels of
`book-labels-1` are marked **Label** and are word for word in both languages.

### 4.0 The rows at a glance

| Page | Caption (title)    | Layout         | Ground        | Glass                    | Live           | Labels on the page (besides the footer)                                                                                     |
| ---- | ------------------ | -------------- | ------------- | ------------------------ | -------------- | --------------------------------------------------------------------------------------------------------------------------- |
| 01   | Cover              | `cover`        | `cover`       | hero, blurred and sharp  |                |                                                                                                                             |
| 02   | Contents           | `contents`     | four columns  |                          |                |                                                                                                                             |
| 03   | 01 Brand           | `section`      | `open`        | front, blurred and sharp |                |                                                                                                                             |
| 04   | Essence            | `essence`      | `open`        | low; close blurred       |                |                                                                                                                             |
| 05   | The name           | `panels`       | three panels  |                          |                | "A made word. The story was written for the name." / "Not screened yet. See Not tested yet."                                |
| 06   | Market             | `market`       | `ink`         |                          |                | "Open question" / "Violet is a crowded family. The owner chose violet. A lineup test with three outsiders is still to run." |
| 07   | Positioning        | `positioning`  | `open-1`      | front blurred; side      |                |                                                                                                                             |
| 08   | Audience           | `audience`     | `paper`       |                          |                | "Draft" / "Insight. No customer interviews have been run yet."                                                              |
| 09   | Vision and mission | `vision`       | `open-2`      | low, turned              |                |                                                                                                                             |
| 10   | Values             | `quadrants`    | four quarters |                          |                | "Draft" / "A draft is labelled a draft. A mockup is labelled a mockup." / "AI drafts, you decide."                          |
| 11   | Personality        | `personality`  | `paper`       |                          |                | "Team alignment, not research"                                                                                              |
| 12   | Voice and tone     | `voice`        | `board`       |                          | board, 4 nodes | "Never" / "AI sparkles, robots, brains, infinity signs, rainbow gradients, or a claim that has not been tested."            |
| 13   | Key messages       | `messages`     | `violet`      |                          |                |                                                                                                                             |
| 14   | 02 Logo            | `section`      | `open-1`      | close, blurred and sharp |                |                                                                                                                             |
| 15   | The idea           | `idea`         | `ink`         |                          |                |                                                                                                                             |
| 16   | Primary logo       | `primary`      | `paper`       |                          |                |                                                                                                                             |
| 17   | Versions           | `versions`     | five cells    |                          |                |                                                                                                                             |
| 18   | Grounds            | `grounds`      | thirds        |                          |                |                                                                                                                             |
| 19   | Construction       | `construction` | `violet`      |                          |                |                                                                                                                             |
| 20   | Clear space        | `clearspace`   | `paper`       |                          |                |                                                                                                                             |
| 21   | Sizes              | `sizes`        | two panels    |                          |                |                                                                                                                             |
| 22   | Do not             | `misuse`       | 3 x 3 cells   |                          |                |                                                                                                                             |
| 23   | History            | `history`      | `ink`         |                          |                | "Each change keeps its reason. The lime dot is the recorded v1.1 state, not a current use of lime."                         |
| 24   | App icon           | `appicon`      | two panels    |                          | two tab frames |                                                                                                                             |
| 25   | The dot            | `dot`          | `violet`      |                          |                | "Proposal, not in v1.5"                                                                                                     |

The footer label "ORIVILO v1.6, draft" is on every page 01 to 25, and the caption's second line
"ORIVILO brand guidelines v1.6, draft" under each.

### D-01 Cover (`cover`)

- Ground `cover`. No header. Footer: label start, number end, `text.secondary(dark)`.
- 1 Glass `glass-hero` blurred, then sharp (2.5).
- 2 `Logo kind="horizontal"` tone full, mode dark: [.040 .064 .200 .072] (256 x 57.9).
- 3 Title `wall.coverTitle` ("Brand / guidelines"), `k 1.42` (79.4), leading 1.05,
  `text.primary(dark)`, start x .040, bottom edge at y .872.
- Labels: footer "ORIVILO v1.6, draft" (**Label**).
- Reference `page-01-en.png`; Thai `page-01-th.png` (two lines "แนวทาง / แบรนด์").

### D-02 Contents (`contents`)

- Ground `panels`: four columns of .250 each: `brand.signature(light)`, `surface.canvas(dark)`,
  `brand.signature(dark)`, `surface.canvas(light)`.
- Furniture: header start on column 1 (one-colour mark, `text.primary(dark)`), header end
  "Contents" on column 4 (`text.secondary(light)`); footer start `text.primary(dark)`, number
  `text.secondary(light)`.
- Per column, the part records `brand`, `logo`, `colour`, `use` in order; text starts at x .040,
  .276, .526, .776:
  - "Page NN" (`wall.page`, NN = the part's first page), `code-md`, y .150;
  - part name (`book.part.brand`, `wall.logo`, `wall.colourAndType`, `wall.inUse`), `display-md`,
    y .181;
  - the titles of the part's pages after its opener, `body-xs`, from y .265, width .200;
  - numeral "01" to "04" (data), `k 3.2`, leading numeral, start at column x + .022 (column 1:
    .036), bottom edge at y .914.
- Inks per column: 1 text and numeral `text.primary(dark)`; 2 text `text.primary(dark)`, numeral
  `brand.signature(dark)`; 3 text and numeral `text.primary(light)`; 4 text `text.primary(light)`,
  numeral `brand.signature(light)`. "Page NN" takes the column's text ink.
- Labels: footer.
- S1 content: columns 3 and 4 list the interim pages (1.2). Reference `page-02-en.png`; Thai
  `page-02-th.png` (16 names in column 4 end at y .69, clear of the numeral).

### D-03 Section opener, 01 Brand (`section`)

- Ground `open`. Glass `glass-front` blurred, then sharp.
- Furniture: header end "01 Brand" `text.primary(dark)`; footer number follows the label (2.1).
- Text column x .040, width .440:
  - numeral (the part record's "01"), `k 3.43` (192), leading numeral, `brand.signature(dark)`,
    start x .034 (the page's optical overhang), top y .128;
  - name `book.part.brand`, `k 0.91` (51.2), `text.primary(dark)`, top y .366;
  - list of the part's pages after the opener, two columns at x .040 and .205, top-down, first
    column ceil(n / 2) rows; row = number `code-md` `text.secondary(dark)` + 12 + title `body-sm`
    `text.primary(dark)`; the list's bottom edge is the body bottom .888.
- Labels: footer. Reference `page-03-en.png`; Thai `page-03-th.png`.

### D-04 Essence (`essence`)

- Ground `open`. Glass `glass-low`, `glass-close` blurred with its mask, bottom fade.
- Eyebrow `book.essence.eyebrow` at [.040 .128].
- Heading, data in both locales: "Make intent / tangible.", `k 1.92` (107.5), leading 1.05,
  `text.primary(dark)`, top y .175.
- Thai sample, data in both locales: "ทำให้ความตั้งใจมีรูปร่าง และนำไปใช้งานได้", `display-md` in the
  display family (Anuphan), `text.primary(dark)`, top y .478.
- `NotesRow` of three at y .750, x .040, .357, .673, width .260, hairline `surface.hover(dark)`:
  Purpose, Promise, Category; titles `text.primary(dark)`, text `text.secondary(dark)`.
- Reference `page-04-en.png`; Thai `page-04-th.png` (each note three lines, last line y .87).

### D-05 The name (`panels`)

- Ground `panels`: [0 0 .397 1] `surface.canvas(light)`, [.397 0 .286 1]
  `brand.signature(light)`, [.683 0 .317 1] `surface.canvas(dark)`.
- Furniture: header start on paper (full mark, `text.secondary(light)`), header end on ink
  `text.primary(dark)`; footer the same split.
- Per panel, text at x .040, .437, .723:
  - label `orvCanvas.name.origin` / `.vision` / `.loop`, `code-md`, y .152;
  - line, `heading-md`, y .184, width .220;
  - note, `body-xs`, after the line (gap 16): origin `book.name.said` and `book.name.inThai` on two
    lines; vision `book.name.made` (**Label**); loop `book.name.notScreened` (**Label**);
  - giant letters, data "Ori", "Vi", "Lo", `k 4.57` (256), leading numeral, start at panel x +
    .034, bottom edge y .901.
- Inks: paper panel text `text.primary(light)`, label and note `text.secondary(light)`, "Ori"
  `brand.signature(light)`; violet panel all `text.primary(dark)`, "Vi" `text.primary(dark)`;
  ink panel text `text.primary(dark)`, label and note `text.secondary(dark)`, "Lo"
  `brand.signature(dark)`.
- The Thai sample "ออริวิโล" stays inside `book.name.inThai` in both locales.
- Reference `page-05-en.png`; Thai `page-05-th.png`.

### D-06 Market (`market`)

- Ground `ink`.
- Left column [.040 .128 .370 .760]:
  - eyebrow `orvCanvas.category.gloss`;
  - title `book.market.title`, `display-md`, top y .175, width .370;
  - `SpecTable` A at y .300, label column .111: Crowded / ink, violet; One each / teal, orange,
    magenta; Open / yellow, lime, green, blue;
  - `SpecTable` B at y .480: Canva / Brand Kit; Looka / AI logo; Lovable / App from a prompt;
    A person / A freelancer or an agency. No price anywhere (`book-market-1`);
  - at the column's foot, bottom edge .888: `Chip` "Open question" (**Label**) in
    `feedback.warning.fg(dark)`, then `book.market.openText` (**Label**), `body-xs`,
    `text.secondary(dark)`.
- Ring, an SVG at [.430 .112 .560 .765], viewBox `-88 22 560 478` (data in section 5).
- Reference `page-06-en.png`; Thai `page-06-th.png`. In the Thai proof the ring's family names
  are spaced oddly because the page sets them in a mono face with no Thai; in the book they take
  `code-md`, whose stack falls back to Sarabun.

### D-07 Positioning (`positioning`)

- Ground `open-1`. Glass `glass-front` blurred, `glass-side` sharp.
- Eyebrow `book.title.positioning` at [.040 .128].
- Statement `book.positioning.statement`, `k 0.98` (55), display leading, `text.primary(dark)`,
  [.040 .175 .600].
- List of three at the column foot [.040 .633 .360 .250], bottom edge .888: For, Against, Proof to
  build; hairline `surface.hover(dark)`, title `label-md` `text.primary(dark)`, text `body-sm`
  `text.secondary(dark)`.
- Glass card [.470 .496 .250 auto]: fill and blur of 2.3, radius `shape.container`, padding 24;
  label `book.positioning.claim`, `code-md`, `brand.signature(dark)`; claim
  `orvCanvas.positioning.gloss`, `heading-sm`, `text.primary(dark)`. Reduced transparency: solid.
- Reference `page-07-en.png`; Thai `page-07-th.png` (statement three lines, the first ends at
  x .640, inside its .600 box).

### D-08 Audience (`audience`)

- Ground `paper`.
- Title `book.audience.title` at [.040 .128].
- Quote block [.370 .138 .550]: `Chip` "Draft" (**Label**) in `feedback.warning.fg(light)`, inline
  before the quote; quote `heading-md` `text.primary(light)`; under it the insight line
  (**Label**) `body-xs` `text.secondary(light)`.
- Three steps on one baseline, bottom edge y .896, x .040, .347, .653, width .307: heights .640,
  .480, .344 (the first highest, row 10).
  - Step 1 `brand.signature(light)`, ink `text.primary(dark)`: `Chip` "Start here" in
    `text.primary(dark)`; name `display-md`; need `body-md`; hairline in the step's ink; what they
    get `body-xs`.
  - Step 2 `surface.canvas(dark)`, ink `text.primary(dark)`. Step 3 `brand.signature(dark)`, ink
    `text.primary(light)`.
  - Inside padding x .022, top 25.6.
- Reference `page-08-en.png`; Thai `page-08-th.png`.

### D-09 Vision and mission (`vision`)

- Ground `open-2`. Glass `glass-low` turned -14 degrees, bottom fade.
- Vision label `book.vision.vision`, `code-md`, `brand.signature(dark)`, [.040 .150]; text
  `book.vision.visionText`, `k 0.8` (44.8), display leading, `text.primary(dark)`, [.040 .194
  .560].
- Mission label at [.600 .582]; text `book.vision.missionText`, `body-lg`, `text.primary(dark)`,
  [.600 .626 .360].
- Reference `page-09-en.png`; Thai `page-09-th.png`.

### D-10 Values (`quadrants`)

- Ground `panels`: quarters [0 0 .5 .5] `surface.canvas(dark)`, [.5 0 .5 .5]
  `brand.signature(light)`, [0 .5 .5 .5] `brand.signature(dark)`, [.5 .5 .5 .5]
  `surface.canvas(light)`.
- Furniture: header start on ink `text.secondary(dark)`, header end on violet
  `text.primary(dark)`; footer start on lilac `text.primary(light)`, footer end on paper
  `text.primary(light)` (the page sets both footer words in ink).
- `Chip` "Draft" (**Label**), `feedback.warning.fg(dark)`, at [.040 .106], on the start edge.
- Per quarter, text at the quarter's x + .040, top y .152 (upper) or .564 (lower), width .270:
  title `display-md`, text `body-md`; numeral "1" to "4" (data), `k 4.34`, leading numeral, end
  edge at the quarter's right - .030, centred at 56 % of the quarter's height (upper) or 50 %
  (lower).
- Inks: 1 `text.primary(dark)`, numeral `brand.signature(dark)`; 2 `text.primary(dark)`, numeral
  `text.primary(dark)`; 3 `text.primary(light)`, numeral `brand.signature(light)`; 4
  `text.primary(light)`, numeral `brand.signature(light)`.
- Labels: "A draft is labelled a draft. A mockup is labelled a mockup." and "AI drafts, you
  decide." (**Label**).
- Reference `page-10-en.png`; Thai `page-10-th.png`.

### D-11 Personality (`personality`)

- Ground `paper`.
- Eyebrow `book.title.personality` at [.040 .128]; on the same line, end edge .960, the label
  "Team alignment, not research" (**Label**, `orvCanvas.personality.note`), `code-md`,
  `text.secondary(light)`.
- Line `book.personality.line`, `k 0.8`, `text.primary(light)`, top y .175; traits
  `book.personality.traits`, `body-md`, `text.secondary(light)`, top y .258.
- Five bars from the page's left edge (x 0): tops .392, .492, .592, .692, .792, height .091,
  width = value / 100 of the page (65, 70, 80, 70, 65 from `b-pers`, row 10); end corners
  `shape.round`. Fill `surface.canvas(dark)`; the bar with the highest value
  `brand.signature(light)`. Name (`direction.axes.*`) `display-md` `text.primary(dark)` at x .040;
  value `code-md` `text.primary(dark)`, end edge at the bar's end - .022.
- Reference `page-11-en.png`; Thai `page-11-th.png`.

### D-12 Voice and tone (`voice`)

- Ground `board`: a `LiveFrame` over the whole page [0 0 1 1], `inert`, `aria-hidden`,
  `data-design-profile="orivilo"`, `data-mode="dark"`, holding `CanvasBoard variant="present"
chrome={false} minimap={false} fitView={false}` at viewport x 0, y 0, zoom 1.2. Zero `img`.
- Four live `CanvasNode`s (`book-live-1`), `size: "custom"` width 300 (360 page px), title = the
  tone word (`book.voice.start` ...), summary = the page's Thai sample (data, both locales):
  Start [.040 .256], Suggest [.360 .384], Change [.040 .576], Error [.360 .720]. One output on
  the right and one input on the left of each; edges Start to Suggest, Change to Suggest, Change
  to Error (the page's three wires), present width, no label pills.
- Each sample is set on two lines at its own space (the summary renders `pre-line`, and that one
  space becomes a line break): "คุณอยากสร้างอะไร // และอยากให้คนรู้สึกอย่างไร?", "ทิศทางนี้ใช้พื้นที่ว่างและสีอุ่น //
  ลองดูในหน้าจอจริงก่อนเลือก", "อัปเดตสีหลักแล้ว มี 8 assets ที่อ้างอิงสีนี้ // พร้อมดูผลกระทบ", and "บันทึกยังไม่สำเร็จ
  ลองอีกครั้งได้เลย" on one line. The words are the page's, unchanged.
- Over the board: title `book.title.voice`, `display-md`, `text.primary(dark)`, [.040 .128];
  list [.700 .246 .260]: Thoughtful, Clear, Reasoned, Never, each hairline `surface.hover(dark)`,
  title `label-md` `text.primary(dark)`, text `body-sm` `text.secondary(dark)`. "Never" and its
  text are a **Label**.
- Reference `page-12-en.png`; Thai `page-12-th.png`.

### D-13 Key messages (`messages`)

- Ground `violet`.
- Thai tagline, data in both locales ("ให้ไอเดียมีตัวตน / และไปต่อได้จริง", today's `VOICE_TH`),
  `k 1.23` (69), `text.primary(dark)`, [.040 .152 .343].
- Ink disc, a circle of diameter .470 w (601.6) at x -.070, y .584, `surface.canvas(dark)`,
  clipped by the page; in it the tagline, data ("Give your ideas / a world.", `TAGLINE`), `k 0.8`,
  `text.primary(dark)`, at [.040 .712].
- List [.560 .170 .400]: five rows of .139, each hairline `brand.signature(dark)`, number
  `code-md` `text.primary(dark)`, message `display-md` `text.primary(dark)`.
- Furniture: footer start sits on the disc, `text.secondary(dark)`; the rest on violet.
- Reference `page-13-en.png`; Thai `page-13-th.png`.

### D-14 Section opener, 02 Logo (`section`)

- As D-03, with ground `open-1`, glass `glass-close` blurred and sharp (both masked), numeral
  "02", name `wall.logo`, list 15 to 25 (six and five rows).
- Reference `page-14-en.png`; Thai `page-14-th.png`; in the dialog `dialog-1440-dark-en-p14.png`.

### D-15 The idea (`idea`)

- Ground `ink`.
- Eyebrow `book.title.idea`; heading `orvCanvas.idea.gloss`, `k 0.85`, `text.primary(dark)`, top
  y .175, two lines at the page's break; text `book.idea.text`, `body-sm`, `text.secondary(dark)`,
  [.040 .340 .560].
- Equation row, four figures of .180 w (230.4) at x .040, .287, .533, .780, top y .553:
  - Loop: a closed ring, `GEOMETRY` centre and radius, stroke 30, `text.primary(dark)`;
  - 110 degrees: the closed ring in `surface.hover(dark)` and the opening's arc (from 0 to 110
    degrees) in `brand.signature(dark)`, butt caps;
  - Dot: the `GEOMETRY` dot, `brand.signature(dark)`;
  - Mark: `Logo kind="mark"` mode dark.
  - Operators "−", "+", "=" (data), `k 1`, `text.secondary(dark)`, centred between figures at y
    .661; captions under each figure, `code-md`, `text.secondary(dark)`, centred, y .857:
    `book.idea.loop`, "110°" (from `GEOMETRY`), `book.idea.dot`, `book.idea.mark`.
- Reference `page-15-en.png`; Thai `page-15-th.png`.

### D-16 Primary logo (`primary`)

- Ground `paper`.
- `Logo kind="horizontal"` mode light, full: [.240 .406 .520 .188] (665.6 wide), centred.
- `NotesRow` of two at y .786, x .040 and .515, width .260: Primary logo, One form only.
- Reference `page-16-en.png`; Thai `page-16-th.png`.

### D-17 Versions (`versions`)

- Ground `panels`: [0 0 .574 .667] `surface.card(light)`; [.574 0 .426 .333]
  `brand.signature(light)`; [.574 .333 .426 .333] `surface.canvas(dark)`; [.574 .667 .426 .333]
  `brand.signature(dark)`; [0 .667 .574 .333] `surface.canvas(light)` with a top hairline
  `surface.hover(light)`.
- Furniture: header start on white `text.secondary(light)`, header end on violet
  `text.primary(dark)`; footer start on paper `text.secondary(light)`, footer end on lilac
  `text.primary(light)`.
- Art, each centred in its cell: `Logo kind="horizontal"` light, width .340; `Logo
kind="stacked"` tone one-colour, mode dark, height .132; `Logo kind="mark"` dark, height .150;
  `Logo kind="wordmark"` light, height .096.
- Captions (title `label-sm`, text `body-xs`): Horizontal at [.040 .579]; Stacked at [.604 .256];
  Mark at [.604 .589]; Wordmark at [.604 .696] (top of its cell). Inks follow each cell's ground.
- Notes cell: three notes at y .716, x .040, .216, .392, width .152, hairline
  `text.disabled(light)`, title `label-sm` `text.primary(light)`, text `body-xs`
  `text.secondary(light)`. Each hairline spans the note's column, not its text.
- Reference `page-17-en.png`; Thai `page-17-th.png`.

### D-18 Grounds (`grounds`)

- Ground `panels`: thirds `brand.signature(light)`, `surface.canvas(dark)`,
  `surface.canvas(light)`.
- Furniture: start on violet (one-colour mark, `text.primary(dark)`), end on paper
  `text.secondary(light)`; footer the same.
- Per third: `Logo kind="horizontal"` width .220 centred at y .460 (violet: one-colour, dark;
  ink: full, dark; paper: full, light); caption on two lines at [third x + .040 .838], `body-xs`,
  `text.primary` of the third: `book.grounds.onViolet`, `book.grounds.onInk` with `{hex}` =
  `PALETTE` violetDark, `book.grounds.onPaper` with `{hex}` = `PALETTE` violet (row 12).
- Reference `page-18-en.png`; Thai `page-18-th.png`.

### D-19 Construction (`construction`)

- Ground `violet`.
- Blueprint SVG over the page [0 0 1 1], viewBox `-70 -52 448 280`, `xMidYMid slice`, every
  number from `GEOMETRY` and `RING_STROKE` (row 13):
  - guides: vertical at x 7.5, 142.5 (mark box with margin) and at the dot's box edges, horizontal
    at y 10, 145 and the dot's box edges; `brand.signature(dark)`, width .4;
  - the ring as a shape (outer radius r + stroke / 2, inner r - stroke / 2, round ends) and the
    dot, outlined `text.primary(dark)` .8 and filled with 45-degree hatch lines 3.4 apart in
    `text.primary(dark)`;
  - dashed (1.6 1.6) centreline arc and the radii to the start, the end and 180 degrees,
    `text.primary(dark)` .5; control squares 3 x 3 at the shape's extremes; centre points r 1.4;
  - labels `code-md` size 4.6 units, `text.primary(dark)`: "r 52.5", "110°", `wall.strokeLabel`
    ("stroke 30"), "r 19", "150 × 150". The stroke label is centred in the stroke under the
    centre, at (cx, cy + r + stroke / 4), `text-anchor` middle, `dominant-baseline` central (row
    F9, 13.6); the other labels keep the sheet's places.
- Right column [.580 .176 .360]: title `book.title.construction`; `SpecTable` at y .270 with
  label ink `text.primary(dark)` and hairline `brand.signature(dark)`: Grid 150 × 150, Ring radius
  52.5, Stroke "30, round caps", Opening "110°, upper right", Dot radius 19, Margin 7.5; note
  `book.construction.note`, `body-sm`, `text.primary(dark)`, y .608.
- Reference `page-19-en.png`; Thai `page-19-th.png`.

### D-20 Clear space and lockup (`clearspace`)

- Ground `paper`.
- Title `book.clear.title` at [.040 .128].
- Card [.040 .221 .920 .500], `surface.card(light)`, radius `shape.container`.
- Diagram SVG [.070 .253 .860 .436], viewBox `-44 -44 751 238`: clear-space rectangle (-30, -30,
  723, 210) dashed 6 5 `brand.signature(light)` 1.2; four X squares 30 x 30 and the gap 40 x 150
  filled `brand.signature(dark)` at .35; baseline and top guides at y 145 and 10,
  `text.disabled(light)` .8; the lockup from `GEOMETRY` (ring `text.primary(light)`, dot
  `brand.signature(light)`, wordmark at 190, 45); labels "X" four times and "40", `code-md` 11
  units, `brand.signature(light)`. X = `RING_STROKE.master`; gap = wordmark x 190 - mark width 150.
- `NotesRow` of three at y .760: "X = 30", "Gap 40", One baseline, one height.
- Reference `page-20-en.png`; Thai `page-20-th.png`.

### D-21 Sizes (`sizes`)

- Ground `panels`: [0 0 .600 1] `surface.canvas(light)`, [.600 0 .400 1] `brand.signature(light)`.
- Furniture: start on paper, end on violet `text.primary(dark)`; footer the same split.
- Title `book.title.sizes` at [.040 .128].
- Ladder: four `DrawnMark`s at 2.56 times their size, bottoms on one baseline at y .585: 96 (w
  .192, master), 48 (.096, master), 24 (.048, form 24, stroke 32), 16 (.032, form 16, stroke 34),
  at x .040, .272, .408, .496. Baseline hairline `text.disabled(light)` from .040 to .560 at y
  .604. Under each: "{n} px" `label-md` `text.primary(light)` at y .620, role (Master, App icon,
  Interface, Favicon) `code-md` `text.secondary(light)` at y .646.
- Two notes at y .756, x .040 and .270, width .190, hairline `surface.hover(light)`: title
  `label-md` `text.secondary(light)`, value `code-md` `text.primary(light)` (the page's order):
  Print / "8 mm", Wordmark / "Not under 20 px high".
- Violet panel: three rows at y .144, .347, .550: a one-colour `DrawnMark` of .105 w (forms
  master, 24, 16) in `text.primary(dark)` at x .640; at x .769 the name `heading-sm` and "Stroke
  {n}" `code-md`, both `text.primary(dark)`. Note `book.sizes.note`, `body-xs`,
  `text.primary(dark)`, [.640 .830 .280].
- Reference `page-21-en.png`; Thai `page-21-th.png`.

### D-22 Do not (`misuse`)

- Ground `panels`: a 3 x 3 grid of cells .333 x .333 with 1 px gaps showing
  `surface.hover(light)`; cell 1 `surface.canvas(dark)`, cells 2 to 8 `surface.card(light)`, cell 9
  `surface.disabled(light)`.
- Furniture: header start on cell 1 (full mark, `text.primary(dark)`), header end on cell 3
  `text.secondary(light)`; footer start on cell 7, end on cell 9, `text.secondary(light)`.
- Cell 1: title `book.title.doNot`, `k 1.1`, `text.primary(dark)`, at [.040 .150] (on the start
  edge); lead `book.doNot.lead`, `body-sm`, `text.secondary(dark)`, [.040 .246 .200].
- Cells 2 to 9: one misuse each, a `DrawnMark` of .094 w centred, and a caption: the danger glyph
  (14 px circle `feedback.danger.fg(light)` with `CloseIcon` in `text.on-destructive(light)`) +
  8 + the words, `body-xs`, `text.primary(light)`; at the cell's bottom-left (rows 1 and 2) or
  top-left (row 3), x = cell x + .024 (column 1: .040), 23 px from the cell edge.
  1 Stretch: the mark in a 230 x 69 box, no aspect kept. 2 Rotate: turned 140 degrees about the
  ring centre. 3 Recolour the ring: ring `brand.signature(light)`, dot `text.primary(light)`.
  4 Change the dot colour: dot the `PALETTE` lime. 5 Close the loop: a closed ring and the dot.
  6 Add a glow or shadow: under the mark, a copy of it in `brand.signature(light)` blurred by
  `elevation.glass.blur`. 7 Set the name in a font: `Logo kind="mark"` height 57.6 and "orivilo"
  (data) in `display-md`, the misuse itself. 8 Use a low-contrast ground: ring
  `action.primary.disabled(light)`, dot `text.brand(dark)` on cell 9's ground.
- Reference `page-22-en.png`; Thai `page-22-th.png`.

### D-23 History (`history`)

- Ground `ink`.
- Title `book.history.title` at [.040 .128].
- Five columns of .200, dividers 1 px `surface.hover(dark)` at each column's left from the
  second; column 5 (the current version) filled `surface.card(dark)`.
- Per column, start x = .040 (column 1) or the column x + .020: mark of .120 w at y .288 (v1.1
  `DrawnMark` `RING_80`, dot r 15 in the `PALETTE` lime; v1.2 `RING_80`, r 15; v1.3 `RING_110`,
  r 15; v1.4 `RING_110`, r 21; v1.5 `Logo kind="mark"` mode dark); timeline hairline across the
  page at y .531, `text.secondary(light)`; a 9 px marker at the text start on the line, circle
  `text.primary(dark)`, the current one a square `brand.signature(dark)`; version key (data)
  `display-md` `text.primary(dark)` at y .574; on the current column a `Chip` "In use"
  (`orvCanvas.inUse`) in `brand.signature(dark)` after the key; change `body-sm`
  `text.primary(dark)` at y .631; reason `body-xs` `text.secondary(dark)` at y .666.
- Note `book.history.note` (**Label**), `body-xs`, `text.secondary(dark)`, at [.040 .874].
- Reference `page-23-en.png`; Thai `page-23-th.png`.

### D-24 App icon and favicon (`appicon`)

- Ground `panels`: [0 0 .460 1] `brand.signature(dark)`, [.460 0 .540 1] `surface.canvas(light)`.
- Furniture: header start on lilac (full mark, `text.primary(light)`), end on paper
  `text.secondary(light)`; footer start `text.primary(light)`, end `text.secondary(light)`.
- Three app icons, bottoms on y .680: .220 w at x .029, .090 at .273, .044 at .387. Each an SVG
  square with corners of 22.5 % of its side (icon data), filled `surface.canvas(dark)`, and
  `Logo kind="mark"` mode dark at 62 % of the side, centred (the mark is `Logo`, row 16).
- Right column [.510 .128 .450]: title `book.appIcon.title`; two live tab frames, each the window
  piece's `BrowserBar` at its own size, painted per fix row F7 (576 x 92 page px, no scale), `inert`, `aria-hidden`,
  `data-design-profile="orivilo"`: the first `data-mode="light"` at y .221, the second
  `data-mode="dark"` at y .361 (`book-live-1`). The tab shows `Logo kind="mark"` height 16, whose
  dot is `brand.dot-small` of the frame's mode: violet in light, `#B07FEE` in dark, as the page's
  note says.
- Note `book.appIcon.note`, `body-sm`, `text.secondary(light)`, y .501. `SpecTable` at y .594:
  Ground "Ink {hex}", Ring "Paper {hex}", Dot "{hex}", Mark size "{value}% of the tile" (hex from
  `PALETTE`, 62 from the icon record's `mark`).
- Reference `page-24-en.png`; Thai `page-24-th.png`.

### D-25 The dot (`dot`)

- Ground `violet`.
- Eyebrow `book.dot.proposal` "Proposal, not in v1.5" (**Label**), `code-md`, `text.primary(dark)`,
  [.040 .128]; title `book.dot.title`, `k 0.8`, `text.primary(dark)`, top y .175.
- Four tiles [x .283 .220 .351] at x .040, .274, .507, .741, `surface.board(dark)`, radius
  `shape.media`; in each a `DrawnMark` of .148 w centred: 1 the dot only; 2 the dot and a quarter
  arc from 0 to 90 degrees; 3 the dot and a half arc from 0 to 180 degrees; 4 `Logo kind="mark"`.
  Ring `text.primary(dark)`, dot `brand.signature(dark)`.
- Under each tile at y .649: step name `label-sm` `text.primary(dark)` and time "{ms} ms"
  `body-xs` `text.primary(dark)`; the four times read `--op-duration-0`, `-120`, `-200`, `-320`
  (W12, row 15).
- `NotesRow` of three at y .738, hairline `brand.signature(dark)`, ink `text.primary(dark)`: In
  the mark, In navigation, On the board.
- Reference `page-25-en.png`; Thai `page-25-th.png`.

---

## 5. Page 06: the hue ring by colour family (`book-market-1`)

All in the ring's viewBox units (`-88 22 560 478`; one unit is 1.28 page px). Angles are hue
degrees, clockwise from the top, on the circle centre (260, 260), radius 186.

| Part                          | Data                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Paint                                                                                                                                        |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Ring                          | circle r 186, stroke 2                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `surface.hover(dark)`                                                                                                                        |
| Family ticks and names        | red 0, orange 28, yellow 55, lime 80, green 122, teal 168, blue 222, magenta 318 (the page's tick angles); tick from r 180 to 192; name `code-md` 10.5 units, `dominant-baseline` middle, placed by row F8 (13.6, revised in fix 3): a name on a side of the ring (orange, yellow, lime, green, blue, magenta) on its tick's angle, at r 160 (lime at r 168), `text-anchor` end on the right and start on the left, so it grows toward the centre; red at r 152, middle; teal at r 148, start, so it grows away from Canva's link | tick `text.secondary(light)`; name `text.secondary(dark)`                                                                                    |
| Violet band                   | arc from 240 to 290 at r 186, stroke 46; label `book.market.violetCrowded` at (138, 264), start-aligned, `code-md` 11 units                                                                                                                                                                                                                                                                                                                                                                                                       | band `brand.signature(dark)` at .35; label `brand.signature(dark)`                                                                           |
| Teal: Canva                   | dot r 12 at 168 on the ring; name under it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `port.image(dark)` (open item 1)                                                                                                             |
| Violet: Canva's second colour | dot r 12 at 280 in the band, a dashed line (4 4) to Canva's teal dot, as the page draws Canva in two families                                                                                                                                                                                                                                                                                                                                                                                                                     | `brand.signature(dark)`; line `text.secondary(light)`                                                                                        |
| Violet: Looka                 | dot r 12 at 250 in the band                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `brand.signature(dark)`                                                                                                                      |
| Orange: Lovable               | dot r 12 at 28                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `port.profile(dark)` (open item 1)                                                                                                           |
| Magenta: Relume               | dot r 12 at 318                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `port.palette(dark)` (open item 1)                                                                                                           |
| Ink: Figma, Framer, v0        | dots r 14 at (264, 260), (324, 260), (384, 260), inside the ring; `book.market.inkCrowded` above at (324, 232)                                                                                                                                                                                                                                                                                                                                                                                                                    | fill `surface.board(dark)` , stroke 1.5 `text.primary(dark)`; label `brand.signature(dark)`                                                  |
| ORIVILO                       | dot r 15 at the hue computed from the `PALETTE` violet (272, W8), at r 212, outside the ring; "ORIVILO" and "{hue}°" to its left, end-aligned                                                                                                                                                                                                                                                                                                                                                                                     | fill `brand.signature(light)`, stroke 3 `text.primary(dark)`; name `label-md` `text.primary(dark)`, degrees `code-md` `text.secondary(dark)` |
| Product names                 | Canva, Looka, Lovable, Relume, Figma, Framer, v0 (data), `label-md`, 24 units outside their dot                                                                                                                                                                                                                                                                                                                                                                                                                                   | `text.primary(dark)`                                                                                                                         |

Every product dot sits on its family's place, not on its icon's measured hue: the icon colours have
no source on record, so neither their hex nor their exact hue is drawn. The two violet dots are
spread across the band in the page's order (Looka below, Canva above). No string on the page holds
"USD" or a "$" and a digit (row 9).

---

## 6. Live parts in S1 (`book-live-1`)

| Page | Part                                              | Drawn by                                                                                          | Frame                                                                          |
| ---- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| 12   | four voice samples as nodes, three edges          | `CanvasBoard` present + `CanvasNode` x 4, page-local graph `voiceGraph(m)`                        | one `LiveFrame` [0 0 1 1], dark, `inert`, `aria-hidden`, `orivilo`, zero `img` |
| 24   | two browser tabs with the favicon and the address | `BrowserBar`, extracted from `BrowserWindow` (the In use window piece), with `Logo` and `ADDRESS` | two frames, light and dark, `inert`, `aria-hidden`, `orivilo`, zero `img`      |

Every other mark on pages 01 to 25 is `Logo` or SVG from `GEOMETRY` (`DrawnMark`, the blueprint,
the clear-space diagram). No page 01 to 25 holds an intent button.

---

## 7. Screens to check in visual QA

Every check at the narrowest and widest container the story allows, Thai and English, light and
dark toolbar mode.

| Story                                                                                                                                            | Pages                                       | Check                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PreviewBookOpening` (+ `Thai`, `At360`)                                                                                                         | 01, 02                                      | glass hero behind the lockup, title bottom-left on the start edge; contents' four columns from the records, 16 names in column 4 clear of its numeral; footer one line                                                                                                                                                                                                                         |
| `PreviewBookBrand` (+ `Thai`, `At360`)                                                                                                           | 03 to 13                                    | one start edge (.040) for every text block, the Draft chip of 10 on it; page 06 has no price and its dots sit by family; page 12's board is live (zero `img`), its samples break at their own space; Thai heading marks (ใ, ไ, ปี, ต้) not clipped on 04, 07, 09, 13                                                                                                                           |
| `PreviewBookLogo` (+ `Thai`, `At360`)                                                                                                            | 14 to 25                                    | every mark is `.ds-logo` or `GEOMETRY` SVG; ladder of 21 on one baseline; 22's title on the start edge; 23's five marks on one line, the current column lighter; 24's two live tabs light and dark; 25's times from the duration tokens                                                                                                                                                        |
| `PreviewBrandbook`, `PreviewBrandbookSecond`, `PreviewBrandbookThird`, `PreviewBrandbookEnd` (the four ranges of `BOOK_WALK`); `DefaultTabRoute` | every page, in four ranges; the paging keys | the `BOOK_WALK` plays read pages 1 to 8, 9 to 16, 17 to 24 and 25 to 31 in S1, each page's caption title and second line, and prove by `expectRangesMeet` that the ranges cover the book once; `DefaultTabRoute` opens `bb-colour` by Tab and Enter, reads "26 / 31", ArrowRight, End ("31 / 31", next disabled), Home, then PageDown 3, 14, 26, 29 and PageUp back to 1, clamped at both ends |
| `BrandbookChapter` (+ `Thai`)                                                                                                                    | the four nodes                              | titles and counts of 1.3; each opens its first page                                                                                                                                                                                                                                                                                                                                            |
| `Dark`                                                                                                                                           | 01                                          | the page's grounds unchanged by the toolbar mode                                                                                                                                                                                                                                                                                                                                               |
| `MissingImages`                                                                                                                                  | 01, 03, 04, 07, 09, 14                      | no glass `img`; ground and text kept                                                                                                                                                                                                                                                                                                                                                           |
| Interim pages                                                                                                                                    | 26 to 31                                    | footer "ORIVILO v1.5", header "03 Colour and type" / "04 In use", openers' numerals 03 / 04 and their lists from the records, caption's earlier-edition line                                                                                                                                                                                                                                   |

---

## 8. Differences from the page, each with the rule that requires it

| #   | The page                                                                                                          | The book                                                                                                                                                 | Rule                                                                                                                                  |
| --- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | page 12's nodes and page 24's tabs are drawn HTML                                                                 | live `CanvasNode`s on a present board; the window piece's tab strip in two modes                                                                         | `book-live-1`                                                                                                                         |
| 2   | page 12's ground is ink with a glow and a dot grid                                                                | the live board's own ground and grid (`surface.board(dark)`, `canvas.grid`)                                                                              | `book-live-1`                                                                                                                         |
| 3   | page 24's second tab "New tab"                                                                                    | not drawn; the piece's tab strip shows its own plus                                                                                                      | `book-live-1` (the window piece's tab)                                                                                                |
| 4   | hex colours                                                                                                       | tokens per 2.3; glows as token mixes at the page's shares                                                                                                | design-system.md "No hex, rgb, raw radius, shadow"; the canvas's own rule that colour in the art is a token name and a mode (`Paint`) |
| 5   | `#F4F4F0` and `#FFFFFF` for type and rings on dark                                                                | `text.primary(dark)` `#F2F1EC`                                                                                                                           | as 4; the `Logo` ink is `--cmp-logo-ink`                                                                                              |
| 6   | lilac `#EADCFB` text on violet                                                                                    | `text.primary(dark)`                                                                                                                                     | as 4 (no lilac text token; `text.secondary(dark)` on violet fails 4.5)                                                                |
| 7   | text at opacity .75, .8, .85, .9                                                                                  | the ground's primary or secondary text token, no opacity                                                                                                 | as 4; contrast measured on real pairs (design-system.md)                                                                              |
| 8   | grain overlay, an SVG data URL in CSS                                                                             | dropped                                                                                                                                                  | `book-live-1` (no CSS `url()`), design-system.md (no raw values)                                                                      |
| 9   | blur 1.5cqw (19.2) on glass copies                                                                                | `elevation.glass.blur` (20 since ORV-324 round 2; the whole book follows the system's glass tokens, section 14.10)                                       | as 4                                                                                                                                  |
| 10  | glass card rim, white at 18 %                                                                                     | `border.control-hover(dark)`                                                                                                                             | as 4                                                                                                                                  |
| 11  | chip radius .4cqw (5.1)                                                                                           | `shape.check` (4)                                                                                                                                        | as 4                                                                                                                                  |
| 12  | page px sizes (12.2, 30.7, 37.1, 42.2, ...)                                                                       | the type scale or `k` 0.8 to 5 (2.2)                                                                                                                     | DESIGN.md §4; the canvas's `ArtText` test (k from 0.8 to 5)                                                                           |
| 13  | negative letter-spacing on Latin headings and numerals                                                            | none                                                                                                                                                     | DESIGN.md §4 (no tracking on Thai; tokens carry 0 em) and design-system.md                                                            |
| 14  | English only                                                                                                      | English and Thai from the catalog; the 16 Thai samples as data in both locales                                                                           | `book-text-1`                                                                                                                         |
| 15  | caplines, chips, intro, toggle                                                                                    | not brought, so no other brand's name enters the repo                                                                                                    | `book-text-1`                                                                                                                         |
| 16  | page 06 prices "Pro 18 USD a month", "20 and 65 USD once", "25 USD a month" and icon colours                      | names and families only; dots on family places                                                                                                           | `book-market-1` (owner, 2026-12-02)                                                                                                   |
| 17  | page 10's Draft chip 12.8 px right of the edge; page 22's title centred                                           | both on the start edge                                                                                                                                   | owner's graphic rule "one left edge" (designer standard "one start edge")                                                             |
| 18  | the cover's and openers' marks with fixed strokes                                                                 | `Logo` picks its form by its height (`logo-size-1`); the ladder of 21 draws forms 24 and 16 from `RING_STROKE`                                           | `book-glass-1`, row 13                                                                                                                |
| 19  | page 12's Suggest sample wraps inside "หน้าจอจริง"                                                                | breaks at the sample's own space                                                                                                                         | owner's rule on hand-broken Thai lines                                                                                                |
| 20  | page 02 and the openers list the final book                                                                       | in S1 they list the records (26 to 31 are v1.5 pages)                                                                                                    | `book-structure-1`                                                                                                                    |
| 21  | corner radii of 1cqw (12.8 at 1280) on tiles and tab frames, 17.9 on the glass card                               | `shape.media` (16) and `shape.container` (24), the values ORV-322 round 1 gave them                                                                      | as 4; no radius token sits between, and a restated radius in `orivilo` would change the sample brand's live UI (section 13.2)         |
| 22  | page 22's gaps `#D9D8D2` and cell 9 `#D8D7D1`, one unit apart                                                     | both `#E3E2DC` (`surface.hover(light)` and `surface.disabled(light)`), so cell 9 meets its gaps as on the sheet                                          | as 4 (fix row F4)                                                                                                                     |
| 23  | page 06's family names centred at about r 152, Canva's dot left of the teal tick, so the link ends left of "teal" | sides at r 160 (lime at r 168) growing toward the centre, red at r 152 centred, teal at r 148 start-aligned, away from the link that ends on teal's tick | `book-market-1` (dots on family places) and `book-text-1` (Thai names up to three times longer, never shortened); fix row F8          |
| 24  | page 19's "stroke 30" starts 4 units right of the centre and touches the dashed centreline                        | centred in the stroke under the centre, at r + stroke / 4, clear of the centreline and the outline                                                       | `book-text-1` (a Thai tone mark met the dashes); fix row F9                                                                           |

## 9. Seen on the page (kept as the page has it; for the owner)

1. **02 Contents** names page 27 "Palette" while its own title on the survey is "Palette and
   proportion", and page 45 "Photo and share card" while the survey's title is "Photograph and
   share card". The book's titles are the contents' names; S2 and S3 confirm the two.
2. **10 Values**: the Draft chip sits 12.8 px right of the start edge (a CSS rule wins over the
   chip's own); the book puts it on the edge (8, item 17).
3. **10 Values**: the numeral "3" in `#7A22C7` on `#B07FEE` measures about 1.6 : 1. It is a
   243 px decorative numeral; kept.
4. **12 Voice and tone**: the Suggest sample breaks inside "หน้าจอจริง" (8, item 19).
5. **17 Versions**: the stacked lockup is shown in one colour on violet with no note; the
   one-colour rule is stated on page 18.
6. **20 Clear space**: in the drawing the ring's top is at y 10 and the "l" ascender's top at y 8
   (two units taller), while the note says the ring is as tall as the ascender.
7. **21 Sizes**: the note says the dot keeps its colour in every form, while the violet panel shows
   one-colour marks with a white dot.
8. **21 Sizes**: the notes Print and Wordmark set the label in grey 500 and the value in ink mono,
   the reverse of every other spec table; kept.
9. **22 Do not**: the footer's label sits inside the glow tile of cell 7.
10. **06 Market**: "One each: teal" while Canva, the teal product, also has a dot in the crowded
    violet band.
11. **06 Market**: the products' descriptors (Brand Kit, AI logo, App from a prompt) are kept as
    names and kinds; only prices leave.
12. Some reference shots show a thin bar at the right edge (x about 1272): the browser's own
    scrollbar over the sheet, not part of the page.

---

## 10. Copy, English and Thai

### 10.1 How the Thai is written

- Written for a Thai reader of a brand book, not word by word. Where the canvas or the landing
  already says the same thing in Thai, the book uses those words (the claim, the idea, the
  audience, the avoid list, the five key messages, the axis words, "ใช้อยู่"), so one brand speaks
  one Thai.
- `//` in a Thai cell is a hand break at the book's frame. Each line is a whole phrase: no word is
  cut, no short word is left alone at a line end, a number stays with its unit ("8 มม.", "20 px",
  "16 px", "80°"). A Thai cell without `//` sits on one line in its box. Checked in the injected
  proofs (section 11): at the book's type steps and the page's boxes, no Thai element wrapped
  beyond its hand breaks and none left its box or the page.
- The English keeps the page's own breaks (shown as `//`); other English lines wrap as the page
  wraps them.
- Flag **Label**: an honesty label of `book-labels-1`; the builder keeps it word for word in both
  languages. Flag Data: the page's own Thai sample, brand line, name or value, the same in both
  locales.
- Brand lines paired with their Thai sample stay data in both locales, as `TAGLINE` and `b-ess`
  do today: page 04's "Make intent tangible." over its Thai line, and page 13's "Give your ideas a
  world." under its Thai line. Translating them would print the same Thai twice.
- Values in braces come from data: `{page}` from the records, `{hex}` from `PALETTE`, `{value}`
  from `GEOMETRY`, `RING_STROKE`, `MINIMUM`, the icon record or the duration tokens.
- Numbers, hex values, version keys, product names, "ORIVILO", "Storybook", "px", "mm" in English
  lines, "UI", "AI" stay as written. No middot, no em dash. The minus sign of page 15 is U+2212.
- Page 06's three product rows show the book's English, which is the page's without its prices
  (section 8, item 16).
- Not in any key, record or string: the page's capline notes and their layout references to other
  brands (`book-text-1`, row 37).

### 10.2 Copy tables

#### The book's frame (furniture, node, preview)

| Key                               | English, word for word from the page                                              | Thai                                                                         | Flag      |
| --------------------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | --------- |
| `orvCanvas.wall.guidelines`       | Brand guidelines                                                                  | แนวทางแบรนด์                                                                 |           |
| `orvCanvas.wall.footer`           | ORIVILO v1.6, draft                                                               | ORIVILO v1.6 ฉบับร่าง                                                        | **Label** |
| `orvCanvas.wall.part.opening`     | Opening                                                                           | เปิดเล่ม                                                                     |           |
| `orvCanvas.wall.part.brand`       | 01 Brand                                                                          | 01 แบรนด์                                                                    |           |
| `orvCanvas.wall.part.logo`        | 02 Logo                                                                           | 02 โลโก้                                                                     |           |
| `orvCanvas.wall.part.colour`      | 03 Colour and type                                                                | 03 สีและตัวอักษร                                                             |           |
| `orvCanvas.wall.part.use`         | 04 In use                                                                         | 04 การใช้งาน                                                                 |           |
| `orvCanvas.node.book`             | Brandbook v1.6                                                                    | แบรนด์บุ๊ก v1.6                                                              |           |
| `orvCanvas.preview.book`          | ORIVILO brandbook v1.6                                                            | แบรนด์บุ๊ก ORIVILO v1.6                                                      |           |
| `orvCanvas.preview.bookSub`       | ORIVILO brand guidelines v1.6, draft                                              | แนวทางแบรนด์ ORIVILO v1.6 ฉบับร่าง                                           | **Label** |
| `orvCanvas.preview.bookSubOld`    | An earlier page, ORIVILO v1.5. It stays until this part's v1.6 pages arrive.      | หน้าจากฉบับก่อน ORIVILO v1.5 ใช้ไปก่อนจนกว่าหน้าฉบับ v1.6 ของส่วนนี้จะมาแทน  | **Label** |
| `orvCanvas.preview.bookSubOldUse` | An earlier page, ORIVILO v1.5. Mockups: real screens and the logo on AI pictures. | หน้าจากฉบับก่อน ORIVILO v1.5 ม็อกอัป: หน้าจอและโลโก้จริงบนภาพที่สร้างด้วย AI | **Label** |

#### 02 Contents (and every page title: captions, contents, opener lists)

| Key                                 | English, word for word from the page | Thai                  | Flag |
| ----------------------------------- | ------------------------------------ | --------------------- | ---- |
| `orvCanvas.wall.cover`              | Cover                                | ปก                    |      |
| `orvCanvas.book.title.essence`      | Essence                              | แก่นแบรนด์            |      |
| `orvCanvas.book.title.name`         | The name                             | ชื่อแบรนด์            |      |
| `orvCanvas.book.title.market`       | Market                               | ตลาด                  |      |
| `orvCanvas.book.title.positioning`  | Positioning                          | จุดยืน                |      |
| `orvCanvas.book.title.audience`     | Audience                             | กลุ่มเป้าหมาย         |      |
| `orvCanvas.book.title.vision`       | Vision and mission                   | วิสัยทัศน์และพันธกิจ  |      |
| `orvCanvas.book.title.values`       | Values                               | ค่านิยม               |      |
| `orvCanvas.book.title.personality`  | Personality                          | บุคลิก                |      |
| `orvCanvas.book.title.voice`        | Voice and tone                       | น้ำเสียงและท่าที      |      |
| `orvCanvas.book.title.messages`     | Key messages                         | สารหลัก               |      |
| `orvCanvas.book.title.idea`         | The idea                             | แนวคิด                |      |
| `orvCanvas.book.title.primary`      | Primary logo                         | โลโก้หลัก             |      |
| `orvCanvas.book.title.versions`     | Versions                             | รูปแบบโลโก้           |      |
| `orvCanvas.book.title.grounds`      | Grounds                              | พื้นหลัง              |      |
| `orvCanvas.book.title.construction` | Construction                         | โครงสร้าง             |      |
| `orvCanvas.book.title.clearSpace`   | Clear space                          | ระยะว่าง              |      |
| `orvCanvas.book.title.sizes`        | Sizes                                | ขนาด                  |      |
| `orvCanvas.book.title.doNot`        | Do not                               | ข้อห้าม               |      |
| `orvCanvas.book.title.history`      | History                              | ประวัติ               |      |
| `orvCanvas.book.title.appIcon`      | App icon                             | ไอคอนแอป              |      |
| `orvCanvas.book.title.dot`          | The dot                              | จุด                   |      |
| `orvCanvas.book.title.palette`      | Palette                              | ชุดสี                 |      |
| `orvCanvas.book.title.why`          | Why these colours                    | ทำไมจึงเป็นสีเหล่านี้ |      |
| `orvCanvas.book.title.contrast`     | Contrast                             | ความต่างของสี         |      |
| `orvCanvas.book.title.darkSet`      | Dark set                             | ชุดสีโหมดมืด          |      |
| `orvCanvas.book.title.colourRules`  | Colour rules                         | กติกาการใช้สี         |      |
| `orvCanvas.book.title.type`         | Type                                 | ตัวอักษร              |      |
| `orvCanvas.book.title.scale`        | Scale                                | ลำดับขนาดตัวอักษร     |      |
| `orvCanvas.book.title.thaiLatin`    | Thai and Latin                       | ไทยและละติน           |      |
| `orvCanvas.book.title.glance`       | At a glance                          | ภาพรวม                |      |
| `orvCanvas.book.title.keyVisual`    | Key visual                           | ภาพหลัก               |      |
| `orvCanvas.book.title.glass`        | Glass                                | พื้นผิวกระจก          |      |
| `orvCanvas.book.title.moments`      | Product moments                      | ชิ้นส่วนในผลิตภัณฑ์   |      |
| `orvCanvas.book.title.board`        | The board                            | กระดาน                |      |
| `orvCanvas.book.title.phone`        | Phone and app icon                   | โทรศัพท์และไอคอนแอป   |      |
| `orvCanvas.book.title.landing`      | Landing page                         | หน้าแรกของเว็บไซต์    |      |
| `orvCanvas.book.title.poster`       | Poster                               | โปสเตอร์              |      |
| `orvCanvas.book.title.panel`        | Station panel                        | ป้ายในสถานี           |      |
| `orvCanvas.book.title.share`        | Photo and share card                 | ภาพถ่ายและการ์ดแชร์   |      |
| `orvCanvas.book.title.print`        | Print                                | งานพิมพ์              |      |
| `orvCanvas.book.title.stationery`   | Stationery                           | เครื่องเขียน          |      |
| `orvCanvas.book.title.badge`        | Staff badge                          | บัตรพนักงาน           |      |
| `orvCanvas.book.title.icons`        | Icons                                | ไอคอน                 |      |
| `orvCanvas.book.title.motion`       | Motion                               | การเคลื่อนไหว         |      |
| `orvCanvas.book.title.notTested`    | Not tested yet                       | ยังไม่ได้ทดสอบ        |      |
| `orvCanvas.wall.contents`           | Contents                             | สารบัญ                |      |
| `orvCanvas.wall.page`               | Page {page}                          | หน้า {page}           |      |
| `orvCanvas.book.part.brand`         | Brand                                | แบรนด์                |      |
| `orvCanvas.wall.logo`               | Logo                                 | โลโก้                 |      |
| `orvCanvas.wall.colourAndType`      | Colour and type                      | สีและตัวอักษร         |      |
| `orvCanvas.wall.inUse`              | In use                               | การใช้งาน             |      |

#### 01 Cover

| Key                         | English, word for word from the page | Thai             | Flag |
| --------------------------- | ------------------------------------ | ---------------- | ---- |
| `orvCanvas.wall.coverTitle` | Brand // guidelines                  | แนวทาง // แบรนด์ |      |

#### 04 Essence

| Key                                   | English, word for word from the page                                                                    | Thai                                                                                                       | Flag |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ---- |
| `orvCanvas.book.essence.eyebrow`      | Brand essence                                                                                           | แก่นของแบรนด์                                                                                              |      |
| `(data)`                              | Make intent // tangible.                                                                                | Make intent // tangible.                                                                                   | Data |
| `(data)`                              | ทำให้ความตั้งใจมีรูปร่าง และนำไปใช้งานได้                                                               | ทำให้ความตั้งใจมีรูปร่าง และนำไปใช้งานได้                                                                  | Data |
| `orvCanvas.book.essence.purpose`      | Purpose                                                                                                 | เป้าหมาย                                                                                                   |      |
| `orvCanvas.book.essence.purposeText`  | Help founders and product teams keep a brand's intent, from the first thought to what people can touch. | ช่วยผู้ก่อตั้งและทีมผลิตภัณฑ์ // รักษาความตั้งใจของแบรนด์ไว้ // ตั้งแต่ความคิดแรก จนถึงสิ่งที่คนจับต้องได้ |      |
| `orvCanvas.book.essence.promise`      | Promise                                                                                                 | คำสัญญา                                                                                                    |      |
| `orvCanvas.book.essence.promiseText`  | From what you want the brand to be, to something the team can build on with one understanding.          | จากสิ่งที่คุณอยากให้แบรนด์เป็น // สู่สิ่งที่ทีมสร้างต่อได้ // ด้วยความเข้าใจที่ตรงกัน                      |      |
| `orvCanvas.book.essence.category`     | Category                                                                                                | หมวด                                                                                                       |      |
| `orvCanvas.book.essence.categoryText` | A brand-to-product platform. Not a UI generator, not a design-system builder.                           | แพลตฟอร์มจากแบรนด์สู่ผลิตภัณฑ์ // ไม่ใช่ตัวสร้าง UI // และไม่ใช่ตัวสร้างระบบดีไซน์                         |      |

#### 05 The name

| Key                               | English, word for word from the page             | Thai                                              | Flag      |
| --------------------------------- | ------------------------------------------------ | ------------------------------------------------- | --------- |
| `orvCanvas.name.origin`           | origin                                           | จุดเริ่มต้น                                       |           |
| `orvCanvas.book.name.originLine`  | Where an idea starts.                            | ที่ที่ไอเดียเริ่มต้น                              |           |
| `orvCanvas.book.name.said`        | ORIVILO, said o-ri-vi-lo.                        | ORIVILO อ่านว่า ออ-ริ-วิ-โล                       |           |
| `orvCanvas.book.name.inThai`      | In Thai, ออริวิโล.                               | เขียนเป็นไทยว่า ออริวิโล                          |           |
| `orvCanvas.name.vision`           | vision                                           | ภาพอนาคต                                          |           |
| `orvCanvas.book.name.visionLine`  | The picture of where it goes.                    | ภาพของปลายทาง // ที่แบรนด์จะไป                    |           |
| `orvCanvas.book.name.made`        | A made word. The story was written for the name. | คำนี้ตั้งขึ้นใหม่ // เรื่องเล่าเขียนตามชื่อทีหลัง | **Label** |
| `orvCanvas.name.loop`             | loop                                             | วงจร                                              |           |
| `orvCanvas.book.name.loopLine`    | Build, try, improve, and go round again.         | สร้าง ลอง ปรับ // แล้ววนอีกรอบ                    |           |
| `orvCanvas.book.name.notScreened` | Not screened yet. See Not tested yet.            | ยังไม่ได้ตรวจชื่อ // ดูหน้า "ยังไม่ได้ทดสอบ"      | **Label** |

#### 06 Market

| Key                                    | English, word for word from the page                                                                    | Thai                                                                                               | Flag      |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | --------- |
| `orvCanvas.category.gloss`             | AI design and brand tools                                                                               | เครื่องมือออกแบบและแบรนด์ด้วย AI                                                                   |           |
| `orvCanvas.book.market.title`          | Where every app icon sits on the colour ring                                                            | ไอคอนแอปแต่ละตัว // อยู่ตรงไหนบนวงสี                                                               |           |
| `orvCanvas.book.market.crowded`        | Crowded                                                                                                 | ใช้กันแน่น                                                                                         |           |
| `orvCanvas.book.market.crowdedValue`   | ink, violet                                                                                             | หมึก ม่วง                                                                                          |           |
| `orvCanvas.book.market.oneEach`        | One each                                                                                                | มีอย่างละราย                                                                                       |           |
| `orvCanvas.book.market.oneEachValue`   | teal, orange, magenta                                                                                   | เขียวน้ำทะเล ส้ม บานเย็น                                                                           |           |
| `orvCanvas.book.market.open`           | Open                                                                                                    | ยังว่าง                                                                                            |           |
| `orvCanvas.book.market.openValue`      | yellow, lime, green, blue                                                                               | เหลือง เขียวมะนาว เขียว น้ำเงิน                                                                    |           |
| `(data)`                               | Brand Kit                                                                                               | Brand Kit                                                                                          | Data      |
| `orvCanvas.book.market.looka`          | AI logo                                                                                                 | โลโก้ด้วย AI                                                                                       |           |
| `orvCanvas.book.market.lovable`        | App from a prompt                                                                                       | แอปจากพรอมต์                                                                                       |           |
| `orvCanvas.book.market.person`         | A person                                                                                                | จ้างคน                                                                                             |           |
| `orvCanvas.book.market.personValue`    | A freelancer or an agency                                                                               | ฟรีแลนซ์หรือเอเจนซี                                                                                |           |
| `orvCanvas.book.market.openQuestion`   | Open question                                                                                           | คำถามที่ยังเปิดอยู่                                                                                | **Label** |
| `orvCanvas.book.market.openText`       | Violet is a crowded family. The owner chose violet. A lineup test with three outsiders is still to run. | ม่วงเป็นกลุ่มสีที่มีคนใช้แน่น เจ้าของเลือกม่วงเอง // การทดสอบวางเทียบให้คนนอกทีม 3 คนดูยังไม่ได้ทำ | **Label** |
| `orvCanvas.book.market.family.red`     | red                                                                                                     | แดง                                                                                                |           |
| `orvCanvas.book.market.family.orange`  | orange                                                                                                  | ส้ม                                                                                                |           |
| `orvCanvas.book.market.family.yellow`  | yellow                                                                                                  | เหลือง                                                                                             |           |
| `orvCanvas.book.market.family.lime`    | lime                                                                                                    | เขียวมะนาว                                                                                         |           |
| `orvCanvas.book.market.family.green`   | green                                                                                                   | เขียว                                                                                              |           |
| `orvCanvas.book.market.family.teal`    | teal                                                                                                    | เขียวน้ำทะเล                                                                                       |           |
| `orvCanvas.book.market.family.blue`    | blue                                                                                                    | น้ำเงิน                                                                                            |           |
| `orvCanvas.book.market.family.magenta` | magenta                                                                                                 | บานเย็น                                                                                            |           |
| `orvCanvas.book.market.violetCrowded`  | violet, crowded                                                                                         | ม่วง ใช้กันแน่น                                                                                    |           |
| `orvCanvas.book.market.inkCrowded`     | ink, crowded                                                                                            | หมึก ใช้กันแน่น                                                                                    |           |

#### 07 Positioning

| Key                                      | English, word for word from the page                                                          | Thai                                                                       | Flag |
| ---------------------------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ---- |
| `orvCanvas.book.title.positioning`       | Positioning                                                                                   | จุดยืน                                                                     |      |
| `orvCanvas.book.positioning.statement`   | A brand-to-product workspace where every decision keeps its reason.                           | พื้นที่ทำงานจากแบรนด์สู่ผลิตภัณฑ์ // ที่ทุกการตัดสินใจ // ยังมีเหตุผลกำกับ |      |
| `orvCanvas.book.positioning.for`         | For                                                                                           | สำหรับ                                                                     |      |
| `orvCanvas.book.positioning.forText`     | Founders and small teams, and the designers who advise them.                                  | ผู้ก่อตั้งและทีมเล็ก รวมถึงนักออกแบบที่ให้คำปรึกษาพวกเขา                   |      |
| `orvCanvas.book.positioning.against`     | Against                                                                                       | ต่างจาก                                                                    |      |
| `orvCanvas.book.positioning.againstText` | Tools that make a look but do not keep the reason.                                            | เครื่องมือที่สร้างหน้าตาได้ แต่ไม่เก็บเหตุผลไว้                            |      |
| `orvCanvas.book.positioning.proof`       | Proof to build                                                                                | สิ่งที่ต้องสร้างให้เห็นจริง                                                |      |
| `orvCanvas.book.positioning.proofText`   | Change the intent, and see what is affected.                                                  | เปลี่ยนความตั้งใจ แล้วเห็นว่าอะไรได้รับผลกระทบ                             |      |
| `orvCanvas.book.positioning.claim`       | The one claim                                                                                 | สิ่งเดียวที่เราอ้าง                                                        |      |
| `orvCanvas.positioning.gloss`            | The only brand platform that keeps every artifact traceable to the business reason behind it. | แพลตฟอร์มแบรนด์เดียว // ที่ทุกชิ้นงานสืบกลับไปถึง // เหตุผลทางธุรกิจได้    |      |

#### 08 Audience

| Key                                     | English, word for word from the page                                                                          | Thai                                                                                                     | Flag      |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | --------- |
| `orvCanvas.book.audience.title`         | Who it is for                                                                                                 | ทำมาเพื่อใคร                                                                                             |           |
| `orvCanvas.book.draft`                  | Draft                                                                                                         | ร่าง                                                                                                     | **Label** |
| `orvCanvas.book.audience.quote`         | "I know what my business is for, but by the time it reaches a designer and a developer, that intent is gone." | "ฉันรู้ว่าธุรกิจของฉันมีไว้เพื่ออะไร แต่พอเรื่องไปถึง // นักออกแบบและนักพัฒนา ความตั้งใจนั้นก็หายไปแล้ว" |           |
| `orvCanvas.book.audience.insight`       | Insight. No customer interviews have been run yet.                                                            | ข้อสังเกต ยังไม่เคยสัมภาษณ์ลูกค้าเลย                                                                     | **Label** |
| `orvCanvas.book.audience.startHere`     | Start here                                                                                                    | เริ่มที่กลุ่มนี้                                                                                         |           |
| `orvCanvas.book.audience.founders`      | Founders, // small teams                                                                                      | ผู้ก่อตั้ง // ทีมเล็ก                                                                                    |           |
| `orvCanvas.book.audience.foundersNeed`  | Cannot picture the brand yet.                                                                                 | ยังนึกภาพแบรนด์ไม่ออก                                                                                    |           |
| `orvCanvas.book.audience.foundersGet`   | An idea made clear, and a direction they can choose.                                                          | ไอเดียที่ชัดขึ้น และทิศทางที่เลือกได้                                                                    |           |
| `orvCanvas.book.audience.designers`     | Designers                                                                                                     | นักออกแบบ                                                                                                |           |
| `orvCanvas.book.audience.designersNeed` | Keep one identity across many pieces.                                                                         | ต้องรักษาตัวตนเดียวในหลายชิ้นงาน                                                                         |           |
| `orvCanvas.book.audience.designersGet`  | The reason of the brand, tied to its rules and assets.                                                        | เหตุผลของแบรนด์ ที่ผูกกับกติกาและชิ้นงาน                                                                 |           |
| `orvCanvas.book.audience.product`       | Product teams                                                                                                 | ทีมผลิตภัณฑ์                                                                                             |           |
| `orvCanvas.book.audience.productNeed`   | Need data they can build from.                                                                                | ต้องการข้อมูลที่ทำต่อได้                                                                                 |           |
| `orvCanvas.book.audience.productGet`    | Tokens, component intent, states, rules that can be checked.                                                  | โทเคน เจตนาของคอมโพเนนต์ สถานะ // และกติกาที่ตรวจได้                                                     |           |

#### 09 Vision and mission

| Key                                 | English, word for word from the page                                                                                                                                                | Thai                                                                                                                                                         | Flag |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---- |
| `orvCanvas.book.vision.vision`      | Vision                                                                                                                                                                              | วิสัยทัศน์                                                                                                                                                   |      |
| `orvCanvas.book.vision.visionText`  | A world where small teams can build brands and products that are distinctive, consistent, and able to grow.                                                                         | โลกที่ทีมเล็กสร้างแบรนด์และผลิตภัณฑ์ // ที่โดดเด่น สม่ำเสมอ // และเติบโตต่อได้                                                                               |      |
| `orvCanvas.book.vision.mission`     | Mission                                                                                                                                                                             | พันธกิจ                                                                                                                                                      |      |
| `orvCanvas.book.vision.missionText` | Connect business context, brand strategy, identity, design system, experience and build in one place, where people check the reasons, choose the direction, and control the change. | เชื่อมบริบทธุรกิจ กลยุทธ์แบรนด์ อัตลักษณ์ // ระบบดีไซน์ ประสบการณ์ และการสร้าง ไว้ในที่เดียว // ให้คนได้ตรวจเหตุผล เลือกทิศทาง // และควบคุมการเปลี่ยนแปลงเอง |      |

#### 10 Values

| Key                                | English, word for word from the page                        | Thai                                              | Flag      |
| ---------------------------------- | ----------------------------------------------------------- | ------------------------------------------------- | --------- |
| `orvCanvas.book.values.reason`     | Reason before look.                                         | เหตุผลมาก่อนหน้าตา                                |           |
| `orvCanvas.book.values.reasonText` | Every piece keeps why it was made.                          | ทุกชิ้นงานจำได้ว่าทำขึ้นเพราะอะไร                 |           |
| `orvCanvas.book.values.honest`     | Honest about what is real.                                  | บอกตรง ๆ // ว่าอะไรจริง                           |           |
| `orvCanvas.book.values.honestText` | A draft is labelled a draft. A mockup is labelled a mockup. | งานร่างติดป้ายว่าร่าง // ม็อกอัปติดป้ายว่าม็อกอัป | **Label** |
| `orvCanvas.book.values.people`     | People decide.                                              | คนเป็นผู้ตัดสิน                                   |           |
| `orvCanvas.book.values.peopleText` | AI drafts, you decide.                                      | AI ร่าง คุณตัดสิน                                 | **Label** |
| `orvCanvas.book.values.change`     | Change with known impact.                                   | เปลี่ยนโดย // รู้ผลกระทบ                          |           |
| `orvCanvas.book.values.changeText` | Change one thing and see what else moves.                   | เปลี่ยนหนึ่งอย่าง แล้วเห็นว่าอะไรขยับตาม          |           |

#### 11 Personality

| Key                                 | English, word for word from the page                | Thai                                                 | Flag      |
| ----------------------------------- | --------------------------------------------------- | ---------------------------------------------------- | --------- |
| `orvCanvas.book.title.personality`  | Personality                                         | บุคลิก                                               |           |
| `orvCanvas.personality.note`        | Team alignment, not research                        | ตัวเลขให้ทีมเห็นตรงกัน ไม่ใช่ผลวิจัย                 | **Label** |
| `orvCanvas.book.personality.line`   | Creative partner, thoughtful builder.               | คู่คิดที่สร้างสรรค์ ผู้สร้างที่รอบคอบ                |           |
| `orvCanvas.book.personality.traits` | Imaginative, clear, encouraging, systematic, human. | มีจินตนาการ ชัดเจน ให้กำลังใจ เป็นระบบ และเป็นมนุษย์ |           |
| `direction.axes.playful`            | playful                                             | สนุก                                                 |           |
| `direction.axes.expressive`         | expressive                                          | โดดเด่น                                              |           |
| `direction.axes.structured`         | structured                                          | เป็นระเบียบ                                          |           |
| `direction.axes.warm`               | warm                                                | อบอุ่น                                               |           |
| `direction.axes.premium`            | premium                                             | พรีเมียม                                             |           |

#### 12 Voice and tone

| Key                                   | English, word for word from the page                                                                 | Thai                                                                             | Flag      |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | --------- |
| `orvCanvas.book.title.voice`          | Voice and tone                                                                                       | น้ำเสียงและท่าที                                                                 |           |
| `orvCanvas.book.voice.start`          | Start                                                                                                | เริ่มต้น                                                                         |           |
| `orvCanvas.book.voice.suggest`        | Suggest                                                                                              | เสนอ                                                                             |           |
| `orvCanvas.book.voice.change`         | Change                                                                                               | เปลี่ยนแปลง                                                                      |           |
| `orvCanvas.book.voice.error`          | Error                                                                                                | ข้อผิดพลาด                                                                       |           |
| `(data)`                              | คุณอยากสร้างอะไร และอยากให้คนรู้สึกอย่างไร?                                                          | คุณอยากสร้างอะไร และอยากให้คนรู้สึกอย่างไร?                                      | Data      |
| `(data)`                              | ทิศทางนี้ใช้พื้นที่ว่างและสีอุ่น ลองดูในหน้าจอจริงก่อนเลือก                                          | ทิศทางนี้ใช้พื้นที่ว่างและสีอุ่น ลองดูในหน้าจอจริงก่อนเลือก                      | Data      |
| `(data)`                              | อัปเดตสีหลักแล้ว มี 8 assets ที่อ้างอิงสีนี้ พร้อมดูผลกระทบ                                          | อัปเดตสีหลักแล้ว มี 8 assets ที่อ้างอิงสีนี้ พร้อมดูผลกระทบ                      | Data      |
| `(data)`                              | บันทึกยังไม่สำเร็จ ลองอีกครั้งได้เลย                                                                 | บันทึกยังไม่สำเร็จ ลองอีกครั้งได้เลย                                             | Data      |
| `orvCanvas.wall.thoughtful`           | Thoughtful                                                                                           | ชวนคิด                                                                           |           |
| `orvCanvas.book.voice.thoughtfulText` | Asks before it suggests.                                                                             | ถามก่อนเสนอ                                                                      |           |
| `orvCanvas.wall.clear`                | Clear                                                                                                | ชัดเจน                                                                           |           |
| `orvCanvas.book.voice.clearText`      | Plain words, one idea at a time.                                                                     | ใช้คำง่าย ทีละหนึ่งความคิด                                                       |           |
| `orvCanvas.wall.reasoned`             | Reasoned                                                                                             | มีเหตุผล                                                                         |           |
| `orvCanvas.book.voice.reasonedText`   | A proposal is called a proposal, and comes with its why.                                             | ข้อเสนอก็เรียกว่าข้อเสนอ และมาพร้อมเหตุผล                                        |           |
| `orvCanvas.book.voice.never`          | Never                                                                                                | ไม่ใช้เด็ดขาด                                                                    |           |
| `orvCanvas.book.voice.neverText`      | AI sparkles, robots, brains, infinity signs, rainbow gradients, or a claim that has not been tested. | ประกาย AI หุ่นยนต์ สมอง อินฟินิตี้ ไล่สีรุ้ง // หรือคำกล่าวอ้างที่ยังไม่ได้ทดสอบ | **Label** |

#### 13 Key messages

| Key                          | English, word for word from the page | Thai                                | Flag |
| ---------------------------- | ------------------------------------ | ----------------------------------- | ---- |
| `(data)`                     | Give your ideas // a world.          | Give your ideas // a world.         | Data |
| `(data)`                     | ให้ไอเดียมีตัวตน // และไปต่อได้จริง  | ให้ไอเดียมีตัวตน // และไปต่อได้จริง | Data |
| `orvCanvas.book.messages.m1` | Work where the decisions are.        | ทำงานตรงที่การตัดสินใจเกิดขึ้น      |      |
| `orvCanvas.book.messages.m2` | Every answer is a node.              | ทุกคำตอบคือโหนด                     |      |
| `orvCanvas.book.messages.m3` | AI drafts, you decide.               | AI ร่าง คุณตัดสิน                   |      |
| `orvCanvas.book.messages.m4` | Rules you can read.                  | กฎที่อ่านออก                        |      |
| `orvCanvas.book.messages.m5` | A guidebook that remembers why.      | คู่มือแบรนด์ที่จำได้ว่าเพราะอะไร    |      |

#### 15 The idea

| Key                         | English, word for word from the page                                          | Thai                                                                        | Flag |
| --------------------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ---- |
| `orvCanvas.book.title.idea` | The idea                                                                      | แนวคิด                                                                      |      |
| `orvCanvas.idea.gloss`      | A loop that does not close, // and the dot it stays connected to.             | ห่วงที่ไม่ปิด // กับจุดที่ยังเชื่อมต่ออยู่                                  |      |
| `orvCanvas.book.idea.text`  | A product keeps becoming. Every artifact traces back to the reason it exists. | ผลิตภัณฑ์ยังเติบโตต่อไปเรื่อย ๆ ทุกชิ้นงานสืบกลับไปถึงเหตุผลที่มันมีอยู่ได้ |      |
| `orvCanvas.book.idea.loop`  | Loop                                                                          | ห่วง                                                                        |      |
| `orvCanvas.book.idea.dot`   | Dot                                                                           | จุด                                                                         |      |
| `orvCanvas.book.idea.mark`  | Mark                                                                          | เครื่องหมาย                                                                 |      |

#### 16 Primary logo

| Key                                  | English, word for word from the page                                       | Thai                                                              | Flag |
| ------------------------------------ | -------------------------------------------------------------------------- | ----------------------------------------------------------------- | ---- |
| `orvCanvas.book.title.primary`       | Primary logo                                                               | โลโก้หลัก                                                         |      |
| `orvCanvas.book.primary.text`        | Mark and drawn wordmark, the same height, on one baseline.                 | เครื่องหมายกับตัวชื่อที่วาดขึ้น // สูงเท่ากัน บนเส้นฐานเดียว      |      |
| `orvCanvas.book.primary.oneForm`     | One form only                                                              | มีแบบเดียว                                                        |      |
| `orvCanvas.book.primary.oneFormText` | The wordmark is drawn. The name is never set in a font in a logo position. | ตัวชื่อเป็นแบบที่วาดขึ้น // ในตำแหน่งโลโก้จะไม่พิมพ์ชื่อด้วยฟอนต์ |      |

#### 17 Versions

| Key                                      | English, word for word from the page                    | Thai                                                                    | Flag |
| ---------------------------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------- | ---- |
| `orvCanvas.book.versions.horizontal`     | Horizontal                                              | แนวนอน                                                                  |      |
| `orvCanvas.book.versions.horizontalText` | The default                                             | แบบหลัก                                                                 |      |
| `orvCanvas.book.versions.stacked`        | Stacked                                                 | แบบซ้อน                                                                 |      |
| `orvCanvas.book.versions.stackedText`    | Narrow and square spaces                                | พื้นที่แคบและพื้นที่จัตุรัส                                             |      |
| `orvCanvas.book.idea.mark`               | Mark                                                    | เครื่องหมาย                                                             |      |
| `orvCanvas.book.versions.markText`       | Icons, and anywhere under 20 px high                    | ไอคอน และทุกที่ที่สูงไม่ถึง 20 px                                       |      |
| `orvCanvas.book.versions.wordmark`       | Wordmark                                                | ตัวชื่อ                                                                 |      |
| `orvCanvas.book.versions.wordmarkText`   | Only where the mark already shows                       | เฉพาะที่ที่มีเครื่องหมายอยู่แล้ว                                        |      |
| `orvCanvas.book.versions.gap`            | Stacked gap                                             | ระยะของแบบซ้อน                                                          |      |
| `orvCanvas.book.versions.gapText`        | Half the mark height between the mark and the wordmark. | ระหว่างเครื่องหมายกับตัวชื่อ // เว้นครึ่งหนึ่ง // ของความสูงเครื่องหมาย |      |
| `orvCanvas.book.versions.oneColour`      | One colour                                              | สีเดียว                                                                 |      |
| `orvCanvas.book.versions.oneColourText`  | The dot takes the colour of the ring.                   | จุดใช้สีเดียวกับวง                                                      |      |
| `orvCanvas.book.versions.small`          | Small                                                   | ขนาดเล็ก                                                                |      |
| `orvCanvas.book.versions.smallText`      | Under 20 px high, use the mark alone.                   | สูงไม่ถึง 20 px // ใช้เครื่องหมายอย่างเดียว                             |      |

#### 18 Grounds

| Key                               | English, word for word from the page | Thai                  | Flag |
| --------------------------------- | ------------------------------------ | --------------------- | ---- |
| `orvCanvas.book.grounds.onViolet` | On violet // one colour              | บนม่วง // สีเดียว     |      |
| `orvCanvas.book.grounds.onInk`    | On ink // dot {hex}                  | บนหมึก // จุด {hex}   |      |
| `orvCanvas.book.grounds.onPaper`  | On paper // dot {hex}                | บนกระดาษ // จุด {hex} |      |

#### 19 Construction

| Key                                        | English, word for word from the page                                          | Thai                                                       | Flag |
| ------------------------------------------ | ----------------------------------------------------------------------------- | ---------------------------------------------------------- | ---- |
| `orvCanvas.book.title.construction`        | Construction                                                                  | โครงสร้าง                                                  |      |
| `orvCanvas.book.construction.grid`         | Grid                                                                          | กริด                                                       |      |
| `orvCanvas.wall.ringRadius`                | Ring radius                                                                   | รัศมีวง                                                    |      |
| `orvCanvas.wall.stroke`                    | Stroke                                                                        | ความหนาเส้น                                                |      |
| `orvCanvas.book.construction.strokeValue`  | {value}, round caps                                                           | {value} ปลายมน                                             |      |
| `orvCanvas.wall.opening`                   | Opening                                                                       | ช่องเปิด                                                   |      |
| `orvCanvas.book.construction.openingValue` | {value}°, upper right                                                         | {value}° ด้านขวาบน                                         |      |
| `orvCanvas.wall.dotRadius`                 | Dot radius                                                                    | รัศมีจุด                                                   |      |
| `orvCanvas.book.construction.margin`       | Margin                                                                        | ระยะขอบ                                                    |      |
| `orvCanvas.book.construction.note`         | The opening sits on the upper right so the ring still reads as an o, not a c. | ช่องเปิดอยู่ด้านขวาบน // วงจึงยังอ่านเป็นตัว o ไม่ใช่ตัว c |      |
| `orvCanvas.wall.strokeLabel`               | stroke {value}                                                                | เส้น {value}                                               |      |

#### 20 Clear space

| Key                                 | English, word for word from the page                                                    | Thai                                                                          | Flag |
| ----------------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ---- |
| `orvCanvas.book.clear.title`        | Clear space and lockup                                                                  | ระยะว่างและการจัดคู่โลโก้                                                     |      |
| `orvCanvas.book.clear.xLabel`       | X = {value}                                                                             | X = {value}                                                                   |      |
| `orvCanvas.book.clear.x`            | The ring stroke. Keep X clear on every side.                                            | เท่ากับความหนาเส้นวง // เว้น X ให้ว่างทุกด้าน                                 |      |
| `orvCanvas.book.clear.gap`          | Gap {value}                                                                             | ระยะห่าง {value}                                                              |      |
| `orvCanvas.book.clear.gapText`      | Between the mark box and the wordmark box.                                              | ระหว่างกรอบเครื่องหมาย // กับกรอบตัวชื่อ                                      |      |
| `orvCanvas.book.clear.baseline`     | One baseline, one height                                                                | เส้นฐานเดียว ความสูงเดียว                                                     |      |
| `orvCanvas.book.clear.baselineText` | The ring bottom sits on the wordmark baseline, and the ring is as tall as the ascender. | ขอบล่างของวงอยู่บนเส้นฐานของตัวชื่อ // และวงสูงเท่าก้านที่สูงที่สุดของตัวชื่อ |      |

#### 21 Sizes

| Key                                  | English, word for word from the page                                                   | Thai                                                              | Flag |
| ------------------------------------ | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ---- |
| `orvCanvas.book.title.sizes`         | Sizes                                                                                  | ขนาด                                                              |      |
| `orvCanvas.book.sizes.master`        | Master                                                                                 | ต้นแบบ                                                            |      |
| `orvCanvas.book.title.appIcon`       | App icon                                                                               | ไอคอนแอป                                                          |      |
| `orvCanvas.book.sizes.interface`     | Interface                                                                              | ในหน้าจอ                                                          |      |
| `orvCanvas.book.sizes.favicon`       | Favicon                                                                                | ไอคอนแท็บ                                                         |      |
| `orvCanvas.book.title.print`         | Print                                                                                  | งานพิมพ์                                                          |      |
| `orvCanvas.book.sizes.printValue`    | {value} mm                                                                             | {value} มม.                                                       |      |
| `orvCanvas.book.versions.wordmark`   | Wordmark                                                                               | ตัวชื่อ                                                           |      |
| `orvCanvas.book.sizes.wordmarkValue` | Not under 20 px high                                                                   | สูงไม่ต่ำกว่า 20 px                                               |      |
| `orvCanvas.book.sizes.stroke`        | Stroke {value}                                                                         | เส้น {value}                                                      |      |
| `orvCanvas.book.sizes.form`          | {value} px form                                                                        | แบบ {value} px                                                    |      |
| `orvCanvas.book.sizes.px`            | {value} px                                                                             | {value} px                                                        |      |
| `orvCanvas.book.sizes.note`          | At small sizes the stroke grows. The dot keeps radius 19 and its colour in every form. | ยิ่งเล็ก เส้นยิ่งหนาขึ้น // ส่วนจุดคงรัศมี 19 และคงสีเดิมในทุกแบบ |      |

#### 22 Do not

| Key                             | English, word for word from the page      | Thai                                                  | Flag |
| ------------------------------- | ----------------------------------------- | ----------------------------------------------------- | ---- |
| `orvCanvas.book.title.doNot`    | Do not                                    | ข้อห้าม                                               |      |
| `orvCanvas.book.doNot.lead`     | Eight ways the mark stops being the mark. | 8 วิธีที่ทำให้เครื่องหมาย // ไม่เป็นตัวมันเองอีกต่อไป |      |
| `orvCanvas.book.doNot.stretch`  | Stretch                                   | ยืดสัดส่วน                                            |      |
| `orvCanvas.book.doNot.rotate`   | Rotate                                    | หมุน                                                  |      |
| `orvCanvas.book.doNot.ring`     | Recolour the ring                         | เปลี่ยนสีวง                                           |      |
| `orvCanvas.book.doNot.dot`      | Change the dot colour                     | เปลี่ยนสีจุด                                          |      |
| `orvCanvas.book.doNot.close`    | Close the loop                            | ปิดวง                                                 |      |
| `orvCanvas.book.doNot.glow`     | Add a glow or shadow                      | ใส่แสงเรืองหรือเงา                                    |      |
| `orvCanvas.book.doNot.font`     | Set the name in a font                    | พิมพ์ชื่อด้วยฟอนต์                                    |      |
| `orvCanvas.book.doNot.contrast` | Use a low-contrast ground                 | วางบนพื้นที่สีต่างกันน้อย                             |      |

#### 23 History

| Key                                | English, word for word from the page                                                              | Thai                                                                                                        | Flag      |
| ---------------------------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | --------- |
| `orvCanvas.book.history.title`     | How the mark got here                                                                             | เครื่องหมายมาถึงวันนี้ได้อย่างไร                                                                            |           |
| `orvCanvas.book.history.v11`       | Lime dot, 80° opening                                                                             | จุดสีเขียวมะนาว ช่องเปิด 80°                                                                                |           |
| `orvCanvas.book.history.v11Why`    | Lime was the signature                                                                            | เขียวมะนาวเคยเป็นสีเอกลักษณ์                                                                                |           |
| `orvCanvas.book.history.v12`       | Violet dot                                                                                        | จุดสีม่วง                                                                                                   |           |
| `orvCanvas.book.history.v12Why`    | The owner chose violet                                                                            | เจ้าของเลือกสีม่วง                                                                                          |           |
| `orvCanvas.book.history.v13`       | 110° opening, dot as wide as the stroke                                                           | ช่องเปิด 110° // จุดกว้างเท่าเส้น                                                                           |           |
| `orvCanvas.book.history.v13Why`    | The dot was hard to see at 16 px                                                                  | ที่ 16 px มองเห็นจุดยาก                                                                                     |           |
| `orvCanvas.book.history.dotRadius` | Dot radius {value}                                                                                | รัศมีจุด {value}                                                                                            |           |
| `orvCanvas.book.history.v14Why`    | A bigger dot to balance the ring                                                                  | จุดใหญ่ขึ้นให้สมดุลกับวง                                                                                    |           |
| `orvCanvas.inUse`                  | In use                                                                                            | ใช้อยู่                                                                                                     |           |
| `orvCanvas.book.history.v15Why`    | A little smaller, seen in Storybook                                                               | เล็กลงนิดหนึ่ง หลังดูใน Storybook                                                                           |           |
| `orvCanvas.book.history.note`      | Each change keeps its reason. The lime dot is the recorded v1.1 state, not a current use of lime. | ทุกการเปลี่ยนเก็บเหตุผลไว้ จุดสีเขียวมะนาวคือสภาพของรุ่น v1.1 ที่บันทึกไว้ ไม่ใช่การใช้สีเขียวมะนาวในตอนนี้ | **Label** |

#### 24 App icon

| Key                                    | English, word for word from the page                                                                                                      | Thai                                                                                                                       | Flag |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---- |
| `orvCanvas.book.appIcon.title`         | App icon and favicon                                                                                                                      | ไอคอนแอปและไอคอนแท็บ                                                                                                       |      |
| `orvCanvas.book.appIcon.note`          | In a browser tab the mark is {size} px, drawn with the {size} px form. The dot stays violet on a light tab and takes {hex} on a dark one. | บนแท็บเบราว์เซอร์ เครื่องหมายมีขนาด {size} px วาดด้วยแบบ {size} px // จุดเป็นสีม่วงบนแท็บสีอ่อน และเป็น {hex} บนแท็บสีเข้ม |      |
| `orvCanvas.book.appIcon.ground`        | Ground                                                                                                                                    | พื้น                                                                                                                       |      |
| `orvCanvas.book.appIcon.groundValue`   | Ink {hex}                                                                                                                                 | หมึก {hex}                                                                                                                 |      |
| `orvCanvas.book.appIcon.ring`          | Ring                                                                                                                                      | วง                                                                                                                         |      |
| `orvCanvas.book.appIcon.ringValue`     | Paper {hex}                                                                                                                               | กระดาษ {hex}                                                                                                               |      |
| `orvCanvas.book.idea.dot`              | Dot                                                                                                                                       | จุด                                                                                                                        |      |
| `orvCanvas.book.appIcon.markSize`      | Mark size                                                                                                                                 | ขนาดเครื่องหมาย                                                                                                            |      |
| `orvCanvas.book.appIcon.markSizeValue` | {value}% of the tile                                                                                                                      | {value}% ของไอคอน                                                                                                          |      |

#### 25 The dot

| Key                              | English, word for word from the page                             | Thai                                          | Flag      |
| -------------------------------- | ---------------------------------------------------------------- | --------------------------------------------- | --------- |
| `orvCanvas.book.dot.proposal`    | Proposal, not in v1.5                                            | ข้อเสนอ ยังไม่มีใน v1.5                       | **Label** |
| `orvCanvas.book.dot.title`       | One dot. It is where things start.                               | จุดเดียว คือที่ที่ทุกอย่างเริ่มต้น            |           |
| `orvCanvas.book.dot.step1`       | 1 The reason                                                     | 1 เหตุผล                                      |           |
| `orvCanvas.book.dot.step2`       | 2 The loop starts                                                | 2 วงเริ่มต้น                                  |           |
| `orvCanvas.book.dot.step3`       | 3 It keeps going                                                 | 3 วงไปต่อ                                     |           |
| `orvCanvas.book.dot.step4`       | 4 It never closes                                                | 4 วงไม่มีวันปิด                               |           |
| `orvCanvas.book.dot.ms`          | {value} ms                                                       | {value} ms                                    |           |
| `orvCanvas.book.dot.inMark`      | In the mark                                                      | ในเครื่องหมาย                                 |           |
| `orvCanvas.book.dot.inMarkText`  | One dot, never two.                                              | จุดเดียว ไม่มีสอง                             |           |
| `orvCanvas.book.dot.inNav`       | In navigation                                                    | ในเมนูนำทาง                                   |           |
| `orvCanvas.book.dot.inNavText`   | The dot marks where you are.                                     | จุดบอกว่าคุณอยู่ตรงไหน                        |           |
| `orvCanvas.book.dot.onBoard`     | On the board                                                     | บนกระดาน                                      |           |
| `orvCanvas.book.dot.onBoardText` | The dot is the end of a line that says where a result came from. | จุดคือปลายของเส้น // ที่บอกว่าผลลัพธ์มาจากไหน |           |

### 10.3 Alt texts of the five glass renders (`orvCanvas.image.alt.<id>`)

The page gives no alt for its CSS backgrounds; these describe the picture and say what made it,
nothing more.

| Id            | English                                                                                     | Thai                                                                                  |
| ------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `glass-front` | The ORIVILO mark as a glass object, seen from the front, rendered from its geometry         | เครื่องหมาย ORIVILO เป็นวัตถุแก้ว มองจากด้านหน้า เรนเดอร์จากเรขาคณิตของเครื่องหมาย    |
| `glass-hero`  | The ORIVILO mark as a glass object, seen at an angle from above, rendered from its geometry | เครื่องหมาย ORIVILO เป็นวัตถุแก้ว มองเฉียงจากด้านบน เรนเดอร์จากเรขาคณิตของเครื่องหมาย |
| `glass-close` | The ORIVILO mark as a glass object, close up on the dot, rendered from its geometry         | เครื่องหมาย ORIVILO เป็นวัตถุแก้ว ภาพใกล้ที่จุด เรนเดอร์จากเรขาคณิตของเครื่องหมาย     |
| `glass-low`   | The ORIVILO mark as a glass object, seen from low down, rendered from its geometry          | เครื่องหมาย ORIVILO เป็นวัตถุแก้ว มองจากมุมต่ำ เรนเดอร์จากเรขาคณิตของเครื่องหมาย      |
| `glass-side`  | The ORIVILO mark as a glass object, seen from the side, rendered from its geometry          | เครื่องหมาย ORIVILO เป็นวัตถุแก้ว มองจากด้านข้าง เรนเดอร์จากเรขาคณิตของเครื่องหมาย    |

---

## 11. Proofs

All in `/private/tmp/claude-501/-Users-tawatchaipetkaew-My-Work-NOXIOUS-ORIVILO/1a700de3-9f5f-41df-9e15-cdbbfd48f205/scratchpad/orv-323-design-s1/shots/`,
made in headed Google Chrome with a temporary profile, closed after each run. The page file was
never edited; every change was made in the browser's copy of the DOM.

| Proof                                                                                     | What it shows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `page-01-en.png` to `page-25-en.png`                                                      | each of the first 25 sheets at exactly 1280 x 800, the page as published. The source of every box in section 4 (measured from the same DOM)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `page-01-th.png` to `page-25-th.png`                                                      | the same sheets with this record's Thai injected, set at the book's type steps (2.2) with Anuphan for headings, Sarabun for body, no tracking. Opened one by one, and the chips enlarged (the scratch folder's `crops/`): no mark clipped above or below (ปี, ใ, ไ, ต้, ญ, ฐ, ุ, ู), no cut word, nothing outside its box or the page. In the page's inline chips ("คำถามที่ยังเปิดอยู่", "เริ่มที่กลุ่มนี้", "ใช้อยู่", "ร่าง") the marks come within about 1 px of the outline; the book's `Chip` (2.6) gives them a 22 px line box; an automatic check found no Thai line that wrapped beyond its hand breaks. Page 17's notes take three lines with "ของความสูงเครื่องหมาย" kept whole; page 07's statement fits its .600 box in three lines |
| `ground-01.png`, `ground-03.png`, `ground-04.png`, `ground-06.png`, `ground-13.png`       | the token-only fallback for grounds (every glow at `elevation.glow-opacity` .35, grain removed): the openers go near black behind the glass. Evidence for 2.4 and open item 2                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `dialog-1440-light-en-p01.png`                                                            | today's dialog on the published Storybook with the proposals injected: title "ORIVILO brandbook v1.6", page 01 in the stage, caption "Cover" over "ORIVILO brand guidelines v1.6, draft", count "1 / 51", next focused                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `dialog-1440-dark-en-p14.png`                                                             | dark toolbar mode, page 14, caption "02 Logo", count "14 / 51"; the page keeps its own grounds on the dark stage                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `dialog-1440-dark-th-p01.png`                                                             | Thai, dark: "แบรนด์บุ๊ก ORIVILO v1.6", caption "ปก" over "แนวทางแบรนด์ ORIVILO v1.6 ฉบับร่าง", count "1 / 51"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `dialog-1440-light-en-interim-p27.png`, `dialog-1440-light-th-interim-p27.png`            | the interim book of S1: v1.5 page 7 as page 27, header "03 Colour and type", footer "ORIVILO v1.5" and "27", caption "Palette and proportion" over the earlier-edition line, count "27 / 31"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `dialog-360-light-en-p04.png`, `dialog-360-dark-th-p12.png`, `dialog-360-dark-en-p51.png` | at 360: the page as one 246 x 154 image, caption and count readable under it, "4 / 51", "12 / 51", "51 / 51" with next disabled                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

---

## 12. For the builder

### 12.1 Build order inside S1

1. **Records.** `BookPart` = `opening`, `brand`, `logo`, `colour`, `use`; a `PARTS` list (id,
   numeral, header key, name key); `BookPageRecord` gains `title`, `edition?`, a typed `content`
   per layout and a `ground` of 2.4; `BOOK` = 25 new records + the six v1.5 records renumbered
   26 to 31. Derive from `BOOK`: part first pages and counts, the contents' columns, opener lists,
   `book` sequence captions and second lines (drop `BOOK_CAPTIONS`), the four nodes' `open`, the
   stacks' first pages (drop `FIRST_PAGE`).
2. **Frame.** Furniture of 2.1 (footer key, per-corner paints, opener footer), v1.6 frame
   constants, dialog copy, PageDown and PageUp in `Preview` for the book sequence.
3. **Shared parts** of 2.6: `Ground`, `Glass`, `Eyebrow`, `PageTitle`, `NotesRow`, `SpecTable`,
   `Chip`, `DrawnMark` extended, `BrowserBar` extracted; `BrowserWindow` takes the paints of fix row F7.
4. **Glass.** `scripts/glass-mark.mjs`, the five WebP files and their five maker files, the five
   image records (treatment `render`), alt texts of 10.3.
5. **Pages** in this order, each with its copy in `en.ts` and `th.ts`: 01, 02, 03 and 14 (one
   kind), 04, 07, 09 (glass pages), 05, 08, 10, 11, 13 (panels and type), 06 (ring), 12 (live
   board), 15 to 23 (logo pages), 24 (live tabs), 25.
6. **Stories and tests**, then the old v1.5 components that left (`Cover` v1.5 mark art,
   `Contents` v1.5, `Construction4`, `Grounds` v1.5, `VoicePage` v1.5) are removed.

### 12.2 Files that change

- `packages/design-system/src/examples/orivilo-canvas.data.ts`
- `packages/design-system/src/examples/orivilo-canvas.tsx`
- `packages/design-system/src/examples/orivilo-canvas.stories.tsx`
- `packages/design-system/src/examples/orivilo-canvas.test.ts`
- `packages/design-system/src/i18n/messages/en.ts`, `th.ts`
- `packages/design-system/.storybook/static/orv-274/`: five `glass-*.webp` and five maker files,
  added only (row 30)
- `packages/design-system/scripts/glass-mark.mjs` (new)

Nothing under `src/components/`, `src/tokens/`, `src/recipes/`, `src/profiles/` or `apps/web/`
(row 38). `BrowserBar` and `DrawnMark` stay page-local in `orivilo-canvas.tsx`.

### 12.3 Counts the tests and plays hold after S1

| What                | After S1                                                                                                                                                                                                                                                                                                          |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BOOK` pages        | 31, numbered 1 to 31, frame 1280 x 800                                                                                                                                                                                                                                                                            |
| Parts               | `opening` 1 to 2, `brand` 3 to 13, `logo` 14 to 25, `colour` 26 to 28, `use` 29 to 31                                                                                                                                                                                                                             |
| First pages         | 1, 3, 14, 26, 29 (PageDown order)                                                                                                                                                                                                                                                                                 |
| Sequences           | 6, 3, 2, 6, 8, 31, 2, 3 = 61                                                                                                                                                                                                                                                                                      |
| Book nodes          | `bb-cover` 1 / 31, `bb-logo` 14 / 12, `bb-colour` 26 / 3, `bb-use` 29 / 3; opened pages `[1, 14, 26, 29]`                                                                                                                                                                                                         |
| Board               | 31 nodes, 36 edges, 14 result nodes                                                                                                                                                                                                                                                                               |
| Image ids           | 12: the seven kept + `glass-front`, `glass-hero`, `glass-close`, `glass-low`, `glass-side`                                                                                                                                                                                                                        |
| Glass `img`         | 11 on pages 01, 03, 04, 07, 09, 14 (2, 2, 2, 2, 1, 2)                                                                                                                                                                                                                                                             |
| Live frames         | page 12: 1 frame, 4 `CanvasNode`s, 0 `img`; page 24: 2 frames (`light`, `dark`), 0 `img`                                                                                                                                                                                                                          |
| Intent buttons      | 0 on pages 1 to 25                                                                                                                                                                                                                                                                                                |
| Footer              | "ORIVILO v1.6, draft" on 1 to 25; "ORIVILO v1.5" on 26 to 31                                                                                                                                                                                                                                                      |
| Caption second line | `bookSub` on 1 to 25; `bookSubOld` on 26, 27, 28, 29, 31; `bookSubOldUse` on 30                                                                                                                                                                                                                                   |
| Page 06             | hue 272 computed; no `/USD\|\$\s?\d/` in any book string                                                                                                                                                                                                                                                          |
| Page 11             | bar widths in the ratio 65 : 70 : 80 : 70 : 65, read from `b-pers`                                                                                                                                                                                                                                                |
| Page 25             | times 0, 120, 200, 320 from the duration tokens                                                                                                                                                                                                                                                                   |
| `THAI_BOOK_RANGES`  | five ranges covering 1 to 31 once, each its own story: 1 to 6 (`InThaiBrandbook`, from `bb-cover`), 7 to 13 (`InThaiBrandbookSecond`), 14 to 20 (`InThaiBrandbookThird`, from `bb-logo`), 21 to 28 (`InThaiBrandbookFourth`), 29 to 31 (`InThaiBrandbookEnd`, from `bb-use`); `expectRangesMeet` proves the cover |
| Stories             | `PreviewBookOpening`, `PreviewBookBrand`, `PreviewBookLogo` with `Thai` and `At360` twins; `PreviewPhoneBoardBrandbook` at page 30, "30 / 31"                                                                                                                                                                     |

### 12.4 Open for the main session

1. **Page 06's family dots** use `port.image`, `port.profile` and `port.palette` (dark) for teal,
   orange and magenta: the system's only semantics in those hues, borrowed for a chart. Confirm,
   or the builder stops and asks; there is no other token in those families.
2. **Glow shares as page data** (2.4: .28 to .75 of `brand.signature`) instead of
   `elevation.glow-opacity` .35. DESIGN.md's glow rule describes Studio depth; the book's grounds
   are the brand's own artwork, and the fallback (`ground-0N.png`) loses the openers' halo.
   Confirm the reading, or the builder uses .35 everywhere.
3. **Spec row 5 in S1** says every page's footer reads "ORIVILO v1.6, draft". This record keeps
   "ORIVILO v1.5" on the six interim pages so a v1.5 page never claims to be the v1.6 draft. The
   row's check in S1 then covers pages 1 to 25.
4. **PageDown and PageUp** are a frame addition no row names. The `DefaultTabRoute` play covers
   them (PageDown through every part's first page, PageUp back to 1, clamped at both ends); drop
   them if the main session wants no new key.
5. **Two new interim keys** (`preview.bookSubOld`, `preview.bookSubOldUse`) are labels for S1 and
   S2 only; they leave in S3 with the last v1.5 page.

---

## 13. S1 fix: lines and grounds after ORV-322

Task `ORV-323-s1-design-fix`, closing findings F1 to F5 and F7 of the sign-off of PR 268 (task
`ORV-323-s1-signoff`, head `d5391f5`). F6 is a Thai break in a catalog string and needs no design
row; S1 to S3 of that sign-off are follow-ups for slice S2.

**Cause.** Sections 2.3 and 2.4 named Studio tokens whose values ORV-322 round 1 changed after
this record was written: `border.subtle`, `border.control`, `border.card` and `border.disabled`
became `transparent` in both modes, and `surface.sunken(dark)` moved from `gray.950` `#060509` to
the control fill `gray.750` `#25242E`. The `orivilo` profile restates none of the four borders, so
under it every line of the book that read them draws nothing, and every deep ground reads charcoal.

**How the rows choose.** Every row reads an existing semantic token that is visible under
`orivilo`, in a fixed `data-mode`, with no profile change: no new semantic name, no raw value, no
override of a Studio-scoped token. Nothing below restates a token, so the sample brand's live
product UI under the same profile (the landing, `LiveFrame`, the window piece's inner app) keeps
the ORV-322 look; the landing renders the same before and after the injected rows in both modes (0
differing channel values, `landing-light-en-before.png` against `landing-light-en-after.png`, and
the same in dark).

**Toolbar mode.** Every paint below resolves under the `data-mode` its `Paint` names (`scope(mode)`
on the element or its `g`), never under the Studio's mode, so a paper page stays paper and an ink
page stays ink with either toolbar mode, as `book-paper-1` holds for the paper. Rows N1 and N2 are
the Studio's own node chrome and follow the toolbar mode on purpose.

### 13.1 The paints, chosen by rendering

Values as rendered under `orivilo` (read with `getComputedStyle` in the built stories). A ratio is
the WCAG ratio of the paint on the ground it sits on.

| Kind                                      | Published value, ratio                                     | Token, mode (data-mode)                                                                              | Renders                                                                         | Ratio on its ground                                   | Compared and not taken                                                                                                                                                                 |
| ----------------------------------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hairline on paper                         | `#D9D8D2`, 1.30 on paper                                   | `surface.hover(light)` (light)                                                                       | `rgb(227, 226, 220)` `#E3E2DC`                                                  | 1.18 on paper, 1.30 on white                          | `surface.sunken(light)` `#EBEAE4` 1.09 (fades); `canvas.grid(light)` `#C6C5CC` 1.55, heavier than the sheet (`page-16-light-en-alt-hairline.png`, `page-24-light-en-alt-hairline.png`) |
| Hairline on ink                           | `#34323E` 1.44 (`#2A2933` on 23)                           | `surface.hover(dark)` (dark)                                                                         | `rgb(43, 42, 54)` `#2B2A36`                                                     | 1.28 on ink                                           | `surface.sunken(dark)` `#25242E` 1.18; `border.control-hover(dark)` `#5B5A66` 2.67, rules heavier than the sheet (`page-06-light-en-alt-hairline.png`)                                 |
| Strong rule and guides on paper           | `#85838F` 3.38                                             | `text.disabled(light)` (light)                                                                       | `rgb(133, 131, 143)` `#85838F`                                                  | 3.38 on paper, 3.72 on white                          | none: the exact value                                                                                                                                                                  |
| Ring and track strokes on ink (06, 15)    | ring `#34323E` 1.44; page 15's track `#3A394A` 1.61        | as the hairline on ink                                                                               | `rgb(43, 42, 54)`                                                               | 1.28                                                  | `border.control-hover(dark)` 2.67, further from the sheet than 1.28                                                                                                                    |
| Page gap (22)                             | `#D9D8D2`                                                  | as the hairline on paper, as the page's ground                                                       | `rgb(227, 226, 220)`                                                            | 1.30 against the white cells                          | none                                                                                                                                                                                   |
| Glass card rim (07)                       | white at 18 % over the glass                               | `border.control-hover(dark)` (dark)                                                                  | `rgb(91, 90, 102)` `#5B5A66`                                                    | a light rim on the violet glow and on ink             | `surface.hover(dark)`: the rim vanishes on the violet glow (`zoom-page-07-light-en-glass-card-rim-a-hover.png`)                                                                        |
| Deep ground (01, 03, 04, 07, 09, 14, 25)  | `rgb(11, 10, 16)` to `rgb(12, 11, 17)`                     | `surface.board(dark)` (dark)                                                                         | `rgb(6, 5, 9)` `#060509`                                                        | 1.03 against the sheet's value; 1.12 against ink      | `surface.sunken(dark)`, now `#25242E`, equal to the Studio's dark stage (1.00)                                                                                                         |
| Light browser frame (24)                  | white tab and address row, strip `#E3E2DC`, edge `#D9D8D2` | edge and strip `surface.hover(light)`, tab and toolbar `surface.card(light)` (light)                 | edge and strip `rgb(227, 226, 220)`, tab and toolbar `rgb(255, 255, 255)`       | strip 1.30 against the tab; white frame 1.10 on paper | the page's paper under the tab (`d5391f5`): the window had no bottom and no sides                                                                                                      |
| Dark browser frame (24, the window piece) | tab and row `#1E1D26`, strip `#0B0A10`, edge `#34323E`     | edge `surface.hover(dark)`, strip `surface.board(dark)`, tab and toolbar `surface.card(dark)` (dark) | edge `rgb(43, 42, 54)`, strip `rgb(6, 5, 9)`, tab and toolbar `rgb(30, 29, 38)` | strip 1.22 against the tab                            | `surface.sunken(dark)` as the strip: lighter than its own tab, so the tab read sunk                                                                                                    |

Under `orivilo`, `surface.hover` is `gray.200` / `gray.700` and `surface.board` is `gray.100` /
`gray.950` (both restated by the profile, `book-paper-1`); `border.control-hover` is `gray.300` /
`gray.600` (restated in ORV-322 round 1); `text.disabled` and `surface.card` are the base set's.
None is Studio-scoped. `ArtToken` gains `surface.hover`, `text.disabled` and
`border.control-hover`, and loses `border.subtle`, `border.control` and `surface.sunken`, which no
art paint reads after these rows.

### 13.2 Survey: every place that reads a token ORV-322 round 1 changed

Found by grep of `orivilo-canvas.tsx`, `orivilo-canvas.data.ts` and `orivilo-landing.tsx` (the art
imports no other file that paints), then confirmed in the built stories: every element with a
border wider than 0 in `transparent`, every transparent SVG stroke, every ground of
`rgb(37, 36, 46)`, and every page pixel that changes between the light and the dark toolbar, on
pages 1 to 31, the board in both modes, five sequence previews and the landing. Line numbers are at
`d5391f5`.

| Place                                                | What it draws                         | Reads (file:line)                                                                                                                 | Renders at `d5391f5`                | Published sheet                        | Row                                                       |
| ---------------------------------------------------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | -------------------------------------- | --------------------------------------------------------- |
| Pages 01, 03, 04, 07, 09, 14                         | the deep ground                       | `SUNKEN` (data 1810, 1858, 1878, 2012, 2099, 2281)                                                                                | `rgb(37, 36, 46)`                   | `rgb(11, 10, 16)` to `rgb(12, 11, 17)` | F5                                                        |
| Pages 04, 09                                         | the bottom fade into the ground       | `SUNKEN` (tsx 1929, 1937)                                                                                                         | fades to `rgb(37, 36, 46)`          | fades into the ground                  | F5                                                        |
| Page 25                                              | four step tiles                       | `SUNKEN` (tsx 3901)                                                                                                               | `rgb(37, 36, 46)`                   | `rgb(11, 10, 16)`                      | F5                                                        |
| Page 06                                              | three ink dots (Figma, Framer, v0)    | `tokenVar("surface.sunken")` (tsx 2646)                                                                                           | `rgb(37, 36, 46)`                   | near black                             | F5                                                        |
| Page 06                                              | the hue ring, r 186                   | `tokenVar("border.subtle")` (tsx 2569)                                                                                            | transparent                         | `#34323E`                              | F1                                                        |
| Page 06                                              | two spec tables, 9 rules              | `RULE_ON_INK` (data 1986, `SpecTable`)                                                                                            | transparent                         | `#34323E`                              | F1                                                        |
| Page 04                                              | three notes' rules                    | `RULE_ON_INK` (tsx 2478)                                                                                                          | transparent                         | `#34323E`                              | F1                                                        |
| Page 07                                              | three list rules                      | `RULE_ON_INK` (tsx 2764)                                                                                                          | transparent                         | `#34323E`                              | F1                                                        |
| Page 07                                              | the glass card's rim                  | `RULE_ON_INK` (tsx 2782)                                                                                                          | transparent                         | white at 18 %                          | F1 (rim)                                                  |
| Page 12                                              | four voice list rules                 | `RULE_ON_INK` (tsx 3045)                                                                                                          | transparent                         | `#34323E`                              | F1                                                        |
| Page 15                                              | the 110 degree figure's closed ring   | `RULE_ON_INK` (tsx 3143)                                                                                                          | transparent                         | `#3A394A`                              | F2                                                        |
| Page 16                                              | two notes' rules                      | `RULE_ON_PAPER` (tsx 3214)                                                                                                        | transparent                         | `#D9D8D2`                              | F1                                                        |
| Page 17                                              | the notes cell's top hairline         | `RULE_ON_PAPER` (tsx 3234)                                                                                                        | transparent                         | `#D9D8D2`                              | F1                                                        |
| Page 17                                              | three notes' rules                    | `RULE_CONTROL` (tsx 3264)                                                                                                         | transparent                         | `#85838F`                              | F1 (strong)                                               |
| Page 20                                              | baseline and top guides               | `tokenVar("border.control")` (tsx 3510, 3517)                                                                                     | transparent                         | `#85838F`                              | F3                                                        |
| Page 20                                              | three notes' rules                    | `RULE_ON_PAPER` (tsx 3551)                                                                                                        | transparent                         | `#D9D8D2`                              | F1                                                        |
| Page 21                                              | the ladder's baseline                 | `RULE_CONTROL` (tsx 3587)                                                                                                         | transparent                         | `#85838F`                              | F3                                                        |
| Page 21                                              | two notes' rules                      | `RULE_ON_PAPER` (tsx 3588)                                                                                                        | transparent                         | `#D9D8D2`                              | F1                                                        |
| Page 22                                              | the page ground seen in the gaps      | `RULE_ON_PAPER` as the ground (data 2647)                                                                                         | transparent; the stage shows        | `#D9D8D2`                              | F4                                                        |
| Page 23                                              | four column dividers                  | `RULE_ON_INK` (tsx 3755)                                                                                                          | transparent                         | `#2A2933`                              | F1                                                        |
| Page 24                                              | the spec table, 5 rules               | `RULE_ON_PAPER` (tsx 3879)                                                                                                        | transparent                         | `#D9D8D2`                              | F1                                                        |
| Page 24                                              | two tab frames                        | `TabFrame` (tsx 3820, 3825), `BrowserBar` (tsx 950, 957, 961)                                                                     | no edge; tab and toolbar on paper   | an edged white frame; a dark frame     | F7                                                        |
| Pages 13, 19, 25                                     | hairlines on violet                   | `brand.signature(dark)`                                                                                                           | unchanged                           | white at 40 %                          | none: not a changed token                                 |
| Pages 12, 24 inside `[data-live-frame]`              | live nodes, ports, tab controls       | component tokens                                                                                                                  | no stroke at rest                   | drawn HTML                             | none: live UI keeps the ORV-322 look                      |
| Page 27 (v1.5)                                       | five swatch edges                     | `border-border-subtle` (tsx 2220)                                                                                                 | transparent                         | the v1.5 sheet's hairline              | A1, fixed now (one class); S2 replaces the page           |
| Page 28 (v1.5)                                       | three column rules                    | `border-border-subtle` (tsx 2273)                                                                                                 | transparent                         | the v1.5 sheet's hairline              | A1, fixed now; S2 replaces the page                       |
| Page 30 (v1.5) and the icons piece                   | the icon grid's hairlines             | `border-border-subtle` (tsx 1596, 1603)                                                                                           | transparent                         | the v1.5 grid                          | A1, fixed now; S3 replaces page 30                        |
| Page 30 (v1.5) and the share piece                   | the share card's edge                 | `border-border-subtle` (tsx 1538)                                                                                                 | transparent                         | the v1.5 card edge                     | A1, fixed now; the piece also lives in In use             |
| Page 29 (v1.5) and the window piece (In use chapter) | window frame, strip, toolbar          | `BrowserWindow` (tsx 988), `BrowserBar`                                                                                           | no edge; strip lighter than its tab | as page 24's dark frame                | F7 (the same bar)                                         |
| Page 30 (v1.5)                                       | a live frame inside a piece           | `LiveFrame` takes the toolbar's mode (tsx 389)                                                                                    | 104 px change with the toolbar      | not on the sheet                       | left: behaviour, not a changed token; S3 replaces page 30 |
| Palette sheets in the sequences                      | swatch edges                          | `PaletteSpecimen` `border-border-subtle` (tsx 4105)                                                                               | transparent                         | the v1.5 sheet's hairline              | A1                                                        |
| Nodes `bb-cover`, `bb-logo`, `bb-colour`, `bb-use`   | the stack's two page edges            | `border-border-card bg-surface-card` (tsx 4592)                                                                                   | invisible in both modes             | not on the sheet                       | N1                                                        |
| Nodes `c-hist`, `c-prop`, `c-demo`, `c-con`          | colour swatch edges, contrast samples | `border-border-subtle` (tsx 4252, 4278, 4495, 4573)                                                                               | transparent                         | not on the sheet                       | N1                                                        |
| Node `b-avoid`                                       | six "never" chips                     | `border-border-subtle` (tsx 4193)                                                                                                 | outline gone, bare text             | not on the sheet                       | N1                                                        |
| Node `c-pal`                                         | five brand swatches                   | `border-border-subtle` in each swatch's scope (tsx 4471)                                                                          | transparent                         | not on the sheet                       | N2                                                        |
| Nodes: build tiles, logo media, bars track           | fills                                 | `bg-surface-sunken` (tsx 4171, 4348, 4428, 4450)                                                                                  | the ORV-322 fill tone               | not on the sheet                       | left: the Studio's intended nested fill                   |
| Landing, sheets, phone app bar, live board nodes     | the sample brand's live product UI    | `border-border-subtle`, `bg-surface-sunken` (landing 182, 190, 280, 401, 465; tsx 1138, 1146, 1210, 4773, 4842, 4843, 4855, 4897) | no stroke at rest                   | not on the sheet                       | left: live UI keeps the ORV-322 look                      |
| Glass card, tab frames, tiles, pieces, page 20 card  | corner radii                          | `shape.container` 16 to 24, `shape.media` 12 to 16                                                                                | 24 and 16                           | 12.8 and 17.9 at 1280                  | left, section 8 row 21                                    |
| Numerals                                             | line height only                      | `type.numeral.lg` line height (tsx 546)                                                                                           | unchanged                           |                                        | none: the weight is not read                              |
| The dialog's 1 px frame round each page              | the Studio stage's line               | Studio chrome                                                                                                                     | follows the toolbar mode            | not on the sheet                       | left: Studio chrome, not a brand page                     |

The toolbar-mode sweep found the class of F4 only on page 22 and, outside S1's pages, the live
frame of page 30. With the rows applied, no page 01 to 25 has a transparent line outside
`[data-live-frame]`, with either toolbar, in English or Thai (every one of the 31 page runs read 0).

### 13.3 Rows

| Row         | Pages and elements                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Paint, per mode (data-mode)                                                                                                                                                              | Renders                                                                                                                                                      | Measure                                                                                         | Proof                                                                                                                                                                      |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1          | The book's hairlines: 04 notes, 06 spec tables and ring, 07 list, 12 voice list, 23 dividers (ink); 16, 20, 21 notes, 17 notes-cell hairline, 24 spec table (paper). `RULE_ON_INK` becomes `{ token: "surface.hover", mode: "dark" }` and `RULE_ON_PAPER` `{ token: "surface.hover", mode: "light" }`; the ring's circle (tsx 2569, inside its dark `g`) reads `tokenVar("surface.hover")`                                                                                                                                                                  | ink: `surface.hover(dark)` (dark); paper: `surface.hover(light)` (light)                                                                                                                 | `rgb(43, 42, 54)`; `rgb(227, 226, 220)`                                                                                                                      | 1.28 on ink; 1.18 on paper, 1.30 on white                                                       | `page-04-`, `page-06-`, `page-07-`, `page-12-`, `page-16-`, `page-17-`, `page-20-`, `page-21-`, `page-23-`, `page-24-light-en-after.png`; 06 also dark and Thai            |
| F1 (strong) | Page 17's three notes: `RULE_CONTROL` becomes `{ token: "text.disabled", mode: "light" }`                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `text.disabled(light)` (light)                                                                                                                                                           | `rgb(133, 131, 143)`                                                                                                                                         | 3.38 on paper                                                                                   | `page-17-light-en-after.png`                                                                                                                                               |
| F1 (rim)    | Page 07's glass card rim: a new paint `GLASS_RIM = { token: "border.control-hover", mode: "dark" }` replaces `RULE_ON_INK` at tsx 2782; the card's own scope is dark, so the rim resolves there                                                                                                                                                                                                                                                                                                                                                             | `border.control-hover(dark)` (dark)                                                                                                                                                      | `rgb(91, 90, 102)`                                                                                                                                           | a light rim on violet and on ink, as on the sheet                                               | `zoom-page-07-light-en-glass-card-rim-b-control-hover.png`, `zoom-page-07-dark-en-glass-card-rim-b-control-hover.png`                                                      |
| F2          | Page 15's 110 degree figure: its closed ring reads `RULE_ON_INK` (F1), drawn under the violet arc                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `surface.hover(dark)` (dark)                                                                                                                                                             | `rgb(43, 42, 54)`                                                                                                                                            | 1.28 on ink: the violet arc reads as cut out of a ring                                          | `page-15-light-en-after.png`, `page-15-dark-en-after.png`, `page-15-light-th-after.png`, `page-15-dark-th-after.png`                                                       |
| F3          | Page 20's baseline and top guides (tsx 3510, 3517, in their light `g`) read `tokenVar("text.disabled")`; page 21's ladder baseline reads `RULE_CONTROL` (F1 strong)                                                                                                                                                                                                                                                                                                                                                                                         | `text.disabled(light)` (light)                                                                                                                                                           | `rgb(133, 131, 143)`                                                                                                                                         | 3.72 on the white card, 3.38 on paper                                                           | `page-20-light-en-after.png`, `page-21-light-en-after.png`                                                                                                                 |
| F4          | Page 22's ground stays `RULE_ON_PAPER` (data 2647), which F1 makes `surface.hover(light)`: the page paints its own gaps and no Studio colour shows through                                                                                                                                                                                                                                                                                                                                                                                                  | `surface.hover(light)` (light)                                                                                                                                                           | `rgb(227, 226, 220)`, the same with either toolbar                                                                                                           | 1.30 against the white cells; cell 9 meets it (section 8 row 22)                                | `page-22-light-en-after.png`, `page-22-dark-en-after.png`, `page-22-light-th-after.png`, `page-22-dark-th-after.png`                                                       |
| F5          | Deep ground: `SUNKEN` is deleted and its readers take `BOARD_DARK` (`{ token: "surface.board", mode: "dark" }`, already in the data module): the grounds of 01, 03, 04, 07, 09, 14 (2.4 rows `cover`, `open`, `open-1`, `open-2`), the bottom fade of 04 and 09 (2.5), page 25's tiles; page 06's ink dots read `tokenVar("surface.board")` (tsx 2646)                                                                                                                                                                                                      | `surface.board(dark)` (dark)                                                                                                                                                             | `rgb(6, 5, 9)`                                                                                                                                               | 1.12 against ink; with the dark toolbar the cover stands off the stage `rgb(37, 36, 46)` (1.33) | `page-01-light-en-after.png`, `page-03-`, `page-04-`, `page-07-`, `page-25-light-en-after.png`, `dialog-page-01-dark-en-after.png`, `dialog-page-01-dark-th-after.png`     |
| F7          | `BrowserBar` takes a `mode` (`TabFrame` passes its own, `BrowserWindow` passes `"dark"`). Frame edge: `TabFrame` and `BrowserWindow` take `border-surface-hover` for `border-border-subtle`. Strip (the frame's ground behind the tab row): light `bg-surface-hover`, dark `bg-surface-board`, for `bg-surface-sunken` on `TabFrame`'s inner box and on `BrowserWindow`. Tab and toolbar row: `bg-surface-card` for `bg-surface-canvas`. The toolbar's `border-b border-border-subtle` goes (it draws nothing). The address field keeps `bg-surface-sunken` | light: edge and strip `surface.hover(light)`, tab and toolbar `surface.card(light)`; dark: edge `surface.hover(dark)`, strip `surface.board(dark)`, tab and toolbar `surface.card(dark)` | light `rgb(227, 226, 220)`, `rgb(255, 255, 255)`; dark `rgb(43, 42, 54)`, `rgb(6, 5, 9)`, `rgb(30, 29, 38)`; address `rgb(235, 234, 228)`, `rgb(37, 36, 46)` | strip against tab 1.30 light, 1.22 dark; address against toolbar 1.21 light, 1.09 dark          | `zoom-page-24-light-en-tab-frames-after.png`, `zoom-page-24-dark-en-tab-frames-after.png`, `zoom-page-24-light-th-tab-frames-after.png`, `node-u-board-light-en-after.png` |
| A1          | Brand art outside pages 01 to 25, each in its own scope: `border-border-subtle` becomes `border-surface-hover` on page 27's swatches (tsx 2220), page 28's columns (2273), the icon grid (1596, 1603), the share card (1538) and `PaletteSpecimen` (4105)                                                                                                                                                                                                                                                                                                   | `surface.hover` of each element's scope                                                                                                                                                  | light `rgb(227, 226, 220)`, dark `rgb(43, 42, 54)`                                                                                                           | as F1                                                                                           | `page-27-light-en-after.png`, `page-28-light-en-after.png`, `page-30-light-en-after.png`                                                                                   |
| N1          | Studio chapter nodes (the Studio's profile and toolbar mode; ORV-322's rule for a line that must stay, as `node.swatch-border`): swatch edges and contrast samples (tsx 4252, 4278, 4495, 4573) take `border-surface-sunken` for `border-border-subtle`; the chips (4193) lose their border and take `bg-surface-sunken`, as a Tag; the book stack's edges (4592) become `h-1.5 rounded-t-media bg-surface-sunken` with no border                                                                                                                           | `surface.sunken` of the Studio's mode                                                                                                                                                    | neutral light `rgb(234, 234, 234)`, dark `rgb(37, 36, 46)`                                                                                                   | 1.20 on the white node, 1.09 on the dark node                                                   | `node-c-hist-light-en-after.png`, `node-c-con-light-en-after.png`, `node-b-avoid-light-en-after.png`, `node-bb-cover-dark-en-after.png` and their twins                    |
| N2          | Node `c-pal` (tsx 4471): the five swatches drop `border border-border-subtle`; their strip (`.ds-node__media`) takes `bg-surface-sunken p-px` and keeps its 2 px gap, so a frame of the Studio's fill tone runs round and between them. A hairline in each swatch's own mode drew a light outline round "Violet on ink" on a dark node that read as a selection                                                                                                                                                                                             | `surface.sunken` of the Studio's mode                                                                                                                                                    | as N1                                                                                                                                                        | the paper swatch stays found on a white node                                                    | `node-c-pal-light-en-after.png`, `node-c-pal-dark-en-after.png`                                                                                                            |

Lines of this record changed by this fix, so the design has one answer: 2.3 rows `#D9D8D2`,
`#34323E`, `#85838F`, `#0B0A10`, the glass card, and the `ArtToken` sentence; 2.4 grounds `open`,
`open-1`, `open-2`, `cover`; 2.5 the bottom fade; 2.6 `BrowserBar`; the line and ground tokens of
D-04, D-07, D-12, D-15, D-16, D-17, D-20, D-21, D-22, D-23, D-24 and D-25; section 5 rows Ring and
Ink; section 8 row 10 and the new rows 21 and 22; 12.1 step 3; the version, now 1.1.

### 13.4 Plays and tests each row needs

Every expected value is read through the stories' probe (`paintRgb(token, mode)`, an element with
`data-design-profile="orivilo"` and the mode), never typed as a number; the value in brackets is
what the probe returns today.

| Row        | Where                                          | What it reads                                                                                                                                                                                                                                                                         |
| ---------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1         | `PreviewBookBrand`, page 06                    | the ring's `circle` (fill none) computed `stroke` is not transparent and equals `paintRgb("surface.hover", "dark")` (`rgb(43, 42, 54)`); every row of both `[data-spec-table]` has that `border-top-color`                                                                            |
| F1         | `PreviewBookLogo`, pages 16, 20, 21, 24        | each `[data-note]` and spec table row has `border-top-color` `paintRgb("surface.hover", "light")` (`rgb(227, 226, 220)`)                                                                                                                                                              |
| F1         | page 07                                        | `[data-glass-card]` `border-top-color` equals `paintRgb("border.control-hover", "dark")` (`rgb(91, 90, 102)`)                                                                                                                                                                         |
| F1, F2, F3 | pages 01 to 25, light and dark toolbar         | a sweep: outside `[data-live-frame]`, no element with a border wider than 0 has a transparent colour, and no SVG shape with a stroke wider than 0 has a transparent stroke                                                                                                            |
| F2         | page 15                                        | the existing `expect(stroke(at(paths, 0))).toBe(paintRgb("border.subtle", "dark"))` reads `"surface.hover"`, and the stroke is not `rgba(0, 0, 0, 0)`                                                                                                                                 |
| F3         | pages 17, 20, 21                               | page 20's two guide `line`s' `stroke`, page 21's baseline `background-color` and page 17's notes' `border-top-color` equal `paintRgb("text.disabled", "light")` (`rgb(133, 131, 143)`)                                                                                                |
| F4         | page 22, light and dark toolbar                | the page's `background-color` equals `paintRgb("surface.hover", "light")`, is not transparent, and is the same string under both toolbar modes                                                                                                                                        |
| F5         | `PreviewBookOpening` and `Dark`                | the ground play's row `[1, "surface-sunken", "dark"]` becomes `[1, "surface-board", "dark"]`; pages 03, 04, 07, 09, 14 and page 25's four tiles the same; with the dark toolbar page 01's ground differs from `[data-stage]`'s                                                        |
| F7         | page 24                                        | light frame: edge and strip `paintRgb("surface.hover", "light")`, tab and toolbar `paintRgb("surface.card", "light")`; dark frame: edge `paintRgb("surface.hover", "dark")`, strip `paintRgb("surface.board", "dark")`, tab and toolbar `paintRgb("surface.card", "dark")`            |
| N1, N2     | `BrandbookChapter`, `ColourChapter` and `Dark` | the stack edges' `background-color` is not transparent and differs from the node's; `b-avoid`'s chips have no border and the Studio's `surface.sunken`; `c-pal`'s strip has `surface.sunken` and its swatches no border                                                               |
| all        | `orivilo-canvas.test.ts`                       | `ALLOWED` adds `surface.hover`, `text.disabled`, `border.control-hover` and drops `border.subtle`, `border.control`, `surface.sunken`; `ground(14)` and the other deep grounds equal `{ token: "surface.board", mode: "dark" }`; the window regex (test 1702) reads the classes of F7 |

### 13.5 Screens to check in visual QA

Pages 01, 03, 04, 06, 07, 12, 15, 16, 17, 20, 21, 22, 23, 24, 25 in English with the light
toolbar; 01, 06, 15, 22 and 24 also with the dark toolbar and in Thai; 27, 28, 30; the nodes of
N1 and N2 in both modes; the landing unchanged. On each: every rule and ring of 13.3 drawn, the
deep grounds near black and set off the dark stage, page 22's gaps warm grey with either toolbar,
page 24's light window white inside a warm strip with an edge, no Thai mark clipped.

The proofs inject the rows as CSS (`page.addStyleTag`) into the static Storybook built at
`d5391f5`, in headed Google Chrome with a temporary profile; no source file was edited. Folder:
`/private/tmp/claude-501/-Users-tawatchaipetkaew-My-Work-NOXIOUS-ORIVILO/1a700de3-9f5f-41df-9e15-cdbbfd48f205/scratchpad/orv-323-s1-design-fix/shots/`,
with the injected CSS as `css.json` (`fix` is these rows; `alt` and `rimA` are the compared
paints). Contact sheets: `contact-sheet-light-toolbar.png` and `contact-sheet-dark-toolbar.png`,
each row the build at `d5391f5`, the build with the rows, and the published sheet.

### 13.6 S1 fix 2: labels clear of the lines (F8, F9)

Task `ORV-323-s1-design-fix-2`, closing finding F8 of the second sign-off of PR 268 (task
`ORV-323-s1-signoff-2`, head `5643715`) and its Suggestion S5. F8 is a finding against this
record's own row "Family ticks and names" (section 5): the row centred every name at r 152, which
holds for the English names and not for the Thai ones, up to three times wider. F1 made the ring's
lines visible, so the names now meet them. Version 1.2. Fix 3 (version 1.3) moves the lime and teal
names so row F8 keeps a renderer margin, and adds two duties to the F8 play; see "Renderer margin"
at the end of this section.

**Survey.** Pages 01 to 25 in the static Storybook at `5643715`, English and Thai, light toolbar,
1440 wide: every text box (one per rendered line of each text node, or the SVG `text` box) against
every drawn mark of its page: SVG `line`, `circle`, `ellipse`, `path`, `rect`, `polyline` and
`polygon` with a visible stroke (sampled along `getTotalLength` through `getScreenCTM`, less half
the stroke), small filled marks up to 40 px (dots, control squares), every visible CSS border side
and every filled rule 3 px thin or less, outside `[data-live-frame]`. That is 1040 text boxes and
716 marks on 50 page runs. The same script ran on the first 25 `.pg` of the published v1.6 sheet
(540 text boxes). I read 48 hits under 3 px and 106 near misses from 3 to 8 px, against the
shots and the published sheet. They group into the places below. Gaps are page px at 1440;
negative is an overlap.

| Page     | Label                                                         | Locale | Crossed or touched by                                                       | Gap measured                                                       | Published sheet                                                        | Row or reason                                                                               |
| -------- | ------------------------------------------------------------- | ------ | --------------------------------------------------------------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| 06       | `book.market.family.teal` "เขียวน้ำทะเล"                      | th     | the dashed link `[data-link]` from Canva's violet dot to its teal dot       | -3.3, crossed (6 of 401 samples in the box's core)                 | "teal" sits right of the link: the sheet puts Canva's dot left of teal | F8                                                                                          |
| 06       | "teal"                                                        | en     | the same link                                                               | 6.5                                                                | as above                                                               | F8 (the same rule; 16.2 after)                                                              |
| 06       | `book.market.family.lime` "เขียวมะนาว"                        | th     | its own tick at 80 degrees, and the ring                                    | 1.9 to the tick, 7.8 to the ring                                   | "lime" ends about 13 px inside its tick                                | F8                                                                                          |
| 06       | "บานเย็น", "magenta"                                          | th, en | Relume's dot (a filled dot, not a line)                                     | 6.3, 6.9                                                           | about the same                                                         | F8 moves them to 9.2 and 10.1                                                               |
| 06       | "คำถามที่ยังเปิดอยู่", "Open question" and the note beside it | th, en | the chip's own border                                                       | 2.5 inside the chip; the note 2.6 from it                          | 0, the text inside its chip                                            | stands: a chip's own frame                                                                  |
| 06       | "ม่วง ใช้กันแน่น", "violet, crowded"; "272°"                  | th, en | the violet band; ORIVILO's dot                                              | 6.7; 7.2                                                           | the same places                                                        | stands                                                                                      |
| 08       | "ร่าง", "Draft"; "เริ่มที่กลุ่มนี้", "Start here"             | th, en | the chip's own border                                                       | 2.4                                                                | 0 to 1.4                                                               | stands: a chip's own frame                                                                  |
| 08       | the quote's second line                                       | th, en | the bottom edge of the inline Draft chip of line one                        | 0.9 between line boxes; the glyphs, Thai marks included, sit clear | 7.6                                                                    | stands: the line box touches, no glyph does (`zoom-page-08-light-th-before.png`)            |
| 10       | "ร่าง", "Draft"                                               | th, en | the chip's own border                                                       | 2.5                                                                | 1 to 1.4                                                               | stands                                                                                      |
| 19       | "110°"                                                        | th, en | the vertical guide at the dot's left edge                                   | -6.9, crossed                                                      | crossed, -7.8                                                          | stands: the sheet's construction grid                                                       |
| 19       | `wall.strokeLabel` "เส้น 30", "stroke 30"                     | th, en | the dashed centreline (r 52.5); the Thai tone mark of "ส้" meets the dashes | -1.1, -0.7                                                         | "stroke 30" touches the dashes too, -1.9                               | F9 (S5)                                                                                     |
| 19       | `wall.strokeLabel`                                            | th, en | the vertical guide at the dot's left edge                                   | -7.0, -6.7                                                         | crossed, -7.8                                                          | stands: after F9 the Thai label is 8.0 clear of it, the English one crossed as on the sheet |
| 19       | "โครงสร้าง", "Construction"                                   | th, en | the horizontal guide at the mark box's top, in the box's bottom 15 %        | -2.8, no glyph core                                                | -4.9                                                                   | stands: the sheet's grid                                                                    |
| 19       | "r 52.5"; "r 19"; "150 × 150"                                 | th, en | the band outline, control squares, guides                                   | 3.1 to 6.9                                                         | 3.3 to 6.1                                                             | stands                                                                                      |
| 23       | the title and the closing note                                | th, en | the full-height column dividers (`surface.hover(dark)`, 1.28 on ink, F1)    | -0.9, crossed                                                      | the same dividers run through both, -1                                 | stands: the sheet's column grid                                                             |
| 23       | "ใช้อยู่", "In use"                                           | th, en | the chip's own border                                                       | 2.5                                                                | 1 to 2.6                                                               | stands                                                                                      |
| 02 to 25 | the running head "แนวทางแบรนด์", "Brand guidelines"           | th, en | the running head's mark                                                     | 7.6                                                                | the same lockup                                                        | stands                                                                                      |

No other page has a hit under 8 px. Pages 16, 17, 20, 21, 22 and 24, whose rules F1 and F3 made
visible, have none.

**Rows.** One rule per row for both locales; no string, colour or token changes.

| Row | Pages and elements                                                                                           | Placement rule                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Gap after, English and Thai                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Proof                                                                                                                                                                                                                |
| --- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F8  | Page 06, the eight family names (`[data-hue-ring] g[data-family] > text`), `HueRing` in `orivilo-canvas.tsx` | Each name keeps its tick's angle and `dominant-baseline` middle, at the point `(260 + nameR sin(angle), 260 - nameR cos(angle))` with its `nameAnchor`, both read from its `HUE_RING.families` entry in place of `at2(f.angle, 152)` and `textAnchor="middle"`. The entries: red 0, r 152, middle; orange 28, r 160, end; yellow 55, r 160, end; lime 80, r 168, end (the point 425.45, 230.83); green 122, r 160, end; teal 168, r 148, start (the point 290.77, 404.77); blue 222, r 160, start; magenta 318, r 160, start. A name on a side of the ring grows toward the centre (end on the right, start on the left); red at the top is centred; teal at the bottom grows away from Canva's link, which enters the teal dot from the violet band's side. Lime sits on the line of "ink, crowded" (y 232) and grows toward it, so its end sits 12 units inside its tick's inner end (r 180), where the sheet ends it (13 px at 1440); teal grows toward the ring's lower right, so it sits 4 units further in. The row carries a renderer margin: every floor holds with every ring label 12 percent wider than this Mac sets it, more than twice the 5 percent CI's Linux Chromium has shown | In ring units (1 unit is 1.104 px at 1440 and 0.30 px at 414; the same at both widths and with either toolbar), the least over the eight names and both locales, at 0 percent and with the labels 12 percent wider: link 17.5 and 17.6 (teal); any tick 11.8 and 11.8 (lime; an end-anchored name keeps its end); any dot 7.95 and 7.96 ("ส้ม" to Lovable's dot); the ring 12.5 and 9.3 ("เขียวน้ำทะเล"); any other text 15.8 and 5.5 ("เขียวมะนาว" to "หมึก ใช้กันแน่น"). Per name: the table under "Renderer margin" | `page-06-light-{th,en}-new-{0,12}pct.png`, `page-06-dark-th-new-{0,12}pct.png`, the same with `zoom-` before, and `contact-page-06.png` (the published sheet beside the Thai shot at 0 percent), in the fix 3 folder |
| F9  | Page 19, the stroke label (`wall.strokeLabel`) in `Blueprint`                                                | Centred in the stroke under the ring's centre: `x = cx`, `y = cy + ring.radius + MARK_FACTS.stroke / 4` (r 60, halfway between the dashed centreline at r 52.5 and the outer edge at r 67.5), `text-anchor` middle, `dominant-baseline` central. It sits on the vertical axis of the bottom control square                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | In logo units (1 unit is 2.464 px at 1440): the dashed centreline 4.6 English, 4.4 Thai (was -0.3, -0.45); the outer outline 3.2, 4.0; the bottom control square 3.4. The vertical guide still crosses "stroke 30" as on the sheet and clears "เส้น 30"                                                                                                                                                                                                                                                                | `page-19-light-{en,th}-{before,after}.png`, `zoom-page-19-light-{en,th}-{before,after}.png`, `contact-page-19.png`                                                                                                   |

Compared and not taken, measured the same way: every name at r 152 with the F8 alignments puts
the Thai lime name on "หมึก ใช้กันแน่น" (0 px); every name at r 160 runs the Thai teal name to
1.2 px from the ring. The page 19 label start-aligned at `cx + 4`, as the sheet, has no height in
the stroke that clears both the centreline and the outline for the English label's right end.

Lines of this record changed by this fix, so the design has one answer: section 5, row "Family
ticks and names" (r 152 centred becomes F8's placement); D-19, the labels line (the stroke label's
place); section 8, the new rows 23 and 24; the version, now 1.2.

**Plays.** Both go in `playBookPages`, so they run in English and Thai (`PreviewBookBrand`,
`PreviewBookBrandThai`; `PreviewBookLogo`, `PreviewBookLogoThai`). A gap is read from client rects
and divided by the SVG's scale (`Math.hypot(a, b)` of its `getScreenCTM()`), so it is in the
figure's own units at any width.

| Row | Where                              | What it reads                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| --- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F8  | `record.layout === "market"`       | First, before any gap is read, the faces: for each `[data-hue-ring] g[data-family] > text` whose text has a Thai character (U+0E00 to U+0E7F), ``document.fonts.check(`${weight} ${size} Sarabun`, text)`` (its computed `font-weight` and `font-size`) is true and `document.fonts` holds a `Sarabun` face of that weight whose `status` is `loaded`; for a name without one, `document.fonts.status` is `loaded`. A missing face fails with its own message ("page 6: Sarabun 400 is not loaded for เขียวมะนาว"), never as a small gap. Then for each name: the gap from its client rect to the `[data-link]` segment (its `x1 y1 x2 y2` through `getScreenCTM`) is at least 8 units; to every `g[data-family] line` segment at least 8; to every `[data-ring-dot]` circle (centre distance less its `r`) at least 5; to the ring (its `r` less the rect's farthest corner from the centre, less half the stroke) at least 5; to every other `text` of the ring at least 4. Every name is measured to the end: the play gathers each bound below its floor (name, what, gap, floor) for all eight names and asserts once that the list is empty, so a red run names every failing pair, not the first. The floors stay as they are; none is lowered or skipped for a pair, so a name that touches or crosses a line, a dot, the ring or other text still fails. At `5643715` the Thai teal name fails the link (-3.0) and the Thai lime name fails its tick (1.7); at `b37f3a0` CI fails the Thai lime name to "หมึก ใช้กันแน่น" (3.70) |
| F9  | `record.layout === "construction"` | The `text` of `wall.strokeLabel` in `[data-blueprint]`: the gap from its client rect to the dashed centreline (`path[stroke-dasharray]`, sampled with `getPointAtLength`), to the ring band's outline (`path` whose `d` is `ringBandPath()`) and to every control `rect` is at least 2 units; its rect's centre x is within 0.5 px of the bottom control square's centre x. At `5643715` both locales fail the centreline (-0.3, -0.45)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

**Screens to check in visual QA.** Page 06 in English and Thai with both toolbars, and page 19 in
English and Thai: no family name crossed by the link or touching a tick, the teal name right of
the link, the side names growing inward; the stroke label centred under the ring, clear of the
dashes, no Thai mark clipped.

The proofs set the rows as DOM attribute edits (`x`, `y`, `text-anchor`, `dominant-baseline`) in
the static Storybook built at `5643715`, in headed Google Chrome with a temporary profile; no
source file was edited. Folder:
`/private/tmp/claude-501/-Users-tawatchaipetkaew-My-Work-NOXIOUS-ORIVILO/1a700de3-9f5f-41df-9e15-cdbbfd48f205/scratchpad/orv-323-s1-design-fix-2/shots/`;
measures in `survey-limit3.json`, `survey-limit8.json` and `proof-160-final.json` beside it.

**Renderer margin (fix 3, version 1.3).** Task `ORV-323-s1-design-fix-3`, closing finding R4-1 of
review 4 (head `b37f3a0`). CI fails the F8 play in `PreviewBookBrandThai` on page 06: "เขียวมะนาว"
to "หมึก ใช้กันแน่น" is 3.70 ring units against the floor of 4, the same value on two runs, where
this Mac gives 7.9. The two labels sit on one line (y 232), the lime name end-anchored at
(417.6, 232.2) and the other centred at 324, so any extra width the renderer gives either label
comes straight off the gap. The play stopped there, so the Thai names after lime were never
measured on CI. The row above now holds every floor with every ring label 12 percent wider than
this Mac sets it.

How it was measured. macOS does not reproduce CI's wider text, so the proof widens the labels in
the page: every `text` of `[data-hue-ring]` gets `transform="translate(x 0) scale(s 1)
translate(-x 0)"` about its own `x`, which is the point its `text-anchor` pins, for s 1.05, 1.08
and 1.12. Wider advances do the same: every glyph edge moves away from the anchor in proportion,
the anchor stays and the line height does not change. It is a fair stand-in, as the 5 percent step
shows: it gives 3.58 on the failing pair, against CI's 3.70. Two cross-checks ran beside it: the
font size of every label scaled by 1.12 (it also grows the height, so it is harsher on the ring and
the dots), and the operating system's monospace in `--ds-font-mono` swapped by a DOM edit for
Courier New at 0.60 em and at 0.66 em (`size-adjust` 110 percent), the face the Latin letters and
the space come from. The gaps are the play's own functions (`unitPx`, `pointToBox`, `boxToBox`,
`boxToStroke`, `lineSamples`, `pathSamples`), read at 414 wide, as the browser runner, and at
1440, in English and Thai, with the light and the dark toolbar. The units were the same to 0.01 at
both widths and with both toolbars.

Page 06 at the revised row, each name's tightest bound (the least room over its floor at 12
percent), in ring units:

| Locale | Name         | Tightest bound    | 0     | 5 %   | 8 %   | 12 %  | 12 %, mono 0.66 em | font size 1.12 | Floor | Today's row (r 160 lime, r 152 teal) at 0, 5, 8, 12 % |
| ------ | ------------ | ----------------- | ----- | ----- | ----- | ----- | ------------------ | -------------- | ----- | ----------------------------------------------------- |
| th     | แดง          | a tick            | 21.49 | 20.96 | 21.12 | 21.31 | 20.87              | 20.27          | 8     | the same                                              |
| th     | ส้ม          | Lovable's dot     | 7.95  | 7.95  | 7.96  | 7.96  | 7.61               | 7.27           | 5     | the same                                              |
| th     | เหลือง       | a tick            | 16.95 | 16.95 | 16.95 | 16.95 | 16.85              | 16.75          | 8     | the same                                              |
| th     | เขียวมะนาว   | "หมึก ใช้กันแน่น" | 15.79 | 11.46 | 8.91  | 5.49  | 5.14               | 5.47           | 4     | 7.91, 3.58, 1.04, -2.39 (fails from 5 %)              |
| th     | เขียวมะนาว   | its tick          | 11.82 | 11.82 | 11.82 | 11.82 | 11.82              | 11.82          | 8     | 19.70 at every step                                   |
| th     | เขียว        | a tick            | 17.80 | 17.81 | 17.82 | 17.84 | 17.54              | 17.49          | 8     | the same                                              |
| th     | เขียวน้ำทะเล | the ring          | 12.49 | 11.15 | 10.36 | 9.28  | 8.39               | 8.19           | 5     | 8.67, 7.35, 6.58, 5.50; 4.61 and 4.41 (fail)          |
| th     | เขียวน้ำทะเล | the dashed link   | 17.50 | 17.54 | 17.56 | 17.59 | 16.85              | 16.69          | 8     | 15.26, 15.30, 15.33, 15.36                            |
| th     | น้ำเงิน      | a tick            | 16.50 | 16.53 | 16.55 | 16.58 | 15.99              | 15.87          | 8     | the same                                              |
| th     | บานเย็น      | Relume's dot      | 8.80  | 8.79  | 8.80  | 8.80  | 8.56               | 8.29           | 5     | the same                                              |
| en     | red          | a tick            | 21.49 | 20.96 | 21.12 | 21.31 | 20.87              | 20.27          | 8     | the same                                              |
| en     | orange       | Lovable's dot     | 8.48  | 8.06  | 8.18  | 8.34  | 7.99               | 7.52           | 5     | the same                                              |
| en     | yellow       | a tick            | 17.12 | 16.97 | 17.01 | 17.07 | 16.95              | 16.81          | 8     | the same                                              |
| en     | lime         | its tick          | 11.82 | 11.82 | 11.82 | 11.82 | 11.82              | 11.82          | 8     | 19.70; "ink, crowded" 28.59 to 20.79                  |
| en     | green        | a tick            | 17.80 | 17.81 | 17.82 | 17.82 | 17.54              | 17.49          | 8     | the same                                              |
| en     | teal         | the dashed link   | 17.50 | 17.54 | 17.56 | 17.59 | 16.85              | 16.69          | 8     | 15.26, 15.30, 15.33, 15.36                            |
| en     | blue         | a tick            | 16.50 | 16.53 | 16.55 | 16.58 | 15.99              | 15.87          | 8     | the same                                              |
| en     | magenta      | Relume's dot      | 9.61  | 9.30  | 9.39  | 9.50  | 9.24               | 8.91           | 5     | the same                                              |

So each floor keeps, at 0 and at 12 percent: link 9.5 and 9.6 over 8; tick 3.8 and 3.8; dot 2.95
and 2.96 (2.27 with the font size scaled); ring 7.5 and 4.3 (3.2 with the font size scaled); other
text 11.8 and 1.5. The lime pair loses about 0.86 units per percent, so it reaches its floor near
13.7 percent, almost three times CI's drift. The names that do not move keep their numbers: an
end-anchored name keeps its end, so its tick and dot bounds do not move with width, and the names
that grow into open space keep more than 2.9 units over every floor at 12 percent.

Page 19 (row F9, unchanged), the stroke label `wall.strokeLabel` widened about its own centre, in
logo units, floor 2 for each:

| Locale | Label     | Bound                           | 0    | 5 %  | 8 %  | 12 % | 12 %, mono 0.66 em | font size 1.12 |
| ------ | --------- | ------------------------------- | ---- | ---- | ---- | ---- | ------------------ | -------------- |
| th     | เส้น 30   | the dashed centreline           | 4.67 | 4.76 | 4.78 | 4.74 | 4.41               | 4.49           |
| th     | เส้น 30   | the band outline and the guides | 4.41 | 4.25 | 4.27 | 4.28 | 3.89               | 3.94           |
| th     | เส้น 30   | a control square                | 3.37 | 3.27 | 3.31 | 3.36 | 3.03               | 3.02           |
| en     | stroke 30 | the dashed centreline           | 4.87 | 4.76 | 4.80 | 4.86 | 4.53               | 4.52           |
| en     | stroke 30 | the band outline and the guides | 3.65 | 3.42 | 3.38 | 3.33 | 2.71               | 3.00           |
| en     | stroke 30 | a control square                | 3.37 | 3.27 | 3.31 | 3.36 | 3.03               | 3.02           |

F9 keeps its floors at 12 percent in both locales (least 3.33 against 2, and 2.71 with the wide
mono as well), so the row stays as it is; its play gains only the face check of F8, for "เส้น 30". The
outline column is the least over every non-dashed path, a stricter set than the play's one outline.

What the mono swap shows. On this Mac the Latin letters and the space of the ring's labels already
come from a 0.602 em monospace ("red" is 18.96 units at 10.5); Courier New at 0.60 em keeps every width
and changes the box height a little, which moves no gap by more than 0.7 units ("ส้ม" to
Lovable's dot 7.95 to 7.45). At 0.66 em the English names grow 10 percent and the Thai pair loses
0.32 (the one space of "หมึก ใช้กันแน่น"). The Thai names' width comes from Sarabun, so the 5 percent CI
shows sits in the Thai glyphs: either the Linux renderer sets Sarabun wider at 3.15 px (10.5 units
at 414), or Sarabun's Thai subset is not loaded there and a system Thai face is measured. The face
check in the play tells the two apart on the next CI run.

Compared and not taken, measured the same way, with teal at r 148: lime at r 160, 164 or 166 fails
"หมึก ใช้กันแน่น" at 12 percent (-2.39, 1.55, 3.52); lime at r 170 holds (7.4) but leaves its tick
9.85 away, about 2 px nearer than the sheet; lime at r 172 fails its tick (7.88). Teal at r 152, today's row,
holds the horizontal stand-in by 0.5 (5.50) and fails the ring with the font size scaled (4.41) and
with the wide mono (4.61); r 150 was measured with the horizontal stand-in only, and r 148 holds
every stand-in with 3.2 to spare
and keeps the link at 17.5. The ink label "หมึก ใช้กันแน่น" is the sheet's and is not moved: F8
places family names only, and lime moving 8 units outward is the smaller change.

Seen at 12 percent and outside row F8: the English "violet, crowded", start-anchored at x 138,
reaches Figma's dot outline (`zoom-page-06-light-en-new-12pct.png`). No play reads it, and on CI
the English page passes; it is recorded here, not fixed, as the same renderer note for S2.

For slice S2. `--ds-font-mono` is "IBM Plex Mono", Sarabun, ui-monospace, monospace, and the package
ships no IBM Plex Mono face; Sarabun is declared for the Thai range only. So the Latin letters, the
digits and the space of every mono label come from the operating system: SF Mono on macOS, and on
Linux, where Chromium has no `ui-monospace`, the face fontconfig gives `monospace`. Any gap a play
reads on mono text is then renderer-dependent. S2 ships a mono face for the Latin range (IBM Plex
Mono, or the stack's first face changed with a design-system change) before it adds plays on mono
labels.

Lines of this record changed by fix 3, so the design has one answer: the version, now 1.3; section
5, row "Family ticks and names" (lime at r 168, teal at r 148); section 8, row 23 (the same); this
section's opening paragraph (the pointer here); row F8 in "Rows" (the placement, the values per
name, the gaps at 0 and 12 percent, the renderer margin) and row F8 in "Plays" (the face check and
every name measured to the end); and this paragraph. The earlier F8 values (lime r 160, teal r 152,
"link 14.7, any tick 13.3, any dot 7.4, the ring 8.7, any other text 7.9") are replaced. The
builder also updates the comment on `HUE_RING.families`, which names r 160 for every side name.

**Screens to check in visual QA (fix 3).** Page 06 in English and Thai with both toolbars: the lime
name ends just inside its tick as on the sheet, with a clear space before "หมึก ใช้กันแน่น" or "ink,
crowded"; the teal name above Canva's dot, right of the link, clear of the ring; the other names
where they were.

The proofs set the placement and the widening as DOM edits in the static Storybook built at
`b37f3a0` (served on 6393), in headed Google Chrome 158 with a temporary profile; no source file
was edited. Folder:
`/private/tmp/claude-501/-Users-tawatchaipetkaew-My-Work-NOXIOUS-ORIVILO/1a700de3-9f5f-41df-9e15-cdbbfd48f205/scratchpad/orv-323-s1-design-fix-3/shots/`;
measures in `measure.json`, `measure-p19.json` and `shots-measure.json` beside it, the page
functions in `probe-lib.mjs`.

---

## 14. Slice S2: Colour and type, pages 26 to 34

Task `ORV-331-design-s2` (slice card ORV-331), on `develop` at `f77e9be`, which holds S1 (PR 268)
and the ORV-325 Studio look. This part designs slice S2 of spec v1.4: pages 26 to 34 of the
published sheet in English and Thai, the live parts of 28, 30 and 31, and the interim book of 37
pages. It reuses sections 2 to 6 and 10.1 where they hold and says so; nothing below changes a
sheet's composition except where section 14.9 names the rule that forces it.

Changelog of S1 text changed by this part (the three follow-ups carried from S1, nothing else):

- S6 and S7 of sign-off `ORV-323-s1-signoff-4` (the book's glass after ORV-324 round 2): decided in
  14.10, the whole book follows the system's glass tokens; section 8 row 9 now reads blur 20.
- S6-2 of review `ORV-323-s1-review-7`: section 7's `PreviewBrandbook` row names the four
  `BOOK_WALK` plays and `DefaultTabRoute`; 12.3's `THAI_BOOK_RANGES` row gives the five ranges and
  their stories; 12.4 item 4 names `DefaultTabRoute` for PageDown and PageUp.
- Task `ORV-331-design-s2-fix` (S2 text, 2026-12-05): difference 37 and its pointers give the true
  reason for `body-sm` (the 14 / 1.6 steps are control and field text); 14.10 and 14.14.5 item 3
  say spec v1.5 reads 20 px and 88 percent; 14.14.5 marks how each open item was settled.

### 14.1 The book after S2, top down

Counted from the spec's slice table (S2 row: "37 pages: 34 new, then v1.5 pages 10, 11, 12 as 35 to
37; total 67"), the S1 records (`BOOK` on this branch: 31 records, of which 26 to 28 are the v1.5
pages 6, 7, 8 and 29 to 31 the v1.5 pages 10, 11, 12) and W5. S2 drops the three v1.5 colour
records (26, 27, 28 today), adds nine v1.6 records 26 to 34, and renumbers the three v1.5 In use
records to 35, 36, 37: 31 - 3 + 9 = 37.

| Part               | Pages    | Count | First page | Edition       | Node `open` (page / count) |
| ------------------ | -------- | ----- | ---------- | ------------- | -------------------------- |
| Opening            | 01 to 02 | 2     | 01         | v1.6          | `bb-cover` 1 / 37          |
| 01 Brand           | 03 to 13 | 11    | 03         | v1.6          | (from the cover)           |
| 02 Logo            | 14 to 25 | 12    | 14         | v1.6          | `bb-logo` 14 / 12          |
| 03 Colour and type | 26 to 34 | 9     | 26         | v1.6 (new)    | `bb-colour` 26 / 9         |
| 04 In use          | 35 to 37 | 3     | 35         | v1.5, interim | `bb-use` 35 / 3            |
| All                | 01 to 37 | 37    |            |               |                            |

- **Footers:** 34 read "ORIVILO v1.6, draft" (pages 1 to 34); 3 read "ORIVILO v1.5" (35, 36, 37).
- **Caption second line:** `preview.bookSub` on 1 to 34; `preview.bookSubOld` on 35 and 37;
  `preview.bookSubOldUse` on 36 (the v1.5 Applications page with its AI pictures).
- **Openers:** 03, 14 and 26 are v1.6 `section` pages with their glass (26: `glass-low`, blurred
  and sharp, D-26); 35 is the v1.5 In use opener (`opener`, the field art, no glass), numeral "04",
  name "In use" / "การใช้งาน", list 36 Applications, 37 Not tested yet, all read from the records.
- **How 35 to 37 say they are the earlier edition:** as section 1.2, in the same three places: the
  caption's second line (`preview.bookSubOld`, `preview.bookSubOldUse`, both **Label**), the footer
  "ORIVILO v1.5" with the record's page number, and the header end "04 In use" from the part record.
  Their art is unchanged; they leave in S3.
- **Contents (02):** column 03 starts at "Page 26" and lists the eight names of 27 to 34 (the
  page's own list); column 04 starts at "Page 35" and lists "Applications" and "Not tested yet".
- **Sequences:** 6, 3, 2, 6, 8, 37, 2, 3 = 67 (W5: 30 + 37). Board: 31 nodes, 36 edges, 14 result
  nodes, unchanged. Opened pages of the four book nodes: `[1, 14, 26, 35]`.
- **Image ids:** 12, unchanged (the seven kept and the five glass ids; S2 adds no file). Glass `img`:
  13 on pages 01, 03, 04, 07, 09, 14 and 26 (2, 2, 2, 2, 1, 2 and 2).
- **Live frames after S2:** page 12 (1, four `CanvasNode`s), 24 (2 tab frames), 28 (1, two
  `CanvasNode`s), 30 (1, dark), 31 (3: light, dark, light). Intent buttons: one on 30, one on 31,
  none elsewhere on 1 to 34; 35 to 37 keep v1.5's.
- **PageDown order:** 1, 3, 14, 26, 35.
- **Thai ranges** (`THAI_BOOK_RANGES`, each a story, together 1 to 37 once): 1 to 6
  (`InThaiBrandbook`, node `bb-cover`), 7 to 13 (`InThaiBrandbookSecond`, args), 14 to 20
  (`InThaiBrandbookThird`, node `bb-logo`), 21 to 25 (`InThaiBrandbookFourth`, args), 26 to 31
  (`InThaiBrandbookFifth`, new, node `bb-colour`), 32 to 37 (`InThaiBrandbookEnd`, now with
  `args: thaiOpensAt(5)`, since 32 is no node's page). The ink samples 1, 6, 13, 24 and 35
  (`USE_OPENER`) each stay in one range.
- **Sequence windows** (`BOOK_SEQUENCE_WINDOWS`, read from the records, no edit): 1 to 13, 14 to
  25, 26 to 37 (the third window opens `bb-colour` and pages 12, then opens and closes `bb-use`).
- **Brandbook walk** (`BOOK_WALK`, five ranges, one story each): 1 to 8 (`PreviewBrandbook`), 9 to
  16 (`Second`), 17 to 24 (`Third`), 25 to 31 (`PreviewBrandbookFourth`, new), 32 to 37 (`End`).

**Stories and plays that read pages 26 to 34 today and must change.** Found by reading
`orivilo-canvas.stories.tsx` for every story that opens or pages the book past 25.

| Story or constant                                                                       | Today                                                         | After S2                                                                                                                            |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `BOOK_WALK`, `PreviewBrandbookEnd`                                                      | `[25, BOOK_LAST]` reads 25 to 31                              | five ranges (above); `End` reads 32 to 37; new `PreviewBrandbookFourth` reads 25 to 31 (13 pages in one play would pass 5.5 s)      |
| `THAI_BOOK_RANGES`, `InThaiBrandbookFourth`, `InThaiBrandbookEnd`                       | `[21, 28]` and `[29, BOOK_LAST]`; `End` opens from `bb-use`   | six ranges (above); new `InThaiBrandbookFifth`; `End` takes `args`                                                                  |
| `DefaultSequencesBookEnd`                                                               | window 26 to 31                                               | window 26 to 37 from the records; no edit, but its time is read again (14.14)                                                       |
| `PreviewBookPaperEarlierEdition`                                                        | typed page 27 (the v1.5 palette page)                         | page 27 becomes the v1.6 Palette page; the story reads the earlier edition's paper on `bookOf("checks")` (37), never a typed number |
| `PreviewBrandbookAt360`, `PreviewPhoneBoardBrandbook` (+ `Thai`), `MissingPhonePicture` | read `firstPageOf("use")` and `APPLICATIONS` from the records | no edit: 35 to 37, and "36 / 37"; check the counts in their comments                                                                |
| `DARK_GROUNDS`, `PreviewBookDarkEnd`                                                    | page `firstPageOf("colour") - 1` = 25                         | no edit (still 25)                                                                                                                  |
| `DefaultTabRoute`                                                                       | opens `bb-colour` at 26; PageDown through 1, 3, 14, 26, 29    | no edit; reads "26 / 37" and PageDown 3, 14, 26, 35 from the records                                                                |
| `BrandbookChapter` (+ `Thai`)                                                           | counts 31, 12, 3, 3                                           | counts 37, 12, 9, 3 from the records                                                                                                |
| `MissingGlass`                                                                          | pages 01, 03, 04, 07, 09, 14                                  | unchanged; new `MissingGlassColour` opens at 26 (one page, no walk from 14)                                                         |
| `inkChecked` (Thai pixel reads in `playBookPages`)                                      | 1, 4, 7, 9, 13, 15, 22                                        | add 33 and 34 (Thai display marks on the scale specimen and on the `k 1.28` heading)                                                |
| new                                                                                     | none                                                          | `PreviewBookColour`, `PreviewBookColourThai`, `PreviewBookColourThaiEnd`, `PreviewBookColourAt360`, `PreviewBookColourDark` (14.14) |

### 14.2 Measures, type and paints S2 reuses and adds

Sections 2.1 (frame), 2.2 (type steps), 2.3 and 13.1 (paints), 2.4 (grounds `ink`, `paper`,
`open-2`, `panels`, `board`) and 2.6 (shared parts) hold unchanged. S2 adds:

| Page hex or value                          | Where                           | Token or data                                                                                                                                              |
| ------------------------------------------ | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `#FFFFFF` as text                          | 29 "White on violet" pair       | `text.on-action(light)` (white), so the drawn pair is the pair the ratio is computed from                                                                  |
| `#FFFFFF` as a ground                      | 31 Rule 3 quarter               | `surface.card(light)`                                                                                                                                      |
| `#C9C8C2`, the canvas field's edge         | 27                              | `border.control-hover(light)` `#C6C5CC` (restated by `orivilo`, `book-paper-1`)                                                                            |
| `#3A394A`, card and frame edges            | 28 reason cards, 30 mini screen | `surface.hover(dark)`, the hairline on ink (F1)                                                                                                            |
| `#34323E`, `#D9D8D2`, hairlines            | 29, 30, 33, 34                  | `surface.hover(dark)`, `surface.hover(light)` (F1)                                                                                                         |
| `#5B5A66`, swatch edge                     | 30 Surface and Card dots        | `border.control-hover(dark)` `#5B5A66`                                                                                                                     |
| `#0B6E4F`, `#B54708`, `#B42318`, `#1D6FD6` | 31 feedback parts               | not painted by the page: the live `Badge` variants resolve `feedback.*` themselves (14.6)                                                                  |
| `#0B6E4F` on `#D9F66F` ("Saved")           | 31 Rule 4 misuse                | text `feedback.success.fg(light)`; pill the `PALETTE` lime (a data colour, as S1's lime dot)                                                               |
| `#B42318` cross                            | 31 Rule 4                       | `feedback.danger.fg(light)` with `CloseIcon` in `text.on-destructive(light)`, page 22's glyph                                                              |
| `#B07FEE` Action dot, `#D9F66F` Intent dot | 30 hex rows                     | `action.primary(dark)` (`violet.400` under `orivilo`); the `PALETTE` lime (the Studio-scoped intent token does not resolve to lime inside a profile scope) |
| palette swatch fills                       | 27 fields, 28 palette node      | the `PALETTE` hex of the entry the swatch names, a data colour as today's `PaletteFields` and `c-pal`: fill and label cannot drift                         |
| dot grid of the mini screen                | 30                              | `canvas.grid(dark)` dots of 1 px every 24 px, the board's own grid token                                                                                   |
| text at opacity .7 to .85                  | 27, 29, 31, 32                  | the ground's `text.secondary` where it holds 4.5 on that ground, else its `text.primary` (section 8 rows 6 and 7)                                          |
| "Aa" at opacity .3                         | 29                              | the pair's own fg token mixed at the page's share .30 over the field's ground, as the glows of 2.4 (decoration)                                            |

New `ArtToken` names (a type in the data module, no token change): `text.on-action`,
`action.primary`, `feedback.success.fg`, `canvas.grid`. Under `orivilo` each resolves as listed;
none is Studio-scoped.

Type of S2 (the page's px to the book's step, 2.2): eyebrows and step values 12.2 to 13.1 mono to
`code-md`; captions, roles and notes 12.5 to 13.4 to `body-xs`; names 14.1 to 15.4 at weight 500 to
`label-md`; list texts 14.1 to `body-sm`; reason cards 19.2 to `heading-sm` (20 / 1.7); the Thai
pitch 19.8 to `body-lg` in the `thai-body` family; type names 22.4 to `heading-md`; page titles
34.6 to `display-md`; rule statements 32 to `display-md`; "Make intent tangible." 46.1 to `k 0.82`;
the numerals of 27 (69.1) to `k 1.1` (D-27), of 29 (79.4) to `k 1.42`; the scale specimens to
their own steps (D-33); "Aa" 115.2 to `k 2.06`; page 34's heading 71.7 to `k 1.28`; giant letters
236.8 to `k 4.23`. No letter-spacing anywhere (section 8 row 13), no text-transform.

### 14.3 Layout kinds of S2

`BookLayout` after S2 gains seven names and loses `palette` and `type` (their v1.5 pages leave, and
with them `PaletteFields` and `TypePage`); `opener`, `applications`, `checks` stay for 35 to 37.

| Kind         | Status        | Page | Component (page-local)                                                               |
| ------------ | ------------- | ---- | ------------------------------------------------------------------------------------ |
| `section`    | reused (D-03) | 26   | `Section`, unchanged: numeral, name and list from the part's records                 |
| `proportion` | new           | 27   | `Proportion`: three fields in 60 : 30 : 10 and a stack of two                        |
| `why`        | new           | 28   | `WhyColours`: three drawn reason cards, a live board with two nodes, the drawn wires |
| `contrast`   | new           | 29   | `ContrastPairs`: six fields, each ratio computed from its pair                       |
| `darkset`    | new           | 30   | `DarkSet`: a live mini screen and six hex rows                                       |
| `rules`      | new           | 31   | `ColourRules`: four quarters, three small live frames, one drawn misuse              |
| `panels`     | reused (D-05) | 32   | `NamePanels`, unchanged: three panels with label, line, note and giant letters       |
| `scale`      | new           | 33   | `ScaleTable`: six steps as data, each specimen at its own type step                  |
| `thailatin`  | new           | 34   | `ThaiLatin`: a heading pair, the pitch, five rules in two columns                    |

New kinds, in short:

- **`proportion`** is a strip of fields that share one top and one bottom; each field's name and hex
  sit at its top, its numeral and role on two shared lines near its foot, so the siblings keep one
  height and one baseline whatever the role's line count.
- **`why`** puts drawn page cards on the start edge and live nodes in the end column, joined by
  drawn wires whose ends are read from the live ports (14.6).
- **`contrast`** is a 3 x 2 grid of thirds and halves; each cell is one pair: the name at its top,
  the computed ratio at its foot on the cell's start edge, a decorative "Aa" at its end edge.
- **`darkset`** is a page title, a live frame on the start edge and a spec list in the end column.
- **`rules`** is four quarters, each a label, a statement and its specimen on the quarter's own
  start edge.
- **`scale`** is a table: a label column on the page's start edge and a specimen column at x .150;
  every row's label and specimen share one baseline.
- **`thailatin`** is a two-script heading block over a three-column foot (the pitch, then two
  columns of rules), each column under a hairline.

### 14.4 The rows at a glance, pages 26 to 34

| Page | Caption (title)    | Layout       | Ground         | Glass                  | Live           | Labels on the page (besides the footer)                                                                                                                           |
| ---- | ------------------ | ------------ | -------------- | ---------------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 26   | 03 Colour and type | `section`    | `open-2`       | low, blurred and sharp |                |                                                                                                                                                                   |
| 27   | Palette            | `proportion` | `paper`        |                        |                |                                                                                                                                                                   |
| 28   | Why these colours  | `why`        | `board` (live) |                        | board, 2 nodes |                                                                                                                                                                   |
| 29   | Contrast           | `contrast`   | six fields     |                        |                | "Computed, not judged by eye."                                                                                                                                    |
| 30   | Dark set           | `darkset`    | `ink`          |                        | 1 frame, dark  |                                                                                                                                                                   |
| 31   | Colour rules       | `rules`      | four quarters  |                        | 3 frames       |                                                                                                                                                                   |
| 32   | Type               | `panels`     | three panels   |                        |                |                                                                                                                                                                   |
| 33   | Scale              | `scale`      | `paper`        |                        |                | "Under review" / "Measured on 30 Nov 2026: at 56, 32 and 24 px the upper marks of Thai headings leave the line box. A line height near 1.4 clears everyday text." |
| 34   | Thai and Latin     | `thailatin`  | `ink`          |                        |                |                                                                                                                                                                   |

Every page 26 to 34 carries the footer label "ORIVILO v1.6, draft" (**Label**) with its number and
the caption's second line "ORIVILO brand guidelines v1.6, draft" (**Label**). The furniture is
section 2.1's; its paints are listed per row.

### 14.5 Design rows, pages 26 to 34

Boxes in the notation of section 4 (`[x y w h]`, fractions of 1280 x 800), measured from the DOM
of the 26th to 34th `.pg` of the published sheet (`pages-26-34.json` in the proof folder).

#### D-26 Section opener, 03 Colour and type (`section`)

- Ground `open-2` (2.4; the sheet's `.opg o2` is the same glow as page 09).
- Glass, a row each for 2.5's table: `glass-low` blurred [.500 .584 .900 1.152], opacity .45,
  blur; then `glass-low` [.420 .112 .700 .896], opacity 1. No fade mask and no bottom fade (the
  sheet has neither on 26).
- Furniture: header start full mark, mode dark, `text.secondary(dark)`; header end "03 Colour and
  type" `text.primary(dark)`; footer the opener form (number follows the label, 2.1),
  `text.secondary(dark)`.
- As D-03: numeral "03" from the part record, `k 3.43`, `brand.signature(dark)`, [.034 .128]; name
  `wall.colourAndType`, `k 0.91`, `text.primary(dark)`, [.040 .366]; list of 27 to 34 in two
  columns of four at x .040 and .205, bottom edge .888, number `code-md` `text.secondary(dark)`,
  title `body-sm` `text.primary(dark)`.
- Reference `page-26-en.png`; Thai `page-26-th.png` (every list name on one line; the longest,
  "ลำดับขนาดตัวอักษร", ends at x .31, clear of the glass).

#### D-27 Palette and proportion (`proportion`)

- Ground `paper`. Caption `book.title.palette` ("Palette", the contents' name, section 9 item 1).
- Furniture: header both ends and footer both ends `text.secondary(light)`; full mark, mode light.
- Strip [.040 .112 .920 .776], no gaps, five fields, each filled with the `PALETTE` hex of its
  entry:
  - canvas [.040 .112 .497 .776] with a 1 px edge `border.control-hover(light)`;
  - ink [.537 .112 .248 .776];
  - violet [.785 .112 .083 .776];
  - stack [.868 .112 .092 .776]: violet on ink [.868 .112 .092 .467] over lime [.868 .579 .092
    .309].
- The three widths come from the record's numbers 60, 30 and 10: each is `n / 100` of the strip
  less the stack (.828), so the fields are in ratio 60 : 30 : 10 (spec row 17). The stack keeps the
  sheet's .092.
- In every field and cell: padding x .013 (17 px), top .026; name (`palette.*`) `label-md`; under
  it the hex from `PALETTE`, `code-md`.
- The three fields' foot: numeral "60", "30", "10" (the record's numbers), `k 1.1` (61.6 px),
  leading numeral, top .695 in all three; role `body-xs` top .790 in all three (`wall.canvasRole`,
  `wall.inkRole`, `wall.violetRole`). A role of two lines (English "The / signature" in the violet
  field) grows down to .835; numerals and the first role line stay on one line across the fields.
- The stack's roles sit at each cell's foot, bottom padding .026: `role.violetDark` and
  `wall.limeRole`; the lime role is two lines in English and three in Thai, ending at .862.
- Inks: canvas field name and numeral `text.primary(light)`, hex and role `text.secondary(light)`;
  ink field name and numeral `text.primary(dark)`, hex and role `text.secondary(dark)`; violet field
  all `text.primary(dark)`; violet on ink and lime all `text.primary(light)` (`text.secondary(light)`
  is 2.30 on `#B07FEE`).
- Reference `page-27-en.png`; the book's layout on the sheet `page-27-en-book.png`; Thai
  `page-27-th.png`.

#### D-28 Why these colours (`why`)

- Ground: as page 12, the live board's own ground over the whole page (`board`, section 8 row 2).
  Caption `book.title.why`.
- Furniture over the frame, as page 12: full mark mode dark, every corner `text.secondary(dark)`.
- Title `book.title.why`, `display-md`, `text.primary(dark)`, [.040 .128].
- Three reason cards, drawn page art over the frame, on the start edge: x .040, w .300; the first
  top .240, each next .034 below the one before, each as tall as its content. Fill
  `surface.card(dark)`, edge 1 px `surface.hover(dark)`, radius `shape.container`, padding x .017,
  top and bottom .020. Number "1", "2", "3" (data) `label-md` `brand.signature(dark)`; 4 px under it
  the reason (`book.why.r1` to `r3`), `heading-sm`, `text.primary(dark)`. Lines: 2, 2, 1 in both
  locales (cards end at about .400, .594, .738).
- The two live nodes (14.6): the palette node's card at [.440 .208 .520], at most .420 high; the
  history node's card at [.440 .705 .520], at most .183 high, its bottom at or above .888.
- Wires, drawn SVG over the frame, `aria-hidden`: from the middle of each card's end edge to the
  centre of the palette node's input port n (`in-r1`, `in-r2`, `in-r3`, top to bottom), a cubic
  with level ends (both control points at the mid x), stroke 1.5 `text.secondary(dark)`, a 6 px
  dot `text.primary(dark)` at the card end. The port end is read from the live port (14.6).
- Connector: a dashed line (4 4, 1.5) `brand.signature(dark)`, upright at x .700, from the palette
  card's bottom to the history card's top (the sheet's dashed link, clear of the live title row).
- Reference `page-28-en.png`; Thai `page-28-th.png` (the cards' Thai on 2, 2 and 1 lines, inside
  .300).

#### D-29 Contrast (`contrast`)

- Ground `panels`: [0 0 .333 .5] `brand.signature(light)`; [.333 0 .333 .5]
  `surface.canvas(light)`; [.667 0 .333 .5] `surface.canvas(light)` with a 1 px start edge
  `surface.hover(light)`; [0 .5 .333 .5] `brand.signature(dark)`; [.333 .5 .333 .5]
  `surface.card(dark)`; [.667 .5 .333 .5] `surface.card(dark)` with a 1 px start edge
  `surface.hover(dark)`. Caption `book.title.contrast`.
- Furniture: header start on violet, one-colour mark, `text.primary(dark)`; header end on paper
  `text.secondary(light)`; footer start on lilac `text.primary(light)`; footer end on the dark card
  `text.primary(dark)` (the sheet sets both footer words at full ink).
- Per field n (the pair records of 14.7), text start x .040 in column 1, field x + .024 in columns
  2 and 3:
  - name, `label-md`, in the pair's fg, top .144 (upper row) or .548 (lower row);
  - field 1 only, under its name at .180: `book.contrast.needs`, then on its own line
    `book.contrast.computed` (**Label**), `body-xs`, `text.primary(dark)`;
  - the ratio, computed at render (14.7), `k 1.42`, leading numeral, in the pair's fg, top .362 or
    .782; after it ": 1" (data) `heading-sm`, the same fg, on the ratio's baseline, 4 px apart;
  - "Aa" (data), `k 2.06`, leading numeral, end edge at the field's end less .019, top .327 or
    .747, the pair's fg mixed at .30 over the field's ground, `aria-hidden` like all art.
- Reference `page-29-en.png`; the book's numbers on the sheet `page-29-en-book.png` (14.7 for 14.8);
  Thai `page-29-th.png` (the needs line on one line inside .253).

#### D-30 Dark set (`darkset`)

- Ground `ink`. Caption `book.title.darkSet`.
- Furniture: full mark mode dark; every corner `text.secondary(dark)`.
- Title `book.title.darkSet`, `display-md`, `text.primary(dark)`, [.040 .128].
- The live frame F30 [.040 .248 .540 .608] (14.6), clipped to `shape.container`, with a 1 px edge
  `surface.hover(dark)` drawn by the page round the frame.
- Hex list [.630 .248 .330]: six rows of .052, each with a top hairline `surface.hover(dark)` and
  one under the last. Per row: a 19 px dot centred in the row at x .630, painted with the row's
  paint (14.7; Surface and Card dots edged 1 px `border.control-hover(dark)`); the label `body-sm`
  `text.primary(dark)` at x .655; the hex `code-md` `text.primary(dark)` at x .802.
- Reference `page-30-en.png`; Thai `page-30-th.png`.

#### D-31 Colour rules (`rules`)

- Ground `panels`: [0 0 .565 .5] `surface.canvas(light)`; [.565 0 .435 .5] `surface.canvas(dark)`;
  [0 .5 .565 .5] `surface.card(light)`; [.565 .5 .435 .5] `brand.signature(dark)`. Caption
  `book.title.colourRules`.
- Furniture: header start on paper, full mark mode light, `text.secondary(light)`; header end on ink
  `text.primary(dark)`; footer start on white `text.secondary(light)`; footer end on lilac
  `text.primary(light)`.
- Per quarter, start x .040 (left) or .599 (right):
  - `book.rules.rule` with `{n}` 1 to 4, `code-md`, top .150 or .564: `text.secondary(light)` on
    paper and white, `text.secondary(dark)` on ink, `text.primary(light)` on lilac;
  - the statement `book.rules.r1` to `r4`, `display-md`, w .310, top .184 or .598:
    `text.primary(light)` on paper, white and lilac, `text.primary(dark)` on ink. Lines: English 2,
    2, 2, 3; Thai 2, 2, 2, 2 (hand breaks, 14.8).
- Specimens: Rule 1 frame A, Rule 2 frame B, Rule 3 frame C (14.6). Rule 4, drawn and `aria-hidden`:
  a pill at [.599 .797], height .075, radius `shape.control`, padding x 24, filled with the
  `PALETTE` lime, the word `book.rules.saved` `heading-sm` `feedback.success.fg(light)`; 12 px after
  it, vertically centred, page 22's danger glyph at 22 px. It is a misuse specimen: no `.ds-button`,
  no role, no state.
- Reference `page-31-en.png`; Thai `page-31-th.png`.

#### D-32 Type (`panels`)

- As D-05: panels [0 0 .397 1] `surface.canvas(light)`, [.397 0 .286 1] `brand.signature(light)`,
  [.683 0 .317 1] `surface.canvas(dark)`; furniture as D-05. Caption `book.title.type`.
- Per panel, text at x .040, .437, .723:
  - label, data "Inter", "Anuphan", "Sarabun", `code-md`, y .152;
  - line `wall.latinRole`, `wall.thaiHeadRole`, `wall.thaiBodyRole`, `heading-md`, y .184, w .220;
  - note after the line, gap 16, `body-xs`: `book.type.interNote`, data "500", data "400 500";
  - letters, data "Aa" (display family), "กข" (display family, Anuphan), "กข" (`thai-body` family,
    Sarabun, weight 500), `k 4.23`, leading numeral, start at panel x + .034, bottom edge .901.
- Inks: paper panel label and note `text.secondary(light)`, line and "Aa" `text.primary(light)`;
  violet panel all `text.primary(dark)`; ink panel label and note `text.secondary(dark)`, line and
  "กข" `text.primary(dark)`.
- Reference `page-32-en.png`; Thai `page-32-th.png`.

#### D-33 Scale (`scale`)

- Ground `paper`. Caption `book.title.scale`. Furniture `text.secondary(light)`, full mark mode
  light.
- Title `book.title.scale`, `display-md`, `text.primary(light)`, [.040 .128].
- Table [.040 .222 .920 .537], six rows (the step records of 14.7), tops .222, .353, .448, .532,
  .616, .690, heights .131, .095, .084, .084, .074, .069 (the sheet's), each with a top hairline
  `surface.hover(light)` across the table.
- Per row: the label block at x .040, w .110: name `label-md` (since S3, row R-S2-5 of 15.10)
  `text.primary(light)`, under it the
  step "56 / 1.2" (data) `code-md` `text.secondary(light)`, the block's foot .010 above the row's
  foot. The specimen at x .150, w .810, on one line, in its own type step (14.7),
  `text.primary(light)`, its baseline on the name's baseline; nothing clips it (Thai marks above
  the line box stay whole).
- Flag [.040 .834 .660]: the `Chip` `book.scale.underReview` (**Label**) in
  `feedback.warning.fg(light)`, inline, then `book.scale.flag` (**Label**), `body-xs`,
  `text.secondary(light)`; two lines in both locales.
- Reference `page-33-en.png`; the specimens at their steps on the sheet `page-33-en-book.png`; Thai
  `page-33-th.png`.

#### D-34 Thai and Latin (`thailatin`)

> Changed by ORV-329 (S2-4, 2026-12-06): the rule rows step .088, not .090, so the last row ends at .886 and no longer past the body foot (.888); the first row, the padding and the three columns' one top are unchanged.

- Ground `ink`. Caption `book.title.thaiLatin`. Furniture: full mark mode dark, every corner
  `text.secondary(dark)`.
- Eyebrow `book.thaiLatin.eyebrow`, `code-md`, `text.secondary(dark)`, [.040 .128].
- Heading: data "ให้ไอเดียมีตัวตน\nและไปต่อได้จริง" (`VOICE_TH`), `k 1.28`, display family, display
  leading and top pad, `text.primary(dark)`, top .175; the tagline, data "Give your ideas a world."
  (`TAGLINE`), `k 1.28`, display family, `brand.signature(dark)`, top .421.
- Foot, three columns, each under a 1 px hairline `surface.hover(dark)` at y .632:
  - the pitch [.040 .650 .365], data with the sheet's three breaks (`PITCH_TH` set as
    "Orivilo ช่วยคุณค้นหาตัวตนของแบรนด์\nแล้วเชื่อมไปสู่โลโก้ สี ระบบออกแบบ\nและผลิตภัณฑ์ดิจิทัล ผ่าน AI และพื้นที่ทำงาน\nที่ทีมร่วมเลือก ทดลอง และพัฒนาต่อได้"),
    `body-lg`, `thai-body` family, `text.primary(dark)`, four lines in both locales;
  - rules in two columns at x .439 and .717, w .243, rows every .088 from .632, each row a hairline
    `surface.hover(dark)`, the title `label-md` `text.primary(dark)` at row top + .017, the text
    `body-sm` `text.secondary(dark)` under it. Column 1: loopless, looped, tracking; column 2:
    weight, stack (`book.thaiLatin.*`). Every rule title and text on one line in both locales; the
    last row ends at .886, inside the body bottom .888.
- Reference `page-34-en.png`; Thai `page-34-th.png`.

### 14.6 Live parts of S2 (`book-live-1`, `book-action-1`)

Every frame is `LiveFrame` (page-local, `inert`, `aria-hidden`, a `DesignProfileBoundary` of the
brand profile `orivilo` in the frame's mode), holds no `img`, no `picture` and no CSS `url()`.
Props named below are the ones today's signatures have (`Button`: `variant`, `size`, `children`;
`Badge`: `variant`, `size`, `children`; `CanvasBoard`: `label`, `graph`, `variant`, `fitView`,
`chrome`, `minimap`, `renderBody`, `children`; `NodeContent`: `title`, `kind`, `size`, `pad`,
`inputs`, `outputs`; `PortSpec`: `id`, `kind`, `label`).

| Frame | Page, box                                                                  | Mode  | Holds                                                                                                                                                                                                                                                                                                                                                     | At 360 (page 246 x 154)                                                          |
| ----- | -------------------------------------------------------------------------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| F28   | 28, [0 0 1 1]; `outer` 1280 x 800, `design` 1280 / 1.2 (page 12's zoom)    | dark  | `CanvasBoard variant="present" fitView={false} chrome={false} minimap={false}`, `label` the landing board's label as on page 12, `renderBody` the canvas's own `renderBody` (so each node draws its `NodeBody` from `NODES`), `TrueHandles` as a child, the "View only" badge hidden as page 12 hides it. Graph `whyGraph(m)`: two nodes, no edge (below) | the board scales with the page; the nodes read as two colour strips; nothing cut |
| F30   | 30, [.040 .248 .540 .608]; `outer` 691.2 x 486.4, `design` 691.2 (scale 1) | dark  | the mini screen (below) with `Button variant="primary" size="md"` and, in a `data-design-profile="neutral" data-mode="light"` `contents` span (the landing's `IntentButton` pattern), `Button variant="intent" size="md"`                                                                                                                                 | 133 x 94 px; buttons about 7 px tall, whole; nothing cut                         |
| F31-A | 31, [.040 .361 .300 .075]; `outer` 384 x 60, `design` 307.2 (scale 1.25)   | light | `Button variant="primary" size="lg"` `book.colour.openGuidebook` at the frame's start                                                                                                                                                                                                                                                                     | 74 x 12 px                                                                       |
| F31-B | 31, [.599 .361 .300 .075]; as A                                            | dark  | the neutral light span with `Button variant="intent" size="lg"` `oriviloLanding.start`                                                                                                                                                                                                                                                                    | 74 x 12 px                                                                       |
| F31-C | 31, [.040 .827 .460 .0375]; `outer` 588.8 x 30, `design` 471 (scale 1.25)  | light | a child filling the frame with `surface.card` (the white quarter), then `Badge size="md"` four times, `variant` `success`, `warning`, `danger`, `info`, words `book.rules.success` to `info`, 12 px apart                                                                                                                                                 | 113 x 6 px                                                                       |

**F28's graph `whyGraph(m)`.** Node `c-pal`: `type: "orivilo"`, position so that its card's top
start lands at page [.440 .208], `width` 555 (.520 of the page at zoom 1.2), data `title` the
record's `node.palette`, `kind: "artifact"`, `size: "custom"`, `pad: "media"`, `inputs` three
`PortSpec` `in-r1`, `in-r2`, `in-r3`, `kind: "text"`, `label` `port.reasons`; `outputs: []`; no
`open` (a page in the book opens nothing). Node `c-hist`: position for the card's top start at
[.440 .705], `width` 555, `title` `node.paletteHistory`, `kind: "artifact"`, `size: "custom"`,
`pad: "text"`, `inputs: []`, `outputs: []`. The ids are the canvas's, so `renderBody` draws the
Colour chapter's `PaletteBody` (five swatches and the lime note) and the versions rows. No edge: the
reasons are not nodes, so their wires are page art. The wire ends are read after the live tree
mounts: the centre of `.react-flow__handle[data-handleid="in-rN"]` inside the `c-pal` node,
measured against the page element and divided by the page's scale, again on each resize of the
frame (a `ResizeObserver`, as `LiveFrame` measures its `startAt`); until read, no wire is drawn.

**F30's mini screen.** Inside the frame (frame px, scale 1): the frame's own canvas
(`surface.canvas(dark)`) with a dot grid of `canvas.grid` 1 px dots every 24 px; a card at [40 39
612 408] px, `surface.card`, edge 1 px `surface.hover`, radius `shape.container`, padding 34 x 32;
in it the eyebrow `book.essence.eyebrow` `code-md` `text.secondary`, the heading (data "Make intent
tangible.") `k 0.82` `text.primary`, the lead `book.darkSet.lead` `body-md` `text.secondary`, and at
the card's foot (32 px above it) the two buttons, 12 px apart: primary `book.colour.openGuidebook`,
intent `oriviloLanding.start`.

**What each resolves to.** F30 primary: `--ds-action-primary` `#B07FEE` (`violet.400`, the
`orivilo` dark value), text `text.on-action(dark)` `#16151D`. F31-A primary: `#7A22C7`
(`violet.600`, the `orivilo` light value, `book-action-1`), text white. Both intent buttons: lime
`#D9F66F` on `gray.900`, through the neutral light span (ORV-309 `intent-once-1`). F31-C: four
`Badge` feedback fg values in light, green, amber, red and blue `700`, four different values (row
19). One intent button on 30 and one on 31, each inside an `inert` subtree; Rule 4's pill is no
button.

### 14.7 Data of S2 (computed or read, never typed twice)

**Page 27, the proportion:** `[{ id: "canvas", n: 60 }, { id: "ink", n: 30 }, { id: "violet", n:
10 }]`; widths `n / 100 * .828`; the stack `violetDark` and `lime`. Test: the three widths are in
ratio 60 : 30 : 10 within 0.5 px.

**Page 29, the six pairs** (the hex as the sheet gives them, line 467; the ratio is computed at
render with `contrastRatio` of `src/foundations/contrast.ts`, shown with `toFixed(1)`):

| #   | Name key                   | Text hex  | Ground hex | Text paint               | Ground paint             | Ratio shown                          |
| --- | -------------------------- | --------- | ---------- | ------------------------ | ------------------------ | ------------------------------------ |
| 1   | `contrast.whiteOnViolet`   | `#FFFFFF` | `#7A22C7`  | `text.on-action(light)`  | `brand.signature(light)` | 7.3                                  |
| 2   | `contrast.inkOnCanvas`     | `#16151D` | `#F4F4F0`  | `text.primary(light)`    | `surface.canvas(light)`  | 16.4                                 |
| 3   | `contrast.violetOnCanvas`  | `#7A22C7` | `#F4F4F0`  | `brand.signature(light)` | `surface.canvas(light)`  | 6.6                                  |
| 4   | `contrast.inkOnViolet`     | `#16151D` | `#B07FEE`  | `text.primary(light)`    | `brand.signature(dark)`  | 6.1                                  |
| 5   | `contrast.textOnCard`      | `#F2F1EC` | `#1E1D26`  | `text.primary(dark)`     | `surface.card(dark)`     | 14.7 (the sheet prints 14.8, row 18) |
| 6   | `contrast.secondaryOnCard` | `#A9A7B3` | `#1E1D26`  | `text.secondary(dark)`   | `surface.card(dark)`     | 7.0                                  |

Plays: each field's computed `background-color` and its ratio's `color` equal the pair's two hex
values (so what is drawn is what is computed), and the six ratios read 7.3, 16.4, 6.6, 6.1, 14.7,
7.0 (W9). A unit test reads the same from the records.

**Page 33, the six steps** (data; the specimen's style is the type token whose size and leading
the step names):

| #   | Name key             | Step (data) | Specimen style                             | Specimen (data, both locales)                                                                      |
| --- | -------------------- | ----------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| 1   | `book.scale.display` | 56 / 1.2    | `k 1` (display-lg 56, display leading 1.2) | "Ideas ให้ไอเดียมีตัวตน"                                                                           |
| 2   | `book.scale.heading` | 32 / 1.25   | `display-md`                               | "Give your ideas a world. ให้ไอเดียมีตัวตน"                                                        |
| 3   | `book.scale.heading` | 24 / 1.3    | `heading-md`                               | "Give your ideas a world. ให้ไอเดียมีตัวตน"                                                        |
| 4   | `book.scale.heading` | 20 / 1.7    | `heading-sm`                               | "Give your ideas a world. ให้ไอเดียมีตัวตน"                                                        |
| 5   | `book.scale.body`    | 16 / 1.7    | `body-md`                                  | "ORIVILO turns a business brief into a brand and a product. ทุกชิ้นงานย้อนกลับไปหาเหตุผลของมันได้" |
| 6   | `book.scale.small`   | 14 / 1.6    | `body-sm` (14 / 1.7, see 14.11 item 8)     | the same as 5                                                                                      |

Plays: each specimen's computed `font-size` equals its step's size (56, 32, 24, 20, 16, 14) and,
for rows 1 to 5, its `line-height` equals size times leading; row 6 reads 23.8 px, the known
difference of 14.11 item 8, asserted as such so a change is seen. Every Thai specimen line has no
`letter-spacing` and no `text-transform` (row 20).

**Page 30, the six rows** (label key, paint the dot reads, hex as the sheet prints it):
`book.darkSet.surface` `surface.canvas(dark)` `#16151D`; `book.darkSet.card` `surface.card(dark)`
`#1E1D26`; `book.darkSet.text` `text.primary(dark)` `#F2F1EC`; `book.darkSet.secondary`
`text.secondary(dark)` `#A9A7B3`; `book.darkSet.action` `action.primary(dark)` `#B07FEE`;
`book.darkSet.intent` the `PALETTE` lime `#D9F66F`. Play: each dot's computed `background-color`
equals the hex printed beside it.

### 14.8 Copy, English and Thai, pages 26 to 34

Section 10.1 holds: Thai written for a Thai reader of a brand book; `//` is a hand break at the
book's frame (a "\n" in the catalog string, in that locale only); a Thai cell without `//` sits on
one line in its box; English keeps the sheet's own breaks only where shown and otherwise wraps as
the sheet wraps it. Every Thai line below was set into the sheet's DOM at the book's type steps and
boxes (proofs `page-26-th.png` to `page-34-th.png`): no line wrapped beyond its hand breaks, none
left its box or the page, no mark was clipped. Where the canvas already says the same thing in
Thai, the book uses those words (`palette.*`, `contrast.*`, `oriviloLanding.start`,
`book.essence.eyebrow`, `orvCanvas.inUse`), so one brand speaks one Thai. "intent" stays in Latin,
as the Thai catalog keeps "Intent Engine". No middot, no em dash; none of the names the sheet's
caplines carry appear in any string.

#### Titles of the part (captions, contents, the opener's list)

New keys; the Thai is section 10.2's, unchanged.

| Key                                | English, word for word from the page | Thai                  | Flag |
| ---------------------------------- | ------------------------------------ | --------------------- | ---- |
| `orvCanvas.book.title.palette`     | Palette                              | ชุดสี                 |      |
| `orvCanvas.book.title.why`         | Why these colours                    | ทำไมจึงเป็นสีเหล่านี้ |      |
| `orvCanvas.book.title.contrast`    | Contrast                             | ความต่างของสี         |      |
| `orvCanvas.book.title.darkSet`     | Dark set                             | ชุดสีโหมดมืด          |      |
| `orvCanvas.book.title.colourRules` | Colour rules                         | กติกาการใช้สี         |      |
| `orvCanvas.book.title.type`        | Type                                 | ตัวอักษร              |      |
| `orvCanvas.book.title.scale`       | Scale                                | ลำดับขนาดตัวอักษร     |      |
| `orvCanvas.book.title.thaiLatin`   | Thai and Latin                       | ไทยและละติน           |      |

26 uses `wall.part.colour` and `wall.colourAndType` (existing) and these titles; it adds no string.

#### 27 Palette and proportion

| Key                                        | English, word for word from the page | Thai                                 | Flag |
| ------------------------------------------ | ------------------------------------ | ------------------------------------ | ---- |
| `orvCanvas.palette.canvas` (existing)      | Canvas                               | พื้น                                 |      |
| `orvCanvas.palette.ink` (existing)         | Ink                                  | หมึก                                 |      |
| `orvCanvas.palette.violet` (existing)      | Violet                               | ม่วง                                 |      |
| `orvCanvas.palette.violetDark` (existing)  | Violet on ink                        | ม่วงบนเข้ม                           |      |
| `orvCanvas.palette.lime` (existing)        | Lime                                 | เขียวมะนาว                           |      |
| `(data)`                                   | 60, 30, 10 and each hex              | the same                             | Data |
| `orvCanvas.wall.canvasRole` (existing)     | The main ground                      | พื้นหลัก                             |      |
| `orvCanvas.wall.inkRole` (existing)        | Text and dark grounds                | ตัวอักษรและพื้นเข้ม                  |      |
| `orvCanvas.wall.violetRole` (existing)     | The signature                        | สีเอกลักษณ์                          |      |
| `orvCanvas.role.violetDark` (existing)     | Violet on a dark ground              | ม่วงบนพื้นเข้ม                       |      |
| `orvCanvas.wall.limeRole` (Thai rewritten) | Under 2, one intent action           | ไม่ถึง 2 // ปุ่ม intent // ปุ่มเดียว |      |

The old Thai of `wall.limeRole` ("ไม่ถึง 2 ปุ่มเริ่มปุ่มเดียว") named a start button; the rule is about
the intent action. Its only reader today is the v1.5 page that leaves in S2.

#### 28 Why these colours

| Key                                                                                                                      | English, word for word from the page                  | Thai                                                 | Flag |
| ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------- | ---------------------------------------------------- | ---- |
| `orvCanvas.book.why.r1`                                                                                                  | The personality asks for one vivid signature.         | บุคลิกของแบรนด์ // ต้องการสีเอกลักษณ์ที่สดหนึ่งสี    |      |
| `orvCanvas.book.why.r2`                                                                                                  | The category crowds 250 to 265°, so it moved to 272°. | หมวดนี้ใช้ 250 ถึง 265° กันแน่น // จึงขยับมาที่ 272° |      |
| `orvCanvas.book.why.r3`                                                                                                  | The owner chose violet.                               | เจ้าของแบรนด์เลือกสีม่วง                             |      |
| `(data)`                                                                                                                 | 1, 2, 3                                               | the same                                             | Data |
| `orvCanvas.node.palette`, `node.paletteHistory`, `paletteHistory.*`, `palette.*`, `palette.limeNote`, `inUse` (existing) | the live nodes' own words                             | as in the catalog                                    |      |

The canvas's `why.r1` to `r3` stay for the `c-why` node: they carry no full stop, and `why.r2`'s
Thai adds "and darker", which the page does not say; the book takes its own three keys.

#### 29 Contrast

| Key                                            | English, word for word from the page       | Thai                                         | Flag      |
| ---------------------------------------------- | ------------------------------------------ | -------------------------------------------- | --------- |
| `orvCanvas.contrast.whiteOnViolet` (existing)  | White on violet                            | ขาวบนม่วง                                    |           |
| `orvCanvas.contrast.inkOnCanvas` (existing)    | Ink on canvas                              | หมึกบนพื้น                                   |           |
| `orvCanvas.contrast.violetOnCanvas` (existing) | Violet on canvas                           | ม่วงบนพื้น                                   |           |
| `orvCanvas.contrast.inkOnViolet`               | Ink on violet for dark grounds             | หมึกบนม่วงสำหรับพื้นเข้ม                     |           |
| `orvCanvas.contrast.textOnCard`                | Text on a dark card                        | ตัวอักษรบนการ์ดสีเข้ม                        |           |
| `orvCanvas.contrast.secondaryOnCard`           | Secondary text on a dark card              | ตัวอักษรรองบนการ์ดสีเข้ม                     |           |
| `orvCanvas.book.contrast.needs`                | Text needs 4.5 : 1, interface parts 3 : 1. | ตัวอักษรต้องถึง 4.5 : 1 ชิ้นส่วนหน้าจอ 3 : 1 |           |
| `orvCanvas.book.contrast.computed`             | Computed, not judged by eye.               | คำนวณจากค่าสี ไม่ได้กะด้วยสายตา              | **Label** |
| `(data)`                                       | ": 1", "Aa", the six ratios (computed)     | the same                                     | Data      |

The two sentences of the page's note are two keys, so the label cannot be dropped with the line
before it; they render on two lines as on the page.

#### 30 Dark set

| Key                                         | English, word for word from the page           | Thai                                         | Flag                              |
| ------------------------------------------- | ---------------------------------------------- | -------------------------------------------- | --------------------------------- |
| `orvCanvas.book.essence.eyebrow` (existing) | Brand essence                                  | แก่นของแบรนด์                                |                                   |
| `(data)`                                    | Make intent tangible.                          | Make intent tangible.                        | Data (the brand line, as page 04) |
| `orvCanvas.book.darkSet.lead`               | Dark is part of the palette, not an inversion. | โหมดมืดเป็นส่วนหนึ่งของชุดสี ไม่ใช่การกลับสี |                                   |
| `orvCanvas.book.colour.openGuidebook`       | Open the guidebook                             | เปิดคู่มือแบรนด์                             |                                   |
| `oriviloLanding.start` (existing)           | Start from your brief                          | เริ่มจากบรีฟของคุณ                           |                                   |
| `orvCanvas.book.darkSet.surface`            | Surface                                        | พื้นหลัง                                     |                                   |
| `orvCanvas.book.darkSet.card`               | Card                                           | การ์ด                                        |                                   |
| `orvCanvas.book.darkSet.text`               | Text                                           | ตัวอักษร                                     |                                   |
| `orvCanvas.book.darkSet.secondary`          | Secondary                                      | ตัวอักษรรอง                                  |                                   |
| `orvCanvas.book.darkSet.action`             | Action                                         | ปุ่มหลัก                                     |                                   |
| `orvCanvas.book.darkSet.intent`             | Intent                                         | ปุ่ม intent                                  |                                   |
| `(data)`                                    | the six hex values                             | the same                                     | Data                              |

#### 31 Colour rules

| Key                                   | English, word for word from the page                     | Thai                                                   | Flag |
| ------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------ | ---- |
| `orvCanvas.book.rules.rule`           | Rule {n}                                                 | กติกาข้อ {n}                                           |      |
| `orvCanvas.book.rules.r1`             | Violet is the signature and the main action.             | ม่วงคือสีเอกลักษณ์ // และสีของปุ่มหลัก                 |      |
| `orvCanvas.book.rules.r2`             | Lime is the one intent action on a screen.               | เขียวมะนาวคือปุ่ม intent // ที่มีได้ปุ่มเดียวต่อหน้าจอ |      |
| `orvCanvas.book.rules.r3`             | Feedback has its own four colours.                       | การแจ้งสถานะ // มีสีของตัวเองสี่สี                     |      |
| `orvCanvas.book.rules.r4`             | Lime, violet and feedback never stand in for each other. | เขียวมะนาว ม่วง และสีสถานะ // ไม่ใช้แทนกัน             |      |
| `orvCanvas.book.colour.openGuidebook` | Open the guidebook                                       | เปิดคู่มือแบรนด์                                       |      |
| `oriviloLanding.start` (existing)     | Start from your brief                                    | เริ่มจากบรีฟของคุณ                                     |      |
| `orvCanvas.book.rules.success`        | Success                                                  | สำเร็จ                                                 |      |
| `orvCanvas.book.rules.warning`        | Warning                                                  | คำเตือน                                                |      |
| `orvCanvas.book.rules.danger`         | Danger                                                   | อันตราย                                                |      |
| `orvCanvas.book.rules.info`           | Info                                                     | ข้อมูล                                                 |      |
| `orvCanvas.book.rules.saved`          | Saved                                                    | บันทึกแล้ว                                             |      |

#### 32 Type

| Key                                            | English, word for word from the page            | Thai                                         | Flag |
| ---------------------------------------------- | ----------------------------------------------- | -------------------------------------------- | ---- |
| `(data)`                                       | Inter, Anuphan, Sarabun                         | the same                                     | Data |
| `orvCanvas.wall.latinRole` (Thai rewritten)    | Latin, every style                              | ละตินทุกรูปแบบ                               |      |
| `orvCanvas.wall.thaiHeadRole` (Thai rewritten) | Thai headings, loopless                         | หัวเรื่องไทย แบบไม่มีหัว                     |      |
| `orvCanvas.wall.thaiBodyRole` (Thai rewritten) | Thai body, looped                               | เนื้อความไทย แบบมีหัว                        |      |
| `orvCanvas.book.type.interNote`                | 400 500. IBM Plex Mono carries tokens and code. | 400 500 // IBM Plex Mono ใช้กับโทเค็นและโค้ด |      |
| `(data)`                                       | 500; 400 500; Aa; กข; กข                        | the same                                     | Data |

The old Thai "ละตินทุกขนาด" said "every size"; the three role keys' only reader today is the v1.5
Type page that leaves in S2.

#### 33 Scale

| Key                                | English, word for word from the page                                                                                                           | Thai                                                                                                                                        | Flag      |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| `orvCanvas.book.scale.display`     | Display                                                                                                                                        | ตัวพาดหัว                                                                                                                                   |           |
| `orvCanvas.book.scale.heading`     | Heading                                                                                                                                        | หัวข้อ                                                                                                                                      |           |
| `orvCanvas.book.scale.body`        | Body                                                                                                                                           | เนื้อความ                                                                                                                                   |           |
| `orvCanvas.book.scale.small`       | Small                                                                                                                                          | ตัวเล็ก                                                                                                                                     |           |
| `(data)`                           | the six steps and the specimens (14.7)                                                                                                         | the same                                                                                                                                    | Data      |
| `orvCanvas.book.scale.underReview` | Under review                                                                                                                                   | อยู่ระหว่างทบทวน                                                                                                                            | **Label** |
| `orvCanvas.book.scale.flag`        | Measured on 30 Nov 2026: at 56, 32 and 24 px the upper marks of Thai headings leave the line box. A line height near 1.4 clears everyday text. | วัดเมื่อ 30 พ.ย. 2026: ที่ 56, 32 และ 24 px สระและวรรณยุกต์ด้านบนของหัวเรื่องไทยล้นกรอบบรรทัด // ระยะบรรทัดราว 1.4 ทำให้ข้อความทั่วไปไม่ล้น | **Label** |

The date keeps the page's year 2026, as the page's own Thai heading writes it ("30 พ.ย. 2026");
"24 px" stays together.

#### 34 Thai and Latin

| Key                                     | English, word for word from the page                                                           | Thai                                       | Flag                                         |
| --------------------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------ | -------------------------------------------- |
| `orvCanvas.book.thaiLatin.eyebrow`      | Thai and Latin together                                                                        | ไทยกับละตินใช้ร่วมกัน                      |                                              |
| `(data)`                                | ให้ไอเดียมีตัวตน // และไปต่อได้จริง; Give your ideas a world.; the pitch with its three breaks | the same                                   | Data (the page's Thai samples, kept exactly) |
| `orvCanvas.book.thaiLatin.loopless`     | Loopless for headings                                                                          | หัวเรื่องใช้ตัวไม่มีหัว                    |                                              |
| `orvCanvas.book.thaiLatin.looplessText` | Anuphan in every heading size.                                                                 | Anuphan ในหัวเรื่องทุกขนาด                 |                                              |
| `orvCanvas.book.thaiLatin.looped`       | Looped for reading                                                                             | เนื้อความใช้ตัวมีหัว                       |                                              |
| `orvCanvas.book.thaiLatin.loopedText`   | Sarabun in body text.                                                                          | Sarabun ในเนื้อความ                        |                                              |
| `orvCanvas.book.thaiLatin.tracking`     | No tracking on Thai                                                                            | ไม่ปรับระยะตัวอักษรไทย                     |                                              |
| `orvCanvas.book.thaiLatin.trackingText` | No letter-spacing and no capitals rule.                                                        | ไม่ยืดระยะห่างตัวอักษร ไม่มีกฎตัวพิมพ์ใหญ่ |                                              |
| `orvCanvas.book.thaiLatin.weight`       | One weight name across scripts                                                                 | น้ำหนักเดียวกันทั้งไทยและละติน             |                                              |
| `orvCanvas.book.thaiLatin.weightText`   | 500 with 500, 400 with 400.                                                                    | 500 คู่กับ 500, 400 คู่กับ 400             |                                              |
| `orvCanvas.book.thaiLatin.stack`        | A stack, not a guess                                                                           | เรียงฟอนต์ไว้ ไม่ปล่อยให้เดา               |                                              |
| `orvCanvas.book.thaiLatin.stackText`    | Inter, then the Thai face, then the system font.                                               | Inter ตามด้วยฟอนต์ไทย แล้วฟอนต์ของระบบ     |                                              |

A first try set the tracking rule's Thai on two lines and its foot reached .910, past the body
bottom .888; the line above is the one-line form that holds (proof `page-34-th.png`).

**Keys that leave with the v1.5 colour pages:** `wall.palettePage` and `wall.typePage`, unless
another reader holds them (the builder greps both catalogs and the data module).

### 14.9 Differences from the page, each with the rule that requires it

Numbered on from section 8.

| #   | The page                                                                                                                          | The book                                                                                                                                      | Rule                                                                                                                                                                                                                                                                                             |
| --- | --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 25  | 27's fields by flex 60 : 30 : 21 : 14, drawn .428, .230, .170 and .092 wide: violet 2.4 times its share                           | canvas, ink and violet in 60 : 30 : 10 (.497, .248, .083), the stack at .092                                                                  | spec row 17                                                                                                                                                                                                                                                                                      |
| 26  | 27's numerals at 69.1 px, padding 22                                                                                              | `k 1.1` (61.6) and padding 17, so "10" fits its tenth (73 px of 72 at the page's size, 1.3 px over, measured)                                 | follows from 25                                                                                                                                                                                                                                                                                  |
| 27  | 28's palette and history are drawn HTML: no titles, the ink swatch filled `#0B0A10` under the label `#16151D`, history on one row | the Colour chapter's live nodes: each with its title row, the palette's lime note, equal swatches in the `PALETTE` hex, history as three rows | `book-live-1`                                                                                                                                                                                                                                                                                    |
| 28  | 28's ground ink with a glow and a dot grid                                                                                        | the live board's own ground and grid, as page 12                                                                                              | `book-live-1` (section 8 row 2)                                                                                                                                                                                                                                                                  |
| 29  | 28's second wire teal with square ends                                                                                            | three wires in one paint with round ends, each ending on a live `text` port                                                                   | `book-live-1`: the three ports are one kind                                                                                                                                                                                                                                                      |
| 30  | 28's dashed link at x .56                                                                                                         | at x .700, clear of the live history node's title row                                                                                         | `book-live-1` (the live node has a title the drawn one lacks)                                                                                                                                                                                                                                    |
| 31  | 28's reason cards at fixed tops with 19.2 / 1.35 text                                                                             | `heading-sm` 20 / 1.7, the cards stacked .034 apart, each as tall as its text                                                                 | DESIGN.md §4 (type from the scale)                                                                                                                                                                                                                                                               |
| 32  | 29's fifth ratio 14.8                                                                                                             | 14.7, computed                                                                                                                                | spec row 18                                                                                                                                                                                                                                                                                      |
| 33  | 30's and 31's buttons and chips are drawn HTML; the chips outlined                                                                | live `Button`s at their own sizes (30: `md`, 40 px; 31: `lg` at scale 1.25, 60 px) and live `Badge`s, filled with each feedback surface       | `book-live-1`, `book-action-1`                                                                                                                                                                                                                                                                   |
| 34  | 30's six dots and hex as HTML colours                                                                                             | each dot a token of the dark brand scope; the Intent dot the `PALETTE` lime                                                                   | design-system.md (no hex in pages); the intent token is Studio-scoped                                                                                                                                                                                                                            |
| 35  | 31's Rule 4 "Saved" styled as a button                                                                                            | drawn art, no `.ds-button`                                                                                                                    | ORV-309 `intent-once-1` (one intent button on the page)                                                                                                                                                                                                                                          |
| 36  | 33's specimens at 1.28 times their step (71.7 px for "56 / 1.2")                                                                  | each at the step its label names, through the type tokens                                                                                     | `book-text-1` and DESIGN.md §4: a specimen is the size it names                                                                                                                                                                                                                                  |
| 37  | 33's Small specimen at 14 / 1.6                                                                                                   | `body-sm`, 14 / 1.7; the label keeps "14 / 1.6"                                                                                               | the specimen is wrapping running text, and `body-sm` is the scale's 14 px running-text step; the 14 / 1.6 steps `type.control.md` and `type.field.sm` (ORV-52 d-8) set single-line labels and field values, and their token notes send wrapping text to `body-sm` (14.11 item 8, 14.14.5 item 2) |
| 38  | 34's heading in one block at 1.36                                                                                                 | Thai heading at the display leading with its top pad, the tagline its own line at .421                                                        | section 2.2 (Thai `k` lines)                                                                                                                                                                                                                                                                     |
| 39  | text at opacity .7 to .85 on 27, 29, 31, 32 and "Aa" at .3 on 29                                                                  | the ground's text tokens; "Aa" as a share of its fg over the ground                                                                           | section 8 rows 6 and 7; 2.4 for shares                                                                                                                                                                                                                                                           |
| 40  | page 07's glass card at .72 and blur 14, the copies at 19.2                                                                       | the system's glass tokens: .88 in dark, blur 20 (14.10)                                                                                       | design-system.md (no raw blur or share); row 38 (no new token in S2)                                                                                                                                                                                                                             |

### 14.10 The book's glass after ORV-324 round 2 (S6, S7), decided

**Decision:** the whole book follows the system's glass tokens: every blurred render and page 22's
glow tile read `elevation.glass.blur` (20 px since ORV-324 round 2), and page 07's glass card reads
`elevation.glass.opacity` in its dark scope (.88) with that blur. The book keeps no glass values of
its own.

**Why.** (1) Keeping the sheet's .72 and 14 px needs values no token holds any more; S2 may not add a
token (spec row 38) and a page may not carry a raw blur or share (design-system.md). (2) For the
blurred renders the system moved toward the sheet: the sheet blurs its copies by 1.5cqw, 19.2 px,
and the token is now 20 where it was 14. (3) For the card the sign-off found the claim as legible as
before or more; it reads close to its own reduced-transparency state, which DESIGN.md allows a glass
surface to become.

**What it costs, seen.** `glass-07-sheet-vs-book.png`: on the sheet the violet render shows through
the card; in the book today the card is near solid `#1E1D26` with a faint lift of the violet at its
top edge, and the blurred copy behind the mark is softer. The page's composition, its type and the
card's place are unchanged.

**Follow-through.** Section 8 row 9 now reads 20. Page 38 (S3) computes its values from the same
tokens (W11), so it will print 20 px and 88 percent; spec v1.5's row 23 and W11 now read 20 px and
88 percent, the page's 14 px and 72 percent a known difference (open question 14; 14.14.5 item 3). If the owner wants the sheet's translucent card back, that is a
glass token change in its own story, for the Studio and the book together.

### 14.11 Seen on the page (kept as the page has it; for the owner)

1. **27**: the fields are not drawn in 60 : 30 : 10 (difference 25): the violet field is 2.4 times
   its share, likely widened so its words fit.
2. **27**: its contents name is "Palette" (26 and 02), its subject "Palette and proportion" (the
   survey's title); the book's title is the contents' name, as S1 decided (section 9 item 1).
3. **28**: the palette node fills the ink swatch with `#0B0A10` while its label says `#16151D`.
4. **28**: the second wire is teal with square ends, a port kind the page does not explain.
5. **29**: the fifth ratio prints 14.8; it computes to 14.7 (exact 14.7496, row 18).
6. **29**: the "Aa" specimens at 30 percent measure 1.67 to 2.55 : 1 on their fields, under 3 : 1;
   they are decoration, kept.
7. **31**: Rule 4 shows "Saved" in success green on lime with a red cross and no words of its own;
   the cross is the only sign it is the wrong use.
8. **33**: the Small step reads "14 / 1.6"; the design system's 14 px running-text step `body-sm`
   reads 1.7 since ORV-192 row 18 (ORV-52 d-8), and the brand profile renders that. The scale's
   14 / 1.6 steps, `type.control.md` and `type.field.sm`, set single-line control labels and field
   values, not a wrapping specimen (difference 37). The page's label is kept.
9. **33**: the flag says Thai heading marks leave the line box at 56, 32 and 24 px; brand spec §6
   sets 1.2 and §8 says no clipping (open question 2; the book shows the flag).
10. **33**: the specimens are drawn 1.28 times the size their labels name (difference 36).
11. **32**: "IBM Plex Mono carries tokens and code", while the package ships no IBM Plex Mono face
    (section 13.6): the book's own mono lines render in the system's monospace. Kept.
12. **32**: the weights (Inter 400 500, Anuphan 500, Sarabun 400 500) differ from brand spec §8's
    specimen row "400/500/600" (open question 3). Kept.
13. **34**: the pitch writes "Orivilo", where every other line writes "ORIVILO". Kept as data.
14. **34**: the tagline "Give your ideas a world." is set in Anuphan's Latin on the page; the book
    sets it in the display family (Inter for Latin).

### 14.12 Screens to check in visual QA

Every check at the narrowest and widest container the story allows (360 and 1440), Thai and
English, light and dark toolbar mode.

| Story                                              | Pages          | Check                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| -------------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PreviewBookColour` (+ `Thai`, `ThaiEnd`, `At360`) | 26 to 34       | 26's glass behind the list, the list in two columns of four; 27's fields in 60 : 30 : 10, numerals on one line, roles on one line top; 28's two live nodes (zero `img`), three wires ending on the ports, the dashed link clear of the title; 29's six ratios with 14.7, the label on violet; 30's frame dark, one lime button, six dots matching their hex; 31's violet button, lime button, four badges of four colours, the drawn "Saved" pill; 32 as 05; 33's specimens at their steps, Thai marks whole above the 56 line; 34's Thai heading marks whole, every rule on one line |
| `PreviewBookColourDark`                            | 29, 30, 31     | grounds and frame modes as their records with the dark toolbar; no transparent line outside `[data-live-frame]` on 26 to 34                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `PreviewBrandbookFourth`, `PreviewBrandbookEnd`    | 25 to 37       | captions and second lines: v1.6 to 34, earlier edition on 35 to 37; footers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `InThaiBrandbookFifth`, `InThaiBrandbookEnd`       | 26 to 37       | one-line furniture, Thai inside each page                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `BrandbookChapter` (+ `Thai`)                      | the four nodes | counts 37, 12, 9, 3; opened pages 1, 14, 26, 35                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `MissingGlassColour`                               | 26             | no glass `img`; ground, numeral, name and list kept                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

### 14.13 Proofs

In `/private/tmp/claude-501/-Users-tawatchaipetkaew-My-Work-NOXIOUS-ORIVILO/1a700de3-9f5f-41df-9e15-cdbbfd48f205/scratchpad/orv-331-design-s2/shots/`,
made in headed Google Chrome (channel chrome, a temporary profile, window at x 2000), one browser
at a time, closed after each run. The page file was never edited: every change was made in the
browser's copy of the DOM. The scripts `ref.mjs`, `th.mjs`, `contact.mjs` and the measures
`pages-26-34.json`, `th-report.json` and `layout-report.json` are beside the folder.

| Proof                                                               | What it shows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `page-26-en.png` to `page-34-en.png`                                | the 26th to 34th sheets at exactly 1280 x 800, as published; the source of every box in 14.5                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `page-26-th.png` to `page-34-th.png`                                | the same sheets with this record's Thai set into the DOM: headings in Anuphan, body in Sarabun, mono lines falling back to Sarabun, no tracking, the book's type steps where they differ (28's cards at 20 px, 31's statements at 32, 32's lines at 24). Each opened: 140 Thai text nodes, none outside its box or the page, none wrapped past its hand breaks (`th-report.json`, 0 flags); no mark clipped (ใ ไ ปี ต้ ญ ุ ู on 26, 31, 33 and 34 looked at whole). 27 and 29 also carry the book's layout and numbers. The proofs show the sheet's drawn buttons and chips where the book has live ones (14.6) |
| `page-27-en-book.png`, `page-29-en-book.png`, `page-33-en-book.png` | the sheet in English with this design's decisions: 27 in 60 : 30 : 10 with numerals at 61.6 and the shared numeral and role lines (no overflow; at 69.1 "10" ran 1.3 px past its field, which is why `k 1.1`); 29 with 14.7; 33 with each specimen at its own step                                                                                                                                                                                                                                                                                                                                              |
| `S2-layout-contact.png`                                             | the three above beside the published sheet                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `S2-contact.png`                                                    | the nine English references beside the nine Thai proofs                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `page-07-sheet.png`, `glass-07-sheet-vs-book.png`                   | page 07 on the sheet beside today's book (the public Storybook, read only, story `preview-book-brand` paged to 7): card alpha .88 and blur 20 against the sheet's .72 and 14 (14.10)                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `../sb/p12.png`, `../sb/colour-dark.png`                            | today's page 12 in the dialog (the live board's look and the board's attribution at the page's foot) and the Colour chapter in dark (the live `c-pal` and `c-hist` the book reuses on 28)                                                                                                                                                                                                                                                                                                                                                                                                                       |

### 14.14 For the builder

#### 14.14.1 Build order inside S2: three deliverables

1. **The records, the frame and the six drawn pages.** In the data module: drop the v1.5 records
   26, 27 and 28 and the layouts `palette` and `type`; add the nine records 26 to 34 (part
   `colour`, footer v1.6, `second` unset) with their `BookContent` kinds (`section`, `proportion`,
   `why`, `contrast`, `darkset`, `rules`, `panels`, `scale`, `thailatin`) and the data of 14.7;
   renumber the three v1.5 In use records 35, 36, 37 (their `edition`, `second` and art unchanged);
   add the four `ArtToken` names of 14.2 and the glass rows of D-26. Copy of 14.8 in `en.ts` and
   `th.ts`. Components for 26 (the existing `Section`), 27, 29, 32 (the existing `NamePanels`), 33
   and 34; `PaletteFields` and `TypePage` leave. Stories and tests take the counts of 14.14.3: the
   walk and Thai ranges, `PreviewBookPaperEarlierEdition` on `bookOf("checks")`, the unit tests of
   structure, labels, glass and data. Pages 28, 30 and 31 render their drawn parts (titles, cards,
   statements, the hex list, Rule 4) with the frames left empty until deliverable 2; no page shows a
   placeholder word.
2. **The live parts.** F28 with `whyGraph` and the measured wires, F30's mini screen, F31-A, B and C
   (14.6), and their plays in `playBookPages`: zero `img` in every frame, two `.ds-node` on 28, frame
   modes, one intent button on 30 and 31, the resolved colours of 14.6, the wire ends within 1.5 page
   px of their handles, the six dots against their hex.
3. **The part's own stories and the checks of every page.** `PreviewBookColour` (26 to 34),
   `PreviewBookColourThai` (26 to 30), `PreviewBookColourThaiEnd` (31 to 34, proving with
   `expectRangesMeet` that the two Thai ranges cover the part once), `PreviewBookColourAt360`,
   `PreviewBookColourDark` (29 to 31 grounds and frame modes with the dark toolbar, and the
   transparent-line sweep of 13.4 on 26 to 34), `MissingGlassColour`; `inkChecked` adds 33 and 34;
   the ratio, step and dot plays of 14.7; the timing of every book play read again (14.14.4).

#### 14.14.2 Files that change

- `packages/design-system/src/examples/orivilo-canvas.data.ts`
- `packages/design-system/src/examples/orivilo-canvas.tsx`
- `packages/design-system/src/examples/orivilo-canvas.stories.tsx`
- `packages/design-system/src/examples/orivilo-canvas.test.ts`
- `packages/design-system/src/i18n/messages/en.ts`, `th.ts`

Nothing under `src/components/`, `src/tokens/`, `src/recipes/`, `src/profiles/`, `apps/web/` or the
static folder (spec rows 30 and 38). `contrastRatio` is imported from `src/foundations/contrast.ts`,
read only, as the canvas's test already does. The intent span is page-local, as the landing's
`IntentButton`.

#### 14.14.3 Counts the tests and plays hold after S2

| What                    | After S2                                                                                                                                                                                            |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BOOK` pages            | 37, numbered 1 to 37, frame 1280 x 800                                                                                                                                                              |
| Parts                   | `opening` 1 to 2, `brand` 3 to 13, `logo` 14 to 25, `colour` 26 to 34, `use` 35 to 37                                                                                                               |
| First pages             | 1, 3, 14, 26, 35 (PageDown order)                                                                                                                                                                   |
| Sequences               | 6, 3, 2, 6, 8, 37, 2, 3 = 67                                                                                                                                                                        |
| Book nodes              | `bb-cover` 1 / 37, `bb-logo` 14 / 12, `bb-colour` 26 / 9, `bb-use` 35 / 3; opened pages `[1, 14, 26, 35]`                                                                                           |
| Board                   | 31 nodes, 36 edges, 14 result nodes                                                                                                                                                                 |
| Image ids               | 12, unchanged                                                                                                                                                                                       |
| Glass `img`             | 13 on pages 01, 03, 04, 07, 09, 14, 26 (2, 2, 2, 2, 1, 2, 2)                                                                                                                                        |
| Live frames             | 12: 1 (4 `CanvasNode`s); 24: 2 (`light`, `dark`); 28: 1 (`dark`, 2 `CanvasNode`s); 30: 1 (`dark`); 31: 3 (`light`, `dark`, `light`); every one 0 `img`                                              |
| Intent buttons          | 1 on 30, 1 on 31, 0 on the other pages 1 to 34; 35 to 37 as v1.5                                                                                                                                    |
| Footer                  | "ORIVILO v1.6, draft" on 1 to 34; "ORIVILO v1.5" on 35 to 37                                                                                                                                        |
| Caption second line     | `bookSub` on 1 to 34; `bookSubOld` on 35 and 37; `bookSubOldUse` on 36                                                                                                                              |
| Labels of S2            | 29 `book.contrast.computed`; 33 `book.scale.underReview` and `book.scale.flag`; found on their pages in both locales                                                                                |
| Page 27                 | widths in ratio 60 : 30 : 10 within 0.5 px                                                                                                                                                          |
| Page 29                 | ratios 7.3, 16.4, 6.6, 6.1, 14.7, 7.0, computed; each field's ground and ratio ink equal the pair's hex                                                                                             |
| Page 30                 | six dots equal `#16151D`, `#1E1D26`, `#F2F1EC`, `#A9A7B3`, `#B07FEE`, `#D9F66F`                                                                                                                     |
| Page 31                 | primary `--ds-action-primary` the `orivilo` light value `#7A22C7`; four badge fg values distinct                                                                                                    |
| Page 33                 | specimen sizes 56, 32, 24, 20, 16, 14; leadings 1.2, 1.25, 1.3, 1.7, 1.7 for rows 1 to 5; row 6 at 1.7, `body-sm` (difference 37)                                                                   |
| `BOOK_WALK`             | 1 to 8, 9 to 16, 17 to 24, 25 to 31, 32 to 37                                                                                                                                                       |
| `THAI_BOOK_RANGES`      | 1 to 6, 7 to 13, 14 to 20, 21 to 25, 26 to 31, 32 to 37                                                                                                                                             |
| `BOOK_SEQUENCE_WINDOWS` | 1 to 13, 14 to 25, 26 to 37                                                                                                                                                                         |
| Stories, new            | `PreviewBrandbookFourth`, `InThaiBrandbookFifth`, `PreviewBookColour`, `PreviewBookColourThai`, `PreviewBookColourThaiEnd`, `PreviewBookColourAt360`, `PreviewBookColourDark`, `MissingGlassColour` |

#### 14.14.4 Time

Every book play stays under 5.5 s on this Mac (CI runs about four times slower and stops a test at
60 s). The S1 profile (`ORV-323-s1-9-ci-plays`): a page change costs about 135 ms, `fontsReady`
about 58 ms a page, one ink read about 500 ms, a story's fixed cost about 1.2 s. The ranges above
are cut to that: no walk of more than 9 pages, no Thai range of more than 7, the part's Thai read
in two stories because 33 and 34 add two ink reads. `DefaultSequencesBookEnd` grows from 6 to 12
pages with an honesty scan each; read its time, and split it at 35 (`firstPageOf("use")`) if it
passes 5.5 s. Report each new or changed play's time from one whole-file verbose run.

#### 14.14.5 Open for the main session

1. **Row 19's "31's light".** This record gives page 31 three frames by the ground they sit on: A
   and C light, B dark on the ink quarter (open question 11's default). Row 19's checks of the
   primary action and the four feedback parts read frames A and C, which are light. If the row must
   read literally, B takes `light` and fills its box with `surface.canvas(dark)` in a nested dark
   scope; the look is the same. Settled: three frames light, dark, light (ORV-331 comment 11002).
2. **Page 33's Small step.** The page labels it 14 / 1.6; the scale's 14 px running-text step
   `body-sm` is 1.7. The 14 / 1.6 steps `type.control.md` and `type.field.sm` set single-line
   labels and field values, and the specimen is a wrapping sentence, so the book keeps the label and
   draws `body-sm` (difference 37), and the play asserts 1.7 as the known difference. Which leading
   the brand's Small has is the owner's call (spec open question 16); the brand spec is not edited
   here. Settled: the label kept and the token drawn (ORV-331 comment 11002).
3. **The glass values of S3.** After 14.10, page 38 computes 20 px and 88 percent from the tokens;
   spec v1.5's row 23 and W11 now read 20 px and 88 percent. The owner may still ask for the sheet's
   translucency back through a token story. Settled: the book's glass follows the system tokens,
   spec revised in v1.5 (ORV-331 comment 11002).
4. **The board's attribution on 12 and 28.** The present board shows the React Flow attribution at
   the frame's foot (`sb/p12.png`: "React Flow" under page 12's number). It is the library's notice
   and S1 kept it; page 28 will show it the same way. Hiding it is a licence question, not a look.
   Settled: the attribution line stays (ORV-331 comment 11002).
5. **Badges as colour specimens.** Page 31 shows "Success", "Warning", "Danger" and "Info" as live
   `Badge`s naming the four roles; nothing succeeded. The `Badge` comment asks for backing data; this
   record reads the rule as met by the words being the roles' names under "Feedback has its own four
   colours." Confirm, or the four become drawn colour swatches with the same words. Settled: the
   four `Badge`s are colour specimens naming their roles (ORV-331 comment 11002).
6. **The mono face (13.6).** S2 adds no play that reads a gap on a mono label, so it needs no mono
   face; a face for the Latin range is a design-system change outside S2 (row 38). Settled in this
   record: no mono face in S2, the book's mono lines stay in the system's monospace.
7. **The live nodes of 28.** They bring their titles and the palette's lime note, which the drawn
   page lacks (difference 27). This is row 17 and `book-live-1` as written; say if the owner wants
   the drawn look instead, which the spec would have to allow. Settled: the live nodes keep their
   titles and the lime note (ORV-331 comment 11002).

## 15. Slice S3: In use, pages 35 to 51, and the final book

Task `ORV-332-design-s3` (slice card ORV-332), on `feature/ORV-332-brand-book-s3` at `5d0fd14`,
which holds S1 (PR 268) and S2 (PR 273). This part designs slice S3 of spec v1.6: pages 35 to 51
of the published sheet in English and Thai, the four AI scenes, the live parts of 36 and 38 to 42,
and the final book of 51 pages. The published page is the visual design; nothing below changes a
sheet's composition except where 15.11 names the rule that forces it. Sections 2, 6, 10.1 and 14.2
hold where they are not restated.

Changelog of earlier text changed by this part:

- D-33 (14.5): each step row's name reads `label-md`, where it read `body-xs` (sign-off suggestion
  S2-5, settled in 15.10 row R-S2-5).
- D-02 (task `ORV-332-s3-design-fix`, sign-off finding S3-1): the titles' list starts at y .2475,
  where it read .265, and the numeral's bottom edge sits at y .925, where it read .914, in all four
  columns; every name ends at least 10 page px above its column's numeral (15.16, row R-S3-1).

### 15.1 The final book, top down

How counted: the S2 records on this branch (`BOOK`: 37 records, 34 v1.6 pages and the v1.5 pages
35, 36, 37), the spec's slice table (S3 row: "51 pages; total 81; 16 image ids"), W1, W3 and W6.
S3 drops the three v1.5 In use records and adds the seventeen v1.6 records 35 to 51: 37 - 3 + 17 = 51.

<!-- prettier-ignore -->
| Part | Pages | Count | First page | Node `open` (page / count) |
| --- | --- | --- | --- | --- |
| Opening | 01 to 02 | 2 | 01 | `bb-cover` 1 / 51 |
| 01 Brand | 03 to 13 | 11 | 03 | (from the cover) |
| 02 Logo | 14 to 25 | 12 | 14 | `bb-logo` 14 / 12 |
| 03 Colour and type | 26 to 34 | 9 | 26 | `bb-colour` 26 / 9 |
| 04 In use | 35 to 51 | 17 | 35 | `bb-use` 35 / 17 |
| All | 01 to 51 | 51 | | 4 nodes |

- **Footers:** 51, every one "ORIVILO v1.6, draft" with the record's `n`. No v1.5 page remains, so
  `edition`, `preview.bookSubOld` and `preview.bookSubOldUse` have no reader and leave, with the
  layouts `opener`, `applications` and `checks` and their components (`Opener`, `FieldArt`,
  `FieldScreen`, `Applications`, `Checks`), unless a grep finds another reader.
- **Caption second line:** `preview.bookSub` on 50 pages; `preview.bookSubUse` on 36 (open
  question 6, the spec's default kept word for word: "ORIVILO brand guidelines v1.6, draft.
  Mockups: real screens and the logo on AI pictures." / "แนวทางแบรนด์ ORIVILO v1.6 ฉบับร่าง
  ม็อกอัป: หน้าจอและโลโก้จริงบนภาพที่สร้างด้วย AI", **Label**).
- **Sequences:** 6, 3, 2, 6, 8, 51, 2, 3 = 81 (W3; the other seven hold 30, W5). Board: 31 nodes,
  36 edges, 14 result nodes, unchanged. Opened pages of the book nodes `[1, 14, 26, 35]`; PageDown
  order 1, 3, 14, 26, 35.
- **Image ids:** 16 (W6): the seven kept, the five glass renders, and the four new scenes
  `scene-two-phones`, `scene-poster`, `scene-panel`, `scene-badge` (15.2).
- **Openers:** 03, 14, 26 and 35 are `section` pages; 35 takes `glass-side` (D-35) and lists 36 to
  51 in two columns of eight.

**Images per page after S3** (every `img` of the open page; glass ids in brackets):

<!-- prettier-ignore -->
| Page | `img` | Glass `img` | Which |
| --- | --- | --- | --- |
| 01, 03, 04, 07, 14, 26 | 2 each | 2 each | as S1 and S2 |
| 09 | 1 | 1 | as S1 |
| 35 | 2 | 2 | `glass-side` blurred and sharp |
| 36 | 10 | 4 | five scene tiles (`scene-panel`, `scene-poster`, `scene-two-phones`, `scene-badge`, `scene-sign`), the sign's lockup SVG, the glass tile's `glass-front`, and `glass-front` in the art of the panel, poster and badge tiles |
| 37 | 2 | 2 | `glass-hero` blurred, `glass-close` |
| 41 | 1 | 0 | `scene-two-phones` |
| 42 | 1 | 0 | the landing's band photograph `direction-making`, inside the frame (row 24) |
| 43, 44, 48 | 2 each | 1 each | the scene, and `glass-front` in its art (15.15.5 item 4) |
| 45 | 1 | 0 | `brand-hero` |
| 46 | 4 | 0 | `scene-card`, `scene-sign` and their two ORV-308 lockup SVGs |
| 47 | 2 | 2 | `glass-front`, `glass-side` on the cards |
| every other page | 0 | 0 | |

Glass `img` in the book: 13 (S2) + 2 + 4 + 2 + 1 + 1 + 2 + 1 = 26 on 14 pages. Without the art's
glass (15.15.5 item 4 answered no) it is 20 on 10 pages.

**Live frames after S3** (`[data-live-frame]`, each `inert`, `aria-hidden`, `orivilo`, zero `img`
but 42's band): S2's eight (12: 1; 24: 2, light and dark; 28: 1 dark; 30: 1 dark; 31: 3, light,
dark, light) and nine new: 36: 1 (dark, the board screen in the phone tile); 38: 1 (dark); 39: 3
(light, dark, dark); 40: 1 (dark); 41: 2 (dark, light); 42: 1 (dark). Total 17.

**Intent buttons:** one each on 30, 31, 36 (the phone tile's board screen), 41 (the board screen)
and 42 (the landing), each inside an `inert` subtree; none on any other page.

**Ranges the plays walk** (each proved by `expectRangesMeet` to cover 1 to 51 once; no walk of
more than 7 pages in the In use part, 14.14.4):

<!-- prettier-ignore -->
| Constant | After S3 | Stories |
| --- | --- | --- |
| `BOOK_WALK` | 1 to 8, 9 to 16, 17 to 24, 25 to 31, 32 to 38, 39 to 45, 46 to 51 | `PreviewBrandbook`, `Second`, `Third`, `Fourth`, `PreviewBrandbookFifth` (new), `PreviewBrandbookSixth` (new), `PreviewBrandbookEnd` |
| `THAI_BOOK_RANGES` | 1 to 6, 7 to 13, 14 to 20, 21 to 25, 26 to 31, 32 to 37, 38 to 44, 45 to 51 | `InThaiBrandbook` to `Fifth` as S2, `InThaiBrandbookSixth` (new, args), `InThaiBrandbookSeventh` (new, args), `InThaiBrandbookEnd` (args) |
| `BOOK_SEQUENCE_WINDOWS` | 1 to 13, 14 to 25, 26 to 34, 35 to 42, 43 to 51 | `DefaultSequencesBook`, `Second`, `DefaultSequencesBookThird` (new), `DefaultSequencesBookFourth` (new, opens `bb-use`), `DefaultSequencesBookEnd` (opens the dialog at 43 by its `preview` arg) |

The windows are read from the records: `[firstPageOf("colour"), firstPageOf("use") - 1]`,
`[firstPageOf("use"), bookOf("poster") - 1]`, `[bookOf("poster"), BOOK_LAST]`.

**Stories, plays and tests that read pages 35 to 37 today and must change or leave** (found by
reading `orivilo-canvas.stories.tsx` and `orivilo-canvas.test.ts` for every reader of `USE_OPENER`,
`APPLICATIONS`, `bookOf`, `firstPageOf("use")` and the earlier-edition keys):

<!-- prettier-ignore -->
| Story, constant or test | Today | After S3 |
| --- | --- | --- |
| `USE_OPENER`, `APPLICATIONS`, `expectPartThree` | the v1.5 opener 35 (field art) and Applications 36 (six placements) | `USE_OPENER` = `bookOf("section", "use")` (35, the v1.6 opener); `APPLICATIONS` and `expectPartThree` leave; the In use checks of 15.15.1 item 3 replace them |
| `PreviewBrandbookEnd`, `BOOK_WALK` | 32 to 37 | three ranges, above |
| `InThaiBrandbookEnd`, `THAI_BOOK_RANGES` | 32 to 37 | three ranges, above; the ink sample `USE_OPENER` stays in 32 to 37 |
| `DefaultSequencesBookEnd` | window 26 to 37 | three windows, above |
| `PreviewBookPaperEarlierEdition` | the earlier edition's paper on `bookOf("checks")` (37) | leaves: no earlier-edition page remains |
| `PreviewBrandbookAt360` | `firstPageOf("use")`, three pages | replaced by `PreviewBookInUseAt360` (35 to 42) and `PreviewBookInUseAt360End` (43 to 51) |
| `PreviewPhoneBoardBrandbook` (+ `Thai`) | `APPLICATIONS`, "36 / 37", the phone piece's grid variant | opens `bookOf("phone")` (41), "41 / 51"; reads the two screens of 15.2.4 (the board screen's 390 design, its intent button, no `img` on a screen) |
| `MissingPhonePicture` | 36 with `scene-phone` missing | 41 with `scene-two-phones` missing: violet flood and the missing label, no screen, no intent button, no AI label |
| `BrandbookChapter` (+ `Thai`) | counts 37, 12, 9, 3 | 51, 12, 9, 17 from the records |
| `DefaultTabRoute` | PageDown 3, 14, 26, 35; "26 / 37" | no edit; reads "26 / 51" from the records |
| `inkChecked` | 1, 4, 7, 9, 13, 15, 22, 33, 34 | add 37 (the `k 1.23` Thai heading) and 44 (the Thai panel headline) |
| test "the earlier-edition second lines" (`orivilo-canvas.test.ts` 853 to 865, 3942) | 35, 36, 37 | every page `preview.bookSub` but 36, `preview.bookSubUse` |
| `MissingImages`, `DARK_GROUNDS`, `PreviewBookDark` (+ `End`) | the In use board; 1, 13, 25 | unchanged |
| new | | `PreviewBookInUse`, `PreviewBookInUseEnd`, `PreviewBookInUseThai`, `PreviewBookInUseThaiSecond`, `PreviewBookInUseThaiEnd`, `PreviewBookInUseAt360`, `PreviewBookInUseAt360End`, `PreviewBookInUseDark`, `MissingScenes`, `MissingScenesBadge` (15.15.3) |

### 15.2 The scenes (`book-scenes-1`, `book-images-1`)

#### 15.2.1 What exists, settled first

All four blank scenes exist; no new render is needed. Each source is a picture of the object with
its face blank, made from the prompt beside it, before the art was laid on by script (the scripts'
own words: "The image model drew no logo, no words and no artwork"). The page's composites
(`book-assets/phones.jpg`, `poster.jpg`, `billboard.jpg`, `badge.jpg`, 3072 x 2048 each, the
survey's sizes) are screenshots of those scripts at device scale 2 with the art baked in; they do
not enter. I opened each blank: no text, no mark, no artwork on any of them.

<!-- prettier-ignore -->
| Id (page) | Blank source (main checkout, `.claude/generated-images/2026-11-30-orv-323-brand-book/`) | Prompt record | Baked composite (not used) | Script that baked it |
| --- | --- | --- | --- | --- |
| `scene-two-phones` (41) | `scenes/phones/v1.png`, 1536 x 1024, two phones, screens off (black) | `scenes/phones/v1.prompt.md` | `book-assets/phones.jpg` | `book-phones.mjs` |
| `scene-poster` (43) | `scenes/poster/v1.png`, 1536 x 1024, a flat violet poster face | `scenes/poster/v1.prompt.md` | `book-assets/poster.jpg` | `book-scenes.mjs poster` |
| `scene-panel` (44) | `scenes/billboard/v1.png`, 1536 x 1024, a flat violet panel face | `scenes/billboard/v1.prompt.md` | `book-assets/billboard.jpg` | `book-scenes.mjs billboard` |
| `scene-badge` (48) | `scenes/badge/v1.png`, 1536 x 1024, a flat violet badge face | `scenes/badge/v1.prompt.md` | `book-assets/badge.jpg` | `book-scenes.mjs badge` |

Each prompt's "Nothing else in the scene:" line bans text and brand marks ("no text anywhere, no
brand marks"), as `book-images-1` requires. The tool and the date are not recorded beside them
(open question 7; 15.15.5 item 1).

**Re-encoded within `book-images-1`.** The blanks are 1536 x 1024, under the 1600 limit, so they
keep their size (W7's 1600 x 1067 came from the page's 3072 x 2048 composites, not from the
blanks). Re-encoded as WebP at quality 0.90 by Chrome's encoder (scratch script `scenes.mjs`), each
is far under 400 KB:

<!-- prettier-ignore -->
| Id | Size | WebP bytes (scratch copy) | `alt` English | `alt` Thai |
| --- | --- | --- | --- | --- |
| `scene-two-phones` | 1536 x 1024 | 18,412 (18.0 KB) | Two blank phones standing upright on a violet backdrop, their screens off | โทรศัพท์เปล่าสองเครื่องตั้งตรงบนพื้นหลังสีม่วง หน้าจอดับ |
| `scene-poster` | 1536 x 1024 | 297,102 (290.1 KB) | A blank violet poster case on a dark ribbed concrete wall at night, under a lamp | กรอบโปสเตอร์สีม่วงเปล่าบนผนังคอนกรีตลอนสีเข้มยามค่ำ ใต้โคมไฟ |
| `scene-panel` | 1536 x 1024 | 148,900 (145.4 KB) | A blank violet backlit panel on a dark tiled wall in a station | ป้ายไฟสีม่วงเปล่าบนผนังกระเบื้องสีเข้มในสถานี |
| `scene-badge` | 1536 x 1024 | 29,062 (28.4 KB) | A blank violet staff badge on a black lanyard against a dark wall | บัตรพนักงานสีม่วงเปล่าห้อยสายคล้องสีดำ บนผนังสีเข้ม |

The builder re-encodes from the same sources with any WebP encoder at quality 0.90 (or reruns
`scenes.mjs` against the static folder) and keeps each file under 400 KB; the prompt file beside
each WebP is a byte copy of its `v1.prompt.md`.

#### 15.2.2 The measured quads

Measured on the re-encoded scratch WebP, not on the PNG (scratch `scenes.mjs`, `edges.mjs`). The
face is the reach of any violet tint (blue minus green over 30), so the art also covers the soft
edge where the face meets its frame; each side was read on 21 lines across its middle 70 percent
(and 3 lines for the tint reach). Every face is an upright rectangle: each side's measures spread
by at most 1 image px.

<!-- prettier-ignore -->
| Id | Quad, percent of the image (top start, top end, bottom end, bottom start) | Image px (x0 y0 x1 y1) | Art box, px | Spread of each side |
| --- | --- | --- | --- | --- |
| `scene-poster` | [35.87, 16.21], [64.13, 16.21], [64.13, 77.15], [35.87, 77.15] | 551 166 985 790 | 434 x 624 | 0 to 1 px |
| `scene-panel` | [19.92, 30.47], [80.08, 30.47], [80.08, 68.07], [19.92, 68.07] | 306 312 1230 697 | 924 x 385 | 0 px |
| `scene-badge` | [37.24, 28.03], [62.76, 28.03], [62.76, 86.23], [37.24, 86.23] | 572 287 964 883 | 392 x 596 | 0 to 1 px |

The badge's face has round corners of 25 px and a hole where the clip and its slot sit (face px
from its top start): the clip plate x 170 to 222, y 0 to 28; the slot x 155 to 237, y 28 to 49,
corners 10. The art is clipped by `clip-path: path(evenodd, ...)`, the rounded rectangle less the
hole: `M 25 0 H 367 A 25 25 0 0 1 392 25 V 571 A 25 25 0 0 1 367 596 H 25 A 25 25 0 0 1 0 571 V 25
A 25 25 0 0 1 25 0 Z M 170 0 V 28 H 165 Q 155 28 155 38 V 39 Q 155 49 165 49 H 227 Q 237 49 237 39
V 38 Q 237 28 227 28 H 222 V 0 Z` (data in the record, no `url()`).

**How the art is laid (plain scale and translate).** The art is drawn at its art box in image px,
then placed with `transform: translate(dx + x0 * s, dy + y0 * s) scale(s)`, `s` and `(dx, dy)` the
cover crop of the picture in its tile (`coverCrop`), no `matrix3d`, no perspective. On the
full-bleed pages 43, 44 and 48 the picture covers 1280 x 800: s = 0.8333, dx = 0, dy = -26.67.

**Proof that the art sits on the face within 1 px.** (1) Each side spreads by at most 1 image px,
which is 0.83 page px at s 0.8333 (and less in every tile of 36, s at most 0.5938). (2) The quad's
percent rounded to two places moves a corner by at most 0.031 page px (0.023 on the badge). (3) The
art boxes drawn this way land at page px [459.2 111.7 361.7 520.0] (poster), [255.0 233.3 770.0
320.8] (panel), [476.7 212.5 326.7 496.7] (badge), and the proofs `page-43-en-book.png`,
`page-44-en-book.png`, `page-48-en-book.png` and their Thai twins show them on the faces: no violet
face shows at a side. What still shows violet is the photograph's own light: a 2 px glint on the
poster case's inner lip and a hairline under the badge's slot, both outside the face, both on the
published sheet too (15.12). Unit test: each quad is an upright rectangle (top start x = bottom
start x, top y equal, and so on, within 0.01 percent), and the art box from the quad at the page's
scale equals the table above within 1 px.

The four quads drawn on the re-encoded files: `scene-two-phones-quad.png`, `scene-poster-quad.png`,
`scene-panel-quad.png`, `scene-badge-quad.png` (15.14).

#### 15.2.3 The artwork laid on the poster, the panel and the badge

Drawn live (page-local `SceneArt`), from the page's own scripts' layout (`book-scenes.mjs`, its
`ART`), with the book's type steps and tokens. Units are px of the art box (= image px); every
part is `aria-hidden` art. The mark and lockups are `Logo` (dark scope, tone full); the glass is
the `glass-front` record drawn as an `img` (15.15.5 item 4).

**Ground of all three:** flood `surface.board(dark)`, glow `brand.signature(light)` at .48 at 0,
.18 at the middle stop, 0 at 100 percent (the page's `#3A1466`, `#1B1030`, `#0B0A10`), the ellipse
as given per art; the ground runs 2 px past the art box on every side so no face edge shows.

<!-- prettier-ignore -->
| Art | Ellipse of the glow | Part | Box or start (art px) | Style, ink |
| --- | --- | --- | --- | --- |
| Poster, 434 x 624 | 90 % x 60 % at 50 % 44 %, middle stop 46 % | `Logo kind="horizontal"` | [38 34], height 35 | dark, full |
| | | `glass-front` | [50 98 334 334] | render |
| | | `TAGLINE` (data) "Give your ideas / a world.", the break the page sets | [38 416] | `k 0.81` (45.4), leading 1.05, `text.primary(dark)`, accent "a world." `brand.signature(dark)` |
| | | the Thai line (data) "ให้ไอเดียมีตัวตน และไปต่อได้จริง" | [38 519] | `heading-sm`, display family, `text.primary(dark)` |
| | | `ADDRESS` (data) | start 38, bottom 32 | `code-md`, `text.secondary(dark)` |
| Panel, 924 x 385 | 60 % x 120 % at 78 % 50 %, middle stop 50 % | `glass-front` | [508 -18 415 415], clipped by the box | render |
| | | `Logo kind="horizontal"` | [41 42], height 31 | dark, full |
| | | a column at [41 112], w 440, gap 20: `book.panel.headline` | | `k 0.91` (51), leading 1.05 (Thai: display leading), `text.primary(dark)`, accent `book.panel.accent` `brand.signature(dark)` |
| | | then `book.panel.line` | w 388 | `body-md`, `text.primary(dark)` |
| | | `ADDRESS` (data) | start 41, bottom 33 | `code-md`, `text.secondary(dark)` |
| Badge, 392 x 596, clipped (15.2.2) | 90 % x 55 % at 50 % 50 %, middle stop 50 % | `Logo kind="horizontal"` | [36 75], height 37 | dark, full |
| | | `glass-front` | [52 149 289 289] | render |
| | | `book.badge.team` "Team" | [36 433] | `k 0.87` (48.7), leading 1.05 (Thai: display leading), `text.primary(dark)` |
| | | `use.studioName` "Studio" | [36 495] (Thai 499) | `code-md`, `text.secondary(dark)` |
| | | `ADDRESS` (data) | start 36, bottom 32 | `code-md`, `text.primary(dark)` |

The poster stays bilingual in both locales (its two lines are the brand's own data, as page 34's
samples). The panel's and the badge's words follow the locale (15.9). Page 48 shows no person's
name: the badge says "Team" and "Studio", never a name. The panel's accent needs the accent string
from the catalog: `ArtText.accent` gains the form `{ copy: CopyKey; ink: Paint }` beside `{ match:
string; ink }` (a data-module type, no component change).

#### 15.2.4 The two phones (`scene-two-phones`, pages 41 and 36)

The picture is a straight-on view, so each screen is a box under one scale and one translate, as
`phoneView` does for `scene-phone`. The record gains `devices: readonly [Device, Device]` beside
`device` (data-module type). Measured on the re-encoded file (`scenes.mjs`, `quads.mjs`), image
px: each phone's black front (screen and bezel, both black: fronts [350 174 675 850] and [862 174
1188 850]); the display is the front inset by the page's own script's ratios (1.2 percent of the
width at the sides, 0.6 percent of the height at top and bottom, corner 12.5 percent of the width,
`book-phones.mjs`); the body is the frame round it.

<!-- prettier-ignore -->
| Device | `body` | `screen` | `radius` | `island` (drawn, 15.11 difference 46) | On page 41 (page px) | Scale `k` (page px per design px) |
| --- | --- | --- | --- | --- | --- | --- |
| left (the board) | x 340 y 168 w 345 h 684 | x 353.9 y 178.1 w 317.2 h 667.9 | 40.6 | x 477.0 y 187.9 w 71.1 h 18.1 | screen [294.9 121.7 264.3 556.6], corner 33.9; frac [.2304 .1521 .2065 .6957] | 0.6778, design 390 x 821 |
| right (the home screen) | x 852 y 168 w 346 h 684 | x 865.9 y 178.1 w 318.2 h 667.9 | 40.8 | x 989.3 y 187.9 w 71.3 h 18.2 | screen [721.6 121.7 265.1 556.6], corner 34.0; frac [.5637 .1521 .2071 .6957] | 0.6799, design 390 x 819 |

The island is not in the photograph (the screens are off, all black), so it is drawn where
`scene-phone`'s island sits on its 390 screen (x 151.3, y 12.1, w 87.4, h 22.3 design px), as
`PhoneScene` draws its pill above the live screen. Unit test of the boxes: each screen lies inside
its body, both screens share one top and one height, and each screen's page box equals the table
within 1 px.

#### 15.2.5 Page 36's tiles (crops of the records with their art)

Each tile is a crop of its record by one scale and one translate; each scene tile carries its live
art at the tile's scale, so the tiles are the pages, small. Tile boxes measured on the sheet.

<!-- prettier-ignore -->
| Tile | Box `[x y w h]` (page px) | Picture | Crop: s, dx, dy (tile px) | Laid on |
| --- | --- | --- | --- | --- |
| T1 | [.040 .128 .376 .370] (481.3 x 296.0) | `scene-panel` | cover: 0.3133, 0, -12.4 | the panel art |
| T2 | [.428 .128 .221 .760] (282.9 x 608.0) | `scene-poster` | cover: 0.5938, -314.6, 0 | the poster art |
| T3 | [.661 .128 .299 .370] | none: ground `tile-glow` (15.3), `glass-front` at [.709 .143 .203 .325] | | |
| T4 | [.040 .518 .143 .370] | none: ground `violet` glows; the app tile (15.7) 110 px, centred | | |
| T5 | [.195 .518 .221 .370] (282.9 x 296.0) | `scene-two-phones` | the left phone's body centred, its height .94 of the tile: 0.4068, -67.0, -59.5 (the page scales its cover crop by 1.42 to the same view) | the board screen only (the right phone is outside the tile): one live frame, one intent button |
| T6 | [.661 .518 .143 .370] (183.0 x 296.0) | `scene-badge` | cover: 0.2891, -130.5, 0 | the badge art |
| T7 | [.817 .518 .143 .370] | `scene-sign` | the `sign` piece drawn by `Scene` at 183 x 296 (its ORV-308 lockup and quad as they are) | the lockup |

Every tile: radius `shape.media` (16; the page's 20.5), `overflow: hidden`, its missing state the
ground of its record (`surface.board(dark)`; T7 `surface.canvas(dark)`) with `MissingLabel`. No
words on the page; the caption's second line carries the label (15.1).

#### 15.2.6 Pages 45 and 46, with the image ids that exist

- **45:** `brand-hero` (1086 x 1448) through `Photo`, cover crop in [.040 .128 .187 .624], focus
  [50, 34] as the In use board's hero piece, radius `shape.media`; and the share card, the In use
  board's `share` piece (`SharePiece`, drawn from `GEOMETRY`, no `img`).
- **46:** `scene-card` and `scene-sign` through `Scene` with their ORV-308 lockups, unchanged, each
  filling a half of the page (640 x 800), square at the page's edges and at the seam (15.6, D-46).

### 15.3 Measures, type, paints and grounds S3 reuses and adds

Sections 2.1 (frame, furniture), 2.2 (type), 2.3 with 13.1 and 14.2 (paints) and 2.6 (shared
parts) hold. Grounds reused: `open` (35, 37; the sheet's `.opg o3` and `.opg kv` are 2.4's `open`
glow), `ink` (38, 39, 40, 42, 49, 50: the glow top end as on 06), `violet` (41), `paper` (36, 45,
51), `panels` (46). Under a full-bleed scene (43, 44, 48) the ground is `surface.board(dark)` with no
glow: it is the missing state only.

New grounds and glows (shares as data, as 2.4):

<!-- prettier-ignore -->
| Name | Where | Flood | Glow: colour, share, ellipse at, fade |
| --- | --- | --- | --- |
| `stationery` | page 47 | `surface.board(dark)` | `brand.signature(light)` .22, 50 % x 60 % at 50 % 46 %, transparent at 70 % (the page's `#1F1238` to `#08070B`) |
| `tile-glow` | 36 T3, 39 D | `surface.board(dark)` | `brand.signature(light)` .60, .15 at 56 %, 70 % x 80 % at 50 % 46 % |
| `lilac` | 39 C | `brand.signature(dark)` | `text.primary(dark)` .55, transparent at 46 %, 90 % x 100 % at 70 % 20 % (the page's `#E3CFFF`) |
| `art` | the scene art, 47's dark cards | `surface.board(dark)` (cards: `surface.canvas(dark)`) | `brand.signature(light)` .48, .18 at the middle stop, the ellipse per art (15.2.3; 47's front card 80 % x 100 % at 80 % 30 %, .45, transparent at 60 %; notebook 80 % x 70 % at 50 % 44 %, .45, transparent at 70 %) |
| violet tiles | 36 T4, 39 B, 47's envelope | `brand.signature(light)` | 2.4's `violet` glows, in the tile's own box |

New paints, each a token of the brand profile: the open loops of 51 `#C9C8C2` to
`action.primary.disabled(light)` (#C6C5CC, as S1's `DISABLED_RING`); the caption hairlines over a
scene (`rgba(255,255,255,.5)`) to `text.secondary(dark)`; the stacked cards under 39's
notification `#B9B8B2` and `#7C7A87` to `border.control-hover(light)` and `text.disabled(light)`;
47's letterhead and card back `#F7F6F2` to `surface.canvas(light)`; 50's arcs `#F4F4F0`, `#B07FEE`,
`#7A22C7` to `text.primary(dark)`, `brand.signature(dark)`, `brand.signature(light)`, their labels
`#16151D` and `#fff` to `text.primary(light)` and `text.on-action(light)`. No new `ArtToken`. Radii:
the page's 20.5 (tiles) and 15.4 (frames) to `shape.media` (16), 23 (39's notification) to
`shape.container` (24), 12.8 (49's tiles) to `shape.tile` (12), 6.4 (47's notebook) to
`shape.check` (4). Shadows under 47's pieces and 39's app tile: `shadow-overlay`, as
`FieldScreen` has it.

Type of S3 (2.2): eyebrows 12.2 mono to `code-md`; captions and labels 12.2 to 13.4 to `body-xs`;
caption titles 13.4 at 500 to `label-sm`; scene captions' titles 23.0 to `heading-md`; notes 14.1
to 14.7 to `body-sm`; table values 13.1 mono to `code-md`; leads 15.4 to 16 to `body-md`; page
titles 30.7 to 34.6 to `display-md`; 37's heading 69.1 to `k 1.23`; 51's title 47.4 to `k 0.85`;
51's numerals 41.0 to `k 0.73`; 51's check names 17.9 to `heading-sm`; 50's arc labels 14.5 to
`label-md`. No letter-spacing, no text-transform.

### 15.4 Layout kinds of S3

`BookLayout` after S3: S2's list less `opener`, `applications` and `checks`, plus:

<!-- prettier-ignore -->
| Kind | Status | Page | Component (page-local) |
| --- | --- | --- | --- |
| `section` | reused (D-03) | 35 | `Section`, unchanged |
| `glance` | new | 36 | `Glance`: seven tiles of 15.2.5 |
| `keyvisual` | new | 37 | `KeyVisual`: eyebrow, heading, lead, two notes, over glass |
| `glass` | new | 38 | `GlassPage`: a spec table of computed values beside a live frame |
| `moments` | new | 39 | `Moments`: four tiles, three of them live frames |
| `screen` | new | 40, 42 | `ScreenPage`: one live frame and a caption at the foot (40: the window piece; 42: the landing) |
| `phones` | new | 41 | `TwoPhones`: the scene, two live screens, two captions and the note |
| `scene` | new | 43, 44, 48 | `ScenePage`: the scene full bleed, its art on the quad, the caption block |
| `pair` | new | 45 | `PhotoShare`: the photograph and the share card, each with its caption |
| `print` | new | 46 | `Print`: two `Scene` halves with their captions |
| `stationery` | new | 47 | `Stationery`: five drawn pieces |
| `icons` | new | 49 | `IconsPage`: a 4 x 4 glyph grid and a spec table |
| `motion` | new | 50 | `Motion`: a list and the three arcs |
| `checks` | changed | 51 | `OpenChecks`: four open loops and "Tested so far" (the v1.5 `Checks` leaves) |

In short: `scene` is one picture filling the page, its art on the measured face, and one caption
block on the start edge whose top hairline sits where the page sets it (43 and 44 at .704, 48 at
.416), each caption block on the start edge x .040. `screen` is one frame and one caption under it
on the start edge. `phones` puts one caption block at each side, each at the page's top .704,
siblings of one height (both titles two lines in both locales).

### 15.5 The rows at a glance, pages 35 to 51

<!-- prettier-ignore -->
| Page | Caption (title) | Layout | Ground | Glass | Live | Labels on the page (besides the footer) |
| --- | --- | --- | --- | --- | --- | --- |
| 35 | 04 In use | `section` | `open` | side, blurred and sharp | | |
| 36 | At a glance | `glance` | `paper` | front (tile), front in three tiles' art | 1 frame (T5) | none; the caption's second line `preview.bookSubUse` |
| 37 | Key visual | `keyvisual` | `open` | hero blurred, close | | "Key visual, a proposal"; "Real geometry" / "Rendered from the mark's own measures. No image model drew it." |
| 38 | Glass | `glass` | `ink` | | 1 frame, dark | "Real screen: the command menu over the board, dark mode." |
| 39 | Product moments | `moments` | `ink` | | 3 frames | "Drawn from the product's own parts, with sample content." |
| 40 | The board | `screen` | `ink` | | 1 frame, dark | "Mockup: the real board screen with ORIVILO's own example board." |
| 41 | Phone and app icon | `phones` | `violet` | | 2 frames | "The node board drawn at 390, with sample data."; "A drawn home screen with the real mark."; "AI photograph of two blank phones. The screens and the mark are real and laid on." |
| 42 | Landing page | `screen` | `ink` | | 1 frame, dark | "Real screen, English and Thai. The lime button is the one intent action." |
| 43 | Poster | `scene` | scene | front in the art | | "AI photograph of a blank poster case. The poster is real artwork, laid on." |
| 44 | Station panel | `scene` | scene | front in the art | | "AI photograph of a blank panel. The artwork is real, laid on." |
| 45 | Photo and share card | `pair` | `paper` | | | "AI image. The mark on the sweatshirt was generated from the real mark and checked."; "Drawn from the logo geometry." |
| 46 | Print | `print` | two halves | | | "Mockup: AI scene, the logo laid on." (twice) |
| 47 | Stationery | `stationery` | `stationery` | front, side | | "Stationery. Drawn layouts, not photographs. Nothing here is printed yet." |
| 48 | Staff badge | `scene` | scene | front in the art | | "AI photograph of a blank badge. The artwork is real, laid on. No name is shown because no person is named here." |
| 49 | Icons | `icons` | `ink` | | | |
| 50 | Motion | `motion` | `ink` | | | |
| 51 | Not tested yet | `checks` | `paper` | | | "This logo is a direction until it passes these four checks. An open loop is a check that has not run." |

Every label above is **Label** under `book-labels-1` (the survey's closed list for 37 to 48 and 51),
word for word in both languages (15.9). Every page carries the footer "ORIVILO v1.6, draft"
(**Label**). A scene's AI label is not shown when its scene is missing (row 32).

### 15.6 Design rows, pages 35 to 51

Boxes in the notation of section 4, measured from the DOM of the 35th to 51st `.pg` of the
published sheet (`pages-35-51.json` in the proof folder). Furniture is section 2.1's; on `ink`,
`open` and scene pages every corner reads `text.secondary(dark)` with the full mark in dark mode;
on `paper` every corner `text.secondary(light)`, full mark light; on `violet` (41) every corner
`text.primary(dark)` with the one-colour mark.

#### D-35 Section opener, 04 In use (`section`)

- Ground `open`. Glass: `glass-side` blurred [.500 .296 .900 1.440], opacity .45, blur; then
  `glass-side` [.480 .016 .580 .928], opacity 1. No fade mask, no bottom fade (the sheet has none).
- Furniture: header end "04 In use" `text.primary(dark)`; footer the opener form (number follows
  the label), `text.secondary(dark)`.
- As D-03 and D-26: numeral "04" from the part record, `k 3.43`, `brand.signature(dark)`, [.034
  .128]; name `wall.inUse`, `k 0.91`, `text.primary(dark)`, [.040 .366]; list of 36 to 51 in two
  columns of eight at x .040 and .205, bottom edge .888, number `code-md` `text.secondary(dark)`,
  title `body-sm` `text.primary(dark)`. Each list row's pitch is the sheet's .032 (25.5 px), which
  `Section`'s `body-sm` row with its 1.7 px gap gives.
- Reference `page-35-en.png`; Thai `page-35-th.png` (every name on one line; the longest,
  "ภาพถ่ายและการ์ดแชร์", ends at x .32, clear of the glass).

#### D-36 At a glance (`glance`)

- Ground `paper`. Caption `book.title.glance`; its second line `preview.bookSubUse` (**Label**).
- Seven tiles, 15.2.5; gaps .012 across (15.4 px) and .020 down (16 px), as the sheet. No word on
  the sheet.
- T4's app tile: ink (`surface.canvas(dark)`) square 110 px ([.069 .634 .086 .138]), corner 22.7
  percent of its side (page 24's icon rule), centred in the tile, `Logo kind="mark"` dark, full,
  62 percent of the tile; shadow `shadow-overlay`.
- Missing: a tile whose scene is missing shows its ground and `MissingLabel`, no art; T5 then holds
  no screen and no intent button.
- Reference `page-36-en.png`; Thai `page-36-th.png` (furniture only).

#### D-37 Key visual (`keyvisual`)

> Changed by ORV-329 (S3-4, 2026-12-06): the heading and the lead are one column at [.040 .175], and the lead takes a top margin of .03425 (27.4 page px) under the heading's foot, so a taller Thai heading pushes the lead down and the gap is the English gap in both locales; the lead keeps its width .290.

- Ground `open`. Glass: `glass-hero` blurred [.100 -.352 1.360 1.360], opacity .50, blur; then
  `glass-close` [.370 -.048 .680 1.088], opacity 1, fade mask (2.5: every `glass-close`).
- Eyebrow `book.keyVisual.eyebrow` (**Label**), `code-md`, `text.secondary(dark)`, [.040 .128].
- Heading `book.keyVisual.heading`, `k 1.23` (69.1), display family, leading 1.05 (Thai: display
  leading with its top pad), `text.primary(dark)`, [.040 .175], two lines in both locales.
- Lead `book.keyVisual.lead`, `body-md`, `text.primary(dark)` (the sheet's `#D8D6DE`, 2.3), in the
  heading's column (one absolute box at [.040 .175]), width .290, top margin .03425 (27.4 page px)
  under the heading's foot: English top at .390 (312 page px), Thai follows its taller heading
  (332.7); English three lines, Thai four.
- Two notes, one under the other at [.040 .688 .270] and [.040 .767 .270], each a top hairline
  `surface.hover(dark)`, padding top .019, title `label-sm` `text.primary(dark)`, text `body-xs`
  `text.secondary(dark)`: `book.keyVisual.notLogo` with `notLogoText`; `book.keyVisual.geometry`
  with `geometryText` (both **Label**). The second note ends at .871, inside .888. A glass render
  here is atmosphere: the page names the logo in its notes, and the header carries the `Logo`
  mark, so no render is the only mark (`book-glass-1`).
- Reference `page-37-en.png`; Thai `page-37-th.png`.

#### D-38 Glass (`glass`)

- Ground `ink`.
- Eyebrow `book.glass.eyebrow`, `code-md`, `text.secondary(dark)`, [.040 .134]; title
  `book.title.glass`, `display-md`, `text.primary(dark)`, [.040 .181].
- Spec table (2.6 `SpecTable`) [.040 .275 .300], five rows of .052 (the fourth .074, two lines),
  label column .126 then value at .166: Blur, the computed value; Opacity, the computed value;
  Edge, `book.glass.edgeValue`; Used on, `book.glass.usedOnValue`; Fallback,
  `book.glass.fallbackValue` (15.8 for the computed two).
- Note `book.glass.note`, `body-sm`, `text.secondary(dark)`, [.040 .584 .300]; English three lines,
  Thai three.
- Frame F38 [.380 .151 .580 .673] (15.7), radius `shape.media`, 1 px edge `surface.hover(dark)`
  drawn by the page round it; caption `book.glass.caption` (**Label**), `body-xs`,
  `text.secondary(dark)`, [.380 .840].
- Reference `page-38-en.png`; Thai `page-38-th.png` (the values shown are the book's 20 px and 88%).

#### D-39 Product moments (`moments`)

> Changed by ORV-329 (S3-2, 2026-12-06): frame F39-B ends at the window's toolbar foot, so tile B shows the tab strip and the toolbar as one bar bleeding off the tile's end, with no dark band cut off below the address.

- Ground `ink`. Four tiles, radius `shape.media`:
  - A [.040 .128 .532 .351] flood `surface.board(dark)`: the notification, frame F39-A (15.7),
    with two stacked cards drawn under it, [.122 .387 .368 .018] `border.control-hover(light)` and
    [.142 .405 .328 .018] `text.disabled(light)`, bottom corners 18 px;
  - B [.584 .128 .376 .351] violet tile: frame F39-B, the window piece's tab bar, from
    [.614 .246], .406 wide and .1161 high (92.9 page px: the bar's 92 design px and its 1 px top
    border), ending at the toolbar's foot, and bleeding off the tile's end;
  - C [.040 .498 .299 .351] ground `lilac`: the app tile of D-36 at 141 px, [.134 .586 .110 .176],
    centred;
  - D [.351 .498 .609 .351] ground `tile-glow`: frame F39-D, the command sheet with three rows.
- Caption `book.moments.caption` (**Label**), `body-xs`, `text.secondary(dark)`, [.040 .877].
- Reference `page-39-en.png`; Thai `page-39-th.png` (the notification's Thai sample unchanged; the
  button "ดูสิ่งที่เปลี่ยน" fits its 137 px).

#### D-40 The board (`screen`)

- Ground `ink`. The In use board's `window` piece (`PieceArt`, piece `window`: violet flood, the
  browser from .052 of the tile's width, 1.31 times as wide, bleeding off the end and the bottom)
  at [.187 .131 .626 .688] (801.3 x 550.4), radius `shape.media`: frame F40.
- Caption on the start edge at [.040 .835]: title `use.window` `label-sm` `text.primary(dark)`;
  under it `use.windowSub` (**Label**) `body-xs` `text.secondary(dark)`.
- Reference `page-40-en.png`; Thai `page-40-th.png`.

#### D-41 Phone and app icon (`phones`)

- Ground `violet`, then `scene-two-phones` full bleed (cover, s .8333, dy -26.67): one `img`.
- Screens F41-L and F41-R on the devices of 15.2.4, each clipped to its screen box with its
  corner.
- Caption blocks, siblings of one height, top .704: left [.040 .704 .175], right [.790 .704
  .170]; each a top hairline `text.secondary(dark)`, the title `heading-md` `text.primary(dark)`
  on two lines (`book.phone.boardTitle`, `book.phone.iconTitle`), then `body-xs`
  `text.primary(dark)` (`book.phone.boardText`, `book.phone.iconText`, both **Label**). The left
  block ends at .215, 9 px clear of the left phone's frame (.221); the right block starts .010 after
  the right phone's frame (.780) and ends on the end margin .960.
- Note `book.phone.note` (**Label**), `body-xs`, `text.primary(dark)`, [.040 .881].
- Missing scene: the violet ground and `MissingLabel`; no screen; the three labels hidden, the two
  titles kept.
- Reference `page-41-en.png`; Thai `page-41-th.png` (the proof keeps the sheet's right caption at
  .805; the book's is at .790).

#### D-42 Landing page (`screen`)

- Ground `ink`. Frame F42 [.102 .131 .797 .688] (1020 x 550.4), radius `shape.media`, 1 px edge
  `surface.hover(dark)` drawn by the page.
- Caption at [.040 .835]: title `book.title.landing` `label-sm` `text.primary(dark)`; under it
  `book.landing.caption` (**Label**) `body-xs` `text.secondary(dark)`.
- Reference `page-42-en.png`; Thai `page-42-th.png`.

#### D-43 Poster, D-44 Station panel, D-48 Staff badge (`scene`)

- Ground `surface.board(dark)`, then the scene full bleed (s .8333, dy -26.67), then its art on the
  quad (15.2.2, 15.2.3).
- Caption block on the start edge: 43 [.040 .704 .190]; 44 [.040 .704 .300] (its line is longer);
  48 [.040 .416 .200]. Each: top hairline `text.secondary(dark)`, title `heading-md`
  `text.primary(dark)` (`book.title.poster`, `book.title.panel`, `book.title.badge`), then the label
  `body-xs` `text.primary(dark)` (`book.poster.label`, `book.panel.label`, `book.badge.label`,
  **Label**). Lines: 43 English 2, Thai 2; 44 English 1, Thai 1; 48 English 4, Thai 3.
- Missing scene: the ground and `MissingLabel`; no art; the label hidden; the title kept.
- References `page-43-en.png`, `page-44-en.png`, `page-48-en.png`; the book's art on the blanks
  `page-43-en-book.png`, `page-44-en-book.png`, `page-48-en-book.png`; Thai `page-43-th.png`,
  `page-44-th.png`, `page-48-th.png` (Thai panel headline and badge "ทีม", marks whole).

#### D-45 Photo and share card (`pair`)

- Ground `paper`. Caption `book.title.photoShare` (the contents' name "Photo and share card",
  15.12 item 6).
- Photograph [.040 .128 .187 .624] (15.2.6); caption [.040 .768 .220]: `use.hero` `label-sm`
  `text.primary(light)`, then `book.photo.heroSub` (**Label**) `body-xs` `text.secondary(light)`,
  English 2 lines, Thai 2.
- Share card: the `share` piece's card (max 300) in a 348 x 240 box scaled 1.787 (plain scale), so
  the card spans [.421 .263 .419], its height its content's (about .48); caption under the card
  on the card's own start edge [.421 .787]: `use.share` `label-sm` `text.primary(light)`, then
  `use.shareSub` (**Label**) `body-xs` `text.secondary(light)`.
- Reference `page-45-en.png`; Thai `page-45-th.png`.

#### D-46 Print (`print`)

- Two halves, each a `Scene` at 640 x 800 with no tile radius: [0 0 .500 1] the `card` piece
  (missing state `surface.card(light)`), [.500 0 .500 1] the `sign` piece (missing state
  `brand.signature(light)` face on `surface.canvas(dark)`).
- Furniture: header start on the violet photo `text.primary(dark)`, one-colour mark; header end
  `text.secondary(dark)`; footer start `text.primary(dark)`; footer end `text.secondary(dark)`.
- Captions [.040 .128] and [.540 .128]: `use.card` and `use.sign`, `heading-md`
  `text.primary(dark)`; under each `book.print.sceneSub` (**Label**), `body-xs`
  `text.primary(dark)`.
- Reference `page-46-en.png`; Thai `page-46-th.png`.

#### D-47 Stationery (`stationery`)

- Ground `stationery`. Five pieces, drawn, `aria-hidden`, shadow `shadow-overlay`, in this order
  (later on top):
  1. envelope [.070 .176 .360 .288], violet tile glows: `ADDRESS` `code-md` `text.primary(dark)`
     at [.086 .198]; `Logo kind="wordmark"` dark, height 170, at [.084 .324], cut by the envelope;
  2. letterhead [.300 .272 .240 .528], `surface.canvas(light)`: `Logo kind="mark"` light, height 43,
     at [.488 .301]; `Logo kind="wordmark"` light, height 53, at [.318 .704];
  3. card front [.600 .192 .190 .182], ground `art` (front card): `glass-front` [.680 .152 .141 .225]
     clipped by the card; `Logo kind="horizontal"` dark, height 21, at [.614 .325];
  4. notebook [.600 .448 .170 .368], radius `shape.check`, ground `art` (notebook): `glass-side`
     [.610 .499 .150 .239]; `Logo kind="horizontal"` dark, height 19, at [.615 .768];
  5. card back [.710 .320 .190 .182], `surface.canvas(light)`: `Logo kind="mark"` light, height 28,
     at [.864 .342]; `book.stationery.workspace` `label-sm` `text.primary(light)` at [.724 .439],
     under it `ADDRESS` `code-md` `text.secondary(light)`.
- Caption `book.stationery.caption` (**Label**), `body-xs`, `text.secondary(dark)`, [.040 .877].
- Reference `page-47-en.png`; Thai `page-47-th.png` (the card back's Thai line on one line inside
  the card).

#### D-49 Icons (`icons`)

- Ground `ink`.
- Grid: 16 tiles, 4 x 4, at x .040, .151, .261, .372 and y .164, .341, .518, .694, each .099 x .158
  (126.7 x 126.4 px), `surface.card(dark)`, 1 px edge `surface.hover(dark)`, radius `shape.tile`;
  in each, centred, a glyph of `ICON_SET` (15.8) at 42 px, `text.primary(dark)`.
- Title `book.title.icons`, `display-md`, `text.primary(dark)`, [.530 .317]; spec table [.530 .411
  .340], four rows of .052, label column .143: Set "Lucide" (data), Stroke "2.4" (data, 15.8),
  Grid "24" (data), Colour `book.icons.colourValue`; note `book.icons.note`, `body-sm`,
  `text.secondary(dark)`, [.530 .646 .380], English 2 lines, Thai 2.
- Reference `page-49-en.png`; Thai `page-49-th.png`.

#### D-50 Motion (`motion`)

- Ground `ink`.
- Title `book.title.motion`, `display-md`, `text.primary(dark)`, [.040 .128]; lead
  `book.motion.lead`, `body-md`, `text.secondary(dark)`, [.040 .187 .300], two lines in both.
- List [.040 .276 .370], five rows, each a top hairline `surface.hover(dark)`, padding top .022 and
  bottom .018, as tall as its text: title `label-md` `text.primary(dark)` (`book.motion.ms` with
  the three times, then `book.motion.ease`, `book.motion.reduced`), text `body-sm`
  `text.secondary(dark)`. The last row ends near .750.
- Arcs: an SVG in [.500 .128 .450 .720] (576 px square), view box `22 22 476 476`, centre (260,
  260), radii 88, 146, 204, stroke 32, round caps; each arc starts at twelve o'clock and sweeps
  clockwise by its time in degrees (15.8): 120 in `text.primary(dark)`, 200 in
  `brand.signature(dark)`, 320 in `brand.signature(light)`; a 4 unit dot at each start,
  `text.primary(light)` on the first two, `text.on-action(light)` on 320; the time at each end
  `label-md`, `text.primary(light)` on 120 and 200, `text.on-action(light)` on 320; "ms" (data)
  `code-md` `brand.signature(dark)` at the centre. All `aria-hidden`.
- Reduced motion: nothing moves; the arcs are still drawings.
- Reference `page-50-en.png`; Thai `page-50-th.png`.

#### D-51 Not tested yet (`checks`)

- Ground `paper`.
- Title `wall.open`, `k 0.85`, display leading for Thai, `text.primary(light)`, [.040 .128]; lead
  `wall.openLead` and `book.open.loop` in one paragraph, a space between (both **Label**),
  `body-sm`, `text.secondary(light)`, [.040 .227], one line in both locales.
- Four checks in columns at x .040, .276, .512, .748, w .212: an open loop, GEOMETRY's ring path
  with no dot at stroke 16 in its 150 view, `action.primary.disabled(light)`, in [x .320 .130
  .208]; the numeral "01" to "04" (data), `k 0.73`, leading numeral, `brand.signature(light)`,
  centred in the loop's box; the name (`wall.openSimilarity`, `wall.openLineup`, `wall.openPrint`,
  `wall.openName`), `heading-sm`, `text.primary(light)`, at y .550. Every loop stays open: no check
  is drawn closed (row 28).
- Tested so far: a hairline [.040 .764 .920] `surface.hover(light)`; the label
  `book.open.tested`, `code-md`, `text.secondary(light)`, at y .785; the items at y .823 in the same
  four columns, each a 14 px dot `brand.signature(light)` and its text `body-xs`
  `text.primary(light)`: only the items a record backs (15.8, 15.15.5 item 5).
- Reference `page-51-en.png`; Thai `page-51-th.png` (all four items set to show the line breaks).

### 15.7 Live parts of S3 (`book-live-1`, `book-action-1`)

> Changed by ORV-329 (S3-2, 2026-12-06): the F39-B row, box height .1161 (was .136), outer height 92.9 (was 108.8), at 360 18 px high (was 21).

Every frame is `LiveFrame` (page-local, `inert`, `aria-hidden`, a `DesignProfileBoundary` of the
brand profile `orivilo` in the frame's mode, `data-frame-id` set). Props named below are today's
(`LiveFrame`: `outer`, `design`, `start`, `startAt`, `fade`, `mode`, `id`, `children`;
`CanvasBoard`: `label`, `graph`, `variant`, `fitView`, `chrome`, `minimap`, `renderBody`,
`children`; `Button`: `variant`, `size`, `children`; `Kbd`: `shortcut`, `apple`, `className`;
`Logo`: `kind`, `height`, `tone`, `decorative`; `OriviloLanding`: `lang`, `width`, `photograph`;
`PhoneBoardScreen`: `status`, `height`; `PieceArt`: `piece`, `size`, `variant`). `LiveFrameId` gains
the new ids.

<!-- prettier-ignore -->
| Frame | Page, box | Mode | Holds | At 360 (page 246 x 154) |
| --- | --- | --- | --- | --- |
| F36 | 36, T5's left screen (tile px: the left device's screen at s 0.4068) | dark | `PhoneBoardScreen status={54} height={821}` at design 390, with its intent `Button` in the neutral light span | the phone about 26 px tall; whole |
| F38 | 38, [.380 .151 .580 .673]; `outer` 742.4 x 538.4, `design` 980 (scale .7576) | dark | `CanvasBoard` as `BrowserWindow` sets it (`label` `oriviloLanding.board.label`, `graph` `heroGraph(words, false)` at `WINDOW_AT`, `variant="edit"`, `minimap={false}`, `renderBody` `heroBody(words, false)`, `TrueHandles` child), over it the command sheet (below), board-scope rows | 142 x 103 px |
| F39-A | 39, [.106 .220 .400 .167]; `outer` 512 x 133.6, `design` 512 | light | the notification card (below) with `Button variant="primary" size="sm"` `book.moments.see` | 98 x 26 px |
| F39-B | 39, [.614 .246 .406 .1161] (ORV-329 S3-2: ends at the toolbar's foot; was .136), clipped by tile B; `outer` 519.7 x 92.9, `design` 520 | dark | `BrowserBar` (the window piece's tab strip and address) | 78 x 18 px |
| F39-D | 39, [.435 .535 .440 .278]; `outer` 563 x 222.4, `design` 640 | dark | the command sheet with the rows `board.add-node`, `board.search`, `board.zoom-to-fit`, the first active | 108 x 43 px |
| F40 | 40, inside the `window` piece at [.187 .131 .626 .688] | dark | `BrowserWindow design={BROWSER}`, as the In use board | 154 x 106 px |
| F41-L | 41, screen [.2304 .1521 .2065 .6957]; `outer` 264.3 x 556.6, `design` 390 | dark | `PhoneBoardScreen status={54} height={821}` | 51 x 107 px |
| F41-R | 41, screen [.5637 .1521 .2071 .6957]; `outer` 265.1 x 556.6, `design` 390 | light | the home screen of the `icon` piece (its `grid` and `app` records: 4 x 5, icon 60, the app at col 1 row 1, mark .62), clock `CLOCK`, island 15.2.4 | 51 x 107 px |
| F42 | 42, [.102 .131 .797 .688]; `outer` 1020 x 550.4, `design` 1280 (scale .797) | dark | `OriviloLanding lang={locale} photograph={!missing.has("direction-making")}`, as `LivePage` | 196 x 106 px |

**The command sheet (F38, F39-D).** `CommandMenu` cannot be mounted in a frame: it is a Radix modal
dialog whose portal goes to `document.body`, its only props are `open`, `onOpenChange` and `mode`
(no `container`), and opened it would trap focus and lay its scrim over the preview (15.15.5 item
2). The sheet is page-local (`CommandSheet`) and draws the menu's own parts: the recipe classes
`ds-command`, `ds-command__field`, `ds-command__input`, `ds-command__list`, `ds-command__group`,
`ds-command__heading`, `ds-command__option` (`data-active` on the first row, `aria-disabled` where
the board says so) and `ds-command__kbd`; `SearchIcon`; the field's words
`commandMenu.placeholderCommands` in a `span` (no input); `Kbd shortcut="Escape"`; the group heading
`commandMenu.scope.board`; each row's label through `useWord()` from the command registry
(`commandById(id).label`; on 38 the `board` rows of `surfaceCommands("command-menu")` in registry
order), its first shortcut as `Kbd`. On 38 it is a child of the `CanvasBoard`, so a row reads
`useBoard().enabled(id)` as `CommandMenu` does; on 39 there is no board and every row is enabled.
Layout only, inline: `position: absolute`, on 38 `left 170`, `top 78`, `width 640`, `max-height
520` (design px), on 39 the frame's box; `transform: none` and `animation: none` (nothing in the
book moves, 1.4).

**The notification (F39-A).** Drawn as the sheet draws it (not the Studio's `Toast`, 15.15.5 item
3): a card `surface.canvas(light)` filling the frame, radius `shape.container`, padding 26 x 34;
at its start the app tile of D-36 at 69 px (radius `shape.media`); beside it, 21 px on, `BRAND_NAME`
`label-md` `text.primary(light)`, at the line's end `book.moments.now` `body-xs`
`text.secondary(light)`; under them the Thai sample (data, "อัปเดตสีหลักแล้ว มี 8 assets
ที่อ้างอิงสีนี้ พร้อมดูผลกระทบ") `body-sm`, `thai-body` family, `text.primary(light)`; under it the
live `Button`. Its violet is the `orivilo` light action `#7A22C7` (`book-action-1`).

**What each resolves to.** F39-A's button `--ds-action-primary` `#7A22C7`, white text. F36's and
F41-L's intent buttons and F42's lime button: lime `#D9F66F` through the neutral light span (ORV-309
`intent-once-1`). F38 and F39-D: the command recipe under `orivilo` dark, its ground
`surface.raised(dark)`, a solid panel (15.12 item 3).

### 15.8 Data of S3 (computed or read, never typed twice)

**Page 38, the glass values** (row 23, W11): read in F38's dark scope,
`getComputedStyle(frame).getPropertyValue("--ds-elevation-glass-blur")` "20px", shown "20 px" (the
number, a space, "px"); `--ds-elevation-glass-opacity` "0.88", shown `Math.round(0.88 * 100)` "88%".
The other three values are copy. Play: the two cells read "20 px" and "88%" and equal the frame's
own resolved values; the sheet's 14 px and 72% are the known difference of open question 14.

**Page 49, the icon set and its stroke** (row 28): the 16 glyphs are names of `ICON_SET`, in this
order: `Search`, `Plus`, `Upload`, `Copy`; `Note`, `Chat`, `Eye`, `Group`; `Cursor`, `Hand`,
`Undo`, `Redo`; `Knowledge`, `Send`, `Trash`, `Fit` (16 of its 24; 15.15.5 item 6). The stroke is
`icons.tsx`'s `STROKE` (2.4, not exported), which every Lucide glyph renders as its `stroke-width`.
The table's "2.4" and "24" are the page's data. Unit test: the 16 names are distinct members of
`ICON_SET`. Play: each glyph's `svg` `stroke-width` equals the table's "2.4", so a change in
`icons.tsx` shows as a failing play, not as a page that says one thing and draws another.

**Page 50, the arcs** (row 28, W12): the three times are read from the duration tokens through the
reader page 25 uses (`--op-duration-120`, `-200`, `-320`, which `motion.feedback`, `motion.overlay`
and `motion.page` name); each arc sweeps its time in degrees (120, 200, 320), so the sweeps are in
ratio 120 : 200 : 320 (0.375, 0.625, 1.000 of the longest). Arc n ends at (260 + r sin t, 260 - r
cos t) for its radius r and sweep t: 120 at (336.2, 304.0), 200 at (210.1, 397.2), 320 at (128.9,
103.7), the sheet's own path ends. Unit test: the sweeps' ratio; play: each path's end equals the
computed point within 0.5 view units, and each label reads its token's number.

**Page 51, the checks and what is tested so far.** The four checks are `wall.openSimilarity`,
`wall.openLineup`, `wall.openPrint`, `wall.openName`, each drawn open (row 28). What the branch's
records back, read before writing the line:

<!-- prettier-ignore -->
| Item on the sheet | Record on this branch | Backed |
| --- | --- | --- |
| Contrast of every pair | `docs/context/brand/orivilo-brand-spec-v1.1.md` §8 "Contrast: Every pair in §5 computed by script"; and in the repo `pnpm contrast` (`packages/design-system/scripts/check-contrast.ts`, in test and CI) and page 29's six ratios computed at render (W9) | yes |
| The favicon at 16 px | brand spec §8 "16 px favicon on a tab bar: Run. Violet dot reads on a light tab" (2026-10-21) and §8's note below it; `components/logo/assets.test.ts` checks the favicon SVG's file, not its legibility | yes, by the brand spec's run |
| The avoid list | the list exists (`docs/context/brand/orivilo-brand-identity-v1.md` "Avoid:", page 12's "Never" line) and `docs/context/brand/brand-ci-method.md` names "Avoid list: none of the tells in `frontend-design` present" as a test; no record of that test run for ORIVILO was found in `docs/` | no record found |
| First name screen: no exact match, six near names | brand spec §8 "Name screen (preliminary): Web search only. Near names exist: ORIVO, Orvibo, ORIVON, OVILON. Not a conflict check" | partly: the record names four near names and does not state "no exact match" |

The book shows only what is backed (rule: no success state without backing data); the default and
the choice are 15.15.5 item 5.

### 15.9 Copy, English and Thai, pages 35 to 51

> Changed by ORV-329 (M1, 2026-12-06): on a photograph that fills the page (pages 41, 43, 44 and 48) the missing line stands on the frame's start edge (x 51.2) with its foot on the body's foot (710.4), so its box [51.2, 664.8, 157.9 by 45.6 in English] lies 29.1 page px above the footer and clear of every title (page 41's titles end at 636.6); a tile keeps the line in its own corner (20, 16). Thai stands in the same place (the same two lines in a narrower box, 118.8 to 77.9 wide). Four strings take a no-break space (U+00A0) so no line ends on a stranded word: S2-1 `book.scale.flag` "24 px" and "near 1.4" (Thai "24 px" and "ราว 1.4"), S2-3 `book.type.interNote` "and code." and S3-5 `wall.openName` "and WIPO", the last two English only.

Section 10.1 and 14.8 hold: Thai written for a Thai reader of a brand book; `//` is a hand break at
the book's frame (a "\n" in the catalog string, that locale only); a Thai cell without `//` sits on
one line in its box. Where the canvas already says the thing in Thai, the book uses those words
(`use.*`, `commandMenu.*`, the command registry's labels, `wall.open*`, `oriviloLanding`'s
"บรีฟ"), so one brand speaks one Thai. "node" and "intent" stay in Latin as the Thai catalog keeps
them; "px", "ms", "Lucide", "DIP", "WIPO", "ORIVILO" are data. Every Thai line below was set into the
sheet's DOM at the sheet's type and boxes (`page-35-th.png` to `page-51-th.png`): 150 Thai spans,
none wrapped past its hand breaks, none outside its box or the page (`th-report.json`, 0 flags).
No middot, no em dash; none of the names the sheet's caplines carry appear in any string.

#### Titles of the part (captions, contents, the opener's list)

<!-- prettier-ignore -->
| Key | English, word for word from the page | Thai | Flag |
| --- | --- | --- | --- |
| `orvCanvas.wall.inUse` (existing) | In use | การใช้งาน | |
| `orvCanvas.book.title.glance` | At a glance | ภาพรวม | |
| `orvCanvas.book.title.keyVisual` | Key visual | ภาพหลัก | |
| `orvCanvas.book.title.glass` | Glass | กระจก | |
| `orvCanvas.book.title.moments` | Product moments | ช่วงเวลาในผลิตภัณฑ์ | |
| `orvCanvas.book.title.board` | The board | กระดาน | |
| `orvCanvas.book.title.phone` | Phone and app icon | มือถือและไอคอนแอป | |
| `orvCanvas.book.title.landing` | Landing page | หน้าแรก | |
| `orvCanvas.book.title.poster` | Poster | โปสเตอร์ | |
| `orvCanvas.book.title.panel` | Station panel | ป้ายในสถานี | |
| `orvCanvas.book.title.photoShare` | Photo and share card | ภาพถ่ายและการ์ดแชร์ | |
| `orvCanvas.book.title.print` | Print | งานพิมพ์ | |
| `orvCanvas.book.title.stationery` | Stationery | เครื่องเขียน | |
| `orvCanvas.book.title.badge` | Staff badge | บัตรพนักงาน | |
| `orvCanvas.book.title.icons` | Icons | ไอคอน | |
| `orvCanvas.book.title.motion` | Motion | การเคลื่อนไหว | |
| `orvCanvas.wall.open` (existing) | Not tested yet | ยังไม่ได้ทดสอบ | |
| `orvCanvas.preview.bookSubUse` | ORIVILO brand guidelines v1.6, draft. Mockups: real screens and the logo on AI pictures. | แนวทางแบรนด์ ORIVILO v1.6 ฉบับร่าง ม็อกอัป: หน้าจอและโลโก้จริงบนภาพที่สร้างด้วย AI | **Label** (36) |

#### 37 Key visual

<!-- prettier-ignore -->
| Key | English, word for word from the page | Thai | Flag |
| --- | --- | --- | --- |
| `orvCanvas.book.keyVisual.eyebrow` | Key visual, a proposal | ภาพหลัก ยังเป็นข้อเสนอ | **Label** |
| `orvCanvas.book.keyVisual.heading` | The mark,\nin glass. | เครื่องหมาย // ในรูปกระจก | |
| `orvCanvas.book.keyVisual.lead` | The surface of the product is glass, so the picture of the brand is glass too. Use it large and close, on dark grounds, on posters and screens. | พื้นผิวของผลิตภัณฑ์เป็นกระจก // ภาพของแบรนด์จึงเป็นกระจกด้วย // ใช้ให้ใหญ่และใกล้ บนพื้นเข้ม // บนโปสเตอร์และหน้าจอ | |
| `orvCanvas.book.keyVisual.notLogo` | Not the logo | ไม่ใช่โลโก้ | |
| `orvCanvas.book.keyVisual.notLogoText` | The logo stays flat, in the colours of the Logo section. | โลโก้ยังเป็นภาพแบน // ใช้สีตามหมวดโลโก้ | |
| `orvCanvas.book.keyVisual.geometry` | Real geometry | เรขาคณิตจริง | **Label** |
| `orvCanvas.book.keyVisual.geometryText` | Rendered from the mark's own measures. No image model drew it. | เรนเดอร์จากสัดส่วนจริงของเครื่องหมาย // ไม่ได้ใช้โมเดลสร้างภาพ | **Label** |

The heading keeps the sheet's own break in English; in Thai each line is one phrase.

#### 38 Glass

<!-- prettier-ignore -->
| Key | English, word for word from the page | Thai | Flag |
| --- | --- | --- | --- |
| `orvCanvas.book.glass.eyebrow` | The surface of the product | พื้นผิวของผลิตภัณฑ์ | |
| `orvCanvas.book.glass.blur` | Blur | ความเบลอ | |
| `orvCanvas.book.glass.opacity` | Opacity | ความทึบ | |
| `orvCanvas.book.glass.edge` | Edge | ขอบ | |
| `orvCanvas.book.glass.edgeValue` | hairline, lighter on top | เส้นบาง ด้านบนสว่างกว่า | |
| `orvCanvas.book.glass.usedOn` | Used on | ใช้กับ | |
| `orvCanvas.book.glass.usedOnValue` | toolbar, node header, note, command menu, shelf | แถบเครื่องมือ หัว node โน้ต // เมนูคำสั่ง ชั้นวาง | |
| `orvCanvas.book.glass.fallback` | Fallback | ทางสำรอง | |
| `orvCanvas.book.glass.fallbackValue` | solid | พื้นทึบ | |
| `orvCanvas.book.glass.note` | Glass floats over the board, so the work stays in view. It turns solid when the reader asks for less transparency or the browser cannot blur. | กระจกลอยอยู่เหนือกระดาน งานจึงยังอยู่ในสายตา // และจะเปลี่ยนเป็นพื้นทึบเมื่อผู้อ่านขอลดความโปร่งใส // หรือเมื่อเบราว์เซอร์เบลอไม่ได้ | |
| `orvCanvas.book.glass.caption` | Real screen: the command menu over the board, dark mode. | หน้าจอจริง: เมนูคำสั่งบนกระดาน โหมดมืด | **Label** |
| `(data, computed)` | 20 px, 88% (the page prints 14 px, 72%) | the same | Data |

#### 39 Product moments

<!-- prettier-ignore -->
| Key | English, word for word from the page | Thai | Flag |
| --- | --- | --- | --- |
| `(data)` | ORIVILO; อัปเดตสีหลักแล้ว มี 8 assets ที่อ้างอิงสีนี้ พร้อมดูผลกระทบ; orivilo.vercel.app | the same | Data (the page's Thai sample, kept exactly) |
| `orvCanvas.book.moments.now` | now | ตอนนี้ | |
| `orvCanvas.book.moments.see` | See what changes | ดูสิ่งที่เปลี่ยน | |
| `commandMenu.placeholderCommands` (existing) | Type a command or a node name | พิมพ์คำสั่งหรือชื่อ node | |
| the registry's labels (existing) | Add node; Search the board; Zoom to fit | เพิ่ม node; ค้นหาบนกระดาน; ซูมให้เห็นทั้งกระดาน | |
| `orvCanvas.book.moments.caption` | Drawn from the product's own parts, with sample content. | วาดจากชิ้นส่วนจริงของผลิตภัณฑ์ ใช้เนื้อหาตัวอย่าง | **Label** |

#### 40 The board

<!-- prettier-ignore -->
| Key | English, word for word from the page | Thai | Flag |
| --- | --- | --- | --- |
| `orvCanvas.use.window` (existing) | The app in a browser | แอปในเบราว์เซอร์ | |
| `orvCanvas.use.windowSub` (existing, the same words) | Mockup: the real board screen with ORIVILO's own example board. | ม็อกอัป: หน้ากระดานจริง กับกระดานตัวอย่างของ ORIVILO เอง | **Label** |

#### 41 Phone and app icon

<!-- prettier-ignore -->
| Key | English, word for word from the page | Thai | Flag |
| --- | --- | --- | --- |
| `orvCanvas.book.phone.boardTitle` | The board\non a phone | กระดาน // บนมือถือ | |
| `orvCanvas.book.phone.boardText` | The node board drawn at 390, with sample data. | กระดาน node ที่วาดกว้าง 390 // ใช้ข้อมูลตัวอย่าง | **Label** |
| `orvCanvas.book.phone.iconTitle` | App icon\non a home screen | ไอคอนแอป // บนหน้าจอโฮม | |
| `orvCanvas.book.phone.iconText` | A drawn home screen with the real mark. | หน้าจอโฮมที่วาดขึ้น // พร้อมเครื่องหมายจริง | **Label** |
| `orvCanvas.book.phone.note` | AI photograph of two blank phones. The screens and the mark are real and laid on. | ภาพถ่ายจาก AI ของโทรศัพท์เปล่าสองเครื่อง หน้าจอและเครื่องหมายเป็นของจริงที่วางทับ | **Label** |

The English title of the icon block takes a break the sheet does not set, so the two blocks are
siblings of one height and no lone "screen" ends a line (15.11 difference 47); "390" stays with its
words.

#### 42 Landing page

<!-- prettier-ignore -->
| Key | English, word for word from the page | Thai | Flag |
| --- | --- | --- | --- |
| `orvCanvas.book.landing.caption` | Real screen, English and Thai. The lime button is the one intent action. | หน้าจอจริง ภาษาอังกฤษและไทย ปุ่มสีเขียวมะนาวคือปุ่ม intent ปุ่มเดียว | **Label** |
| `oriviloLanding.*` (existing) | the landing's own words, in the canvas's language | as in the catalog | |

#### 43 Poster, 44 Station panel, 48 Staff badge

<!-- prettier-ignore -->
| Key | English, word for word from the page | Thai | Flag |
| --- | --- | --- | --- |
| `orvCanvas.book.poster.label` | AI photograph of a blank poster case. The poster is real artwork, laid on. | ภาพถ่ายจาก AI ของกรอบโปสเตอร์เปล่า // โปสเตอร์เป็นงานออกแบบจริงที่วางทับ | **Label** |
| `(data)` poster art | Give your ideas\na world.; ให้ไอเดียมีตัวตน และไปต่อได้จริง; orivilo.vercel.app | the same | Data (bilingual by design) |
| `orvCanvas.book.panel.label` | AI photograph of a blank panel. The artwork is real, laid on. | ภาพถ่ายจาก AI ของป้ายเปล่า งานออกแบบเป็นของจริงที่วางทับ | **Label** |
| `orvCanvas.book.panel.headline` | Every decision\nkeeps its reason. | ทุกการตัดสินใจ // ยังมีเหตุผลกำกับ | |
| `orvCanvas.book.panel.accent` | its reason. | ยังมีเหตุผลกำกับ | |
| `orvCanvas.book.panel.line` | A brand-to-product workspace. From your brief to a brand and a product, on one board. | พื้นที่ทำงานจากแบรนด์สู่ผลิตภัณฑ์ // จากบรีฟของคุณสู่แบรนด์และผลิตภัณฑ์ บนกระดานเดียว | |
| `orvCanvas.book.badge.label` | AI photograph of a blank badge. The artwork is real, laid on. No name is shown because no person is named here. | ภาพถ่ายจาก AI ของบัตรเปล่า // งานออกแบบเป็นของจริงที่วางทับ // ไม่แสดงชื่อ เพราะที่นี่ไม่ได้ระบุชื่อใคร | **Label** |
| `orvCanvas.book.badge.team` | Team | ทีม | |
| `orvCanvas.use.studioName` (existing) | Studio | สตูดิโอ | |

The panel's and badge's words are the artwork's own (`book-scenes-1`: "the real artwork"); the
panel's Thai takes the canvas's positioning line ("ที่ทุกการตัดสินใจยังมีเหตุผลกำกับ").

#### 45 Photo and share card, 46 Print, 47 Stationery

<!-- prettier-ignore -->
| Key | English, word for word from the page | Thai | Flag |
| --- | --- | --- | --- |
| `orvCanvas.use.hero` (existing) | Brand photograph | ภาพแบรนด์ | |
| `orvCanvas.book.photo.heroSub` | AI image. The mark on the sweatshirt was generated from the real mark and checked. | ภาพจาก AI เครื่องหมายบนเสื้อ // สร้างจากเครื่องหมายจริงและตรวจแล้ว | **Label** |
| `orvCanvas.use.share` (existing) | Link share card | การ์ดเมื่อแชร์ลิงก์ | |
| `orvCanvas.use.shareSub` (existing, the same words) | Drawn from the logo geometry. | วาดจากโครงสร้างของโลโก้ | **Label** |
| `orvCanvas.use.shareTagline` (existing) | Give your ideas a world. | ให้ไอเดียมีตัวตน | |
| `orvCanvas.use.card`, `use.sign` (existing) | Business card; Sign | นามบัตร; ป้าย | |
| `orvCanvas.book.print.sceneSub` | Mockup: AI scene, the logo laid on. | ม็อกอัป: ฉากว่างจาก AI โลโก้วางทับ | **Label** |
| `orvCanvas.book.stationery.workspace` | Brand-to-product workspace | พื้นที่ทำงานจากแบรนด์สู่ผลิตภัณฑ์ | |
| `orvCanvas.book.stationery.caption` | Stationery. Drawn layouts, not photographs. Nothing here is printed yet. | เครื่องเขียน เลย์เอาต์ที่วาดขึ้น ไม่ใช่ภาพถ่าย ยังไม่มีชิ้นใดพิมพ์จริง | **Label** |

`use.heroSub` and `use.sceneSub` stay for the In use board: their punctuation is not the sheet's
(a semicolon, no full stop), so the book takes its own two keys.

#### 49 Icons, 50 Motion

<!-- prettier-ignore -->
| Key | English, word for word from the page | Thai | Flag |
| --- | --- | --- | --- |
| `orvCanvas.book.icons.set`, `.stroke`, `.grid`, `.colour` | Set; Stroke; Grid; Colour | ชุด; ความหนาเส้น; กริด; สี | |
| `(data)` | Lucide; 2.4; 24 | the same | Data |
| `orvCanvas.book.icons.colourValue` | the text colour | สีเดียวกับตัวอักษร | |
| `orvCanvas.book.icons.note` | One set in the product. Icons take the colour of the text beside them, never the signature violet on their own. | ทั้งผลิตภัณฑ์ใช้ชุดเดียว ไอคอนใช้สีของตัวอักษรข้าง ๆ // ไม่ใช้สีม่วงเอกลักษณ์เพียงลำพัง | |
| `orvCanvas.book.motion.lead` | Each duration, drawn as an arc of that many degrees. | แต่ละช่วงเวลา วาดเป็นเส้นโค้ง // ยาวเท่าจำนวนองศานั้น | |
| `orvCanvas.book.motion.ms` | {ms} ms | {ms} ms | (the times read from the tokens) |
| `orvCanvas.book.motion.small` | Small changes: hover, press, a chip. | เปลี่ยนเล็กน้อย: ชี้ กด หรือชิป | |
| `orvCanvas.book.motion.panels` | Panels and menus. | แผงและเมนู | |
| `orvCanvas.book.motion.large` | Large moves: a dialog, a page of a result. | เปลี่ยนใหญ่: หน้าต่างโต้ตอบ หน้าของผลงาน | |
| `orvCanvas.book.motion.ease` | One ease-out | ease-out แบบเดียว | |
| `orvCanvas.book.motion.easeText` | Things arrive quickly and settle. Motion explains a change. It does not perform. | สิ่งต่าง ๆ มาถึงเร็วแล้วนิ่ง // การเคลื่อนไหวอธิบายการเปลี่ยนแปลง ไม่ได้มีไว้โชว์ | |
| `orvCanvas.book.motion.reduced` | Reduced motion | ลดการเคลื่อนไหว | |
| `orvCanvas.book.motion.reducedText` | A short fade, or nothing, when the reader asks for less. | จางสั้น ๆ หรือไม่ขยับเลย เมื่อผู้อ่านขอให้ลดลง | |
| `(data)` | 120, 200, 320, ms (the arcs) | the same | Data |

#### 51 Not tested yet

<!-- prettier-ignore -->
| Key | English, word for word from the page | Thai | Flag |
| --- | --- | --- | --- |
| `orvCanvas.wall.openLead` (existing) | This logo is a direction until it passes these four checks. | โลโก้นี้ยังเป็นทิศทาง จนกว่าจะผ่านสี่ข้อนี้ | **Label** |
| `orvCanvas.book.open.loop` | An open loop is a check that has not run. | วงที่ยังไม่ปิดคือข้อที่ยังไม่ได้ทดสอบ | **Label** |
| `orvCanvas.wall.openSimilarity`, `openLineup`, `openPrint`, `openName` (existing) | Mark similarity; A lineup with 3 outsiders; Print at 8 mm; Name check with DIP and WIPO | ความคล้ายของเครื่องหมาย; ให้คนนอกทีม 3 คนดู; พิมพ์ที่ 8 มม.; ตรวจชื่อกับ DIP และ WIPO | |
| `orvCanvas.book.open.tested` | Tested so far | ทดสอบแล้ว | |
| `orvCanvas.book.open.contrast` | Contrast of every pair | ความต่างของสีทุกคู่ | |
| `orvCanvas.book.open.favicon` | The favicon at 16 px | ไอคอนแท็บที่ 16 px | |
| `orvCanvas.book.open.avoid` | The avoid list | รายการสิ่งที่ต้องเลี่ยง | (15.15.5 item 5) |
| `orvCanvas.book.open.nameScreen` | First name screen: no exact match, six near names | ตรวจชื่อรอบแรก: ไม่พบชื่อซ้ำ // มีชื่อใกล้เคียงหกชื่อ | (15.15.5 item 5) |
| `(data)` | 01, 02, 03, 04 | the same | Data |

The two lead keys render in one paragraph, a space between, so neither label can be dropped with
the other. "8 มม." and "16 px" keep the number with its unit.

#### The four scenes' `alt` (`orvCanvas.image.alt.<id>`)

As in 15.2.1's table, both languages.

**Keys that leave with the v1.5 In use pages:** `preview.bookSubOld`, `preview.bookSubOldUse`,
`wall.applications`, and any key only the leaving `Opener`, `FieldArt`, `Applications` and `Checks`
read (the builder greps both catalogs and the data module).

### 15.10 S2-5, settled (a rework of a look)

Sign-off suggestion S2-5 (ORV-331 comment 11006): on page 33 each step value ("56 / 1.2",
`code-md` 14 px, weight 400) reads larger than the name it qualifies ("Display", `body-xs` 13 px).
`code-md` is the only mono step, so the value cannot go smaller; the name goes up.

<!-- prettier-ignore -->
| Row | Target | Tokens | Play that proves it |
| --- | --- | --- | --- |
| R-S2-5 | each scale row's name 14 px at weight 500 over its value 14 px at weight 400: one size, the name heavier, as the sheet ranks them (name 13.4 px at 500 over value 12.2 px) | name `label-md`, `text.primary(light)`; value `code-md`, `text.secondary(light)` (unchanged) | in `PreviewBookColour`'s step play: each `[data-scale-row]` name's computed `font-size` is `14px` and `font-weight` `500`, its value's `font-size` `14px` and `font-weight` `400` |

The label block keeps x .040, w .110: "Display", "Heading", "Body", "Small" at 14 px fit .110 in
both locales ("ตัวพาดหัว" is the longest).

### 15.11 Differences from the page, each with the rule that requires it

Numbered on from 14.9.

<!-- prettier-ignore -->
| # | The page | The book | Rule |
| --- | --- | --- | --- |
| 41 | 38's values 14 px and 72% | computed from the glass tokens: 20 px and 88% | spec row 23, W11, open question 14 |
| 42 | 38's command menu a screenshot, translucent | a live board under a page-local command sheet in the product's own recipe and words; the recipe is solid | `book-live-1`; `CommandMenu` has no `container` (15.15.5 item 2) |
| 43 | 39's notification, tab and menu drawn HTML | the notification drawn as the sheet draws it with a live `Button`; the tab the window piece's `BrowserBar`; the menu the command sheet | `book-live-1` (15.15.5 item 3) |
| 44 | 39's tab: outlined white on violet, three dots | the window piece's own tab strip and address in a dark frame | `book-live-1` ("the window piece's tab") |
| 45 | 40 and 42 are screenshots | live frames: the `window` piece and `OriviloLanding` | `book-live-1` |
| 46 | 41 is one composite; only the home screen has a camera pill | the blank scene with two live screens; both draw the pill | `book-scenes-1`; `PhoneScene`'s pill |
| 47 | 41's right caption at .805, running to .995 past the margin; "App icon on a home / screen" | at [.790 .704 .170], ending on .960; both titles hand broken into two lines | one end edge and siblings of one height (graphic design checks, owner 2026-11-30) |
| 48 | 43, 44, 48 are composites, art baked in | blank scenes with live art on the measured quads; the art's type at the book's steps; the panel and badge words follow the locale | `book-scenes-1`, `book-text-1` |
| 49 | 45's share card a 1500 x 732 screenshot with paper round it; its caption at .300 | the live `share` piece scaled 1.787; its caption on the card's start edge .421 | `book-live-1`; one start edge |
| 50 | 36's phone tile a cover crop scaled 1.42 | the left phone's body centred by one scale and translate | `book-scenes-1` (plain scale and translate) |
| 51 | 47's address at 10.2 px and its title at 12.2 px | `code-md` 14 and `label-sm` 13 | DESIGN.md §4 (type from the scale) |
| 52 | 49 shows 16 generic Lucide glyphs (share, mail, calendar, ...) | 16 glyphs of `ICON_SET`, the product's own set | spec row 28, `book-live-1` |
| 53 | 50's arc labels SVG text at 12 units | HTML `label-md` at the arc ends | DESIGN.md §4 |
| 54 | 51's "Tested so far" four items | only what a record backs (15.8) | AGENTS.md (no success state without data), 15.15.5 item 5 |
| 55 | negative tracking on headings; grain | none | section 8 |

### 15.12 Seen on the page (kept as the page has it; for the owner)

1. **35**: the contents name of 45 is "Photo and share card"; the survey calls the page "Photograph
   and share card". The book's title is the contents' name (section 9 item 1).
2. **38**: "Used on: ... command menu" while the product's command menu is solid since ORV-322
   (`recipes.css`: "a solid palette with the float rim (uil-glass-1, off the list)"). The book
   prints the page's words and draws the solid menu.
3. **38**: the screenshot shows the menu translucent over the board; the live recipe is solid
   (difference 42).
4. **39**: the sample says "8 assets"; it is sample content, labelled so by the page's caption.
5. **41**: the right caption runs past the end margin (difference 47).
6. **43, 48**: the photographs keep a violet glint on the poster case's inner lip and under the
   badge's slot; the published composites show the same.
7. **44**: the floor keeps a violet reflection of the panel, though the panel now shows dark art;
   the published composite shows the same.
8. **49**: "Lucide" with "Stroke 2.4" and "Grid 24" match `icons.tsx` (all its 60 glyphs are Lucide
   at 2.4 on a 24 grid).
9. **51**: "six near names": the brand spec's record lists four (ORIVO, Orvibo, ORIVON, OVILON)
   and does not say "no exact match"; "The avoid list" has no run record (15.8).

### 15.13 Screens to check in visual QA

Every check at the narrowest and widest container the story allows (360 and 1440), Thai and
English, light and dark toolbar mode.

<!-- prettier-ignore -->
| Story | Pages | Check |
| --- | --- | --- |
| `PreviewBookInUse` (+ `End`, `Thai`, `ThaiSecond`, `ThaiEnd`, `At360`, `At360End`) | 35 to 51 | 35's list in two columns of eight; 36's seven tiles, each scene with its art and nothing of the violet face showing, the phone tile's lime button whole; 37's Thai heading marks whole; 38's two computed values and the command sheet over the board; 39's four tiles, the button text inside its button; 40 and 42 live and clipped to their frames; 41's two screens inside their glass, both captions one height and inside the margins; 43, 44, 48's art on the faces, the badge's clip and slot shown through; 45's card and its caption on one edge; 46's halves square at the seam; 47's pieces in order; 49's 16 glyphs at one stroke; 50's three arcs in ratio; 51's loops open and only the backed items |
| `PreviewBookInUseDark` | 38, 41, 45 | grounds and frame modes as their records with the dark toolbar |
| `MissingScenes`, `MissingScenesBadge` | 36 to 44, 48 | a missing scene shows its ground and the missing line, no art, no AI label, no intent button |
| `PreviewBrandbookFifth`, `Sixth`, `End` | 32 to 51 | captions: v1.6, draft on every page but 36, whose line names the mockups; footers |
| `InThaiBrandbookSixth`, `Seventh`, `End` | 32 to 51 | one-line furniture, Thai inside each page |
| `BrandbookChapter` (+ `Thai`) | the four nodes | counts 51, 12, 9, 17; opened pages 1, 14, 26, 35 |
| `PreviewBookColour` | 33 | R-S2-5: the names at 14 px, 500, over their values |

### 15.14 Proofs

In `/private/tmp/claude-501/-Users-tawatchaipetkaew-My-Work-NOXIOUS-ORIVILO/1a700de3-9f5f-41df-9e15-cdbbfd48f205/scratchpad/orv-332-design-s3/shots/`,
made in headed Google Chrome (channel chrome, a temporary profile, window at x 2000), one browser
at a time, closed after each run. The page file and the sources under `.claude/generated-images`
were never edited: every change was made in the browser's copy of the DOM or in scratch copies.
Scripts `ref.mjs`, `scenes.mjs`, `quads.mjs`, `edges.mjs`, `slot.mjs`, `th.mjs`, `contact.mjs`, the
measures `pages-35-51.json`, `scenes.json`, `th-report.json`, `en-book-report.json` and the scratch
WebP files `scenes/<id>.webp` are beside the folder.

<!-- prettier-ignore -->
| Proof | What it shows |
| --- | --- |
| `page-35-en.png` to `page-51-en.png` | the 35th to 51st sheets at exactly 1280 x 800, as published; the source of every box in 15.6 |
| `page-35-th.png` to `page-51-th.png` | the same sheets with this record's Thai set into the DOM (headings Anuphan, body Sarabun, mono lines falling back to Sarabun, no tracking); 43, 44 and 48 also on the blank scene with the Thai art laid on the quad. Each opened: 150 Thai spans, 0 flags (none wrapped past its breaks, none out of its box or the page); marks above and below whole (ใ ไ ปี ต้ ญ ุ ู on 35, 37, 41, 44, 48 and 51 looked at enlarged); 38 shows the book's 20 px and 88%. The proofs keep the sheet's drawn parts where the book has live ones (15.7) and the sheet's right caption on 41 |
| `page-43-en-book.png`, `page-44-en-book.png`, `page-48-en-book.png` | the re-encoded blank scenes with this design's English art on the measured quads at the page's scale: the art on each face, no violet face edge showing; the badge's clip and slot shown through its clip path |
| `scene-two-phones-quad.png`, `scene-poster-quad.png`, `scene-panel-quad.png`, `scene-badge-quad.png` | each re-encoded scratch WebP with its quad (lime, corners circled), the phones' screen boxes (dashed teal) and bodies (dotted orange), the badge's corner (dashed) and its hole (pink) |
| `S3-contact.png` | the seventeen English references beside the seventeen Thai proofs |

### 15.15 For the builder

#### 15.15.1 Build order inside S3: three deliverables

1. **The records, the scenes and the drawn pages.** Data module: drop the three v1.5 In use records
   and the layouts `opener`, `applications`, `checks` (with `FieldArt`, `FieldScreen`, `Opener`,
   `Applications`, `Checks`, `BookArt`'s `field` and `pieces` if nothing else reads them); add the
   seventeen records 35 to 51 (part `use`) with their layouts (15.4) and content; the four image
   records (15.2: prompt word for word, 1536 x 1024, `treatment: "photo"`, the three quads, the
   two-phones `devices`, the badge's clip, the check, the fields of open question 7 as settled);
   `ImageId`, the grounds and glows of 15.3, `ArtText.accent`'s copy form; the static folder's eight
   files; the copy of 15.9 in `en.ts` and `th.ts`. Components for 35 (`Section`), 36 (but T5's
   screen), 37, 43, 44, 45, 46, 47, 48, 49, 50, 51 and the drawn parts of 38, 39 and 41 (tables,
   captions, tiles), with each frame's box empty until deliverable 2 (no placeholder word). Stories
   and tests take the counts of 15.15.3: the walk, Thai ranges and windows, the stories that leave,
   the structure, label, glass and image tests, the quad and device unit tests.
2. **The live parts.** F36, F38 with the command sheet, F39-A, B and D, F40, F41-L and R, F42
   (15.7), and their plays in the In use part's checks: zero `img` in every frame but F42's band,
   frame modes, one intent button on 36, 41 and 42 and none elsewhere in the part, the screens
   inside their device boxes, 38's computed values.
3. **The part's own stories and every page's checks.** `PreviewBookInUse` (35 to 42),
   `PreviewBookInUseEnd` (43 to 51), `PreviewBookInUseThai` (35 to 40), `ThaiSecond` (41 to 46),
   `ThaiEnd` (47 to 51), proving with `expectRangesMeet` that the three Thai ranges cover the part
   once; `PreviewBookInUseAt360` (35 to 42) and `At360End` (43 to 51); `PreviewBookInUseDark`;
   `MissingScenes` (opens at 36, walks to 44) and `MissingScenesBadge` (48); the data plays of 15.8;
   R-S2-5 (15.10); `inkChecked` adds 37 and 44; every book play's time read again (15.15.4).

#### 15.15.2 Files that change

- `packages/design-system/src/examples/orivilo-canvas.data.ts`, `orivilo-canvas.tsx`,
  `orivilo-canvas.stories.tsx`, `orivilo-canvas.test.ts`
- `packages/design-system/src/i18n/messages/en.ts`, `th.ts`
- `packages/design-system/.storybook/static/orv-274/`: `scene-two-phones.webp`,
  `scene-two-phones.prompt.md`, `scene-poster.webp`, `scene-poster.prompt.md`, `scene-panel.webp`,
  `scene-panel.prompt.md`, `scene-badge.webp`, `scene-badge.prompt.md`, eight files, each added
  (`A`), nothing changed (row 30)

Nothing under `src/components/`, `src/tokens/`, `src/recipes/`, `src/profiles/` or `apps/web/` (row
38): the command sheet uses the recipe's classes and the command registry read only; `ToastRegion`
is not used; `PhoneBoardScreen`, `BrowserBar`, `BrowserWindow`, `SharePiece`, `Scene` and the home
screen drawing are the canvas's own and may be split for reuse inside `orivilo-canvas.tsx`.

#### 15.15.3 Counts the tests and plays hold after S3

<!-- prettier-ignore -->
| What | After S3 |
| --- | --- |
| `BOOK` pages | 51, numbered 1 to 51, frame 1280 x 800 |
| Parts | `opening` 1 to 2, `brand` 3 to 13, `logo` 14 to 25, `colour` 26 to 34, `use` 35 to 51; first pages 1, 3, 14, 26, 35 |
| Sequences | 6, 3, 2, 6, 8, 51, 2, 3 = 81 |
| Book nodes | `bb-cover` 1 / 51, `bb-logo` 14 / 12, `bb-colour` 26 / 9, `bb-use` 35 / 17; opened pages `[1, 14, 26, 35]` |
| Board | 31 nodes, 36 edges, 14 result nodes |
| Image ids | 16 (the seven kept, five glass, four scenes); each WebP at most 400 KB and 1600 px; four new prompt files |
| Glass `img` | 26 on pages 01, 03, 04, 07, 09, 14, 26, 35, 36, 37, 43, 44, 47, 48 (2, 2, 2, 2, 1, 2, 2, 2, 4, 2, 1, 1, 2, 1); 20 if 15.15.5 item 4 is answered no |
| Live frames | 17: 12 (1), 24 (2), 28 (1), 30 (1), 31 (3), 36 (1, dark), 38 (1, dark), 39 (3: light, dark, dark), 40 (1, dark), 41 (2: dark, light), 42 (1, dark); zero `img` in each but 42's band |
| Intent buttons | 1 on each of 30, 31, 36, 41, 42; 0 on the other 46 pages |
| Footer | "ORIVILO v1.6, draft" on 1 to 51 |
| Caption second line | `bookSub` on 50 pages; `bookSubUse` on 36; no `bookSubOld*` key remains |
| Labels of S3 | the **Label** cells of 15.9, found on their pages in both locales |
| Quads and devices | three upright rectangles; art boxes on the page within 1 px of 15.2.2; two screens of 15.2.4 within 1 px |
| Page 38 | "20 px", "88%" equal the frame's resolved tokens |
| Page 49 | 16 distinct `ICON_SET` names; every glyph's `stroke-width` "2.4" |
| Page 50 | sweeps 120, 200, 320; ratio 0.375 : 0.625 : 1 |
| Page 51 | four loops open; "Tested so far" holds only the backed items |
| `BOOK_WALK` | 1 to 8, 9 to 16, 17 to 24, 25 to 31, 32 to 38, 39 to 45, 46 to 51 |
| `THAI_BOOK_RANGES` | 1 to 6, 7 to 13, 14 to 20, 21 to 25, 26 to 31, 32 to 37, 38 to 44, 45 to 51 |
| `BOOK_SEQUENCE_WINDOWS` | 1 to 13, 14 to 25, 26 to 34, 35 to 42, 43 to 51 |
| Stories, new | `PreviewBrandbookFifth`, `PreviewBrandbookSixth`, `InThaiBrandbookSixth`, `InThaiBrandbookSeventh`, `DefaultSequencesBookThird`, `DefaultSequencesBookFourth`, `PreviewBookInUse`, `PreviewBookInUseEnd`, `PreviewBookInUseThai`, `PreviewBookInUseThaiSecond`, `PreviewBookInUseThaiEnd`, `PreviewBookInUseAt360`, `PreviewBookInUseAt360End`, `PreviewBookInUseDark`, `MissingScenes`, `MissingScenesBadge` |
| Stories that leave | `PreviewBookPaperEarlierEdition`, `PreviewBrandbookAt360` |

#### 15.15.4 Time

Every book play stays under 5.5 s on this Mac (CI about four times slower, 60 s a test). The S1
profile (14.14.4): a page change about 135 ms, `fontsReady` about 58 ms, an ink read about 500 ms, a
story's fixed cost about 1.2 s. S3 adds two costs to measure first: images to decode (36 holds ten,
46 four) and live boards to mount (36, 38, 40, 41, 42 and the landing on 42). The ranges above hold
at most 7 In use pages a walk and 6 a Thai range; a part story of 8 pages (`PreviewBookInUse`,
35 to 42) holds five of the six boards, so read its time first and split it at 39 if it passes
5.5 s. Report each new or changed play's time from one whole-file verbose run.

#### 15.15.5 Open for the main session

1. **The four scene records (open question 7).** No blank scene is missing: all four exist with
   their prompts (15.2.1), so no render and no image quota is needed. Not recorded beside them:
   the tool and the date, which `AiImageRecord` needs (`generatedWith`, `generatedOn`), and the
   check's `checkedBy` and `checkedOn`. I looked at each blank and found no text, no mark and no
   artwork; the check itself is yours to record. Recommendation: confirm Codex CLI and the date
   from the session that made them (their folder is named 2026-11-30; the files' own dates are
   those of a later copy, 2026-12-02); if no record confirms it, ask the owner before making any
   again, since
   the spec's default (render again) spends four images of his quota for a record line.
2. **`CommandMenu` in a frame (pages 38 and 39).** Missing: a `container` prop (as `DialogContent`
   and `ToastRegion` have) and a non-modal, already-open form. Without them it mounts in
   `document.body`, traps focus and lays a scrim over the preview. Nearest form with no component
   change: the page-local command sheet of 15.7 (the menu's recipe classes, words, registry and
   `Kbd`). Recommendation: build the sheet in S3; read row 23's "at least one `.ds-button` or
   `.ds-menu`" as also passing on `.ds-command`; keep 38's label "Real screen" (the board is live
   and the menu is the product's own recipe and commands); a later story may give `CommandMenu`
   its `container`.
3. **A live `Toast` on 39.** `ToastRegion` takes a `container`, but Radix's announcer portals the
   toast's text into `document.body` for screen readers (outside the `inert`, `aria-hidden` frame),
   so the book would announce sample content, and the Studio's toast (title, close, no app icon) is
   not the sheet's notification. Recommendation: the drawn notification with a live `Button`
   (15.7), and `book-live-1`'s line for 39 reads "a drawn notification with a live `Button`".
4. **The glass render inside the scene art (36, 43, 44, 48).** Row 26 says one `img` per page, the
   scene; the sheet's art carries `glass-front`. Recommendation: allow the glass render in the art
   (our own render, `book-glass-1`), row 26 reading "the scene and the glass render its art
   carries", row 22 counting 26 glass `img`. If no: the art draws `GiantMark` from `GEOMETRY` at
   the same box, flat violet, and the count is 20.
5. **Page 51's "Tested so far".** Two of four items have no record on this branch (15.8). Options:
   (a) show the two backed items (contrast, favicon) and leave the other two out until a record
   backs them; (b) show all four as the page does; (c) show the name screen in the record's words
   ("First name screen: four near names, not a conflict check"). Recommendation (a): it keeps the
   page's words for what is shown and claims no test without data. If the owner has the six-name
   screen or an avoid-list review, a knowledge entry under `docs/knowledge` brings the item back.
6. **Page 49's glyphs.** `ICON_SET` holds 24; the sheet's grid holds 16. Recommendation: the 16 of
   15.8 in the sheet's 4 x 4 grid; the alternative is all 24 in a 6 x 4 grid of 92 px tiles, which
   changes the sheet's composition.
7. **The spec text to follow this design** (a spec task before the builder): row 21 (the phone tile
   is a body-centred crop, not a cover crop); row 23 (item 2); row 25 (the record's `devices`); row
   26 (item 4); row 28 (item 6, item 5); row 35's story names (`PreviewBookInUseAt360` and
   `At360End`); row 33's eight Thai ranges; row 32's `MissingScenes`; `book-live-1`'s lines for 38
   and 39; rows 1 to 7 and 31 to 36 drop their interim statements and read the final values of
   15.15.3.

### 15.16 S3-1, settled (a rework of a look)

Task `ORV-332-s3-design-fix`. Sign-off finding S3-1 (task `ORV-332-s3-signoff`, PR 274, head
`9b26a46`): on the contents page 02, column 4's last name, "Not tested yet" / "ยังไม่ได้ทดสอบ", is cut
by the numeral "04" in both languages. The sign-off's suggestions S3-2 to S3-5 are follow-ups and
are not part of this section.

**What I measured.** Page px of the 1280 x 800 frame, on the static Storybook built at `9b26a46`.
Each line's ink is read from its glyphs' own metrics (the play's method below) and cross-checked by
pixel runs on 2x shots. The cause is shared by all four columns, not only column 4:

- the titles' list box starts at y .265 (212), first ink 218.6 (English), 215.4 (Thai, marks above);
- the row pitch is 23.7 (the `body-xs` line box 22.1 plus the gap 1.6);
- each numeral's box ends at y .914 (731.2); its glyph top is at 575.0, 23 px below its box top 552.

The published sheet (`orv-323-design-s1/shots/page-02-en.png`) has the list's first ink at 208, the
pitch 23.6 and the numeral glyphs from 583. So every column of the build sits 10 px lower in its list
and 8 px higher in its numeral than the sheet. Columns 1 to 3 hide it because they hold 10, 11 and 8
names. Column 4 holds 16 names. Its last name's ink, the "y" tail included, ends at 586.1, which is
11.1 px inside the "04". The sheet itself leaves only 7 px there: ink 563 to 576, numeral from 583.
The sign-off's "12 px" left out the tail of the "y". So following the sheet alone does not meet the
10 px rule, and the list goes 4 px higher than the sheet.

**Decision.** Both shared measures change, in all four columns. The row pitch does not.

<!-- prettier-ignore -->
| Row | Target | Values (fractions of 1280 x 800) | Play that proves it |
| --- | --- | --- | --- |
| R-S3-1 | on page 02, in every column and both languages, every name ends at least 10 page px above the top of its column's numeral glyph, with the four columns on one grid | the titles' list box top y .2475 (198 px; was .265, 212); the numeral's bottom edge y .925 (740 px; was .914, 731.2); unchanged: row pitch 23.7 (`body-xs`, gap 1.6), numeral size `k 3.2` and its x, "Page NN" y .150, the part name y .181, the column x .040, .276, .526, .776, the header and the footer, every ink and ground | the contents branch of the book's page play (`orivilo-canvas.stories.tsx`, `record.layout === "contents"`), in `PreviewBookOpening` and `PreviewBookOpeningThai`: the 10 px assert below for each of the four `[data-contents-column]`, and the four list tops at 198 and the four numeral bottoms at 740, each within 0.5 |

**Before and after, per column** (ink from glyph metrics, page px; "gap" = numeral glyph top minus
the lowest name's ink bottom; the dark toolbar gives the same values as the light one):

<!-- prettier-ignore -->
| Column (names) | Language | First ink, before / after | Last ink bottom, before / after | Numeral glyph top, before / after | Gap, before / after |
| --- | --- | --- | --- | --- | --- |
| 1 Brand (10) | English | 218.6 / 204.6 | 444.0 / 430.0 | 575.0 / 583.8 | 131.0 / 153.8 |
| 1 Brand (10) | Thai | 215.4 / 201.4 | 441.4 / 427.4 | 575.0 / 583.8 | 133.6 / 156.4 |
| 2 Logo (11) | English | 218.3 / 204.3 | 465.1 / 451.1 | 575.0 / 583.8 | 109.9 / 132.7 |
| 2 Logo (11) | Thai | 216.4 / 202.4 | 469.2 / 455.2 | 575.0 / 583.8 | 105.8 / 128.6 |
| 3 Colour and type (8) | English | 218.6 / 204.6 | 394.0 / 380.0 | 575.0 / 583.8 | 181.0 / 203.8 |
| 3 Colour and type (8) | Thai | 215.7 / 201.7 | 394.0 / 380.0 | 575.0 / 583.8 | 181.0 / 203.8 |
| 4 In use (16) | English | 218.6 / 204.6 | 586.1 / 572.1 | 575.0 / 583.8 | -11.1 / 11.7 |
| 4 In use (16) | Thai | 220.4 / 206.4 | 583.5 / 569.5 | 575.0 / 583.8 | -8.5 / 14.3 |

Pixel runs on the same shots agree. In English, column 4's last name runs 559.4 to 572.2 and the
numeral starts at 583.8, a gap of 11.6. In Thai the last name runs 555.9 to 569.9, a gap of 13.9.
Before the fix, the last name's run merged into the numeral's in both languages. Unchanged before and
after in all four shots: "Page NN" box top 120, the part names' box top 128.8, the header 38.4, the
footer 739.5, every column's x. Against the sheet, the numerals now sit within 1 px of it (583.8
against 583) and the lists 3.9 px above it (first ink 204.1 against 208). The part name keeps 21 px
or more of air over the list (the "g" of "Logo" ends at 183.2). In Thai the list's marks above start
at 201.2, 24 px under the part names.

**Columns 1 to 3 move, and why.** The task asked for columns 1 to 3 to stay within 1 px. Here they
move by the same 14 px (the list) and 8.8 px (the numeral) as column 4. The page is four equal
columns read by one top line, one pitch and one numeral line. A change to column 4 alone breaks that
line, so I rejected it:

- Column 4's pitch only (22.29, gap 0.19): rendered in `alt-page-02-en-light.png`. Its rows walk
  off the other columns' rows, row 8 ("Poster") 10.4 px above row 8 of column 3 ("Thai and
  Latin"). The gap ends at exactly 10.0, so the rule has no spare px.
- Column 4's list alone 21 px higher: four lists on two top lines.
- "04" alone 21 px lower: one numeral off the other three's line, its foot about 15 px from the
  footer's number.

Moving all four columns also brings the page back toward the published sheet. Spec row 38 holds:
the change is in the prototype's page code (`Contents` in `orivilo-canvas.tsx`), not in a component,
token, recipe or profile.

**The rule, for every column.** On page 02, in every column and in both languages, every name's ink
ends at least 10 page px above the top of its column's numeral glyph. The ink bottom counts
descenders and Thai marks below. Column 4 meets it with 1.7 px to spare in English. At this pitch,
a 17th name would end at 595.8, inside the "04". So a part that grows past 16 names fails the play
and comes back to design, which then decides two sub-columns or a smaller numeral. Nobody squeezes
the pitch to make it pass.

**The play's assert, in words.** Run it in the contents branch of the page play, in English and in
Thai. For each of the four `[data-contents-column]`:

1. Take the lines inside the column's list box, and the numeral line.
2. Read each line's text element. Take its computed font and line height, and its box top in page px
   (its client rect's top minus the page's, divided by page width / 1280).
3. Measure the text with a canvas `measureText` in that font.
4. Compute the baseline: box top + (line height - (`fontBoundingBoxAscent` +
   `fontBoundingBoxDescent`)) / 2 + `fontBoundingBoxAscent`.
5. A name's ink bottom is the baseline + `actualBoundingBoxDescent`. The numeral's ink top is the
   baseline - `actualBoundingBoxAscent`.
6. Expect the numeral's ink top minus the largest name ink bottom to be at least 10, with a message
   naming the column and the language.

The play also expects each list box top to read 198 and each numeral box bottom 740, within 0.5 px.
It reads glyph metrics, not boxes, for two reasons. The numeral's box top is 23 px above its glyph.
A name's box bottom is 4 to 10 px below its ink. So box tops and bottoms would miss the cut page or
fail the fixed one. Page px make the assert the same at 360 and at 1440.

**For the builder.** In `Contents` (`orivilo-canvas.tsx`), the list's `top: fy(0.265)` becomes
`fy(0.2475)` and the numeral's `bottom: fy(1 - 0.914)` becomes `fy(1 - 0.925)`. Nothing else
changes. D-02's ".265" and ".914" read as this section has them. Once this lands, a pixel diff of
page 02 against staging shows all four columns changed, which is expected.

**Proofs.** In
`/private/tmp/claude-501/-Users-tawatchaipetkaew-My-Work-NOXIOUS-ORIVILO/1a700de3-9f5f-41df-9e15-cdbbfd48f205/scratchpad/orv-332-s3-design-fix/shots/`.
I served the static build of `9b26a46` on port 6893 and shot it in headed Google Chrome with a
temporary profile (`shoot.mjs`). The fix was injected with `page.addStyleTag`: the list at `top: 198px`
and the numeral at `bottom: 60px`, on the four columns of `[data-book-page="2"]`. The measures are in
`measures.json` and `alt-measures.json`, and `runs.cjs` and `pair.cjs` sit beside the folder. I opened
each PNG.

<!-- prettier-ignore -->
| Proof | What it shows |
| --- | --- |
| `page-02-en-light.png` | the fixed page in English: four lists on one top line, "Not tested yet" whole with clear air above the "04", the four numerals on one line, the footer where it was |
| `page-02-th-light.png` | the same in Thai: "ยังไม่ได้ทดสอบ" whole above the "04", the marks above the first rows whole under the part names, no line touches another |
| `page-02-en-dark.png`, `page-02-th-dark.png` | the page with the toolbar in dark mode: the page is the same as in light (it carries its own grounds); `dialog-page-02-en-dark.png` shows it in the dark dialog with "2 / 51" and the pager's focus ring |
| `page-02-col4-before-after.png` | column 4's foot, English over Thai, before on the left (the last name under the "0") and after on the right (the last name whole, 11.7 / 14.3 px above the numeral) |
| `alt-page-02-en-light.png` | the rejected column-4-only pitch: column 4's rows drifting off columns 1 to 3 |

**Screens to check in visual QA.** `PreviewBookOpening`, `PreviewBookOpeningThai` and
`PreviewBookOpeningAt360`, page 02, light and dark toolbar. Check that every column's last name is
whole above its numeral, the four lists start on one line, the four numerals stand on one line, and
"Page NN", the part names and the footer are where 15.16 has them.
