# ORV-345 design: the knowledge entries (page 2) and the node map (page 3)

Card: ORV-345, a slice of ORV-317. Spec: `docs/specs/ORV-345/spec.md` v1.0, rows 16 to 21, which copy
rows 16 to 21 of `docs/specs/ORV-317/spec.md` v1.6 with the rules `knowledge-page-source-1`,
`knowledge-page-copy-1`, `node-map-source-1`, `node-map-form-1` and `knowledge-page-links-1`. Story
titles `Examples/Knowledge: Knowledge entries` and `Examples/Knowledge: Node map`. Page 1 keeps
`docs/specs/ORV-317/design.md` (rows D1 to D17); the only change to page 1 here is the look of its
knowledge id as a link (row 19, E13). Rows 18, 22 and 23 render nothing and have no design row.

## The ask and the decision

A person reads the colour node's knowledge entries one by one, and can tell where each entry is used;
on a second page they read the node map as a list. Both pages are reference pages read from the
engine's code: calm, dense where the data is dense, and the same frame as page 1.

Decision, page 2: one row tile per entry, the Row list of the catalog (DESIGN.md section 6: "a list of
records read one by one"). Each tile is a white tile on the grey canvas with an 8 px gap and no
divider, so ten or more entries read apart by the tonal step alone. Inside a tile, the id is the
heading; under it a narrow rail holds the five facts (kind, severity, status, confidence, basis) as
term and word, and the wide column holds what the entry says (the statement, do, avoid), where it
comes from (sources) and where it is used. Everything is visible at once: nothing is one choice away,
because the rows' render tests read every value without a screen and a closed Collapsible renders no
children. The entry asked for from page 1 carries a 4 px ink bar on its start edge, beside
`aria-current="true"`.

Decision, page 3: one row tile per node in the code's order, in the same list form, each tile three
columns at desktop (who the node is, what it requires, whether it has a view) and one column at 360.
The colour node's tile adds its rules, its knowledge entries and the one link of the page. The ids
with no node sit after the list on a sunken well, not in tiles, so they cannot be read as part of the
map. The page draws the list alone, no canvas board (reason in N1).

## 1. Structure

Page 2 at 1440 (root 1408, content capped at 1200):

```
Knowledge entries of the colour node                         (h1, PageHeader)
Note (row 16), 16 secondary, 65ch

+--------------------------------------------------------------------------------+
| color.audit-the-category                                   (h2, 20 / 500)     |
| Kind        Principle     | Record each competitor's dominant hue. ... (16)    |
| Severity    Should        |                                                    |
| Status      Draft         | Do                          Avoid                  |
| Confidence  0.6           | Audit the category ...      Pick the signature ... |
| Basis       One source    |                                                    |
|   (rail, 18rem)           | Sources                                            |
|                           | brand-ci-method.md 5.1                             |
|                           | Team document   Licence In our own words           |
|                           | How to choose brand colors / Article   Licence ... |
|                           | https://madegooddesigns.com/... (opens in a new tab)|
|                           |                                                    |
|                           | Where it is used                                   |
|                           | Each id opens the colour palettes page.            |
|                           | Rules that cite it                                 |
|                           | color.signature.lime-warm  color.signature.cyan... |
|                           | Palette roles that cite it, in ORIVILO's palette   |
|                           | brand.signature  brand.ink  brand.dot-small ...    |
+--------------------------------------------------------------------------------+
  8 px gap, next tile; ten tiles today
```

Page 3 at 1440:

```
Node map                                                     (h1, PageHeader)
Note (row 20)

+--------------------------------------------------------------------------------+
| Situation        | Requires nothing: a starting point         | Has a view ... |
| situation        |                                            |                |
| Node 1           |                                            |                |
+--------------------------------------------------------------------------------+
| Colour           | Requires                                   | Has a view ... |
| color            | Competitive frame and Brand personality    |                |
| Node 15          |                                            |                |
|                  | Rules                                                       |
|                  | color.signature.lime-warm  color.signature.cyan-warm-...    |
|                  | Knowledge entries                                           |
|                  | color.audit-the-category  color.hue-families ...            |
|                  | Open the colour palettes page   (link)                      |
+--------------------------------------------------------------------------------+
  twelve tiles today, then 48 px, then:
+================================================================================+
|  Named in the code, not a node yet               (h2, sunken well, radius 24)  |
|  The brand guidebook names these steps. ...                                    |
|  Logo mark          Research and audits        Verbal identity                  |
|  logo-mark          audit                      verbal                           |
|  ... three columns, nine ids, no links                                         |
+================================================================================+
```

At 360 (the 328 frame of row 10) both pages are one column: page 2's rail stacks above the statement,
do above avoid, and every link list wraps; page 3's three columns stack in the spec's reading order
(name, id, number, requires, view) and the well's three columns become one.

## 2. Rows the builder builds

Every colour, line and ground is a semantic token named in the row; no hex, radius or font value of
the page's own. The tile's ground, radius, rim, padding (12 px block, 16 px inline) and the 8 px gap
come from `RowList` and `Row` (catalog `application/row-list`, `RowProps`: a static row with `title`
only, no `href`, no `onClick`, so it renders an `li` and passes `data-*`, `aria-current` and
`className` through to it). Data attributes named here are for plays and tests only.

Two helpers serve every row:

- **`Phrases`**: the one exported from `color-view.tsx`, built on `phraseParts` in `business-text.ts`
  (ASCII white space splits, a no-break space and a word joiner do not). The builder imports it; no
  third copy is written. Page 1 keeps its own local helper (its rows are out of scope).
- **`KNOWLEDGE_LINK`**: one exported class constant in `knowledge-entries.tsx`, read by page 3's view
  and page 1's view (E9).

<!-- prettier-ignore -->
| # | What | Target | How a play or test holds it |
| --- | --- | --- | --- |
| E1 | Page frame (both pages) | Stories `layout: "padded"`. The view's root is one `div`: `@container mx-auto flex w-full max-w-[75rem] flex-col gap-12 text-pretty`, page 1's frame plus `text-pretty`, which every `Phrases` part inherits (E12). Children in order: `PageHeader` (level 1) with `title={<Phrases text={title} />}` and `description={<Phrases text={note} />}`, then the list (E2 or N2), then on page 3 the apart well (N5). No limits line, no count of entries or nodes anywhere (row 16: "no count of entries is shown"). The ground is the story surface (`surface.canvas`); the view sets none | `Default` plays: the `h1` and the note equal the catalog strings |
| E2 | Entry list (row 16) | `RowList as="ul" data-entries` (density `comfortable`). One `Row` per entry of `COLOR_KNOWLEDGE`, in its order, with `data-entry={entry.id}`, `className="@container relative scroll-mt-4"` and `title` the entry body (E3); no `meta`, `lead` or `end`. How one entry reads apart from the next: each is its own tile on `surface.card` (the row tile's ground on the canvas) with the row rim, 8 px from the next (measured: 8.0 between two tiles at 1440); no divider, no stroke, no card inside a card | `Default` play: the first and the last `[data-entry]` ids equal `COLOR_KNOWLEDGE[0].id` and the last id. One query each |
| E3 | Entry body | `div flex flex-col gap-4 @[52rem]:p-2` (with the row's own padding: 16 px at 360, 24 px inline from a tile of `52rem`). First the id: `h2 m-0 font-display text-heading-sm text-text-primary wrap-anywhere`, the id as text, not through `Phrases`. Then `div grid gap-x-8 gap-y-6 @[52rem]:grid-cols-[18rem_minmax(0,1fr)]`: the facts (E4) in the rail, then `div flex min-w-0 flex-col gap-6` holding the statement (E5), do and avoid (E6), sources (E7) and where it is used (E8), in that order. Below a tile of `52rem` the rail stacks above the column, 24 px apart. Two start edges per tile: the id and the facts on the tile's content edge, the rest on the column's edge | `Narrow` play: `expectFitsAt360` |
| E4 | Facts (row 16) | `dl m-0 grid grid-cols-[max-content_minmax(0,1fr)] content-start gap-x-4 gap-y-1`, five pairs in this order: "Kind" with the `kind` word, "Severity" with the `severity` word, "Status" with the `status` word, "Confidence" with `String(entry.confidence)` (the number as the code holds it: `0.6`, `0.85`, no rounding, no percent, no number formatter), "Basis" with the `confidenceBasis` word. `dt` `text-label-md text-text-secondary`, `dd` `m-0 text-label-md text-text-primary`, both through `Phrases`. Words only, no Badge and no colour: every status today is "Draft", and ten identical badges would be noise; "Must" is a word, not a danger colour. The same grid at every width (the widest Thai term, "ที่มาของความมั่นใจ", and the widest Thai word, "ทำได้ตามความเหมาะสม", share one line in the 18rem rail and in the 294 px tile) | Row 16's first test (the words through `knowledge-page-copy-1`) |
| E5 | Statement (row 16) | `p m-0 max-w-[65ch] text-body-md text-text-primary data-statement`, the statement through `Lang` (E10). The largest text after the id: it is what the entry says | `Default` play: the first and last statement equal the engine's `statement.en` |
| E6 | Do and avoid (row 16) | `div grid gap-x-8 gap-y-4 @[40rem]:grid-cols-2`, do first. Each part: `div flex min-w-0 flex-col gap-1` holding `h3 m-0 text-label-md text-text-secondary` ("Do", "Avoid", through `Phrases`) and `ul m-0 flex list-none flex-col gap-1 p-0`, one `li max-w-[65ch] text-body-sm text-text-primary` per line, through `Lang`. No tick, cross, green or red: the heading word carries the meaning | Row 16's first test |
| E7 | Sources (row 16) | `section flex flex-col gap-2`: `h3` as E6 ("Sources"), then `ul m-0 flex list-none flex-col gap-3 p-0`, one `li flex min-w-0 flex-col` per source in the code's order: (a) the title as the code holds it, `span text-label-md text-text-primary wrap-anywhere`, not through `Phrases`; (b) a meta line `span flex flex-wrap gap-x-4 text-body-sm text-text-secondary` holding, each in its own `span`, the source kind word, then "Retrieved {date}" filled with `retrievedAt` as the code holds it (only when present; no source holds one today), then the licence: the term "Licence" and, after one space, `span text-text-primary` with the licence word (16 px between groups, one space inside a group: proximity, no colon added to the copy, no middot); (c) when the code holds a URL, the link (E9) with `self-start wrap-anywhere text-body-sm`, `target="_blank"`, `rel="noopener noreferrer"`, `data-source-link`, whose content is the URL, one space, then `<Phrases text={newTab} />`: the note sits inside the `a`, so the link's name says it opens a new tab. No icon after the link (DESIGN.md section 9 item 4) | Row 16's first test: each URL is the `href` of an `a` |
| E8 | Where it is used (row 17) | `section flex flex-col gap-2 data-where-used`: `h3` as E6 ("Where it is used"). When no rule and no role cites the entry: one `p m-0 text-body-sm text-text-secondary` with "No rule and no palette role cites this entry.", nothing else. Otherwise: the line "Each id opens the colour palettes page." as that `p`, then `dl m-0 flex flex-col gap-3` with two pairs, each `div flex flex-col`: `dt text-body-sm text-text-secondary` ("Rules that cite it", then "Palette roles that cite it, in ORIVILO's palette", through `Phrases`; one step quieter than the `h3`, 400 against 500) and `dd m-0`, holding either `span text-body-sm text-text-secondary` "None", or `ul m-0 flex list-none flex-wrap gap-x-4 p-0` with one `li min-w-0 max-w-full` per id, each the link (E9) with `wrap-break-word text-label-md`, `target="_top"`, address page 1's `Default` story. Stacked at every width, so the ids start on the column's edge; the densest entry today (`color.warm-leans-hue`, 11 rules and 35 roles) wraps to 4 and 6 lines at 1440 | `WhereUsed` play as row 17 |
| E9 | The link form and its room (pages 1, 2 and 3) | Rewritten 2026-12-08, after the second sign-off of PR 292 (finding F3: the rule of the first rewrite, F2, measured the line box, and Thai upper marks rise above it). A plain `a`, never the Button. The shared string is unchanged: `KNOWLEDGE_LINK = "-mx-1 inline-block rounded-check px-1 py-1 text-text-link underline-offset-4 hover:text-text-link-hover hover:underline"`, plus the wrap mode of the row that uses it (`wrap-break-word` for ids, `wrap-anywhere` for a URL). The box is 4 px round the text line on every side and is pulled back inline only, so the text stays on the column's edge; the global `:focus-visible` rule draws the 1 px `focus.ring` line on the box edge and the halo reaching 4 px out from it (DESIGN.md section 7) on the `shape.check.radius` corners; the view adds no focus style. **The rule is on ink: with keyboard focus on a link, the outer edge of its halo stays at least 2 px clear of the glyph ink of the nearest line over it and of the nearest line under it, inside the halo's columns, for the worst glyph that line can hold.** What a line can hold: a line of copy or engine text (a statement, a term, a label, a source's meta line or title) can hold Thai; its tallest stack, a consonant with an upper vowel and a tone mark (ขึ้น, ฟื้น, ซื้อ, and ที่ of the sign-off), rises up to 1.5 px above its 14 / 23.8 line box, and its deepest lower mark (ฎู, ฏู) sinks up to 1.2 px under it (read from pixels at 2x, Sarabun through the type tokens, light and dark, 1440 and 360). A line that holds an id, a rule id or a role path holds the engine's slug only (`a` to `z`, digits, `.` and `-`): its ink stays at least 3.3 px inside its line box at the bottom (gjpqy) and 6.5 px at the top (bdfhkl). Hence the room between the link's line box and its neighbour's: beside a label, 0 px (the first line on the label's line, E13); over or under a line that can hold Thai, 12 px (4 of box, 4 of halo, up to 1.5 of mark, 2 clear, on the 4 px scale); over or under an id line, 8 px (box and halo end at its line box, its ink 3.3 px further). Where a place has less, the place adds the room, never the shared string. Every place a link sits, what it needs, and the least clear distance from the halo edge to the ink in the proof of 2026-12-08 (real text / the worst stack injected into the neighbour, `ขึ้นฟื้นซื้อ ฎูฏู` on a Thai-capable line, `bdfhkl.gjpqy` on an id line): (1) page 1, an opened reason's first id beside "Because" (container 48rem and wider): 0.0 px to the label; over it in its column the rules list, an id line 12 px up: none, 7.5 / 7.5. (2) The same id under "Because" (narrower, the term above): a Thai-capable line 12 px up through the `dl`'s `gap-y-3`: none, 5.5 / 3.0. (3) An id over its statement: a Thai-capable line, 8 px at the head (the sign-off: 1.5 into the halo): the reason item takes `gap-3` (E13 c), 2.5 / 3.0. (4) The next item's id under the statement before: a Thai-capable line, 16 px at the head, now 24 (E13 d, for the grouping; 16 already holds): 18.5 / 15.0. (5) The contract list, an id beside its role path (48rem and wider): 0.0 px; under the role path (narrower): an id line 8 px up (`gap-y-2`): none, 3.5 / 3.5. (6) Two ids in one contract cell (`gap-2`, a stress row of two): id lines 8 px apart: none, 3.5 over and 5.5 under; the last id's halo ends 4 px short of the next row's divider, inside the row's padding: none. (7) Page 2, the first row of where-used ids under their term: a Thai-capable line, 8 px at the head: the `ul` takes `pt-2` in place of `pt-1`, 5.5 / 3.5 (4 px less at the head: the worst stack 0.5 into the halo). (8) A wrapped row of ids under the row before, boxes meeting: id lines 8 px apart: none, 3.5 over, 5.5 / 6.0 under. (9) The last row of rule ids over the roles term: a Thai-capable line 16 px down (`gap-3` plus the box): none, 7.5 / 7.0. (10) A source URL under its meta line: a Thai-capable line, 8 px at the head: the link takes `mt-2` in place of `mt-1`, 7.5 / 3.0 (4 px less at the head: the worst stack 1.0 into the halo). (11) A source URL over the next source's title: a Thai-capable line 16 px down: none, 14.0 / 6.5; after the last source the halo ends 20 px above the line box of "Where it is used". (12) Page 3, the colour node's link under the last id line: 16 px up: none, 14.5 / 12.0 (read on `InThai`; the `ColourNode` play leaves the link focused); its halo ends 9 px inside the tile's edge. The link's own glyphs sit 7.0 px (Thai) to 11.1 px (Latin) inside its box top, read from glyph bounds. Height: page 1 grows 4 px per reason item and 8 px per gap between items (E13); page 2 4 px per non-empty id list and per source link (76 px on each page 2 story: 15 lists and 4 links, measured 76); page 3 0 px; nothing moves sideways (every link's x, width and height equal before and after on all 24 renders) and nothing scrolls sideways. Rest: link ink, no underline; hover: `text.link-hover` and an underline; no visited, selected or disabled state. Why not 12 px beside every link: an id line cannot hold a Thai mark and 8 px keeps it 3.5 px clear, so 12 would add 4 px per wrapped id row and per contract id for no ink. Why not a smaller box or halo: the box is the shared string and the halo the global focus rule; the room belongs to the place. Why not `-my-1` in the shared string: page 2's box then crossed the term's line and page 3's link rose off the tile's rhythm (first rewrite). Why not `Button variant="link" asChild`: its recipe sets `white-space: nowrap` and `padding-inline: 0`, so its focus line touched the glyphs and a URL could not wrap inside the 294 px tile. The proof: the worktree's static Storybook build of head 1fe3700 served from a copy, the four class changes injected as CSS (`page.addStyleTag`), headed Chrome at 2x, page 1 `InThai` and `Reasons` (reasons opened), page 2 `InThai` and `WhereUsed`, page 3 `InThai` and `ColourNode`, light and dark, 1440 and 360, keyboard focus on a link in each place | `ColourNode` play (Tab reaches the link); computed style `padding-top` 8px on a where-used `ul` and `margin-top` 8px on `[data-source-link]`. The ink check, one helper over every place of the list in the `InThai` play of each page and in `Reasons`, read from glyph bounds so it needs no screenshot; the layout and the baseline read the same on every runner, while the fixture's glyph bound is the outline on macOS and snapped to whole pixels on the Linux runner, so a reading moves by up to half a pixel per edge between them (Narrow, id 1 of 6: 2.4 on the runner, 2.8 on macOS, against 2.3): the halo edge is the link's `getBoundingClientRect()` top less 4 and bottom plus 4 (the halo's reach); the neighbour's line box is its last line (over) or first line (under), from its rect and computed `line-height`; its ink is the fixture laid on that line box, `measureText` of `ขึ้นฟื้นซื้อ ฎูฏู` for a line that can hold Thai or of `bdfhkl.gjpqy` for an id line, in the neighbour's computed font, the baseline at the line box top plus half of `line-height` less `fontBoundingBoxAscent + fontBoundingBoxDescent`, plus `fontBoundingBoxAscent` (as `expectContentsClear` in `orivilo-canvas.stories.tsx`). It wants, from the halo edge to the fixture's glyph top under the link, at least 3.5 px on a line that can hold Thai and 3.7 on an id line, and from the fixture's glyph bottom to the halo edge over it at least 2.3 px: the 2 px bound plus what a glyph bound reads short of the drawn ink in the proof, up to 1.5 px at the top of a Thai-capable line (100 readings), 1.7 at the top of an id line (340) and 0.3 at the bottom of any line (350). On this row it reads 3.9 under every Thai-capable place and 2.8 to 2.9 over one, 6.7 under and 3.4 over an id line; on the head it reads 4 px less at (3), (7) and (10), and fails there. The shots of `.orivilo/runs/ORV-345/ORV-345-design-r2/screenshots/` |
| E10 | A line in the other language (row 16) | A `Lang` helper in the view: when the line holds the page's language, `<Phrases text={line[locale]} />`. Otherwise the other language in `span lang={other}` through `Phrases`, then `span block text-body-sm text-text-secondary data-other-language` with the note ("Shown in Thai: the code holds no English text for this line." on the English page, "แสดงเป็นภาษาอังกฤษ เพราะโค้ดไม่มีข้อความภาษาไทยของบรรทัดนี้" on the Thai page), through `Phrases`. No entry needs it today; the stress shots show it on a statement and on a do line | Row 16's first test may pass a one-language entry to the data function |
| E11 | The entry asked for (row 19, `AtEntry`) | The view takes `entry?: string`. The matching tile gets `aria-current="true"` and, as the first child of its body, `span aria-hidden="true" data-asked-mark className="absolute inset-y-4 start-1 w-1 rounded-round bg-border-strong"`: a 4 px ink bar on the tile's start edge, 16 px short of its top and bottom. On mount the view calls `scrollIntoView({ block: "start" })` on that tile, with no `behavior: "smooth"`, so reduced motion holds with nothing to switch off; `scroll-mt-4` leaves 16 px above it. Focus is not moved. Why this mark: selection is the selection ground with one violet line all round (DESIGN.md section 7, row tile), focus is a violet line with a halo all round; the bar is a shape on one edge, in ink, with no ground change, so it reads as neither and spends no brand colour. Measured: `border.strong` on `surface.card` 18.12 to 1 light, 14.75 dark (DESIGN.md 3.1 hexes) | `AtEntry` play as row 19; one `[aria-current]` on the page |
| E12 | Thai lines (rows 16, 17) | Every catalog string and every engine line (statement, do, avoid) is rendered through `Phrases`; ids, role paths, rule ids, source titles, URLs and numbers are not. `text-pretty` on the root (E1) moves the break inside a phrase longer than the line: measured at 328 in Thai, it turned "สำหรับสีลาย / เซ็น" into "สำหรับสี / ลายเซ็น", "แบรนด์ / ใด" into "สำหรับ / แบรนด์ใด" and "ตัวอักษรสี / อ่อน" into "ตัวอักษร / สีอ่อน". Three copy strings need a no-break space or a word joiner (needs decision 1 to 3). Two breaks inside a compound word remain in engine text at 328 (needs decision 4). No `letter-spacing` and no `text-transform` anywhere; `word-break: keep-all` has no effect on Thai in Chrome (page 1's D14) | `Narrow` play: `expectFitsAt360` and `expectNoGlyphClip` on `[data-statement]` of the first entry |
| E13 | Page 1's knowledge id as a link (row 19) | Rewritten 2026-12-08, after the second sign-off of PR 292 (finding F3, on E9's rule on ink; the first rewrite, F2, put the id on its label's line). Both places of page 1 that hold a knowledge id, an opened reason (a role's and a decision's `Reasons`, beside "Because") and the "Left at the contract value" list (beside the role path), go through the one `KnowledgeId`. When the view is given the link, its `span` becomes `a` with `${KNOWLEDGE_LINK} -my-1 self-start wrap-break-word` plus the size it has today (`text-label-md` in a reason, none in the contract list), `target="_top"`, the address of `knowledge-page-links-1` item 3. `-my-1` pulls the block padding back as `-mx-1` pulls the inline: the link takes its text line's height in the flow, 23.8 px, the span's height on staging, and its first line sits on the label's line (E9); the box keeps its 4 px all round. `self-start` keeps the focus box on the id, not the column. The containers give the room E9's rule asks for, each only when the ids are links (`link !== undefined`), so the build without page 2 keeps the span layout as built: (a) the contract row `li` (a grid) adds `gap-y-2`, so under 48rem, where the role path (an id line) stands above its id, 8 px lie between the two lines; (b) the contract id cell (`span flex flex-col`) adds `gap-2`, so two ids (id lines) stack 8 px apart and their boxes meet without overlapping; (c) a reason item (`li flex flex-col`) adds `gap-3`, the statement (a line that can hold Thai) 12 px under its id; (d) the reason list `ul` takes `gap-6` in place of `gap-3`, so an item (id and statement 12 apart) reads apart from the next (24 apart, the one to two of the first rewrite); at 16 the two gaps read as one even column (the proof's shots `p1-reason-list-items16-*` against `p1-reason-list-items24-*`). Heights against staging: a contract row at 48rem and wider is 47.8 px, as staging, each further id adds 31.8 (staging 23.8); under 48rem a row is 8 px taller than staging; each reason item is 12 px taller than staging (the head of PR 292: 8) and items sit 24 px apart (staging 12, the head 16), so an opened reason of n ids is 4n + 8(n - 1) px taller than the head, 64 px for six ids. Measured in the proof of 2026-12-08 (E9; light and dark, English and Thai, 1440 and 360): the first id line sits 0.0 px from its label in every contract row and under "Because" at 1440; `InThai` with its two reasons opened (five and six ids) grows 116 px, as computed, `Reasons` 116 at 1440 and 64 at 360; nothing moves sideways; the halo clears the ink of every statement under an id by 2.5 px at least (the head: 1.5 into it) and the worst stack by 3.0. Without the link the `span` stays as built | `Reasons` play as row 19; a play may compare the bottom of the label's and the first id line's `getClientRects()[0]`, equal within 0.5 px; computed style `row-gap` 12px on a reason `li` that holds a link and 24px on its `ul`; E9's ink check on each id over its statement and under the statement before |
| E14 | Stories | `Default` (English), `InThai`, `WhereUsed`, `AtEntry` (`args: { entry: <last id of COLOR_KNOWLEDGE> }`), `Dark` (`globals: { mode: "dark" }`), `Narrow` (Thai; the view inside `div data-narrow className="w-[328px] max-w-full overflow-hidden"`, page 1's decorator) | Each play asserts named elements only (`palette-page-timing-1`) |
| E15 | Modes and profiles | Every text, line and ground is a token named above; the stage's mode and the toolbar's profile reach them through the boundary; nothing in the view reads a mode | `Dark` play: `[data-entries] > li` background equals `--ds-surface-card` resolved on the dark stage |
| N1 | Page frame | E1, with the node list (N2) and the apart well (N5). The page draws the list alone, no canvas board: `node-map-form-1` says the map "draws no graph: no canvas board and no lines between nodes", the Out of scope list repeats it, and the main session's ruling asks for a map that reads as a list by keyboard and by a screen reader. A board beside the list would give the same links a second reading order and a second keyboard model | `Default` play: no `.react-flow` element in the canvas |
| N2 | Node list (row 20) | `RowList as="ul" data-nodes`, one `Row` per node of `node-map-source-1` in its order (the business nodes, then the foundation nodes), `data-node={id}`, `className="@container"`, `title` the item (N3). No group headings: the spec gives no words for the two groups, the code's order already puts the business nodes first, and each item's requires line carries the structure | `Default` play: `[data-node]` count equals the nodes of `node-map-source-1` |
| N3 | Node item (row 20) | `div grid gap-x-8 gap-y-3 @[44rem]:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_minmax(0,13rem)]`, three cells in DOM order. (a) Identity, `div flex min-w-0 flex-col`: the name, `h2 m-0 font-display text-heading-sm text-text-primary` through `Phrases` (`nodeTitle`); the id, `span text-body-sm text-text-secondary wrap-anywhere`; the number line `data-number`: "Node {number}" in `text-label-md text-text-primary`, or "No node number in the code" in `text-body-sm text-text-secondary` (a missing value is quieter than a value), both through `Phrases`. A node with no word: the `h2` holds the id and the id line is left out. (b) Requires, `data-requires`: `dl m-0 flex min-w-0 flex-col` with `dt text-label-md text-text-secondary` "Requires" and `dd m-0 text-body-sm text-text-primary` with `listOfNodes` through `Phrases`; a node that requires nothing shows in its place one `p m-0 text-body-sm text-text-secondary` "Requires nothing: a starting point". (c) The view line, `p m-0 text-body-sm text-text-secondary data-view`. At 1440 every item is three lines tall (the identity block), so the twelve tiles share one height but the colour node's | `Narrow` play: `expectNoGlyphClip` on `[data-node="color"] [data-requires] dd` |
| N4 | The colour node (row 21) | Only when the node has a rule or an entry: `div flex min-w-0 flex-col gap-3 @[44rem]:col-start-2 @[44rem]:col-end-4 data-node-extra`, under the requires cell's edge. A `dl m-0 flex flex-col gap-3` with a pair per non-empty list, each `div flex flex-col gap-1`: `dt text-label-md text-text-secondary` ("Rules", "Knowledge entries") and `dd m-0` holding `ul m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0`, one `li text-body-sm text-text-primary wrap-anywhere` per id, as text (Out of scope: no links from page 3's ids). Then a `div` with the link (E9) `wrap-break-word text-label-md`, `target="_top"`, `data-open-palettes`, the content `<Phrases text={open} />`. It is the page's only control | `ColourNode` play as row 21 |
| N5 | Apart well (row 20) | `section data-apart aria-labelledby={headingId}`, the root's last child, 48 px under the list: `@container flex flex-col gap-4 rounded-container bg-surface-sunken p-6`. `h2 id={headingId} m-0 font-display text-heading-sm text-text-primary` "Named in the code, not a node yet"; `p m-0 max-w-[65ch] text-body-md text-text-secondary` with the line; `ul m-0 grid list-none gap-x-8 gap-y-3 p-0 @[44rem]:grid-cols-3`, one `li flex min-w-0 flex-col data-apart-id={id}` per apart id: the word, `span text-label-md text-text-primary` through `Phrases` (left out when there is none), over the id, `span text-body-sm text-text-secondary wrap-anywhere`. Why it cannot be read as part of the map: it is a sunken well, not white tiles; radius 24 against the tiles' 12; no rim; its own `h2` after the list; no requires, number or link | `Default` play: `[data-apart-id]` count equals the apart list; no `a` in `[data-apart]` |
| N6 | Keyboard and focus | Page 3 has one control, the colour node's link; page 2 has the source links and the where-used links, in reading order per entry (about 46 stops in `color.warm-leans-hue`, every one a link the spec asks for). Each shows E9's focus | `ColourNode` play: Tab reaches `[data-open-palettes]` |
| N7 | Stories | `Default` (English), `InThai`, `ColourNode`, `Dark`, `Narrow` (Thai, E14's decorator) | As E14 |

## 3. States

<!-- prettier-ignore -->
| State | What shows | Story, screenshot |
| --- | --- | --- |
| Page 2 default | Ten tiles in code order; facts, statement, do, avoid, sources, where used, all visible | `Default`; `p2-page-light-en-1440`, `p2-entry-audit-light-en-1440` |
| Page 2 Thai | Thai words and lines; ids, paths, titles and URLs unchanged | `InThai`; `p2-entry-audit-light-th-1440`, `p2-entry-audit-dark-th-1440` |
| Nothing cites the entry | The `h3` and one sentence, no lists | `WhereUsed`; `p2-entry-nothing-cites-light-th-328` |
| A list with no member | "None" under its term (`color.action-is-functional` has no rule) | `p2-at-entry-light-en-1440` (top of the shot) |
| Many links | 46 ids wrap in two lists | `p2-entry-most-links-light-en-1440` |
| The entry asked for | Ink bar on the start edge, `aria-current`, scrolled into view | `AtEntry`; `p2-at-entry-light-en-1440`, `p2-at-entry-dark-en-1440`, `p2-at-entry-light-th-328` |
| Link hover | `text.link-hover` and an underline | not shot (pointer state) |
| Link focus | 1 px `focus.ring` line and halo around a 4 px padded box | `p2-focus-id-link-light-en-1440`, `-dark-`, `p2-focus-source-link-light-th-328`, `-dark-`, `p3-focus-open-link-light-en-1440`, `-dark-` |
| Long id, long title, long URL, a date, a line in the other language | Id breaks at its hyphens, URL inside its box, note under the line | stress shots `p2-entry-long-values-*` (proof only, not a story) |
| Page 3 default | Twelve tiles, then the well | `Default`; `p3-page-light-en-1440` |
| Starting point, no number | "Requires nothing: a starting point"; "No node number in the code" in secondary ink | `p3-first-nodes-light-th-328` |
| Colour node | Rules, entries, the link under the requires edge | `ColourNode`; `p3-node-colour-*` |
| Dark | Same shapes; tiles on `surface.card` dark with the rim | `Dark`; every `-dark-` shot |
| Narrow Thai, 328 frame | One column; no sideways scroll | `Narrow`; every `-th-328` shot |
| Selected, disabled, loading, empty, error | Not applicable: nothing is picked; nothing is disabled; both pages render the engine's lists synchronously; an empty list is not a state the code holds and the spec names no words for it | none |

## 4. Widths, measured in the proof (headed Chrome, this Mac)

<!-- prettier-ignore -->
| Measure | Value |
| --- | --- |
| Sideways scroll (`scrollWidth - clientWidth`) | 0 on both pages at 360 Thai and English, at 768 and 1024 Thai, at 1440, and on the stress entry at 360 |
| Page 2 Thai title at 328 | 305.9 of 328, one line, 6.7 % room; the English title wraps to two lines by its phrases |
| Page 3 Thai title at 328 | 165.8 of 328 |
| Widest where-used link box at 328 (`color.signature.lime-deep-warm-fallback`) | 283.4 of 294, 3.6 % room; on the Linux runner, about 5 % wider for Latin, it breaks at a hyphen inside its own box, never past it |
| Page 3 link at 328 | 143.4 of 294 |
| Tile at 1440 | 1200 wide; statement 656.1 (its 65ch); 8 px between tiles |
| Thai phrases that wrap inside themselves | 17 on page 2 at 328, 2 on page 3 at 328 (the notes), 4 on page 2 at 768, none on either page at 1440 |

What scrolls inside its own box: nothing. Long ids break at their hyphens (`wrap-anywhere` on the
heading, `wrap-break-word` on a link), a URL anywhere inside its link box.

## 5. Tokens and components the pages use

Grounds `surface.canvas` (story), `surface.card` (row tiles, through the Row), `surface.sunken`
(apart well); lines `border.strong` (the asked-for bar), `focus.ring` (global rule), the row rim
(through the Row); text `text.primary`, `text.secondary`, `text.link`, `text.link-hover`; type
`type.display.md` (through PageHeader), `type.heading.sm`, `type.body.md`, `type.body.sm`,
`type.label.md`; shape `shape.container.radius` (well), `shape.tile.radius` (through the Row),
`shape.check.radius` (link focus box), `shape.round.radius` (bar); space on the 4 px scale.
Components: PageHeader, RowList, Row. No new component, token, recipe, pair or profile. Pairs
measured from DESIGN.md 3.1 hexes (not from computed styles): `text.link` on `surface.card` 8.46 light,
7.35 dark; `text.secondary` on `surface.sunken` 5.63 light, 6.47 dark; `text.primary` on
`surface.sunken` 15.06 light, 13.55 dark; `focus.ring` on `surface.card` 7.29 light, 5.65 dark. These
are ratios this design computed; `pnpm contrast` is the check of record.

## 6. Screens to check in visual QA

On the build, light and dark of each story in row 1's form:
`examples-knowledge-knowledge-entries--{default,in-thai,where-used,at-entry,dark,narrow}-{light,dark}.png`
and `examples-knowledge-node-map--{default,in-thai,colour-node,dark,narrow}-{light,dark}.png`, plus a
keyboard focus shot on a where-used link and on the colour node's link. Look for: one start edge per
column (the id and the facts, the statement and every part under it); each entry its own tile with
the gap and no divider; the asked-for bar on the start edge only, in ink, no violet ground; ids that
break only at a hyphen; no Thai line breaking inside a word in a copy line; the apart well reading as
apart; the focus line with room around the link text.

## 7. The proof

Rendered in headed Google Chrome (Playwright `channel: "chrome"`, `headless: false`,
`--window-position=2000,100`, its own temporary profile) from a scratch page outside the worktree,
built once with the package's Vite and Tailwind plugins (`vite build`, not a dev server) and served
as static files on port 7345. The page imports the design system's tokens, fonts, boundary, locale
provider, `RowList`, `Row`, `PageHeader`, `phraseParts`, `nodeTitle` and `BUSINESS_POSITIONS`, and
the engine, from this worktree by path; every value is from `COLOR_KNOWLEDGE`, `COLOR_RULES`, page 1's
`oriviloPalette()`, `PALETTE_ROLES` and the node and guidebook lists; the copy is the spec's, with the
escapes of needs decision 1 to 3. 44 shots and a contact sheet are in
`.orivilo/runs/ORV-345/ORV-345-design/screenshots/` of the main checkout. The line breaks above were
read from the rendered text with `Range` rectangles, per grapheme, for every phrase that wraps. The
server and the browser were stopped and the build and the profile deleted.

## 8. Decided against

- **A Card per entry.** DESIGN.md section 11 asks for lists of records as row tiles with gaps
  (`uil-row-1`); a Card per record is the card kit at radius 24.
- **Where it is used, sources or do and avoid in a Collapsible.** A closed `CollapsibleContent`
  renders no children, so row 16's and row 17's tests, which read every value without a screen,
  would not find them; and row 17 shows the lists in each entry.
- **The where-used terms in a column beside the ids.** It made a third start edge inside the tile in
  the first proof round; stacked, the ids start on the column's edge.
- **Status and severity as Badges.** Ten "Draft" badges would bury the words; the facts rail lines
  them up instead.
- **The Button's link variant for the links.** Its focus line touched the glyphs, and a URL cannot
  wrap in it (E9).
- **A row's `current` or `selected` state for the asked-for entry.** `current` is the ink plane of
  "happening now", on which the entry's links would sit on ink; `selected` is selection.
- **Moving focus to the asked-for entry.** A tile is not a control; a focus line on it would read
  as focus. The scroll and `aria-current` say where the person is.
- **A canvas board beside the node list** (N1), and **group headings** for business and foundation
  nodes (N2).
- **A visible word on the asked-for tile.** The spec gives none; the bar and `aria-current` carry it.

## Changelog

- 2026-12-08, after the sign-off of PR 292: E9 and E13 rewritten (F2). A knowledge id link's first line sits on its label's line, 8 px lie between a link's line and any line over or under it; shots in `.orivilo/runs/ORV-345/ORV-345-design-r1/screenshots/`.
- 2026-12-08, after the second sign-off of PR 292: E9 and E13 rewritten (F3). The rule is on ink: a focused link's halo stays 2 px clear of the worst glyph its neighbour line can hold, so 12 px lie between a link's line and a line that can hold Thai and 8 beside an id line; a reason's statement sits 12 under its id with items 24 apart, page 2's where-used ids and source links sit 4 px lower; shots in `.orivilo/runs/ORV-345/ORV-345-design-r2/screenshots/`.
- 2026-12-08, rework round 4 of PR 292 (R5-1, R5-2): E9's `over` bound of the ink check is 2.3 px, its derivation (2 px plus 0.3), no rounding up; E9 no longer says the check gives the same number on any runner, it says what holds between runners (Narrow, id 1: 2.4 on the runner, 2.8 on macOS).
