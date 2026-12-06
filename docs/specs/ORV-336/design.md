# ORV-336 design: the plain scroll region's focus mark, and the canvas chapter titles

Two defects the acceptance of 2026-12-06 found on staging (ORV-329 comment 11077, ORV-278 qa F1). Fix A is a look decision for a whole class; Fix B restores ORV-274's design and needs no new look. Measured on the public staging Storybook (built from `main`, the same files as this branch's base), headed Chrome, region focused by a real Tab (Shift+Tab inside the preview dialog), scripts and PNGs under the session scratchpad `orv-336-design/` (`measure.cjs`, `survey*-out.json`, `run-{before,after}-out.json`, `shots/`).

## 1. Survey of every plain scroll region

Searches run in this worktree (head 7a82142): `grep -rnE "<ScrollArea[ >]" packages apps --include='*.tsx'` gives 6 hits (one per surface 1 to 6 below); `grep -rn "ds-scroll__viewport" packages apps --include='*.tsx' --include='*.ts' --include='*.css'` gives 21 hits (the component, the recipe, tests and plays, no other surface); the same two searches over `apps/` give 0. Combobox draws its list with the Radix primitive and class `ds-combobox__list`, not `ds-scroll__viewport`. The shortcut sheet and the inspector hold no ScrollArea.

