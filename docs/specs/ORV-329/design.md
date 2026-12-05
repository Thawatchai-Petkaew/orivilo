# ORV-329 design: eighteen small look points in one PR

Task `ORV-329-design`, designer, 2026-12-06. Sources, each read before its row was written: `.orivilo/runs/ORV-325/ORV-325-r3-signoff/result.json` (S1 to S7), `ORV-325-r3-signoff-2/result.json` (S13, S14), `ORV-325-r3-review-4/result.json` (S11), the design R3-I.7 on branch `docs/ORV-328-page-focus-design` (commit 79c0622, its "Seen and not part of this finding" line), `.orivilo/runs/ORV-331/ORV-331-s2-signoff/result.json` (S2-1 to S2-4), `.orivilo/runs/ORV-332/ORV-332-s3-signoff/result.json` (S3-2 to S3-5) and `.orivilo/runs/ORV-332/ORV-332-pr274-qa-1/result.json` (the missing line, here M1).

Method. Every "today" was measured on the public staging Storybook (https://orivilo-design-system.vercel.app, built from `main`, which matches this branch under `packages/`), in headed Google Chrome at device scale 2. Every "after" was made by injecting the proposed CSS, text or DOM change into the live story (`page.addStyleTag` or a DOM edit); no source file was edited. Story plays do not run on the staging build, so each interaction (the jump, the name save, the sheet, Tab) was driven by the shooter. Brand book page measures are in page px (the page is 1280 by 800; the stage at a 1440 window draws it at 1.725 image px per page px). Proofs and reads: `/private/tmp/claude-501/-Users-tawatchaipetkaew-My-Work-NOXIOUS-ORIVILO/1a700de3-9f5f-41df-9e15-cdbbfd48f205/scratchpad/orv-329-design/` (`shots/` for the PNGs, `work/*.json` for the reads, the shooters `p1b.mjs`, `p2.mjs`, `ui.mjs`, `p4c.mjs`, `book.mjs`, `p39b.mjs`, `fringe.cjs`, `crops.cjs`, `contact.mjs`). Contact sheet of every after proof: `shots/polish-contact.png`.

The rules held here: polish, not redesign. No new token, no changed token value, no new recipe class, no changed public prop or export, no new dependency. Colours are existing `--ds-*` or `--cmp-*` names; sizes are existing space tokens or the page's own fractions. Thai is broken by phrase, never inside a word; a number stays with its unit.

## The eighteen points

<!-- prettier-ignore -->
| Id | Where it shows | Kind of fix | Visible change |
| --- | --- | --- | --- |
| P1 | TaskBar "On short board", the jump with the list open, 420 px board at 1280 and at a 360 window | Needs a decision (component code: TaskBar and CanvasBoard) | Yes: the list folds and the node shows whole with its toolbar |
| P2 | TaskBar "On board" at a 360 window, the status pill on the jumped-to node | Needs a decision (falls out of P1's pick) | Yes: the node lands clear of the pill |
| P3 | Name "given", focus on the label inside the emphasis card | Recipe CSS | Yes: the halo shows, in the plane's ink |
| P4 | StatTile "Long label at 360", the typography view at 360 (licence and reason lines) | Catalog string (with view and story code) | Yes: no Thai word or version number split |
| P5 | TaskBar "Recipes and modes", row tiles under the scroll bar | Recipe CSS | Yes: 4 px between tile and thumb |
| P6 | Card "Panel", Backdrop "Default": three panels at two widths | Story only | Yes: three panels of one width and height |
| P7 | ShortcutSheet "Open": "มาใน E4-5" in a row | Catalog string | Yes: the row says "ยังใช้ไม่ได้" |
| P8 | Board matrices (ShortcutSheet, CanvasBoard, BlockLibrary): "React Flow" under a wrapped toolbar | Recipe CSS | Yes: the credit sits whole under the toolbar |
| P9 | Scroll area "Default" and every plain ScrollArea: the focus line clipped | Recipe CSS (and the story's row inset) | Yes: the line shows inside the edge |
| S2-1 | Book page 33: chip gap, "near / 1.4" | Catalog string (and page code for the gap) | Yes |
| S2-2 | Book page 28 and the canvas Colour chapter: version labels on two edges | Example or page code | Yes |
| S2-3 | Book page 32: "code." alone | Catalog string | Yes |
| S2-4 | Book page 34: last rule row past the body foot | Example or page code | Yes, 1.6 and 3.2 page px |
| S3-2 | Book page 39 tile B: window top cut mid-tile | Example or page code (frame data) | Yes |
| S3-3 | Book page 48: violet hairline round the badge art | Example or page code (clip data) | Yes, faint at 1x |
| S3-4 | Book page 37 in Thai: lead tight under the heading | Example or page code | Yes, Thai only |
| S3-5 | Book page 51 in English: "WIPO" alone | Catalog string | Yes |
| M1 | Book pages 41, 43, 44, 48 with a missing scene: the missing line on the footer | Example or page code | Yes |

Recount from the table: needs a decision 2 (P1, P2); recipe CSS 4 (P3, P5, P8, P9); story only 1 (P6); catalog string 5 (P4, P7, S2-1, S2-3, S3-5); example or page code 6 (S2-2, S2-4, S3-2, S3-3, S3-4, M1). Total 18. Every one of the 18 renders a visible change.

## P1 The jump on a short board with the list open

- **Source.** Review S11 (`ORV-325-r3-review-4`): on the 420 px board the node lands at [86, 132.1] with its lower 14 px under the open list (bar top 117.9); the free band between the pill's foot (72) and the bar (117.9) is 45.9 px against a 46.1 px node at the zoom floor, so no placement clear of both exists. Sign-off S13 (`ORV-325-r3-signoff-2`): at a 360 window the bar's top is 90.1 and only the node's top 4 px show.
- **Today, measured** (`application-task-bar--on-short-board`, Thai, light, after Go to node): at 1280 the board is 16 to 436, node [311.6, 86, 392.4, 132.1], bar top 117.9, pill [32, 30.2, 120.6, 72], the node's own toolbar [255, 28, 449, 78]. At 360: node [139.6, 86, 220.4, 132.1], bar top 90.1, the toolbar [83, 28, 277, 78], and the pill lies over the toolbar's start (pill x to 120.6, toolbar from 83). Reads: `work/p1b.json`.
- **What the measure adds to the card.** The node's toolbar needs its own room above the node: 50 px of toolbar plus its 8 px offset. xyflow's 70 px top margin is what gives it that room today. Any placement that moves the node up into the band beside the pill pushes the toolbar off the board's top (the NodeToolbar clamps on x only).

The four options, drawn on the same board with the list open (`shots/P1-option-{1..4}-{420,360}.png`, light, Thai):

<!-- prettier-ignore -->
| Option | 420 board at 1280 | 360 window | Cost |
| --- | --- | --- | --- |
| 1 Under the bar (today) | Node [86, 132.1], its lower 14 px under the list; toolbar whole | Node [86, 132.1] under a bar at 90.1: 4 px of node show; the pill sits on the toolbar's start | The jump lands where the person cannot see it at 360 |
| 2 Under the pill (node stands on the bar, 16 px clear, at the floor) | Node [56.4, 102]; toolbar [-1.6, 48.4], cut at the board's top | Node [28.6, 74.2]; toolbar [-29.4, 20.6], almost all off the board | The node is whole but its toolbar is lost; the pill may cover the node where they share columns |
| 3 A smaller top margin (margins fall to the 16 px inset) | Node [32, 102.1] at zoom 0.384; toolbar [-26, 24], cut | Node [32, 77.6] at the floor; toolbar [-26, 24], cut | As option 2; a long pill reaches the node at 360 (the band is 74 px for a 42 px pill and a 46 px node) |
| 4 The jump folds the list | Bar folds to its header (top 362); node [86, 226.3] at zoom 0.769; toolbar [28, 78] whole; pill [238.2, 280] clear | Node [86, 154.1] at zoom 0.374; toolbar whole; pill [166.2, 208] clear | Behaviour: the list closes; to jump to a second job the person opens it again (one press on "แสดงงาน") |

What the proofs show: option 1, the node's header peeks out above the list at 420 and nothing of it shows at 360; options 2 and 3, the node sits whole beside the pill but its toolbar is cut away at the board's top edge (a sliver at 360); option 4, the bar is a single header row, the node is large and whole with its toolbar above it, and the pill sits between the node and the controls. What they do not show: the injection moves the viewport transform and the toolbar by hand, so the zoom label keeps the old percent and the dot grid does not move; the real build fits through xyflow, whose numbers may differ by a few px (the label reach is not modelled).

- **Recommendation: option 4, only when the room is short.** It is the only option where the node, its toolbar, the pill and the list's header all show whole at both sizes. It changes behaviour only on a board where the jump cannot succeed today, so the 1200 by 900 board and every wide board keep the list open (no extra press for a person stepping through jobs). It is the common pattern for a bottom sheet over a canvas (a selection sends the sheet to its peek). Options 2 and 3 trade a hidden node for a hidden toolbar.
- **Rule (behaviour, no public API change).**
  - `CanvasBoard.tsx`: move the band arithmetic of `freePadding` into one module function (exported from the file for TaskBar and tests, not added to `components/index.ts`), for example `jumpRoom(board: HTMLElement, nodeHeight: number): { short: boolean }`. It reads what `freePadding` reads today (the board's box, `.react-flow__panel.bottom` and `.ds-taskbar` as covers, xyflow's side `floor((V - V / 1.5) / 2)` for base 0.5) and returns `short` when `height - top - bottom < nodeHeight * MIN_ZOOM`, the same test as the first line of `jumpBottomPadding`. `freePadding` calls it, so the board and the bar share one rule.
  - P2 joins here: when the board is narrower than 480 px, the status pill counts as a cover too, at its one-line height (the pill's bottom less `2 * space.inset-sm` plus the node body line height plus 2 px, the sum `--_clear` already uses in recipes.css), whether or not it holds text at the moment of the fit.
  - `TaskBar.tsx`, the Go to node handler: when the list is open and `jumpRoom(board, height of that node's element)` is short, fold the list exactly as the toggle does (`setExpandedState(false)` when uncontrolled, `onExpandedChange?.(false)` always), then call `board.jumpToNode(id, { select: true })` after two animation frames, so the fit reads the folded bar. Otherwise jump at once as today. The bar's own live region says nothing (as the On board play asserts); the board announces "ไปที่ {title}".
- **Measure after.** With the list folded: node inside the board, node bottom at or above the bar's top, the node's box not meeting the pill's box, and the node toolbar's top at or below the board's top, at 1280 and at 360.
- **Sentence for ORV-194 row 10** (main session adds it as a note under the row): "Every fit pads its bottom by what the bottom panels and the task bar cover, and on a board under 480 px wide by the status line too. A jump made from the task bar's open list on a board where that cover leaves the node less room than it needs at the zoom floor first folds the list, then fits the node above the folded bar, with its toolbar and the status line clear of it (ORV-329 design P1)."

## P2 The status pill on the jumped-to node at 360

- **Source.** Sign-off S14: on On board at 360 the pill [32, 265.2, 120.6, 307] lies over the node [70, 184.4, 290, 309.8]; the play checks the overlap only at its default viewport.
- **Today, measured** (`application-task-bar--on-board`, Thai, light and dark, 360 by 800): the same boxes as S14; the bar's top 438.1; the open list's reserved height keeps the pill at 265.2 to 307, inside the band the fit uses. At 1280 the pill [32, 365.2, 120.6, 407] is clear of the node [192, 239, 512, 421.4].
- **Does it fall out of P1's pick? Yes**, with the pill counted below 480 (P1's rule). At 360 the pill then makes the band short, so the jump folds the list; the folded bar sits at 710 and the pill moves above the controls.
- **Proof** (`shots/P2-before-{light,dark}.png`, `shots/P2-after-{light,dark}.png`): before, the pill "ไปที่ โลโก้" covers the node's lower start corner and its port label. After, the list is a header row at the foot, the node [70, 202.4, 290, 327.8] stands whole under its toolbar [144.4, 194.4], and the pill [514.2, 556] sits above the controls, 186 px below the node. The 1280 board is unchanged (`shots/P2-ref-1280-light.png`). What it does not show: as in P1, the viewport was placed by hand.
- **Measure after.** At 360: the pill does not meet the jumped-to node, and is 4 px clear of its `.ds-node` card and its `.ds-port__handle` dots (as built, spec v1.1 row 2: a neighbouring card may lie under the pill, so `expectBoardChromeClear` is not used). At 1280: the list stays open (no fold) and the boxes are as today.

## P3 Focus on the emphasis plane

- **Source.** Sign-off S1: after a name is given, focus lands on "ชื่อใช้งาน" inside the emphasis card; its outline is white but its halo is violet at 0.24 and vanishes on the violet plane.
- **Today, measured** (`examples-application-brand-personality--name-given`, Thai, 1280; the label focused after a key press): outline `1px solid rgb(255, 255, 255)`, box-shadow `0 0 0 4px` of 122, 34, 199 at 0.24 (light) and 176, 127, 238 at 0.24 (dark).
- **Fix** (`src/recipes/recipes.css`, the emphasis rules after line 1790): inside `.ds-card[data-variant="emphasis"]` add the local `--_emphasis-halo: color-mix(in srgb, var(--cmp-card-fg-emphasis) calc(var(--ds-focus-halo-opacity) * 100%), transparent);` (the same form as the inverse card's `--_inverse-halo` and the current row's `--_current-halo`), the local `--_emphasis-focus-shadow: 0 0 0 4px var(--_emphasis-halo);` (the inverse card's form, because `recipes.test.ts` fails a `box-shadow` that does not start with `var(`), and in `.ds-card[data-variant="emphasis"] :focus-visible` add `box-shadow: var(--_emphasis-focus-shadow);` beside the existing `outline-color`. No token changes.
- **Measure after.** Focused label: outline-color equals the resolved `--cmp-card-fg-emphasis`; box-shadow `0 0 0 4px` of that ink at the focus halo opacity (read `rgb(255 255 255 / 0.24)` in both modes).
- **Proof** (`shots/P3-{before,after}-{light,dark}.png`): before, a thin white box round the label with nothing outside it; after, the white line with a soft white halo round the label, on the violet plane, light and dark.
- **Stories that use the rule:** every focusable inside an emphasis card: Name "given" and its English, Core idea and Positioning views (the viewer), Card "Emphasis" stories. None of their other looks changes.

## P4 Thai and Latin parts that split at 360

- **Source.** Sign-off S2: the StatTile "Long label at 360" breaks "โปรเจ / กต์นี้"; the typography view's face rows wrap "SIL Open Font License / 1.1". Seen in the same 360 view while measuring (not in the record, same class): the reasons "...นิยมใช้กับเนื้อ / ความ..." and "...นิยมใช้กับ / หัวเรื่อง..." cut or strand a word.
- **Today, measured** (Thai, light and dark):
  - `application-stat-tile--long-label-at-360`: label line 140 px; lines "ข้อความที่ยกมาจากบรีฟ / ของลูกค้าและอ่านด้วย / กฎที่กำหนดไว้ของโปรเจ / กต์นี้ทั้งหมด".
  - `examples-application-brand-expression--typography-narrow` (and `-dark`): each licence line 248 px wide, two lines, "1.1" on the second.
  - Same story: `business.typography.because.reading` breaks "อักษรไทยแบบมีหัวเป็นแบบที่นิยมใช้กับเนื้อ / ความและตัวอักษรขนาดเล็ก"; `because.display` "...นิยมใช้กับ / หัวเรื่องและงานแบรนด์".
- **Fix, three parts.**
  1. Stat tile (story only). `src/components/fixtures.ts`, the fourth Thai tile of `statTileFixtures.th`: keep `label` as it is and add `parts: ["ข้อความที่ยกมา", "จากบรีฟของลูกค้า", "และอ่านด้วยกฎ", "ที่กำหนดไว้", "ของโปรเจกต์นี้", "ทั้งหมด"]` (joined with no space they equal the label; a fixture test asserts it). `StatTile.stories.tsx` renders `label` from `parts` as adjacent `<span className="inline-block max-w-full">` with no space between them (Thai has none there); other tiles pass `label` as today, and `parts` is not spread onto `StatTile`.
  2. Licence (view code). `src/examples/typography-view.tsx`, the licence line: `LicenceLine` is a `<p data-phrases>` of inline blocks: one `<span className="inline-block max-w-full">` for the template's word and one for the licence name, which carries `data-licence`, with the template's own space between them. The text content is unchanged, the name moves to the next line whole, and the line stays one entry of the words snapshot (as built, spec v1.1 row 4).
  3. Reasons (catalog strings, Thai only, plain spaces at phrase breaks, the house pattern of `phraseParts`). `src/i18n/messages/th.ts`, `business.typography.because`:
     - `reading`: today "อักษรไทยแบบมีหัวเป็นแบบที่นิยมใช้กับเนื้อความและตัวอักษรขนาดเล็ก"; new "อักษรไทยแบบมีหัว เป็นแบบที่นิยมใช้กับเนื้อความ และตัวอักษรขนาดเล็ก"
     - `display`: today "อักษรไทยแบบไม่มีหัวเป็นแบบที่นิยมใช้กับหัวเรื่องและงานแบรนด์"; new "อักษรไทยแบบไม่มีหัว เป็นแบบที่นิยมใช้กับหัวเรื่อง และงานแบรนด์"
     - `pairing`: today "อักษรไทยทั้งสองแบบจับคู่กับอักษรละตินแบบไม่มีเชิงได้"; new "อักษรไทยทั้งสองแบบ จับคู่กับอักษรละตินแบบไม่มีเชิงได้"
     - English (`en.ts`) unchanged. The view renders the reason through the spans-at-spaces form (`Phrases` of `color-view.tsx`, moved to a shared spot or repeated in the view), so each phrase is one inline block. The words snapshot changes by these spaces only.
- **Expected lines at 360.** Tile: "ข้อความที่ยกมา / จากบรีฟของลูกค้า / และอ่านด้วยกฎ / ที่กำหนดไว้ / ของโปรเจกต์นี้ทั้งหมด" (5 lines, measured). Licence: "สัญญาอนุญาต: / SIL Open Font License 1.1" (name 166.6 px in 248). Reasons: "อักษรไทยแบบมีหัว / เป็นแบบที่นิยมใช้กับเนื้อความ / และตัวอักษรขนาดเล็ก"; "อักษรไทยแบบไม่มีหัว / เป็นแบบที่นิยมใช้กับหัวเรื่อง และงานแบรนด์"; "อักษรไทยทั้งสองแบบ จับคู่กับอักษรละตินแบบไม่มีเชิงได้" (one line at 314). The plays assert bounds, not these exact breaks.
- **Proof** (`shots/P4-tile-{before,after}-{light,dark}.png`, `shots/P4-licence-{before,after}-{light,dark}.png`, `shots/P4-reason-{before,after}-{light,dark}.png`): before, "โปรเจ" ends a line and "กต์นี้" starts the next; "1.1" alone; "เนื้อ / ความ" cut. After, every phrase whole, the licence name on its own line, the version with it.

## P5 TaskBar row tiles under the scroll bar

- **Source.** Sign-off S3.
- **Today, measured** (`application-task-bar--recipes-and-modes`, 1280, all six cells): start gap 4 px; the tile's end at the thumb's start (end gap 0).
- **Fix** (`recipes.css`, after `.ds-taskbar__list`): `.ds-taskbar__scroll:has(> .ds-scroll__bar[data-orientation="vertical"]) .ds-taskbar__list { padding-inline-end: calc(var(--ds-space-inline-sm) + var(--cmp-scroll-area-size)); }` The bar is drawn only while the list overflows (`type="auto"`), so a short list keeps 4 px each side.
- **Measure after.** In every cell: start gap 4, tile end to the scroll bar's lane 4, the thumb drawn 1 px inside its lane (as built, spec v1.1 decision 4; read 4.0 in all six).
- **Proof** (`shots/P5-{before,after}-{light,dark}.png`): before, the thumb runs on the tile's end edge and cuts its corner; after, the thumb has its own lane and the tile's corner shows.
- **Stories that use the rule:** TaskBar Recipes and modes, Mixed, Running, Narrow, the on-board stories; only lists that overflow change.

## P6 The top panel stories' widths

- **Source.** Sign-off S4.
- **Today, measured** (1280, light and dark): Card "Panel" panels 200.1, 1216, 1216 wide; Backdrop "Default" 166.4, 1248, 1248.
- **Fix** (story only): in `card/Card.stories.tsx` (`TopPanel`) and `backdrop/Backdrop.stories.tsx` (`Overview`), the wrapper `flex flex-wrap gap-4` becomes `grid gap-4 sm:grid-cols-3`.
- **Measure after.** 1280: three panels 394.7 (Card) and 405.3 (Backdrop) wide, one top, one height (127.2 and 173.6). 360: one column, each 296 and 328 wide.
- **Proof** (`shots/P6-{card,backdrop}-{light,dark}-{1280,360}-{before,after}.png`): before, a small first panel and two long ones under it; after, three equal panels in a row at 1280 and one column at 360.

## P7 An internal story key in the ShortcutSheet

- **Source.** Sign-off S6: "เปิด chat ตรงนี้ มาใน E4-5".
- **Today, measured** (`application-shortcut-sheet--open`, Shift+/): 13 rows carry "มาใน E4-5", "มาใน E4-6" or "มาใน E4-7" (English "arrives in E4-5"...). Description "...คำสั่งที่ยังไม่มีบอกไว้ว่ามาในเรื่องไหน".
- **Fix** (catalog strings; the command is not available in the product today, so that is what the row says):
  - `sheet.since`: TH "มาใน {story}" to "ยังใช้ไม่ได้"; EN "arrives in {story}" to "Not available yet". `ShortcutSheet.tsx` renders `m.sheet.since` without `fill`.
  - `sheet.description`: TH to "คีย์ทุกตัวมาจากทะเบียนคำสั่งของกระดาน คำสั่งที่ยังใช้ไม่ได้มีป้ายบอกไว้"; EN to "Every key comes from the board's command registry. A command that is not available yet is marked so."
  - The story's docs text and the component comment say the same ("listed as not available yet").
- **Measure after.** 13 rows read the new words; no text in the dialog matches `/E\d-\d/`; row height 40 unchanged.
- **Proof** (`shots/P7-{before,after}-{light,dark}-{th,en}.png`).

## P8 The React Flow credit under a wrapped toolbar

- **Source.** Sign-off S7.
- **Today, measured** (`application-shortcut-sheet--recipes-and-modes`, the canvas board and block library matrices, every cell): toolbar bottom 16 px above the board's foot; the credit's box 26.1 px tall (13 px on a 22.1 line, padding 2) starts 10 px above the toolbar's bottom, and the glyph tops reach under it.
- **Fix** (`recipes.css`, `.ds-board .react-flow__attribution`): add `padding-block: 0; line-height: var(--ds-type-numeral-md-line-height);` (a line of 1, the one line height of 1 in the set). The box becomes 13 px and fits the 16 px band below the toolbar.
- **Measure after.** Text content box from 1 px below the toolbar's bottom; glyph ink about 4 px under the toolbar and about 2.4 px above the board's foot.
- **Proof** (`shots/P8-{before,after}-{light,dark}.png`, the board's end corner at 2x): before, the top of "React Flow" is hidden under the toolbar's foot; after, the word is whole in the gutter under the toolbar.
- **Reach** (restated in Rework 1, R1-F1). Every board's credit moves down about 10 px to the board's foot. On a board with square corners (every edit board in the stories) it stays in the corner, whole. On a board whose end corner is rounded (every present board, and the edit boards the book draws inside its browser window and its glass frame: book pages 12, 28, 36, 38, 40, 41 and 42, the prototype canvas, the landing, the business board) the corner's curve cut the credit's last letter after this move, so R1-F1 sets the credit one corner radius in from the board's end, past the curve.

## P9 A plain ScrollArea's clipped focus line

- **Source.** R3-I.7 (branch `docs/ORV-328-page-focus-design`), "Seen and not part of this finding": Scroll area "Default" by Tab shows only its inset halo; its 1 px line is clipped because the global `:focus-visible` offset 0 wins over `.ds-scroll__viewport`'s `-1px`.
- **Today, measured** (`base-scroll-area--default`, Tab): outline `1px solid` ring at offset `0px`, clipped by `.ds-scroll { overflow: hidden }`; inset 4 px halo.
- **Fix** (`recipes.css`, the scroll area block): `.ds-scroll__viewport:focus-visible { outline-offset: -1px; box-shadow: var(--_focus-shadow-inset); }` (offset joins the existing rule, specificity 0,2,0 over the global 0,1,0). The viewer and stage rules keep theirs (higher specificity). Story (restated in Rework 1, R1-F2): `ScrollArea.stories.tsx` rows take `px-3`, so the text starts 12 px from the viewport's edge, 8 px inside the 4 px mark; before, the Thai and Latin rows started on the viewport's edge. The Thai row is the long company name drawn as five phrase spans (`fixtures.longThaiParts`), so the narrower line breaks between words at every width.
- **Measure after.** Region outline-offset `-1px`, line drawn on the inside of the edge on all four sides; the first row's text 12 px from the viewport's start.
- **Proof** (`shots/P9-{before,after}-{light,dark}.png`): before, a lilac band without a line; after, one violet line with its halo inside, text clear of it.
- **Stories that use the rule:** Scroll area Default, Scrolling, Recipes and modes; TaskBar lists when focused; CanvasChat's log. Each now shows the line where it showed only the halo.

## S2-1 Page 33: the chip gap and "near 1.4"

- **Source.** S2 sign-off S2-1.
- **Today, measured** (`preview-book-colour`, page 33, English light and dark, Thai light): chip to first glyph 3.7 page px; English line 1 ends "A line height near", line 2 "1.4 clears everyday text." Thai keeps "ราว 1.4" together (the Thai string has its hand break).
- **Fix.**
  - `src/examples/orivilo-canvas.tsx`, `ScaleTable`, the flag's `lead`: wrap the Chip in `<span style={{ marginInlineEnd: "var(--ds-space-inline-md)" }}>`. The local Chip and its other pages do not change.
  - `en.ts`, `orvCanvas.book.scale.flag`: "Measured on 30 Nov 2026: at 56, 32 and 24 px the upper marks of Thai headings leave the line box. A line height near 1.4 clears everyday text."
  - `th.ts`, same key: "วัดเมื่อ 30 พ.ย. 2026: ที่ 56, 32 และ 24 px สระและวรรณยุกต์ด้านบนของหัวเรื่องไทยล้นกรอบบรรทัด\nระยะบรรทัดราว 1.4 ทำให้ข้อความทั่วไปไม่ล้น" (the same rule; no visible change in Thai today).
- **Measure after.** Gap 11.7 page px in both locales and modes; English line 2 starts "near 1.4".
- **Proof** (`shots/p33-{before,after}-{light-en,dark-en,light-th}.png` and `p33-zoom-*`).

## S2-2 Page 28: the version labels on one edge

- **Source.** S2 sign-off S2-2.
- **Today, measured** (page 28, all three runs): "v1" at x 654.4 (strip 60, 5 swatches); "v1.1" and "v1.2" at 642.4 (strips 48).
- **Fix** (`orivilo-canvas.tsx`, the `versions` case of the node body): compute `const most = Math.max(0, ...body.rows.map((r) => r.colours?.length ?? 0));` and give each strip `style={{ width: most * 10 }}` (10 is the swatch width the body already sets). The canvas's Colour chapter node changes the same way.
- **Measure after.** The three keys at x 654.4.
- **Proof** (`shots/p28-{before,after}-*.png`, `p28-zoom-*`): the three labels and their names start on one line.

## S2-3 Page 32: "code." alone

- **Source.** S2 sign-off S2-3.
- **Today, measured** (page 32, English): "400 500. IBM Plex Mono carries tokens and / code." (box 281.6 wide, 13/22.1).
- **Fix.** `en.ts`, `orvCanvas.book.type.interNote`: "400 500. IBM Plex Mono carries tokens and code." Thai unchanged ("400 500\nIBM Plex Mono ใช้กับโทเค็นและโค้ด").
- **Measure after.** Two lines; the second "and code.".
- **Proof** (`shots/p32-{before,after}-light-en.png`, `p32-zoom-*`).

## S2-4 Page 34: the last rule row past the body foot

- **Source.** S2 sign-off S2-4.
- **Today, measured** (page 34, English and Thai): rows of column 1 at .632, .722, .812; the last ends at .8897, past the body foot .888.
- **Fix** (`orivilo-canvas.tsx`, `ThaiLatin`): the row step `0.09` becomes `0.088` (`top: fy(0.632 + i * 0.088)`). The first row stays on the pitch's line (.632), so the three columns keep one top; the padding stays .017.
- **Measure after.** Rows at .632, .720, .808; the last ends at .8858; column 2's second row at .720. Each title and text still one line.
- **Proof** (`shots/p34-{before,after}-{light-en,light-th}.png`, `p34-zoom-*`). D-34 in `docs/specs/ORV-323/design.md` restates the step and the foot (.886).

## S3-2 Page 39 tile B: the window top

- **Source.** S3 sign-off S3-2.
- **Today, measured** (page 39, all runs): slot F39-B [785.9, 196.8, 519.7 by 108.8]; the toolbar's foot at 289.7, so 15.9 page px of the window's dark page show under the address before the straight cut at 305.6, mid-tile (tile foot 383.2).
- **Options drawn.** (a) End the frame at the toolbar's foot (`shots/p39-after-foot-{light-en,dark-en,light-th}.png`): the tab strip and toolbar sit as one clean bar bleeding off the tile's end, no dark band. (b) Carry the window to the tile's foot (`shots/p39-after-bleed-light-en.png`): a black window body 94 px tall fills the tile's lower half with nothing in it, the same weight as tile A's black, and the tile loses its violet.
- **Pick: (a).** D-39 asks for "the window piece's tab bar", and (a) is exactly that; (b) adds an empty plane.
- **Fix** (`orivilo-canvas.data.ts`): `F39_B_BOX = frac(0.614, 0.246, 0.406, 0.1161)` (92.9 page px, the bar's 92 design px and its 1 px top border at the frame's scale 0.9995). `WindowTop` keeps its `calc(100% + 40px)`.
- **Measure after.** Slot foot within 0.5 page px of the toolbar's foot (289.7).
- D-39 and the 15.7 frame table in ORV-323's design restate the box.

## S3-3 Page 48: the hairline outside the badge art

- **Source.** S3 sign-off S3-3.
- **Today, measured** (page 48, English, light and dark; `fringe.cjs`, samples with blue minus green over 30 in the band 0.25 to 1 page px outside the art box): bottom 755 of 804, start 743, end 201, top 16.
- **Fix** (`orivilo-canvas.data.ts`, `BADGE_CLIP`): the outer rounded rectangle grows 1 image px on each side and the slot's opening reaches the new top edge:
  `"M 25 -1 H 367 A 26 26 0 0 1 393 25 V 571 A 26 26 0 0 1 367 597 H 25 A 26 26 0 0 1 -1 571 V 25 A 26 26 0 0 1 25 -1 Z M 170 -1 V 28 H 165 Q 155 28 155 38 V 39 Q 155 49 165 49 H 227 Q 237 49 237 39 V 38 Q 237 28 227 28 H 222 V -1 Z"`. The art's ground already runs 2 px past the box, so the 1 px it now shows is the ground.
- **Measure after.** Bottom 152 (the same 152 as the 1.25 to 2 px band before and after, so it is the scene's own lanyard shadow, not a rim), start 2, end 0, top 0.
- **Proof** (`shots/p48-zoom-{before,after}-{light-en,dark-en}.png`, the badge's bottom start corner at 4x): before, a thin violet line along the bottom; after, none.

## S3-4 Page 37 in Thai: the lead under the heading

- **Source.** S3 sign-off S3-4.
- **Today, measured** (page 37): English heading box 140 to 284.6, lead at 312 (gap 27.4, 3 lines). Thai heading 140 to 305.3, lead at 312 (gap 6.7, 4 lines). The notes start at 563.4 (Thai).
- **Fix** (`orivilo-canvas.tsx`, the key visual page): the heading and the lead go into one absolute column at [.040 .175]; the lead keeps its width (`fx(0.29)`) and takes `marginTop: fy(0.03425)` (27.4 page px), so English stays at 312 and Thai follows its taller heading.
- **Measure after.** Gap 27.4 in both locales; Thai lead 332.7 to 441.4, 122 page px above the notes; English unchanged.
- **Proof** (`shots/p37-{before,after}-{light-en,light-th}.png`, `p37-zoom-*`): in Thai the lead now stands clear of the two-line heading as in English.

## S3-5 Page 51: "WIPO" alone

- **Source.** S3 sign-off S3-5.
- **Today, measured** (page 51, English): "Name check with DIP and / WIPO" (271.4 wide, 20/34). Thai one line.
- **Fix.** `en.ts`, `orvCanvas.wall.openName`: "Name check with DIP and WIPO". Thai unchanged ("ตรวจชื่อกับ DIP และ WIPO").
- **Measure after.** "Name check with DIP / and WIPO".
- **Proof** (`shots/p51-{before,after}-{light-en,light-th}.png`, `p51-zoom-*`).

## M1 The missing-picture line clear of the footer

- **Source.** `ORV-332-pr274-qa-1`: "on 41, 43, 44 and 48 the missing line sits at the page's bottom left over the start of the footer 'ORIVILO v1.6, draft'; no row names the missing line's place".
- **Today, measured** (`missing-scenes` pages 41, 43, 44; `missing-scenes-badge` page 48, light and dark): the line's box [20, 738.4, 157.9 by 45.6], foot 784; the footer from 739.5 at x 51.2. They overlap, and the line starts off the frame's start edge.
- **Fix** (`orivilo-canvas.tsx`, `MissingLabel`): an optional placement, `at: "tile" | "page"` (default `"tile"`, today's 20 and 16). On a photo that fills the page (pages 41, 43, 44, 48) the caller passes `"page"`: `left: BOOK_FRAME.v16.side` (51.2) and `bottom: BOOK_FRAME.v16.bottom` (89.6), the frame's start edge and the body's foot.
- **Measure after.** Box [51.2, 664.8, 157.9 by 45.6], foot 710.4: 29.1 above the footer, 28.2 under page 41's titles (foot 636.6), on the same start edge as the titles and the footer.
- **Proof** (`shots/M1-p{41,43,44,48}-{before,after}-light-en.png`, `M1-p48-*-dark-en.png`, zooms). Not shown: the Thai missing line; these stories do not take the locale global on staging. The Thai line is the same two lines in the same box.

## Rework 1: after sign-off 1

Task `ORV-329-design-fix`, designer, 2026-12-06. Source: sign-off `ORV-329-signoff` on head 2212fe2 (`.orivilo/runs/ORV-329/ORV-329-signoff/result.json`), its Important findings F1 and F2 and its Suggestions F4 and F5. F4 is folded into "As built" below (pages 40 and 42). F3 (the 360 jump lands at the zoom floor) and F6 (the focus line on the label in the emphasis card) stay follow-ups and are not designed here.

Method. "Head" is the static Storybook build of 2212fe2, served again unchanged; "main" is the public staging Storybook. Every "after" is the row's CSS injected with `page.addStyleTag`, or the row's DOM injected into the served build of head; no source file was edited. Headed Google Chrome, device scale 2. Board measures are in the board's own CSS px (screen px over the board's drawn scale). Scripts, reads and proofs: `/private/tmp/claude-501/-Users-tawatchaipetkaew-My-Work-NOXIOUS-ORIVILO/1a700de3-9f5f-41df-9e15-cdbbfd48f205/scratchpad/orv-329-design-fix/` (`survey-f1.mjs`, `creditlib.mjs`, `f1.mjs`, `f1-band.mjs`, `f1-business.mjs`, `pairdiff.cjs`, `f2.mjs`, `f5.mjs`, `f5b.mjs`, `contact.mjs`; reads in `work/*.json`; proofs in `shots/`, contact sheet `shots/rework1-contact.png`).

The polish rule holds for both rows: no new token, no changed token value, no new recipe class name, no changed public prop or export, no new dependency (spec row 19).

### R1-F1 The credit in a rounded corner

- **Source.** F1: P8 sets the credit's box to its glyphs' own height, so the credit drops about 7 px to the board's foot; where the board's end corner is rounded, the curve now cuts the last letter "w".
- **Survey of the class** (`survey-f1.mjs`, every place a board's credit is drawn; head and main; 1440 or 1280 and 360; all pages of the book). The credit sits in a rounded clip in three ways:

<!-- prettier-ignore -->
| Where | The clip at the credit | Radius (board px) | Head: credit end to clip end, foot, last glyph | Main |
| --- | --- | --- | --- | --- |
| Book pages 12, 28, 36, 41, 42 (two boards on 42) | the present board itself (`.ds-board[data-variant="present"]`, `shape.container-radius`) | 24 | 4.4, foot 0, glyph ink 4.3 past the curve: cut | foot 6.1, ink at the curve (0.3): reads whole |
| Book page 38 | the glass frame (`[data-glass-frame]`, `rounded-media`) around an edit board | 21.1 | 3.4, foot -1, 4.6 past: cut | foot 5.1, 0.6 at the curve |
| Book page 40, the prototype canvas's window piece | the browser window (`[data-browser]`, `rounded-container`) around an edit board | 24 | 4.4, foot 0, 4.3 past: cut | foot 6.1, 0.3 at the curve |
| CanvasBoard Present; Present recipes and modes; business board Board; the landing (two boards); the prototype canvas (five present boards) | the present board itself | 24 (neutral and orivilo), 12 and 32 (the two profiles) | R 24: 4.3 past, cut; R 32: 7.6 past, cut; R 12: clear by 0.6 | R 24 at the curve; R 32: 3.5 past, already cut on main; R 12 clear |
| Every edit board in the stories (the P8 matrices of ShortcutSheet, CanvasBoard and BlockLibrary, TaskBar On board, CanvasChat On board) | none (square board, no rounded ancestor at the credit) | 0 | whole (P8) | taller box, tops under the toolbar (the P8 finding) |
| The prototype canvas's node media board | a rounded clip far from the credit (405.8 from its end) | 37.9 | whole | whole |

- **What the survey adds.** On a narrow present board the toolbar spans to 17 px from the board's end with its foot 17 px above the board's foot (CanvasBoard Present and Present recipes and modes at 360, `f1-band.mjs`). A credit raised off the foot to clear the curve goes under that toolbar, the P8 defect again (tried: an 8 px inset on both edges put the box under the toolbar on every narrow present board, `shots-try1/`). So the credit keeps P8's foot and moves along the foot, past the curve.
- **Rule** (`packages/design-system/src/recipes/recipes.css`, after `.ds-board .react-flow__attribution a`; no new token, no new class name):

  ```css
  .ds-board[data-variant="present"] .react-flow__attribution,
  [data-browser] .ds-board .react-flow__attribution,
  [data-glass-frame] .ds-board .react-flow__attribution {
    margin-right: var(--ds-shape-container-radius);
  }
  ```

  and in the existing `.ds-board[data-variant="present"]` block, beside `--_ground`: `--xy-attribution-background-color: var(--ds-surface-canvas);`. A comment says why: the credit stands on the straight part of the foot, one corner radius in from the end, so the curve never reaches it, and its box takes the present ground, so it does not show as a darker box on the present board (today it does on the dark boards of pages 12 and 28, see the before proofs).
  - Why `margin-right` and not a logical property: xyflow places the credit with the physical `right: 0` of `.react-flow__panel.right`.
  - Why the container radius for all three: it is the present board's own radius, and the browser window's; the glass frame's media radius is smaller than the container radius in every set (8 and 12, 16 and 24, 20 and 32), so the credit clears that curve too (page 38: 27.4 board px from the clip's end against a 21.1 radius).
  - **Why the rule lives in the recipe.** The credit's look is the recipe's (P8 lives there) and the present board's corner is the recipe's own token. The frame code cannot move the credit: CSS cannot read an ancestor's radius, and an example's Tailwind utility (for example `[&_.react-flow__attribution]:me-6`) sits in the utilities cascade layer, while xyflow's `base.css` sets `margin: 0` on `.react-flow__attribution` unlayered, so the utility loses without `!important`. The two frame selectors name attributes the example already sets (`data-browser` on `BrowserWindow`, `data-glass-frame` on page 38's frame), the same pattern as the recipe's `[data-stage] [data-art-frame]` rules.
  - **Stories that use the rule.** Changed: CanvasBoard Present and Present recipes and modes, the business board stories (present board), the landing stories, every prototype canvas story that shows the canvas (its present boards and the window piece), and the book stories on pages 12, 28, 36, 38, 40, 41 and 42. Unchanged: every edit board outside the two frames, among them the P8 matrices of ShortcutSheet, CanvasBoard and BlockLibrary (proof below), TaskBar On board and CanvasChat On board (read before and after: credit end 0, foot 0, no panel overlap).

- **Measure after** (`work/f1-book.json`, `work/f1-stories.json`). Book pages 12, 28, 36, 40, 41, 42 at 1440 and 360, light and dark: credit text end 28.4 board px from the clip's end (radius 24), foot 0, the last glyph outside the corner square. Page 38: 27.4 from the clip's end (radius 21.1), whole. Present recipes and modes: 16.4 (radius 12), 28.4 (24), 36.4 (32), all whole. No surveyed story gains an overlap between the credit and a bottom panel at 1280 or 360. The P8 cells: the ink clears the toolbar's foot by 5.8 px before and after in all 36 cells read (three matrices, six cells, light and dark, Thai, 360), and the pixels are the same (max channel delta 1 of 255, rendering noise, `node pairdiff.cjs p8cell credit`).
- **Plays** (bounds, the same on both renderers):
  - `CanvasBoard.stories.tsx`, `PresentRecipesAndModes`, in each cell: `board.getBoundingClientRect().right - credit.getBoundingClientRect().right >= parseFloat(getComputedStyle(board).borderBottomRightRadius) - 0.5` (board is the cell's `.ds-board`, credit its `.react-flow__attribution`), and `getComputedStyle(credit).backgroundColor` equals `getComputedStyle(board).backgroundColor`. The three radii 12, 24 and 32 are in this one matrix.
  - `CanvasBoard.stories.tsx`, `Present`, inside `atWindow(360, 800, ...)`: the same two checks, and `expectInkClearsAbove(creditLink, controls, 2)`, so the move along the foot keeps P8's result on a narrow present board.
  - `orivilo-canvas.stories.tsx`, `expectBookLookPoints`, for every page that holds a `.react-flow__attribution`: walk up from the credit to the first ancestor whose `borderBottomRightRadius` is above 0 and whose `overflow` is not `visible`; with `s` that ancestor's `getBoundingClientRect().width / offsetWidth`, `clip.right - credit.right >= radius * s - 0.5`. It runs on pages 12, 28, 36, 38, 40, 41 and 42 in every walk that reaches them.
  - The ShortcutSheet Recipes and modes play (P8) stays as it is.
- **Spec row 8, new sentence** (main session): "On a board whose end corner is rounded (every present board, and an edit board drawn inside the book's browser window or glass frame) the credit stands one container radius in from the board's end, on the board's own ground, so the corner never cuts it (Rework 1, R1-F1)."
- **Proofs** (`shots/R1-F1-{p12,p28,p38}-{1440,360}-{before,after}-{light,dark}.png`, the clip's end corner around the credit, English): before, "React Flo" with the "w" cut by the curve and, on pages 12 and 28, a darker box behind the word reaching into the corner; after, "React Flow" whole on the board's foot, the curve clear to its right, no box. At 360 the credit is a few px tall; it is whole but small (the page's own scale), the contact sheet scales it up. `shots/R1-F1-present-{1280,360}-{before,after}-light.png`: the same on the story's present board; at 360 the credit sits whole under the toolbar's rounded end. `shots/R1-F1-p8cell-{shortcut-sheet,canvas-board,block-library}-cell{0..5}-360-{before,after}-{light,dark}.png`: the P8 cells, the same before and after. What the proofs do not show: Thai (the credit is the same Latin word in both locales), and the two profile radii at 360 by eye (read only).
- **Seen, not part of this row.** The business board at 360 (and one landing board at 360) draw the bottom dock 9 px above the foot, full width (the dock's own rule under 480 px, `margin-block: space.inset-sm`); the dock covers the top of the credit on main (worse, its taller box), on head and after this row (`shots/R1-F1-business-board-360-{main,before,after}-light.png`). It is P8's class (a toolbar over the credit), not a corner, and needs its own placement decision: a follow-up.

### R1-F2 The Thai row of the Scroll area stories

- **Source.** F2: P9's `px-3` takes 24 px off each row, and at a 360 and a 372 window the long company name now breaks inside "อัตลักษณ์".
- **Survey of the class** (`f2.mjs survey`, Thai, light; every row of the three stories P9's `px-3` touched: Default, Scrolling and Recipes and modes; the rows alternate `fixtures.mixed` and `fixtures.longThai`). Line width is the row's text width.

<!-- prettier-ignore -->
| Story, window | Main (no inset) | Head (`px-3`) |
| --- | --- | --- |
| Default and Scrolling, 360 | 328: "...ออกแบบอัตลักษณ์ / แบรนด์..." whole | 304: "...ออกแบบอัต / ลักษณ์แบรนด์..." cut |
| Default and Scrolling, 372 | 340: whole | 316: cut, the same split |
| Default and Scrolling, 384, 396 | 352, 364: whole | 328, 340: whole |
| Default and Scrolling, 420 | 384: "...อัตลักษณ์แบรนด์ / และ..." whole | 360: whole |
| Recipes and modes, 360 | 262: whole, three lines | 238: whole words, but "และ" ends line 2 ("...อัตลักษณ์แบรนด์และ / ผลิตภัณฑ์...") |
| Recipes and modes, 372 | 274: "...จำกัด / มหาชน" | 250: "และ" ends line 2 |
| Recipes and modes, 384, 396 | 286, 298: cut "อัต / ลักษณ์" (already on main) | 262, 274: whole |
| Recipes and modes, 420 | 322: whole | 298: cut |
| Recipes and modes, 1280 | 566: "...จำกัด / มหาชน" | 542: the same |
| The `mixed` row, every story and width | one line | one line |

- **What the survey adds.** A sweep of the unspaced name at every line width from 240 to 384 (step 4) shows the browser's Thai dictionary splits "อัต|ลักษณ์" at every width from 276 to 316 px. An inset cannot fix it: at a 360 window the region is 328 wide, and any inset that keeps the text 8 px inside the 4 px mark leaves a line of 312 or less, inside that band; and the matrix cells fall into it on main with no inset at all. So the row is drawn as phrases, the P4 house pattern, and the inset stays.
- **Rule** (story and fixture only):
  - `packages/design-system/src/components/fixtures.ts`, in `fixtures` after `longThai`: `longThaiParts: ["บริษัทพัฒนาซอฟต์แวร์", "เพื่อการออกแบบ", "อัตลักษณ์แบรนด์", "และผลิตภัณฑ์ดิจิทัล", "จำกัดมหาชน"],` with the comment "The long name in its phrases, for a story that lays it out by phrase: joined with no space they are `longThai` (ORV-329 R1-F2)". `longThai` itself does not change (other stories keep the unspaced edge case).
  - `packages/design-system/src/components/fixtures.test.ts`: `fixtures.longThaiParts.join("")` equals `fixtures.longThai`, and no part holds white space.
  - `packages/design-system/src/components/scroll-area/ScrollArea.stories.tsx`, `rows`: the odd rows render `fixtures.longThaiParts` as adjacent `<span className="inline-block max-w-full">` with no space between them (the StatTile story's form); the even rows stay `fixtures.mixed`; every row keeps `m-0 px-3 py-2 text-body-md`.
- **Measure after** (`work/f2-survey.json`). Default and Scrolling: 360 and 372 "บริษัทพัฒนาซอฟต์แวร์เพื่อการออกแบบ / อัตลักษณ์แบรนด์และผลิตภัณฑ์ดิจิทัล / จำกัดมหาชน"; 384 to 420 "บริษัทพัฒนาซอฟต์แวร์เพื่อการออกแบบ / อัตลักษณ์แบรนด์และผลิตภัณฑ์ดิจิทัลจำกัดมหาชน". Recipes and modes: 360 and 372 "บริษัทพัฒนาซอฟต์แวร์ / เพื่อการออกแบบอัตลักษณ์แบรนด์ / และผลิตภัณฑ์ดิจิทัลจำกัดมหาชน"; 384 to 420 three lines ending "...ดิจิทัล / จำกัดมหาชน"; 1280 "...ดิจิทัล / จำกัดมหาชน". No word cut, no "และ" at a line end, "จำกัดมหาชน" whole, at every width read. The widest phrase is 147.9 px, so every phrase stays whole on any line of 148 px or more (the narrowest line in these stories is 238). The text starts 12 px from the viewport's edge in every row; with Tab the line is drawn at offset -1px with its 4 px inset halo.
- **Plays.** Scroll area Default: after the P9 checks, for every row drawn from the parts, each part span's height is under 1.5 times the row's line height, and the row's text equals `fixtures.longThai`; the same inside `atWindow(360, 800, ...)`. The existing bound (text starts at least 8 px inside the region) stays. No exact line count.
- **Spec row 9, new sentence** (main session): "The Thai rows of the Scroll area stories are the long company name drawn as five phrase spans (`fixtures.longThaiParts`, joined equal to `fixtures.longThai`), so they break between words at every width; the rows keep `px-3` (Rework 1, R1-F2)."
- **Proofs** (`shots/R1-F2-scroll-default-th-{360,372,420}-{before,after}-{light,dark}.png`, the region focused by Tab): before, at 360 and 372 "อัต" ends line 2 and "ลักษณ์" starts line 3; at 420 the word is whole. After, the name breaks at "ออกแบบ / อัตลักษณ์" and before "จำกัดมหาชน", the violet line and halo inside the edge, the text clear of it, in both modes. The row grows by one line at 360 and 372. What they do not show: Recipes and modes (read only), English (the rows are the same fixtures in both locales).

### R1-F5 The typography view's last note at 360

- **Source.** F5 (a Suggestion): Typography narrow in Thai breaks "การคาด / เดา" at 360, the same on main; the class P4 fixed.
- **It is one catalog string in the P4 house pattern**, so it is a row here, not a follow-up: one more Thai phrase space and the `Phrases` form the reasons already use.
- **Today, measured** (`examples-application-brand-expression--typography-narrow` and `-dark`, Thai, the note is 314 px wide at every window): "ชุดตัวอักษรเหล่านี้ไม่ได้เลือกตามบุคลิกของแบรนด์คุณ / หากจะโยงบุคลิกเข้ากับแบบตัวอักษร ก็เป็นได้แค่การคาด / เดา ไม่ใช่วิธีที่ผ่านการทดสอบ". The view renders `m.business.typography.noPersonalityLink` as plain text, so the browser breaks inside the phrase.
- **Fix.**
  - `packages/design-system/src/i18n/messages/th.ts`, `business.typography.noPersonalityLink`: today "ชุดตัวอักษรเหล่านี้ไม่ได้เลือกตามบุคลิกของแบรนด์คุณ หากจะโยงบุคลิกเข้ากับแบบตัวอักษร ก็เป็นได้แค่การคาดเดา ไม่ใช่วิธีที่ผ่านการทดสอบ"; new "ชุดตัวอักษรเหล่านี้ ไม่ได้เลือกตามบุคลิกของแบรนด์คุณ หากจะโยงบุคลิกเข้ากับแบบตัวอักษร ก็เป็นได้แค่การคาดเดา ไม่ใช่วิธีที่ผ่านการทดสอบ" (one plain space after "ชุดตัวอักษรเหล่านี้", so no phrase is wider than 204 px). English unchanged.
  - `packages/design-system/src/examples/typography-view.tsx`, the `data-labels` block: `<p className={FIELD_NOTE} data-phrases><Phrases text={m.business.typography.noPersonalityLink} /></p>`. The words snapshot (`node-views.test.ts.snap`) changes by that one Thai space wherever the note shows; the main session restates the line of `docs/specs/ORV-298/spec.md` (the copy of record, `business.typography.noPersonalityLink`), as it did for P4.
- **Expected lines at 360** (measured with the new string injected): "ชุดตัวอักษรเหล่านี้ ไม่ได้เลือกตามบุคลิกของแบรนด์คุณ / หากจะโยงบุคลิกเข้ากับแบบตัวอักษร / ก็เป็นได้แค่การคาดเดา ไม่ใช่วิธีที่ผ่านการทดสอบ"; every phrase span one line high (23.8). English: "Your brand's personality does not choose / these families. A link from personality to a / typeface would be a working guess, not a / tested method.", the same lines as today.
- **Play.** Typography narrow (Thai, light and dark): `expectPhraseLines` on the note's `p`, as on the three reasons. No exact line count.
- **Spec row 4, new sentence** (main session): "The view's last note (`business.typography.noPersonalityLink`) is drawn through the same phrase form, its Thai string with a phrase space after "ชุดตัวอักษรเหล่านี้", so "คาดเดา" stays whole (Rework 1, R1-F5)."
- **Proofs** (`shots/R1-F5-typography-narrow-th-360-{before,after}-{light,dark}.png`): before, "การคาด" ends line 2 and "เดา" starts line 3; after, "ก็เป็นได้แค่การคาดเดา" opens line 3 whole. Seen in the same proof and not part of this row: the note above it (`business.typography.oneChoice`) ends a line with "และ" ("...ต่อบทบาทและ / อักษร..."), the same on main; it is the same class and a follow-up.

### Screens to check in visual QA (Rework 1)

Light and dark, Thai and English, at 360 and the widest container: book pages 12, 28 and 38 (the board's end corner), CanvasBoard Present and Present recipes and modes, ShortcutSheet Recipes and modes (the end corner, as P8), Scroll area Default focused and Recipes and modes, Typography narrow.

## For the builder

**Rework 1** (after sign-off 1, rows R1-F1, R1-F2 and R1-F5 above): files `src/recipes/recipes.css` (R1-F1), `src/components/canvas-board/CanvasBoard.stories.tsx` and `src/examples/orivilo-canvas.stories.tsx` (R1-F1 plays), `src/components/fixtures.ts`, `src/components/fixtures.test.ts` and `src/components/scroll-area/ScrollArea.stories.tsx` (R1-F2), `src/i18n/messages/th.ts`, `src/examples/typography-view.tsx`, `src/examples/expression.stories.tsx` and `src/examples/__snapshots__/node-views.test.ts.snap` (R1-F5), all under `packages/design-system/`; plays: CanvasBoard Present recipes and modes and Present at 360 (credit one radius from the end, on the board's ground, ink clear of the toolbar), the book's `expectBookLookPoints` on every page with a credit (clear of its clip's radius), Scroll area Default (each phrase span one line, at its window and at 360), Typography narrow (`expectPhraseLines` on the last note); the ShortcutSheet P8 play stays.

### As built (brand book, second builder, 2026-12-06)

Six lines above (P2 twice, P3, P4 part 2 and P5 twice) now state P2, P3, P4 part 2 and P5 as built and accepted in spec v1.1, not as first proposed, and the "Plays" line counts four changed strings, not five. The six are: P2 "Measure after" and its play (the pill clear of the jumped-to node and 4 px clear of its card and port handles, in place of `expectBoardChromeClear`), P3 "Fix" (the local `--_emphasis-focus-shadow`), P4 part 2 (`LicenceLine` as inline blocks under `data-phrases`), P5 "Measure after" and its play (to the scroll bar's lane, the thumb 1 px inside it). The brand book points S2-1 to M1 are built as their sections say, with these three differences: `Photo` takes a local optional prop `missingAt` that it hands to `MissingLabel`'s `at`; the Thai missing line is proved by two added stories, `MissingScenesThai` and `MissingScenesBadgeThai`; and the badge clip of S3-3 is the badge image record's, so page 36's badge tile loses the same hairline. The same holds for S2-2: the strip width is computed in the node body's shared `versions` case, so the Colour node on book pages 40 and 42 (the window piece and the landing page) takes the same one-edge strips, and their boards refit by a sub-pixel (sign-off 1, F4: 7530 and 6600 changed pixels, the strip and faint dots only).

### Files and the points each carries

<!-- prettier-ignore -->
| File (under `packages/design-system/`) | Points |
| --- | --- |
| `src/components/canvas-board/CanvasBoard.tsx` | P1, P2 (`jumpRoom`, the pill as a cover below 480) |
| `src/components/task-bar/TaskBar.tsx` | P1 (fold before the jump when short) |
| `src/components/task-bar/TaskBar.stories.tsx` | P1, P2 plays and the On short board comment |
| `catalog/application/task-bar.yaml` | P1 (the jump line gains the fold) |
| `src/recipes/recipes.css` | P3, P5, P8, P9 |
| `src/examples/foundation.stories.tsx` | P3 play |
| `src/components/fixtures.ts`, `src/components/stat-tile/StatTile.stories.tsx` | P4 part 1 |
| `src/examples/typography-view.tsx`, `src/examples/expression.stories.tsx`, `src/examples/__snapshots__/node-views.test.ts.snap` | P4 parts 2 and 3 |
| `src/i18n/messages/th.ts`, `src/i18n/messages/en.ts` | P4, P7, S2-1, S2-3, S3-5 |
| `src/components/card/Card.stories.tsx`, `src/components/backdrop/Backdrop.stories.tsx` | P6 |
| `src/components/shortcut-sheet/ShortcutSheet.tsx`, `ShortcutSheet.stories.tsx` | P7, P8 play |
| `src/components/scroll-area/ScrollArea.stories.tsx` | P9 |
| `src/examples/orivilo-canvas.tsx` | S2-1, S2-2, S2-4, S3-4, M1 |
| `src/examples/orivilo-canvas.data.ts` | S3-2, S3-3 |
| `src/examples/orivilo-canvas.test.ts`, `src/examples/orivilo-canvas.stories.tsx` | strings and plays of S2, S3 and M1, and the two Thai missing-scene stories |
| `docs/specs/ORV-323/design.md` | D-34, D-37, D-39, the 15.7 table, 15.9 (the missing line's place) |

### Build order: two deliverables of similar size

1. **System UI (P1 to P9).** P3, P5, P8, P9 recipes first; then P6 and P7; P4; P1 and P2 last (behaviour). Run the TaskBar, ShortcutSheet, Scroll area, Card, Backdrop, StatTile, Name and Typography stories.
2. **Brand book (S2-1 to S2-4, S3-2 to S3-5, M1).** Strings and tests first, then `orivilo-canvas.tsx` and the data, then the plays.

### Plays (each under 5.5 s locally; bounds, never a count that one renderer alone gives)

- **TaskBar On short board** (P1): after Go to node, `.ds-taskbar__panel` is hidden; the node's box inside the board; node bottom at most the bar's top plus 1; the node's box does not meet the pill's; the node toolbar's top at least the board's top minus 1; at the story's own window the viewport scale after the glide is above 0.5 (0.769 as built, 0.25 at the zoom floor when the fit reads the open list). The first checks also run inside `atWindow(360, 800, ...)`.
- **TaskBar On board** (P2): at its own window the panel stays open and the current checks hold; inside `atWindow(360, 800, ...)` the panel is hidden after the jump, the pill does not meet the jumped-to node, and it is 4 px clear of that node's `.ds-node` card and each `.ds-port__handle` (spec v1.1 row 2).
- **Name given** (P3): the focused label's `outlineColor` equals `resolvedColor(label, "--cmp-card-fg-emphasis")`; `parseCssColor(lastShadowColor(boxShadow))` has that rgb and alpha within 0.01 of `numberToken(label, "--ds-focus-halo-opacity")`.
- **StatTile Long label at 360** (P4): every part span's height under 1.5 times the label's line height; the parts joined equal the label.
- **Typography narrow, dark, English** (P4): the licence span's height under 1.5 line heights; `expectPhraseLines` on each Thai reason.
- **TaskBar Recipes and modes** (P5): in each cell where the bar is drawn, the bar's left minus the first row tile's right within 0.5 of the tile's start gap (the bar's lane, spec v1.1 row 5).
- **Card Panel, Backdrop Default** (P6): the three panels' widths within 1 px; `expectSameHeight`.
- **ShortcutSheet Open** (P7): `getAllByText("ยังใช้ไม่ได้")` length equals the unavailable count; no node text matches `/E\d-\d/`.
- **ShortcutSheet Recipes and modes** (P8): in each cell `expectInkClearsAbove(creditLink, controls, 2)`.
- **Scroll area Default** (P9): after Tab, outline-offset `-1px`, outline-style `solid`, box-shadow has an inset 4px layer; the first row's text range starts at least 8 px inside the viewport.
- **Book plays in `orivilo-canvas.stories.tsx`** (k is the page's width over 1280): page 33, chip to first glyph at least 10k and "near" and "1.4" share a line top; page 28, the three version keys' left within 0.5; page 32, "and" and "code." share a line top; page 34, every rule row's foot at most .888 times the page height plus 0.5; page 39, slot foot within 0.5k of the toolbar foot; page 37 in both locales, lead top minus heading foot within 27.4k plus or minus 1.5k; page 51, "and" and "WIPO" share a line top; Missing scenes and Missing scenes badge, the missing line's left within 0.5k of 51.2k, its foot at most 710.4k plus 0.5, and its box meets neither the footer nor a title. `orivilo-canvas.test.ts`: the four strings (six no-break spaces: `book.scale.flag` in English and in Thai, `book.type.interNote` and `wall.openName` in English), each written with the escape `\u00a0`, and `BADGE_CLIP`'s outer path spanning -1 to 393 by -1 to 597.

### Screens to check in visual QA

Light and dark, Thai and English, at 360 and the widest container: TaskBar On short board and On board after Go to node; Name given with the label focused; StatTile Long label at 360; Typography narrow; TaskBar Recipes and modes; Card Panel; Backdrop Default; ShortcutSheet Open; ShortcutSheet, CanvasBoard and BlockLibrary Recipes and modes (the end corner); Scroll area Default focused; book pages 28, 32, 33, 34, 37, 39, 48, 51; Missing scenes pages 41, 43, 44 and Missing scenes badge page 48.

### Open for the main session

1. **P1 is the owner's pick.** Recommendation: option 4 (fold when short). The main session takes it as the default under the delegation, tells the owner, and adds the sentence above under ORV-194 row 10. If the owner picks option 1 instead, P1 is a note only and P2 needs the pill as a cover without the fold (the node then lands small at the floor on a 360 board).
2. **P7 changes an acceptance line.** ORV-43 spec row 10 and its "Honest UI" note say a later command is listed "with the story that brings it ("มาใน E4-5")". The new copy says "ยังใช้ไม่ได้" with no key. Recommendation: restate row 10 to "listed as not available yet, never as available", in the same PR.
3. **P8 uses `--ds-type-numeral-md-line-height` for a credit line.** It is the only line of 1 in the set; a role token for small credits does not exist and is not proposed here (a contract change). Recommendation: accept the borrowed value with a comment in the recipe; revisit if a second credit-like line appears.
4. **P9 depends on R3-I.7.** R3-I.7 (ORV-328 branch) adds stage rules at higher specificity; P9 does not conflict with them in either merge order.
