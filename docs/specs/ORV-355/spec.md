---
issue: ORV-355 (https://tpetkaew.atlassian.net/browse/ORV-355)
parent: ORV-346, PR 2 of 2 (the board's look); parent spec docs/specs/ORV-346/spec.md v1.4, parent design docs/specs/ORV-346/design.md v1.4 (as on develop at 7c8cba6)
lane: M (the parent's "Contract and lane" holds; no contract change)
mode: POC mode short slice spec (`.claude/skills/ovl/SKILL.md`, step 2 and section "POC mode")
version: 1.2
---

# ORV-355: the business board's look (ORV-346 PR 2)

## Why

ORV-346 makes the business board name the next step and start it in one press, and brings the board's look up to our Storybook bar (parent spec "Goal"). PR 1 (PR 309) is merged into `develop` as 7c8cba6 and is on `main` as 5840f5b. It carried the walk, the region, the rail, the D and X states and the whole-card framing. This slice is PR 2: the stage grounds and names, what a card shows at rest, the next tile, the viewer's pointer panel, the lead nodes' word and the one-press open (parent open question 6). It also takes the Suggestions the PR 309 reviews left for PR 2.

It adds no requirement. Every row below is either a parent row copied word for word with its parent number, or a review Suggestion with the outcome its `expected` field states. This spec is not a guard on a tool call, so the guard frame does not apply.

What is real and what is not: see the parent's "What is real and what is not". The next step comes from fixed rules (`next-step-1`), not a model. The board makes no model call. The logo images in the fixtures are stand-ins that no AI drew.

Parent and its gate comments (ORV-346):

- Scope and rulings: comment 11291 (open questions 2 to 5).
- G2 Plan: comment 11292.
- The owner's approval of the look: comment 11293 ("หน้าตากระดานโอเค ลุยได้เลย").
- Second visual sign-off of PR 309 (approve, Suggestions N1 to N3): comment 11294; record `.orivilo/runs/ORV-346/ORV-346-pr309-signoff-2/result.json`.
- G3 packet of PR 1, with the reviewer's Suggestions S1 to S4: comment 11295; record `.orivilo/runs/ORV-346/ORV-346-pr309-review-1/result.json`.
- First visual sign-off of PR 309 (Suggestions S1 and S4 set for PR 2 by design section 10): `.orivilo/runs/ORV-346/ORV-346-pr309-signoff-1/result.json`.

## Acceptance criteria

Rows 6 to 26 are the parent's rows, copied from spec v1.4 with their numbers. Their terms ("story play", "the region", "the control", "the walk", state ids) are defined in the parent's "Acceptance criteria" lead paragraph. Rows 27 to 35 are the review items, numbered by open question 2; each keeps its review id (S-N1 to R-S4) in brackets at the start of its Given cell. In rows 27 to 35, "PR 2 head" means this slice's PR head (PR 311). An item marked "May close by a recorded decision" may be met by the recorded decision its Check names, in place of code, as design section 10 and the review's `expected` field allow. Where PR 311's builders checked a row in another way, or closed it by a decision, the row's Check points to its entry under "Builder deviations".

<!-- prettier-ignore -->
| # | Given | When | User sees | Data effect | Check |
| --- | --- | --- | --- | --- | --- |
| 6 | The viewer open on any of the thirteen nodes (Situation, Business core, Audience, Competitive frame, Positioning, Brand personality, Brand architecture, Name, Core idea, Logo type, Logo mark, Colour, Typography) while the walk names another node | It renders | Inside the viewer, the next step's node and action and one control that opens that node's view in place of this one, in a panel under the view's scroll region, labelled "Next step: {node}" ("ขั้นต่อไป: {node}"); when the walk names this node, no such control (its action is already there); in a D or X state, the guidebook link "Open the brand guidebook" ("เปิดคู่มือแบรนด์") instead | None | Story play over the thirteen node ids in state N4: twelve views show the control, Brand personality's does not; one play in D1 shows the link in each of the thirteen views. Deviation: "Builder deviations", row 6 |
| 7 | Any state, the four lead nodes Situation, Business core, Audience and Competitive frame | The board loads, and each of their views opens | No state line that promises a confirmation the screen cannot give: where `business.state.proposed` shows on those four today, the line reads "From your answers" ("จากคำตอบของคุณ"), by open question 2; "Skipped for now" and "Nothing given yet" stay; Positioning keeps "Not confirmed yet" | None: `node-state-1` and the view are unchanged; only the words on these four nodes change | Story play: the state line of each of the four cards and views |
| 14 | The board, any state | The person presses with the pointer on a node card's title, its state line, a field name, and the card's empty padding; then focuses a card and presses Enter, then Space; then presses the open glyph | The node's viewer opens once for each gesture | `onNodeOpen` once per gesture with that node's id | Story play on one business node (Situation) and one foundation node (Brand personality); ORV-281 row 23 still passes. See the note under "Rules and bounds". Deviation: "Builder deviations", row 14 |
| 17 | The PR head | The checks run | Nothing | Every key of "Strings" that the PR adds (its PR column) in both catalogs (`packages/design-system/src/i18n/messages/en.ts` and `th.ts`); no middot and no em dash | `check-i18n`, `apps/web/i18n/messages.test.ts`, the copy check |
| 18 | The PR head | The checks run | Nothing | The plays of `business-board.stories.tsx`, `foundation.stories.tsx`, `expression.stories.tsx`, `core-idea.stories.tsx`, `logo-mark.stories.tsx` and the guidebook stories pass with no assertion removed or loosened, apart from those that read the lede or the four lead nodes' state line, each changed only to the copy of rows 7 and 8, and those that read the board's node positions, its whole-board fit, the node kind words or the edge names, each changed only to design B9 | `pnpm lint && pnpm typecheck && pnpm test && pnpm build`; `pnpm contrast` unchanged from `develop` |
| 19 | The changed board in states N1, N9, D1 and X1, light and dark, Thai and English, at 360 and 1440 | The designer reviews it | A board that meets our own Storybook bar: the story `Examples/Prototype: ORIVILO canvas` in dark and the tonal layers and rims of the current components | None | Designer visual sign-off recorded on the PR, with the screenshots |
| 22 | Any state | The board loads | The board names its three stages, "What you told us", "Brand strategy", "Visual identity" ("สิ่งที่คุณเล่า", "กลยุทธ์แบรนด์", "หน้าตาแบรนด์"), each over a recessed ground holding its nodes | None | Story play: reads the three names, and that each node's box lies inside its stage's ground: What you told us holds Situation, Competitive frame, Business core, Audience; Brand strategy holds Positioning, Brand personality, Brand architecture, Core idea, Name; Visual identity holds Colour, Typography, Logo type, Logo mark (design 5A.2) |
| 23 | Any state with a stored value | The board loads | A card shows that value at rest (design section 5); a waiting or skipped card shows its state line only; the Core idea card at rest holds no gate line (the viewer's description keeps it); the working name shows at most two lines (design 5.2) | None | Story play per kind of value of design 5.2: a lead node's first answer under its field label, the positioning statement, the personality, the architecture word, the working name, the core idea, the logo type word, the picked logo draft, the 2 by 2 logo drafts, the colour strip, the two faces; and one waiting card and one skipped card whose body holds the state line only |
| 25 | Each state N1 to N14, and D1, D2, X1 and X2 | The board loads | In an N state the card of the node the region names, and no other card, carries the next tile (design 5.3): "Next step" ("ขั้นต่อไป") over the action's words of that state's row of `next-action-1`; the tile holds no Tab stop. In a D or X state no card carries a tile. The view holds at most one inverse card | None | Story plays in N1, N9, N12 and D1, each locale: one `[data-next-tile]` inside the named node's `.react-flow__node` in N1 (Positioning, "Draft options from my answers" / "ร่างตัวเลือกจากคำตอบของฉัน"), N9 (Logo mark, "Draw four logo drafts" / "วาดภาพร่างโลโก้สี่แบบ") and N12 (Brand personality, "Describe the personality" / "บอกบุคลิกของแบรนด์", and none on Colour); zero in D1; the project `afterEach` inverse card check passes |
| 26 | State N4, the viewer opened from the Situation card | The person presses the pointer panel's button (row 6) "Open Brand personality" ("ไปที่บุคลิกของแบรนด์"), then presses Escape | After the press the same dialog shows the Brand personality view, titled "Brand personality" ("บุคลิกของแบรนด์"), with focus on its action control "Describe the personality" ("บอกบุคลิกของแบรนด์"); after Escape the viewer closes and focus returns to the Situation card, the card that first opened the viewer, and the board's viewport does not move (design section 8) | None | Story play in N4 from the Situation card, each locale: after the press the dialog element is the same one and `document.activeElement` is the view's `[data-next-action]`; after Escape it is the Situation card's node; the `.react-flow__viewport` transform unchanged. Deviation: "Builder deviations", row 26 |
| 27 | [S-N1] State X1, English, at 360 by 740 (sign-off 2, N1) | The board loads | The X headline "This version cannot go on from Brand architecture." breaks into an even shape at 312 px, for example with text-balance on the headline or with copy that puts the title on its own line. Today it breaks as "This version cannot go" / "on from" / "Brand architecture." | None | Story play X1 English at 360 by 740: the headline's line boxes (the client rects of a Range over its text, grouped by top) do not read "This version cannot go" / "on from" / "Brand architecture.", and "Brand architecture." sits whole on one line; designer sign-off (row 19) shows the shape in `x-1-english-dark-360`. A copy change goes through the parent's "Strings" with both locales (row 17) |
| 28 | [S-N2] States N9, D1, D2 and X1 at 1440 by 900 (sign-off 2, N2). May close by a recorded decision | The person hovers a port and its name pill shows | The pill text (`.ds-port__label`, 13 px) at 10 px or more on screen at the first-view zoom, for example with a counter scale like the card labels. Today it is 9.49 px (13 times 0.73, see "Worked examples") | None | Story play at 1440 by 900 in N9, D1, D2 and X1: the shown pill's computed font size times the viewport zoom times every ancestor scale, rounded to the nearest whole px as row 21 rounds, is at least 10. Or by decision: design.md section 13 records that the hover pills fall under the floor, with the measure on the PR 2 head. Closed by decision: "Builder deviations", row 28 |
| 29 | [S-N3] States D1, D2, N9 and X1 at 1440 by 900 (sign-off 2, N3). May close by a recorded decision | The board loads, with PR 2's stage grounds | The edge from Brand architecture to Logo type does not pass behind the Name card, so it no longer looks as if it comes out of Name's port; the edge is routed or Brand architecture moves (a moved position is a design 5A.3 change, row 18) | None | Story play in D1, D2, N9 and X1 at 1440 by 900: points every 4 px along the path of the edge from `architecture` to `logo-type` (`getPointAtLength`, mapped to screen px) all lie outside the Name card's box grown by its label. Or by decision: design.md section 10 ("Edges behind cards") records why the run is kept, with its length measured on the PR 2 head. Closed by decision: "Builder deviations", row 29 |
| 30 | [S-S1] Each state N1 to N14, D1, D2, X1 and X2, each locale, at 1440 by 900 (sign-off 1, S1; design section 10). May close by a recorded decision | The board loads | The aside ends at or above the board's foot, so the two columns share a foot as they share a top. Today X1 ends the rail at 895 (Thai) and 923 (English) against the board's 860, and the page scrolls | None | Story play over the listed states at 1440 by 900: the aside's box bottom is at most the board box's bottom, and `document.documentElement.scrollHeight` is at most 900. Or by decision: design.md section 10 records which of its two candidates (X's reason line under the button, or a board box as tall as the aside) is taken or why neither is, with the X1 measure on the PR 2 head. Closed by decision: "Builder deviations", row 30 |
| 31 | [S-S4] States N4 and N12 at 1440 by 900, and N12 at 1280 by 800 (design row P3), on the PR 2 head (sign-off 1, S4; design section 10) | The designer rechecks the first view | N4: if the view still reads sparse (the two framed cards at opposite corners, long crossing edges through an empty middle, zoom 0.94), the wide first-view zoom is capped near N1's (design section 10: 0.8), so more of the path shows. N12: the first view that design.md row P3 sets, with Brand architecture at y 720 | None | N4: designer sign-off on the PR 2 head (row 19) records N4 at 1440 with shots and the call, as section 10 holds it (no cap in code), and `WideZoomN4` reads the `.react-flow__viewport` scale at most 0.8 at 1440 by 900; row 21's checks still pass. N12: story plays `NextN12` and `NextN12English` hold the checks of design.md row P3's last cell ("The play that proves it") at 1440 by 900 and 1280 by 800. Recorded measure: "Builder deviations", row 31 |
| 32 | [R-S1] The PR 2 head (reviewer, S1) | The docs are read | Nothing | Parent spec's design pointer (front matter) and its "Decisions this depends on" lane line move to design v1.4 (180 px before Logo type), with a spec version bump and a changelog line; design.md row P1 reads `"logo-mark": { x: 2868, y: 200 }`, matching the 5A.3 table and `BUSINESS_POSITIONS` | `grep -n "design.md v1.4" docs/specs/ORV-346/spec.md` hits the front matter; `grep -n "180 px" docs/specs/ORV-346/spec.md` hits "Decisions this depends on"; `grep -c '"logo-mark": { x: 2848' docs/specs/ORV-346/design.md` gives 0 |
| 33 | [R-S2] `wholeCardView` with a set of boxes no zoom can frame (reviewer, S2) | The search runs at panes 1016 by 684 and 2400 by 1300 | Nothing | The work of the no-pass path is capped, for example a pan budget per zoom or a coarser vertical step beyond `TOP_REACH`, so a board that cannot be framed never blocks the main thread for seconds (today 167 ms and 1643 ms); every real state frames as before | Unit test in `next-step.test.ts` on the reviewer's input (the `BUSINESS_POSITIONS` boxes plus `{id:'wall',x:1274,y:-5000,w:50000,h:10000,label:23.5}`, framed `['positioning']`, `wholePadding(false,48)`, `'centre'`) at both panes: `whole` is false within a time bound the test states and sizes for CI; the existing `wholeCardView` tests and row 21's plays pass unchanged |
| 34 | [R-S3] Any N state, the person has panned or zoomed the board by hand (reviewer, S3) | The page passes a new view object with the same step (a refresh that keeps the step) | The board keeps the person's own pan and zoom; `FrameWhole` re-frames only when the framed ids' contents or the step's state and node change, not on object identity | None | Story play in N4, each locale: set a pan and zoom by hand, rerender with a structurally equal view object, the `.react-flow__viewport` transform is unchanged; then a view in N5, the transform changes to the new frame |
| 35 | [R-S4] Row 15's Tab plays (reviewer, S4) | They run in dark | The Tab sequence and `:focus-visible` on every stop read in dark too, as row 15's Given says ("light and dark") | Zero a11y violations | Story plays `TabOrderN1Dark` and `TabOrderD1Dark` (mode `dark`), each locale, with the same assertions as the light Tab plays |

## Rows per PR

- PR 311: rows 6, 7, 14, 17, 18, 19, 22, 23, 25, 26, 27-35

## Rows that render nothing

- Rows: 17, 18, 28-33

## Builder deviations

How PR 311's builders checked or closed a row where it differs from the row's text (commits c4233e3, 313aea4 and f44370a). Each entry adds no requirement; a follow-up is named, not opened.

- Row 6: in a D or X state the viewer's pointer panel is left out when the screen is given no guidebook href (design section 6 builds the D and X link on `guidebookHref`), so no link shows in that case. The D1 half of row 6's Check holds only where the story gives a guidebook href.
- Row 14: checked as one dialog opening per gesture, because the board's own `onNodeOpen` is not exposed to the play; one dialog per gesture stands for the Data effect "`onNodeOpen` once per gesture". The Brand personality card has no field name, so the field-name press runs on Situation only. The card keeps its zoom-in cursor. No code change to the card.
- Row 26: the baseline of the `.react-flow__viewport` transform is read after the first open (from the Situation card) settles, not before the card press; "unchanged" compares the read after Escape with that baseline.
- Row 28 (S-N2): closed by the decision in docs/specs/ORV-346/design.md section 10, "Port name pills": the pills stay under the 10 px floor (9.45 px Thai, 9.44 px English at zoom 0.73, 9 rounded). The row's Check names section 13; the decision and its measure sit in section 10, and section 13 round 5 holds the zooms. Follow-up: a counter scale on `.ds-port__label` in `recipes.css` (lane L).
- Row 29 (S-N3): closed by the decision in design section 10, "Edges behind cards": the run is kept, 124 of 502 screen px (Thai) and 108 of 498 (English) in N9, D1, D2 and X1 at zoom 0.73. Follow-up: route the edge (a `CanvasEdge` change, lane L) or move Brand architecture (a design 5A.3 change).
- Row 30 (S-S1): closed by the decision in design section 10, "S1, the aside past the board's foot": neither candidate is taken; the aside ends past the board's foot in D2 English, N12 and X1 (X1 895.4 Thai, 922.6 English, against 861.4). Follow-up: a shorter rail, a design question for the owner.
- Row 31 (S-S4): design section 10 records no cap in code; N4's wide first view is 0.74, and `WideZoomN4` and `WideZoomN12` keep N4 and N12 at 0.8 or less. N12 framed at 0.56 on c4233e3 and 313aea4 (design section 13 round 5); design v1.7 row P3 moves Brand architecture to y 720, built in f44370a, and design section 13 round 6 holds N12's measures after it. `NextN12` and `NextN12English` check N12 (row 31's Check). No follow-up.

## Rules this slice relies on (pointers, not restated)

- `next-action-1`: parent spec, section "Path states (read from the code)".
- `next-step-1` and `path-end-1`: parent spec, section "Rules and bounds".
- Row 14's note on the cause of the one-press open: parent spec, "Rules and bounds", "Bounds and notes".
- The keys PR 2 adds: parent spec "Strings", rows with PR column 2.
- Lane: parent spec "Contract and lane". The four lane L options of design section 11 are not taken.
- The look: design v1.4 sections 5 (card at rest), 5.3 (next tile), 5A (stages), 6 (viewer), 8 (focus), 9 (builder rows B4, B5, B6, B9) and 10 (the PR 2 items).

## Out of scope

- Every row of PR 309 (parent "Rows per PR"), except row 15's dark plays (row 35) and row 21's checks, which rows 29, 31 and 33 must keep passing.
- Rows 1 to 5, 8 to 13, 16, 20, 21 and 24 as new work; row 20 runs at G5.
- Any look not in design v1.4, and any new key beyond the parent's "Strings" PR 2 rows (a copy change for row 27 is the one exception, by its review item).
- Sign-off 1's S2 and S3 and the reviewer's findings already answered in PR 309 (design section 1.3).

## Open questions (each with its default)

1. **Row 32 edits the parent's docs.** Default: PR 2 carries the edit, and its builder's write_set names `docs/specs/ORV-346/spec.md` and `docs/specs/ORV-346/design.md`.
2. **Ids of the review items.** `scripts/ovl/result-recorder.mjs` (`readSpec`) counts only numeric ids in the `#` column. Answered in v1.1: the items are renumbered rows 27 to 35 in the order S-N1, S-N2, S-N3, S-S1, S-S4, R-S1, R-S2, R-S3, R-S4, each with its old id in brackets in its Given cell, and qa walks them by number.

## Worked examples

**Row 28, the pill on screen.** Input from the sign-off 2 probe (`probe2.mjs`, N9 at 1440 by 900): pill 13 px, smallest visible text 14 px, zoom 0.73. Rounded to the nearest whole px, as row 21 rounds. Not run, no shell.

```sh
node -e 'console.log((13*0.73).toFixed(2), Math.round(13*0.73), Math.round(14*0.73))'
```

Expected output: `9.49 9 10`. The pill rounds to 9, under the floor of 10. The visible text rounds to 10, at the floor.

## Decisions this depends on

- Parent spec v1.4 (`docs/specs/ORV-346/spec.md`) and design v1.4 (`docs/specs/ORV-346/design.md`); the parent's own list under "Decisions this depends on".
- Design v1.5 section 10 and section 13 round 5, and design v1.6, as on PR 311's head (the decisions and measures of "Builder deviations").
- Design v1.7 row P3 (5A.3, Brand architecture at y 720) and section 13 round 6, built in f44370a (row 31's N12 half).
- ORV-346 comments 11291 to 11295 (above). Comment 11293, the owner's approval of the look, is met by building on design v1.4's look with no look outside it ("Out of scope").
- ADR 0003 (Storybook is the catalog's visual half), ADR 0012 (lanes and gates).

## Changelog

- 1.0 (2026-12-11): first version. The parent's rows 6, 7, 14, 17, 18, 19, 22, 23, 25 and 26, and the review items S-N1 to S-N3, S-S1, S-S4 and R-S1 to R-S4 of PR 309.
- 1.1 (2026-12-11): the review items become rows 27 to 35 (open question 2 answered), old ids kept in brackets; "Rows per PR" for PR 311; "Rows that render nothing" in the recorder's `- Rows:` form; "Builder deviations" records PR 311's checks and decisions against rows 6, 14, 26, 28, 29, 30 and 31, with four follow-ups. No requirement added. Review downstream: the qa envelope of PR 311 (rows by number); design.md section 10 and section 13 round 5 keep the old ids, which the brackets still resolve.
- 1.2 (2026-12-11): row 31 and its "Builder deviations" entry follow design v1.7 row P3, built in f44370a: N12 is no longer a follow-up, row 31's Check names `NextN12` and `NextN12English` with the checks of P3's last cell, and the N4 half stays as the sign-off recorded it (no cap); the "Brand architecture at y 680" follow-up is dropped, the other three stay. No requirement beyond P3. Review downstream: the qa envelope of PR 311 (row 31's Check).