The mark today (ORV-329 P9, `recipes.css` `.ds-scroll__viewport:focus-visible`): a 1 px `focus.ring` line at offset -1 px (it lies on the viewport's outer 1 px) and a 4 px inset halo, so the mark covers 0 to 4 px inside the edge. "Line to text" is the distance from the line's inner edge (1 px in) to the nearest glyph; "line to surface" to the nearest painted box (tile, panel, page).

<!-- prettier-ignore -->
| # | Surface | Draws the scroll area | Stories that show it | Content inset today | Seen when focused (1440 and 360, light and dark, Thai and English) | In the rule's reach |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Scroll area | `ScrollArea.stories.tsx:102` | `base-scroll-area--default`, `--scrolling`, `--recipes-and-modes` | rows `px-3` (12) | Line whole, not clipped; line to text 11 start, 10 top | Yes, passes |
| 2 | Task bar list | `TaskBar.tsx:270` | `application-task-bar--overflow`, `--narrow`, every story with the list open | list padding `space.inline-sm` (4) | Line to tile 3 (the halo ends on the tile's edge), line to text 40 start, 19 top; not clipped | Yes, passes |
| 3 | Canvas chat log | `CanvasChat.tsx:563` | `application-canvas-chat--conversation`, `--narrow` | turn padding | Line to text 15 start; bubbles 47; the log rests scrolled to its end, so earlier lines pass under the top edge as at any scroll edge; not clipped | Yes, passes |
| 4 | Node views in the Brand expression harness | `expression.stories.tsx:210` (`framed`) | the 16 `examples-application-brand-expression--` stories with `scroll: true`: `color-decided`, `color-own-give`, `color-change-saved`, `color-change-signature`, `color-change-thin`, `typography-decided`, `logo-type-wordmark`, `logo-type-symbol`, each with its `-english` twin | `pe-3` (12) at the end only; 0 start, 0 top | **Line on the first glyph**: line to text -1 start, 2 top (the Thai upper mark of "ได้จากกฎที่กำหนดไว้" touches the top line); the first panel starts at -1, under the line and halo; not clipped | Yes, **fails** |
| 5 | Business board viewer | `business-board.tsx:258` | `examples-application-business-board--viewer-at-1440`, `--viewer-at-360`, `--viewers` | `pe-3` | Viewer variant (ORV-322 R3-I.5): the region's line is transparent, the ring is the dialog's border, 16 px from the first panel | No, the viewer rule |
| 6 | Prototype canvas preview pages (landing, guidebook) | `orivilo-canvas.tsx:6573` (`Scrolling`, inside `[data-stage]`) | `examples-prototype-orivilo-canvas--preview-product-pages`, `--preview-product-pages-thai`, `--preview-product-pages-page-focus` | none: the page fills the region edge to edge | **No mark is seen**: the region computes the ring and the halo, but the page (`LiveFrame`, a scaled layer) paints over them; line to page -1; scaled text 47 in at 1440, 4.9 at 360 | Yes, **fails** (focus not shown) |
| 7 | Combobox list | `Combobox.tsx:264` | Combobox stories | n/a | Not a focusable region (focus stays in the input) | No, out of class |
| 8 | Shortcut sheet | none | n/a | n/a | No ScrollArea | No, out of class |
| 9 | Inspector | none | n/a | n/a | No ScrollArea (its root takes `tabIndex -1`) | No, out of class |

Recount from the table: 9 rows, 6 surfaces draw a plain scroll region (1 to 6), 5 of them in the rule's reach (1 to 4, 6). Line or halo on text today: 1 surface (4). Mark not seen: 1 surface (6). Line clipped: 0.

## 2. The rule for the class

**R1. A focused plain scroll region shows the focus form (1 px `focus.ring` line, 4 px halo) on its own frame, and the frame is clear: nothing is painted over the mark, no painted surface lies under it, and at rest no glyph starts within 12 px of the region's start and top edges, which is 8 px clear of the 4 px mark.** Two forms, one per kind of content:

- **Inside form (the default, P9 stands).** The mark lies inside the viewport's edge, as `recipes.css` draws it today. The caller insets its content: text 12 px (`p-3` or `px-3`, the inset the Scroll area rows already use), a painted surface at least 4 px. Lives in each caller: the content is the caller's, three callers already clear the mark with their own inset (rows 1 to 3), and a recipe padding would move those three by 8 px and squeeze row 6 (its page width is computed to the region's width, so a padded region would scroll sideways).
- **Outside form (content that fills the region edge to edge: a page on the preview stage).** The page is a scaled layer that paints over anything the region draws inside, so the mark moves onto the ScrollArea root, outside the page: the global focus form (line at offset 0, 4 px outer halo), in the stage's 24 px padding, where nothing clips it. Lives in the recipe, scoped to `[data-stage]`, because the stage is the one host whose content fills the region.

This replaces the sentence the ORV-325 build wrote under ORV-322 R3-I.5, in the `recipes.css` comment above the viewer's region rule and in the `PreviewProductPagesPageFocus` play ("a ScrollArea inside the stage keeps its own inset mark"): that mark was never visible (row 6). The viewer's own border still does not light for the page region.

## 3. Rows that change

<!-- prettier-ignore -->
| Row | Surface | Change (builder types this) | Layout shift | After, measured |
| --- | --- | --- | --- | --- |
| A1 | 4, node views harness | `packages/design-system/src/examples/expression.stories.tsx`, `framed`: the content wrapper `<div className="pe-3">` becomes `<div className="p-3">` | Content moves 12 px right and 12 px down; width 12 px less (end inset unchanged) | Line to text 11 start, 14 top; line to panel 11; all 16 stories |
| A2 | 6, stage pages | `packages/design-system/src/recipes/recipes.css`, scroll area block, after the P9 rule: `[data-stage] .ds-scroll__viewport:focus-visible { outline: none; box-shadow: var(--_focus-shadow-none); }` and `[data-stage] .ds-scroll:has(> .ds-scroll__viewport:focus-visible) { outline: 1px solid var(--ds-focus-ring); outline-offset: 0; box-shadow: var(--_focus-shadow); }`. Update the comment above `.ds-dialog[data-size="viewer"] .ds-scroll__viewport` (recipes.css about line 1545) to say the stage region takes the outside form | None (outline and shadow only) | Ring and halo outside the page on all four sides, not clipped, the viewer's border not lit; the page and its text unchanged |

No token, token value, prop or public API changes. The stage selectors name no `data-size="viewer"`, so the R3-I.5 scope test in `recipes.test.ts` holds. Forced colours keep the root's outline; the region draws none, so no second line.

Proofs (`shots/<surface>-<before|after>-<mode>-<locale>-<width>.png`, 25 before and 25 after; contact sheet `shots/focus-contact.png`), each opened:

- `color-view` and `typography-view`, Thai and English, light and dark, 1440 and 360 (16 pairs), `logo-type-view` Thai light 1440: before, the line runs through the first glyph and the first panel's start corner sits under the halo; after, the sample-data line and every panel start 12 px inside, the line and its halo touch nothing, Thai upper marks whole. At 360 the English panel title wraps "Checks run before / any colour is shown" before and after (no new wrap); no Thai word cut; the end inset to the bar is unchanged.
- `canvas-landing`, Thai (`-thai`) and English (`-page-focus`), light and dark, 1440 and 360 (8 pairs): before, the region is focused and no mark shows anywhere on the dark page; after, one violet line with its lilac halo frames the page outside its edge, clear in the stage padding at 1440 and 360, the page's own text untouched. It reads as focus (thin line plus halo), not as selection (the canvas selection is a 2 px line offset 2).
- Rows 1 to 3 do not change (no file of theirs moves); their before shots are `scroll-area-before-*`, `task-bar-before-*`, `chat-before-*`.

Not shot: the guidebook page of the stage (the same `Scrolling` under the same `[data-stage]`, so A2 reaches it); QA opens it.

## 4. Fix B: the chapter titles mount on the main board

**Cause.** `ChapterTitles` (`orivilo-canvas.tsx:6812`) renders through xyflow's `ViewportPortal`, whose target is `domNode.querySelector(".react-flow__viewport-portal")`: the first portal in the document order. The nodes come before the board's own portal, and the In use board's window piece holds a nested live board, so the first portal is the nested board's; the eight titles mount there, 15 to 34 px wide (ORV-278 qa F1).

**What must be seen** (ORV-274 design section 2 and gap 19; tech "Levels of detail, chapters, titles"): at the fit view, far level (zoom under 0.4), eight chapter titles, 00 Brief to 07 Product, each its number in `text.tertiary` and name in `text.primary` at screen-fixed `label-md` (14 px), on the `surface.canvas` backing, at the top start corner of its chapter's anchor node; no node labels.

**Measures after the build**, on `examples-prototype-orivilo-canvas--default` (1440), `--in-thai`, `--dark` and `--at-360`:

1. Exactly 8 `[data-chapter-title]` whose closest `.react-flow` is the main board, and 0 inside any `[data-live-frame]` or `[data-art-frame]`.
2. Each title's screen box is at least 40 px wide and between 20 and 30 px high (label-md 14 px at line height 1.7 is 23.8; the misplaced titles were 15 to 34 px wide).
3. Each title's start edge is within 2 px of its anchor node's start edge, and its bottom edge sits above the node's top, by no more than 24 px (the shipped form sets 16).
4. At 1440 (Default, In Thai, Dark) all 8 lie inside the pane and above the dock. At 360 the overview stops at the 0.25 floor and pans (ORV-274 section 5), so 1 and 2 hold for all 8 and 3 for every title whose anchor node is inside the pane.

## 5. For the builder

Two deliverables, one builder task each; both run `pnpm format:check`, `pnpm lint`, `pnpm typecheck` and `pnpm test` and keep every play under 5.5 s locally.

**(1) Fix A.** Files: `src/examples/expression.stories.tsx` (row A1), `src/recipes/recipes.css` (row A2), `src/recipes/recipes.test.ts`, `src/testing/visual-asserts.ts`, `src/components/scroll-area/ScrollArea.stories.tsx`, `src/components/task-bar/TaskBar.stories.tsx`, `src/components/canvas-chat/CanvasChat.stories.tsx`, `src/examples/orivilo-canvas.stories.tsx`.

- Add `expectScrollMarkClear(region: HTMLElement, { text = 12, surface = 4 } = {})` to `visual-asserts.ts`. It asserts the region is `document.activeElement` and matches `:focus-visible`. Inside a `[data-stage]`: the region's computed `outline-style` is `none` and its `box-shadow` is `none`; its `.ds-scroll` root draws `outline` 1px solid in the resolved `--ds-focus-ring` at offset 0px, a `box-shadow` with a 4 px spread, and the root's box lies at least 5 px inside every ancestor that clips. Elsewhere: the region's outline is 1px solid ring at offset -1px with the inset 4 px halo, and, over every visible text rect (Range client rects) and every painted box inside the region, start distance to the region's start edge is at least `text` (glyphs) or `surface` (boxes), with 0.5 px tolerance; the top is checked only when `scrollTop` is 0. Bounds only, never a count of lines.
- Plays: Tab (`userEvent.tab()` until the region holds focus, at most 20 presses) then `expectScrollMarkClear` in `ColorDecided`, `ColorDecidedEnglish`, `TypographyDecided`, `TypographyDecidedEnglish` (fail today, pass after A1); Scroll area `Default`, Task bar `Overflow`, Canvas chat `Conversation` (pass today; they guard the class). `PreviewProductPagesPageFocus`: replace the "keeps its inset halo" assert with `expectScrollMarkClear(region)` (outside form) and keep the viewer border not lit.
- `recipes.test.ts`: keep the P9 base rule test; add one that the two `[data-stage]` rules of A2 exist with exactly those declarations.

**(2) Fix B.** File: `src/examples/orivilo-canvas.tsx`, `ChapterTitles`, and `src/examples/orivilo-canvas.stories.tsx`.

- Mount change in words: stop using `ViewportPortal`; read the board's own portal through the store, as xyflow does, but pick the `.react-flow__viewport-portal` whose closest `.react-flow` is the store's `domNode` (`useStore((s) => ownPortal(s.domNode))`), and render the titles there with `createPortal` from `react-dom`. Render nothing until that portal exists. The titles' markup, classes and transform do not change. Drop the `ViewportPortal` import if nothing else uses it.
- Play change: the `Default` play (and the plays of `In thai`, `Dark`, `At 360`, through one shared helper `expectChapterTitles(root)` in the stories file) counts only titles on the main board, not in a live or art frame, and asserts measures 1 to 4 of section 4.

## 6. Screens to check in visual QA

1. `examples-application-brand-expression--color-decided` and `--typography-decided`, Thai and English, light and dark, 1440 and 360, region focused by Tab: the line and halo clear of the first glyph and the first panel; Thai marks whole.
2. `examples-prototype-orivilo-canvas--preview-product-pages-page-focus` and `--preview-product-pages-thai`, light and dark, 1440 and 360, page region focused: one ring with its halo outside the page; the viewer's border not lit; the guidebook page the same.
3. `base-scroll-area--default`, `application-task-bar--overflow`, `application-canvas-chat--conversation`, focused: unchanged from today.
4. `examples-prototype-orivilo-canvas--default`, `--in-thai`, `--dark`, `--at-360` at the fit view: eight readable chapter titles at the top start corners of their first cards; none inside the In use board.

## 7. Open for the main session

1. **Business board viewer in forced colours** (row 5, not measured): the region's transparent line at offset -1 turns visible in forced colours and would lie on the view's first glyph, which starts at -1 as in row 4. Out of this card (viewer variant). Recommendation: a row in ORV-334 to give the viewer's content wrapper `ps-3` and check it under forced colours.
2. **The stage sentence of ORV-322 R3-I.5's build** changes with A2 (it lives only in the recipe comment and the play, both rewritten by deliverable 1; `docs/specs/ORV-322/design.md` R3-I.5 itself says nothing of the stage). Recommendation: no spec edit elsewhere; the G3 packet names the change.

## 8. As built (builder, 2026-12-06)

Three departures of builder task ORV-336-b1-two-fixes from this design; spec v1.1 rows 1, 4 and 5 state them.

- **Top bound for glyphs** (section 2 rule R1, section 5 part 1): `expectScrollMarkClear` takes an option `textTop`, default `text` minus 1 (11 px), for glyph boxes at the top edge, because a glyph box starts about 1 px above the ink and the Scroll area `Default` rows read 11.0 px from the region's top today. The start bound for glyphs stays 12; the bounds for painted boxes stay 4.
- **Width floor** (section 4 measure 2): 40 px, except in the Thai stories (`In thai`, `ChapterTitlesAt1440Thai`), which pass `minWidth` 28, because the Thai title "03 สี" is 29.8 px wide at `label-md`. The height bound 20 to 30 px is unchanged.
- **Where measure 4 is read** (section 4 measure 4, section 5 part 2): in three new stories at 1440, `ChapterTitlesAt1440`, `ChapterTitlesAt1440Thai` and `ChapterTitlesAt1440Dark`, because the test window is 1200 wide and a window change inside the `Default` play took it to 6.2 s, over the 5.5 s limit. The plays of `Default`, `In thai`, `Dark` and `At 360` read measures 1 to 3; `At 360` keeps its 360 form.

## 9. Rework 1: after sign-off 1

Two rows that settle the Important findings F1 and F2 of the visual sign-off `ORV-336-signoff` on head beb8976, for one builder round (task `ORV-336-design-fix`). Measured on the static Storybook build of beb8976 and, for the line counts, on the public staging Storybook, in headed Chrome; the proposed change injected into the story in the browser. Scripts, outputs and PNGs are in the session scratchpad `orv-336-design-fix/` (`survey-b.cjs`, `survey-b-out.json`, `survey-b-after.json`, `survey-a.cjs`, `survey-a-staging-head-fix-360-1440.json`, `compare-a.txt`, `column.cjs`, `fix-a.css`, `shots-a.cjs`, `shots-b.cjs`, `shots/`). F3 and F4 stay follow-ups.

### R1-F1. No chapter title sits on another card (Fix B, section 4)

**Source.** F1: "01 Direction" overlaps the name card `b-name` by 17.3 px and "03 Colour" the mark history card `l-hist` by 12.7 px, through its text line, in English, Thai and dark. ORV-274 design section 2 asks for each chapter's number and name once, at screen-fixed `label-md`, "a story of eight chapter titles over images". Section 4 measure 3 checked a title only against its own anchor, so the plays passed (L-0019, a finding against section 4).

**Survey of the class** (`survey-b.cjs`). Every one of the 8 titles against every other main-board node box (the `.react-flow__node` rect, its label row included, united with every visible descendant) and every main-board edge path (each `.ds-edge__path`, sampled every 4 px of its length through `getScreenCTM`, 40 edges, 4046 points), in `default` (English), `in-thai` and `dark` at 1440 and in `at-360`, `in-thai` and `dark` at 360: 6 runs, 8 titles, 30 other nodes each, 1440 title and node pairs. The zoom is 0.25 in every run, so every gap is the same at 1440 and 360. Results today: 2 titles overlap another card (direction on `b-name` -17.3, colour on `l-hist` -12.7, in all 6 runs); 6 clear it (nearest other card: brief 53.7, logo 50.9, inUse 20.3, brandbook 27.7 in English and 37.8 in Thai, system 35.6, product 57.6); 0 lie on an edge. Then every candidate placement: the top start corner of each node of the chapter, 16 px and 8 px above it (62 candidates per run, 31 nodes at two gaps). No corner of `d-attr` or `c-why` works at any gap: the room between `b-name` and `d-attr` is 22.5 px and between `l-hist` and `c-why` 27.1 px, under the 23.8 px title plus 8 px clearance; the start side has 28 and 24 px. Results that clear 8 px: direction over `d-board` at 8 (31.3 to `b-name`; at 16 it lies on edge e2, "reference from Name to The idea of the mark"); colour over `c-pal` at 8 (10.7 to `t-type`; at 16 only 2.7); colour over `c-demo` lies on edge e24 ("input from Type to 03 Colour and type") at 8 and 16 in English. The other 6 titles keep 8 px or more at a gap of 8 (smallest: inUse 20.3 to `l-logo`). So a placement works and no node moves.

**Fix (builder types this).**

1. `packages/design-system/src/examples/orivilo-canvas.data.ts`, `CHAPTERS` (line 4957): the direction chapter's `anchor: "d-attr"` becomes `anchor: "d-board"`; (line 4971) the colour chapter's `anchor: "c-pal"` replaces `"c-why"`. `nodes` stays as it is, so the dock's chapter views do not change; the unit test that each anchor is one of its chapter's nodes (`orivilo-canvas.test.ts` line 247) holds.
2. `packages/design-system/src/examples/orivilo-canvas.tsx`, `ChapterTitles` (line 6836): `node.y - 16 / zoom` becomes `node.y - 8 / zoom`, for all 8 titles (one rule, no per-chapter gap).
3. The comment on `ChapterRecord.anchor` (`orivilo-canvas.data.ts` line 960) gains: "the card whose top start corner is clear: the chapter's lead image when the first card has another card close above it (01 the direction board, 03 the palette)".

This replaces, in section 4, "at the top start corner of its chapter's anchor node" read as the chapter's first card, and the 16 px of measure 3's "(the shipped form sets 16)": the title sits 8 px above the top start corner of its anchor card, and the anchor of 01 is the direction board and of 03 the palette, both the chapter's lead image, which is ORV-274's "titles over images". No token, prop, public API, node position or ORV-274 layout number changes; ORV-274's rule "the colour tier sits 150 under the logo tier, room for the 03 Colour chapter title" stays as a layout number, and its reason no longer holds (the title now sits over the palette); the `Default` play's no-overlap and stack-gap checks are untouched.

**Measure after** (`survey-b-after.json`, the change injected), all 6 runs: no title box meets another node box; the nearest other card per title is brief 49.7, direction 31.3, logo 49.0 (55.1 in Thai), colour 10.7 (`t-type`, the type card of 04 above the palette), inUse 20.3, brandbook 25.3 (31.5 in Thai), system 31.7, product 53.5; no edge point within 2 px of any title; every title's own gap is 8.0 and its start edge on its anchor's (dx 0). At 1440 all 8 lie inside the pane in all three stories. Smallest margin: colour, 10.7 to `t-type` against 8 to its own card, so the title still reads as the palette's.

**Plays.** In `expectChapterTitles` (`orivilo-canvas.stories.tsx` line 991), for every title whose anchor node shows in the pane (the same rule as measure 3), a **measure 5**: (a) for every other node of the main board (`ownNodes`), the gap between the title's box and the node's `getBoundingClientRect()` (the larger of the two axis separations, or their hypotenuse at a corner) is at least 8 px; (b) that gap is larger than the title's gap to its own anchor; (c) no point of a main-board `.ds-edge__path` (whose closest `.react-flow` is the main board), sampled at 2 px steps of its length or finer and carried to the screen with `getScreenCTM`, lies within 2 px of the title box, read with the shared `pointRectDistance` from `visual-asserts.ts`. Measure 3's upper bound stays 24; its comment says 8 as built. The doc comment above the helper lists measure 5. Bounds only: the plays of `Default`, `In thai`, `Dark`, `At 360` and the three `ChapterTitlesAt1440` stories read it through the one helper; at today's head (a) fails for direction and colour, after the fix it passes with 2.7 px to spare at the tightest pair.

**Proofs** (`shots/R1-F1-<story>-<before|after>-<mode>-<locale>-<width>.png` and `R1-F1-<direction|colour>-title-x4-...`, each opened):

- `default` light English, `in-thai` light Thai, `dark` dark English at 1440, fit view: before, "01 Direction" paints over the foot of the Orivilo card and "03 Colour" over the last line of the mark history card; after, "01 Direction" sits over the direction board's start corner and "03 Colour" over the palette's, each on the canvas ground clear of every card and edge, the other six titles in their places. Does not show: the titles at mid or near zoom (none are drawn there).
- The 4x crops of 01 and 03, light English, light Thai, dark English: after, a clear band of ground above and below each title; the Thai "03 สี" upper vowel whole; the dashed edge from Orivilo passes above "01 Direction", not through it. Does not show: forced colours.
- `at-360` light English: before and after alike for 04 and 05; after, the palette shows at the pane's start edge and its "03 Colour" title runs past that edge, cut by the pane as its card is (the F4 class, accepted by spec row 5, a follow-up). Does not show: the title moved inside the pane.

### R1-F2. The inset adds no line against staging (Fix A, row A1)

**Source.** F2: row A1's `p-3` content wrapper takes 12 px off the content width, so English lines at 360 gain a line against staging, three badly (a lone last word twice, a rule id split at its hyphen). Spec row 1 asks for no new wrap against staging; section 3 claimed none from a 240 px crop of the top.

**Survey of the class** (`survey-a.cjs`, `compare-a.cjs`). All 16 Brand expression stories with a scroll region (8 Thai, 8 English), at 360 and 1440, in three forms: staging, head beb8976, and the proposed form injected (`fix-a.css`). The region focused by a real Tab, at rest at the top; every text node's line count from its Range client rects. 32 story and width pairs, 2918 text nodes, the same texts in all three forms. Head against staging: 14 text nodes gain a line in 11 of the 16 stories at 360 ("Soft off-white, with white cards on it" in 9 stories, Thai ones included, as their sample value is English; "Wordmark: the name itself is the logo"; "Letterform marks, emblems..." twice; "Rule: color.signature.cyan-warm-fallback"; "Near black, Lime, Orange..."), 0 at 1440. Proposed form against staging: 0 gain, 0 lose, at both widths, in Thai and English.

**Fix (builder types this).** `packages/design-system/src/examples/expression.stories.tsx`, `framed` (line 211): the outer wrapper `<div className="flex h-[560px] flex-col p-4">` becomes `<div className="flex h-[560px] flex-col ps-1 pt-1 pe-4 pb-4">`. The content wrapper keeps row A1's `p-3`. The scroll region grows 12 px toward the story's start and top inside the story's own 16 px, and the content stays where it is on staging: start 16, top 16, width the harness's minus 44. This replaces section 3 row A1's layout shift cell ("Content moves 12 px right and 12 px down; width 12 px less") and the sentence of its proofs "At 360 the English panel title wraps ... (no new wrap)": the content does not move and no line wraps where it does not on staging.

**Measure after**, all 32 pairs: the region at 4 px from the harness's start and top (`[4, 4]`, width 340 at 360, 1420 at 1440); the line's inner edge to the nearest glyph 11 at the start (12 from the region's edge) and 14 at the top, to the nearest panel 11 at the start; focus visible; the content wrapper's content box at 16 and 16, width the harness's minus 44 in staging and fix alike (`column.cjs`: 316 at 360). The mark is inset, so the story frame clips none of it at 360; the line lies 4 px inside the window's start edge there. Thai marks whole on the first line ("ได้จากกฎที่กำหนดไว้").

**Plays.** `expectRegionMarkClear` (`expression.stories.tsx` line 701, used by `ColorDecided`, `ColorDecidedEnglish`, `TypographyDecided`, `TypographyDecidedEnglish`) keeps `expectScrollMarkClear(region)` with its bounds and adds the text column check: the harness is the region's closest `.flex.flex-col` ancestor; the content wrapper is the parent of the region's `[data-node]` view; the wrapper's box plus its computed padding gives its content box, whose start edge lies 16 px from the harness's start edge, top 16 px from the harness's top, and width equals the harness's width minus 44, each within 0.5 px. That is staging's text column, which fixes every wrap, so no line count is asserted. All 16 stories share `framed`, so the four plays guard all of them. At today's head the check fails (start 28, width minus 56); after, it passes.

**Proofs** (`shots/R1-F2-<story>-<before|after>-<mode>-<locale>-<width>.png`, region focused by Tab, each opened):

- `color-decided-english`, `logo-type-wordmark-english`, `color-change-signature-english` at 360, light and dark: before, the content 28 px from the window and narrower ("among / the colours you gave" breaks one word early; the signature reason runs one line deeper, so the rule line falls below the region's bottom); after, the lines break as on staging ("among the / colours you gave.", the wordmark title on one line, "Rule: color.signature.cyan-warm-fallback" whole on one line), the content 16 px from the window, the violet line and halo on the region's frame 4 px from the window's edge, clear of the first glyph and the first panel. Does not show: the region scrolled away from the top, nor the "Soft off-white" line and the "Letterform marks" line, which lie below the shot's frame; their counts are in `compare-a.txt`.
- `color-decided` Thai at 360 and 1440, light and dark: the first Thai line whole under the top line, the panels 12 px inside, no Thai word cut, the same wraps before and after at 1440 (the shot is the start half, 720 px). Does not show: the end half of the 1440 region, unchanged by the fix.

### For the builder (Rework 1)

One builder task. Files: `src/examples/orivilo-canvas.data.ts` (two anchors and the comment), `src/examples/orivilo-canvas.tsx` (the gap 8), `src/examples/orivilo-canvas.stories.tsx` (measure 5 and the comment of `expectChapterTitles`), `src/examples/expression.stories.tsx` (the outer wrapper and the column check). Run `pnpm format:check`, `pnpm lint`, `pnpm typecheck` and `pnpm test`; every changed play stays under 5.5 s locally.

### Screens to check in visual QA (Rework 1)

1. `examples-prototype-orivilo-canvas--default`, `--in-thai`, `--dark` at 1440 and `--at-360`, fit view: "01 Direction" over the direction board and "03 Colour" over the palette, every title on the ground, clear of every card and edge.
2. The 16 `examples-application-brand-expression--` scroll stories at 360 and 1440, Thai and English, light and dark, region focused by Tab: the wraps of staging, the mark clear of the first glyph and panel, Thai marks whole.
