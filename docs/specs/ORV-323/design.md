---
issue: ORV-323 (https://tpetkaew.atlassian.net/browse/ORV-323)
spec: docs/specs/ORV-323/spec.md v1.1
slice: S1 (the book's frame at 51 pages, the interim book of 31 pages, pages 01 to 25)
task: ORV-323-design-s1
version: 1.0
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
| `#D9D8D2`                                                                   | hairline on paper                            | `border.subtle(light)`                                                                                                                                                                                                                                               |
| `#34323E`, `#2A2933`                                                        | hairline on ink                              | `border.subtle(dark)`                                                                                                                                                                                                                                                |
| `rgba(255,255,255,.4)`                                                      | hairline on violet                           | `brand.signature(dark)` (40 % white on `#7A22C7` is `#AF7ADD`; the token is `#B07FEE`)                                                                                                                                                                               |
| `#85838F`                                                                   | strong rule on paper, guides                 | `border.control(light)`                                                                                                                                                                                                                                              |
| `#5B5A66` on ink                                                            | timeline, ring ticks                         | `text.secondary(light)` (a light paint on a dark ground, decorative)                                                                                                                                                                                                 |
| `#A94307`                                                                   | Draft and Open question chips on paper       | `feedback.warning.fg(light)` (`#B54708`)                                                                                                                                                                                                                             |
| `#F0A868`                                                                   | the same chips on ink                        | `feedback.warning.fg(dark)` (`#F0A060`)                                                                                                                                                                                                                              |
| `#0B0A10`, `#100F16`                                                        | deepest ground, tiles, ink dots              | `surface.sunken(dark)` (`#060509`)                                                                                                                                                                                                                                   |
| `#1E1D26`                                                                   | card on ink (23 current column)              | `surface.card(dark)`                                                                                                                                                                                                                                                 |
| `#B42318`                                                                   | the "x" of page 22                           | `feedback.danger.fg(light)`, with `CloseIcon` in `text.on-destructive(light)`                                                                                                                                                                                        |
| `#D8D7D1`, `#C9C8C2`, `#C9A8E8`                                             | page 22 low-contrast tile: ground, ring, dot | `surface.disabled(light)`, `action.primary.disabled(light)`, `text.brand(dark)`                                                                                                                                                                                      |
| `#D9F66F`                                                                   | lime dot (22, 23)                            | the `PALETTE` lime hex, a data colour as on today's palette page                                                                                                                                                                                                     |
| `rgba(30,29,38,.72)`, blur 14, rim white 18 %                               | glass card (07)                              | `surface.card(dark)` mixed at `elevation.glass.opacity`, backdrop blur `elevation.glass.blur`, rim `border.subtle(dark)`                                                                                                                                             |
| `#2A1250`, `#4A1A86`, `#5A1FA6`, `#1B1030`, `#1F1238`, `#9A3DF0`, `#5A14A0` | the grounds' glows                           | `brand.signature` mixed over the flood at the page's share (2.4)                                                                                                                                                                                                     |
| noise SVG overlay                                                           | grain on ink and violet                      | dropped (section 8)                                                                                                                                                                                                                                                  |
| `#0CBCCF`, `#722AEE`, `#5441FF`, `#FD660C`, `#D05DCF`                       | product icon colours on page 06              | not drawn (`book-market-1`); family paints in section 4                                                                                                                                                                                                              |
| teal, orange, magenta family dots                                           | page 06                                      | proposed `port.image(dark)` `#5EEAD4`, `port.profile(dark)` `#FDBA74`, `port.palette(dark)` `#F0ABFC` (the system's only teal, orange and magenta semantics). **The main session confirms before the builder uses them, or the builder stops and asks** (section 12) |

New `ArtToken` names the art needs (a data-module type, no token change): `surface.sunken`,
`surface.disabled`, `border.control`, `feedback.warning.fg`, `feedback.danger.fg`,
`action.primary.disabled`, `text.on-destructive`, and the three `port.*` names if confirmed.

### 2.4 Grounds

A ground is a flood and at most one glow. The glow's colour is a token; its share and shape are
the page's (data in the record, as a glass placement's opacity is).

| Ground   | Pages                          | Flood                                                        | Glow: colour, share, ellipse at, fade                                                                                |
| -------- | ------------------------------ | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `paper`  | 08, 11, 16, 20                 | `surface.canvas(light)`                                      | none                                                                                                                 |
| `ink`    | 06, 15, 23                     | `surface.canvas(dark)`                                       | `brand.signature(light)` .28, 70 % x 90 % at 86 % 10 %, transparent at 56 %                                          |
| `open`   | 03, 04                         | `surface.sunken(dark)`                                       | `brand.signature(light)` .60, 56 % x 78 % at 74 % 48 %, .15 at 52 %, transparent at 100 %                            |
| `open-1` | 07, 14                         | `surface.sunken(dark)`                                       | `brand.signature(light)` .75, 60 % x 80 % at 70 % 30 %, .15 at 54 %                                                  |
| `open-2` | 09                             | `surface.sunken(dark)`                                       | `brand.signature(light)` .60, 64 % x 70 % at 66 % 62 %, .15 at 52 %                                                  |
| `cover`  | 01                             | `surface.sunken(dark)`                                       | `brand.signature(light)` .75, 66 % x 90 % at 68 % 46 %, .17 at 50 %                                                  |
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
from transparent to `surface.sunken(dark)` at 72 %. Rendered sizes come from the script's views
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
| `BrowserBar` (extracted) | the window piece's tab strip and toolbar, in a mode; `BrowserWindow` uses it unchanged                                                                                                  | 24 (and the window piece) |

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
- `NotesRow` of three at y .750, x .040, .357, .673, width .260, hairline `border.subtle(dark)`:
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
  build; hairline `border.subtle(dark)`, title `label-md` `text.primary(dark)`, text `body-sm`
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
  list [.700 .246 .260]: Thoughtful, Clear, Reasoned, Never, each hairline `border.subtle(dark)`,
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
  - 110 degrees: the closed ring in `border.subtle(dark)` and the opening's arc (from 0 to 110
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
  `border.subtle(light)`.
- Furniture: header start on white `text.secondary(light)`, header end on violet
  `text.primary(dark)`; footer start on paper `text.secondary(light)`, footer end on lilac
  `text.primary(light)`.
- Art, each centred in its cell: `Logo kind="horizontal"` light, width .340; `Logo
kind="stacked"` tone one-colour, mode dark, height .132; `Logo kind="mark"` dark, height .150;
  `Logo kind="wordmark"` light, height .096.
- Captions (title `label-sm`, text `body-xs`): Horizontal at [.040 .579]; Stacked at [.604 .256];
  Mark at [.604 .589]; Wordmark at [.604 .696] (top of its cell). Inks follow each cell's ground.
- Notes cell: three notes at y .716, x .040, .216, .392, width .152, hairline
  `border.control(light)`, title `label-sm` `text.primary(light)`, text `body-xs`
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
    ("stroke 30"), "r 19", "150 × 150".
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
  `border.control(light)` .8; the lockup from `GEOMETRY` (ring `text.primary(light)`, dot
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
  at x .040, .272, .408, .496. Baseline hairline `border.control(light)` from .040 to .560 at y
  .604. Under each: "{n} px" `label-md` `text.primary(light)` at y .620, role (Master, App icon,
  Interface, Favicon) `code-md` `text.secondary(light)` at y .646.
- Two notes at y .756, x .040 and .270, width .190, hairline `border.subtle(light)`: title
  `label-md` `text.secondary(light)`, value `code-md` `text.primary(light)` (the page's order):
  Print / "8 mm", Wordmark / "Not under 20 px high".
- Violet panel: three rows at y .144, .347, .550: a one-colour `DrawnMark` of .105 w (forms
  master, 24, 16) in `text.primary(dark)` at x .640; at x .769 the name `heading-sm` and "Stroke
  {n}" `code-md`, both `text.primary(dark)`. Note `book.sizes.note`, `body-xs`,
  `text.primary(dark)`, [.640 .830 .280].
- Reference `page-21-en.png`; Thai `page-21-th.png`.

### D-22 Do not (`misuse`)

- Ground `panels`: a 3 x 3 grid of cells .333 x .333 with 1 px gaps showing
  `border.subtle(light)`; cell 1 `surface.canvas(dark)`, cells 2 to 8 `surface.card(light)`, cell 9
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
- Five columns of .200, dividers 1 px `border.subtle(dark)` at each column's left from the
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
  piece's `BrowserBar` at its own size (576 x 92 page px, no scale), `inert`, `aria-hidden`,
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
- Four tiles [x .283 .220 .351] at x .040, .274, .507, .741, `surface.sunken(dark)`, radius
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

| Part                          | Data                                                                                                                                                                            | Paint                                                                                                                                        |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Ring                          | circle r 186, stroke 2                                                                                                                                                          | `border.subtle(dark)`                                                                                                                        |
| Family ticks and names        | red 0, orange 28, yellow 55, lime 80, green 122, teal 168, blue 222, magenta 318 (the page's tick angles); tick from r 180 to 192, name at r 152, centred, `code-md` 10.5 units | tick `text.secondary(light)`; name `text.secondary(dark)`                                                                                    |
| Violet band                   | arc from 240 to 290 at r 186, stroke 46; label `book.market.violetCrowded` at (138, 264), start-aligned, `code-md` 11 units                                                     | band `brand.signature(dark)` at .35; label `brand.signature(dark)`                                                                           |
| Teal: Canva                   | dot r 12 at 168 on the ring; name under it                                                                                                                                      | `port.image(dark)` (open item 1)                                                                                                             |
| Violet: Canva's second colour | dot r 12 at 280 in the band, a dashed line (4 4) to Canva's teal dot, as the page draws Canva in two families                                                                   | `brand.signature(dark)`; line `text.secondary(light)`                                                                                        |
| Violet: Looka                 | dot r 12 at 250 in the band                                                                                                                                                     | `brand.signature(dark)`                                                                                                                      |
| Orange: Lovable               | dot r 12 at 28                                                                                                                                                                  | `port.profile(dark)` (open item 1)                                                                                                           |
| Magenta: Relume               | dot r 12 at 318                                                                                                                                                                 | `port.palette(dark)` (open item 1)                                                                                                           |
| Ink: Figma, Framer, v0        | dots r 14 at (264, 260), (324, 260), (384, 260), inside the ring; `book.market.inkCrowded` above at (324, 232)                                                                  | fill `surface.sunken(dark)`, stroke 1.5 `text.primary(dark)`; label `brand.signature(dark)`                                                  |
| ORIVILO                       | dot r 15 at the hue computed from the `PALETTE` violet (272, W8), at r 212, outside the ring; "ORIVILO" and "{hue}°" to its left, end-aligned                                   | fill `brand.signature(light)`, stroke 3 `text.primary(dark)`; name `label-md` `text.primary(dark)`, degrees `code-md` `text.secondary(dark)` |
| Product names                 | Canva, Looka, Lovable, Relume, Figma, Framer, v0 (data), `label-md`, 24 units outside their dot                                                                                 | `text.primary(dark)`                                                                                                                         |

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

| Story                                    | Pages                               | Check                                                                                                                                                                                                                                                                |
| ---------------------------------------- | ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PreviewBookOpening` (+ `Thai`, `At360`) | 01, 02                              | glass hero behind the lockup, title bottom-left on the start edge; contents' four columns from the records, 16 names in column 4 clear of its numeral; footer one line                                                                                               |
| `PreviewBookBrand` (+ `Thai`, `At360`)   | 03 to 13                            | one start edge (.040) for every text block, the Draft chip of 10 on it; page 06 has no price and its dots sit by family; page 12's board is live (zero `img`), its samples break at their own space; Thai heading marks (ใ, ไ, ปี, ต้) not clipped on 04, 07, 09, 13 |
| `PreviewBookLogo` (+ `Thai`, `At360`)    | 14 to 25                            | every mark is `.ds-logo` or `GEOMETRY` SVG; ladder of 21 on one baseline; 22's title on the start edge; 23's five marks on one line, the current column lighter; 24's two live tabs light and dark; 25's times from the duration tokens                              |
| `PreviewBrandbook`                       | 1, 2, the last; PageDown and PageUp | count "1 / 31" in S1, caption title and second line per page; PageDown 1, 3, 14, 26, 29                                                                                                                                                                              |
| `BrandbookChapter` (+ `Thai`)            | the four nodes                      | titles and counts of 1.3; each opens its first page                                                                                                                                                                                                                  |
| `Dark`                                   | 01                                  | the page's grounds unchanged by the toolbar mode                                                                                                                                                                                                                     |
| `MissingImages`                          | 01, 03, 04, 07, 09, 14              | no glass `img`; ground and text kept                                                                                                                                                                                                                                 |
| Interim pages                            | 26 to 31                            | footer "ORIVILO v1.5", header "03 Colour and type" / "04 In use", openers' numerals 03 / 04 and their lists from the records, caption's earlier-edition line                                                                                                         |

---

## 8. Differences from the page, each with the rule that requires it

| #   | The page                                                                                     | The book                                                                                                       | Rule                                                                                                                                  |
| --- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | page 12's nodes and page 24's tabs are drawn HTML                                            | live `CanvasNode`s on a present board; the window piece's tab strip in two modes                               | `book-live-1`                                                                                                                         |
| 2   | page 12's ground is ink with a glow and a dot grid                                           | the live board's own ground and grid (`surface.board(dark)`, `canvas.grid`)                                    | `book-live-1`                                                                                                                         |
| 3   | page 24's second tab "New tab"                                                               | not drawn; the piece's tab strip shows its own plus                                                            | `book-live-1` (the window piece's tab)                                                                                                |
| 4   | hex colours                                                                                  | tokens per 2.3; glows as token mixes at the page's shares                                                      | design-system.md "No hex, rgb, raw radius, shadow"; the canvas's own rule that colour in the art is a token name and a mode (`Paint`) |
| 5   | `#F4F4F0` and `#FFFFFF` for type and rings on dark                                           | `text.primary(dark)` `#F2F1EC`                                                                                 | as 4; the `Logo` ink is `--cmp-logo-ink`                                                                                              |
| 6   | lilac `#EADCFB` text on violet                                                               | `text.primary(dark)`                                                                                           | as 4 (no lilac text token; `text.secondary(dark)` on violet fails 4.5)                                                                |
| 7   | text at opacity .75, .8, .85, .9                                                             | the ground's primary or secondary text token, no opacity                                                       | as 4; contrast measured on real pairs (design-system.md)                                                                              |
| 8   | grain overlay, an SVG data URL in CSS                                                        | dropped                                                                                                        | `book-live-1` (no CSS `url()`), design-system.md (no raw values)                                                                      |
| 9   | blur 1.5cqw (19.2) on glass copies                                                           | `elevation.glass.blur` (14)                                                                                    | as 4                                                                                                                                  |
| 10  | glass card rim, white at 18 %                                                                | `border.subtle(dark)`                                                                                          | as 4                                                                                                                                  |
| 11  | chip radius .4cqw (5.1)                                                                      | `shape.check` (4)                                                                                              | as 4                                                                                                                                  |
| 12  | page px sizes (12.2, 30.7, 37.1, 42.2, ...)                                                  | the type scale or `k` 0.8 to 5 (2.2)                                                                           | DESIGN.md §4; the canvas's `ArtText` test (k from 0.8 to 5)                                                                           |
| 13  | negative letter-spacing on Latin headings and numerals                                       | none                                                                                                           | DESIGN.md §4 (no tracking on Thai; tokens carry 0 em) and design-system.md                                                            |
| 14  | English only                                                                                 | English and Thai from the catalog; the 16 Thai samples as data in both locales                                 | `book-text-1`                                                                                                                         |
| 15  | caplines, chips, intro, toggle                                                               | not brought, so no other brand's name enters the repo                                                          | `book-text-1`                                                                                                                         |
| 16  | page 06 prices "Pro 18 USD a month", "20 and 65 USD once", "25 USD a month" and icon colours | names and families only; dots on family places                                                                 | `book-market-1` (owner, 2026-12-02)                                                                                                   |
| 17  | page 10's Draft chip 12.8 px right of the edge; page 22's title centred                      | both on the start edge                                                                                         | owner's graphic rule "one left edge" (designer standard "one start edge")                                                             |
| 18  | the cover's and openers' marks with fixed strokes                                            | `Logo` picks its form by its height (`logo-size-1`); the ladder of 21 draws forms 24 and 16 from `RING_STROKE` | `book-glass-1`, row 13                                                                                                                |
| 19  | page 12's Suggest sample wraps inside "หน้าจอจริง"                                           | breaks at the sample's own space                                                                               | owner's rule on hand-broken Thai lines                                                                                                |
| 20  | page 02 and the openers list the final book                                                  | in S1 they list the records (26 to 31 are v1.5 pages)                                                          | `book-structure-1`                                                                                                                    |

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
   `Chip`, `DrawnMark` extended, `BrowserBar` extracted with `BrowserWindow` unchanged in look.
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

| What                | After S1                                                                                                                                      |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `BOOK` pages        | 31, numbered 1 to 31, frame 1280 x 800                                                                                                        |
| Parts               | `opening` 1 to 2, `brand` 3 to 13, `logo` 14 to 25, `colour` 26 to 28, `use` 29 to 31                                                         |
| First pages         | 1, 3, 14, 26, 29 (PageDown order)                                                                                                             |
| Sequences           | 6, 3, 2, 6, 8, 31, 2, 3 = 61                                                                                                                  |
| Book nodes          | `bb-cover` 1 / 31, `bb-logo` 14 / 12, `bb-colour` 26 / 3, `bb-use` 29 / 3; opened pages `[1, 14, 26, 29]`                                     |
| Board               | 31 nodes, 36 edges, 14 result nodes                                                                                                           |
| Image ids           | 12: the seven kept + `glass-front`, `glass-hero`, `glass-close`, `glass-low`, `glass-side`                                                    |
| Glass `img`         | 11 on pages 01, 03, 04, 07, 09, 14 (2, 2, 2, 2, 1, 2)                                                                                         |
| Live frames         | page 12: 1 frame, 4 `CanvasNode`s, 0 `img`; page 24: 2 frames (`light`, `dark`), 0 `img`                                                      |
| Intent buttons      | 0 on pages 1 to 25                                                                                                                            |
| Footer              | "ORIVILO v1.6, draft" on 1 to 25; "ORIVILO v1.5" on 26 to 31                                                                                  |
| Caption second line | `bookSub` on 1 to 25; `bookSubOld` on 26, 27, 28, 29, 31; `bookSubOldUse` on 30                                                               |
| Page 06             | hue 272 computed; no `/USD\|\$\s?\d/` in any book string                                                                                      |
| Page 11             | bar widths in the ratio 65 : 70 : 80 : 70 : 65, read from `b-pers`                                                                            |
| Page 25             | times 0, 120, 200, 320 from the duration tokens                                                                                               |
| `THAI_BOOK_RANGES`  | two ranges covering 1 to 31 with no gap (for example 1 to 16 and 17 to 31)                                                                    |
| Stories             | `PreviewBookOpening`, `PreviewBookBrand`, `PreviewBookLogo` with `Thai` and `At360` twins; `PreviewPhoneBoardBrandbook` at page 30, "30 / 31" |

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
4. **PageDown and PageUp** are a frame addition no row names. One play line in `PreviewBrandbook`
   covers them; drop them if the main session wants no new key.
5. **Two new interim keys** (`preview.bookSubOld`, `preview.bookSubOldUse`) are labels for S1 and
   S2 only; they leave in S3 with the last v1.5 page.
