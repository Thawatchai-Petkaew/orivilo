# ORV-352 design: the sign-in composition from 1024 to 2560 px wide

Card: ORV-352, a slice of ORV-347. Spec: `docs/specs/ORV-352/spec.md` v1.1 (`wide-composition-1`, rows 1 to 9). Parent design: `docs/specs/ORV-347/design.md` r8 (B2, B7, B13, B14). Task ORV-352-design-1.

Proof: rendered in headed Google Chrome (Playwright `channel: "chrome"`, `headless: false`, scale 1) from the package's own Storybook, story `Examples/Application: Account`, "Signed out" (Thai) and "Signed out in English", with the proposed layout injected: the card's and the caption's places as CSS added with `page.addStyleTag`, and `account-stage.ts` served from a scratch copy through `page.route` (no file under `packages/` or `apps/` edited). Shots, measures and the contact sheet sit in the task's scratch folder `orv-352-design/` (section 7).

## 1. The decision in one view

| Window width   | Form                                                                          | Lane | Status                                                |
| -------------- | ----------------------------------------------------------------------------- | ---- | ----------------------------------------------------- |
| 2560 and wider | Fluid until 2560, then the gaps freeze and the composition stays centred (D3) | M    | Decided, builder rows W1 to W5                        |
| 1440 to 2559   | Fluid: the composition spreads and centres as the window grows (D2, option a) | M    | Decided, builder rows W1 to W5                        |
| 1280 to 1439   | As built (B2's 1280 frame), unchanged                                         | M    | Decided, no change                                    |
| 1200 to 1279   | As built (B2's 1024 frame), now from 1200 only, where it is whole (option c)  | M    | Decided, builder row W6                               |
| 1024 to 1199   | Candidate E: the stage at zoom 0.60, all five pieces whole (section 4)        | M    | **Decided: E**, ORV-352 comment 11273, builder row W1 |
| Under 1024     | As built (B8), unchanged; row 8 holds                                         | M    | No change                                             |

Options (a) and (c) keep every list of the parent (pieces, edges, pictures) and pass rows 1 to 7 at 1280, 1440, 1680, 1920 and 2560 in both locales (section 5). At 1024 no option that keeps the parent's 1024 list passes row 1: section 3 shows why by arithmetic and by render. So the 1024 band was an open decision with both candidates rendered (section 4); the main session ruled E in ORV-352 comment 11273 and the owner can reverse it, in which case D1 is the rendered alternative.

## 2. The composition and why

The owner's layout holds at every width: the card alone at the start side, joined to nothing, the largest block; the five pieces as one group at the end side, at zoom 0.70; the glow behind the card; the caption with the group, at column A's start, 24 px above the foot.

What changes is how the composition uses a wide window. Today the group keeps its x from 1440 up, so the end grows open (596 px at 1920, 1236 at 2560, the owner's screenshot). From 1440 the design now spreads the three blocks (card, column A, column B) and both side bands together, each by a fixed share of every extra px:

| Share of each px over 1440 | Start band | Card to column A | Column A to column B | End band |
| -------------------------- | ---------- | ---------------- | -------------------- | -------- |
| Share                      | 0.375      | 0.175            | 0.125                | 0.325    |

So at 2560 the bands are 476 and 480 (the composition is centred within 4 px) and the gaps 340 and 220. Why these shares:

1. **Centred at the wide end.** At 1440 the composition is held near the start (56 and 116), which the owner approved; at 2560 it is centred, which is what a lone card and a group need on a large monitor so that neither half reads empty. The shares move it there linearly, so no width shows a jump.
2. **The gaps keep 1440's rhythm.** The card's gutter stays wider than the column gap at every width (144 to 80 at 1440, 340 to 220 at 2560, about 1.5 to 1.8), so the card still reads alone and the two columns as one group.
3. **The bound has room.** At 2560 the end band is 480 of 512 (0.1875 of the window), the start band 476, the widest gap 340 of 384. The shares were chosen so the bands stay under the side bound with 32 px to spare at the widest required size; larger gaps would read as three islands, and smaller ones would push the bands over 0.20.
4. **The glow needs no change.** The violet glow stays at 30% 50% of the window (B13). At every required width its centre falls in the card's end half (section 5, last column), as section 1 point 4 of the parent design asks.
5. **The edges get longer, not denser.** The four flowing edges cross a 110 to 220 px column gap from 1680 up, so their lights run a longer path. Routing is out of scope (spec); the crossing of e20 and e22 that the board already draws is longer too (section 8).

Vertically nothing changes: the card's middle and each column's middle stay on the window's middle (B7 rules 2 and 3).

## 3. Why no lane M form exists at 1024

The pieces are fixed in size at zoom 0.70: column A 252 px wide (`l-logo`, `c-pal`), column B 392 px (`u-board`; the book parts are 308). Row 5 asks the card's area to exceed the brand in use's (392 by 274.5 = 107604); with the card 336.4 tall, the card is at least 320 px wide (320 by 336.4 = 107648). Row 4 puts every node right of the card. So with the parent's 1024 list (`l-logo`, `c-pal`, `u-board`, `bb-logo`) the narrowest side-by-side composition is 320 + 252 + 392 = 964 px of blocks, which leaves 60 px for the start band, two gaps and the end band at 1024: 15 px each, and the card's 16 px handle margin (row 4) alone needs more than one of them. Stacking column A over the brand in use instead needs 225.4 + 100.8 + 274.5 + two gaps of 39.2 + three names of 16.8 = 746 px of height, over the 616 px that rule 3 leaves at 768 tall (y 80 to 696), and puts the edges from column A's end ports backward to the brand in use's start port. Option (c) alone (the group moved toward the card) cannot win 148 px out of 88 + 48 px of gaps. The spec's option (d) as written (drop the book logo part) leaves the brand in use, 392 px, still cut at the end edge.

Measured on the current build at 1024 by 768 (`current-signed-out-dark-th-1024x768`): the brand in use at x 780, 392 wide, and the book logo part at 780, 308 wide, both past the end edge (end band -148); row 1 red.

The narrowest width where the parent's 1024 frame (card 352 at 40, column A 480, column B 780) is whole is 1172 px; the design takes it from **1200 (75rem)**, with a 28 px end band at 1200 (`band-check-signed-out-dark-th-1200x768`).

## 4. Decision: 1024 to 1199, ruled E

Both candidates were rendered at 1024 by 768 in Thai and English and pass rows 1 to 4 and 6. **Ruled: E** (ORV-352 comment 11273, spec v1.1 `wide-composition-1` clause 5): the stage at zoom 0.60 from 1024 to 1199, with the parent's five pieces and four edges, so no picture, file, piece or edge is added and the lane stays M. D1 is kept below as the record of the alternative, to be built only if the owner reverses the ruling, which takes a new spec version first (spec open question 1).

|                 | D1: the book parts in column B (the alternative, not built)                                                                                                                        | E: the stage at zoom 0.60 in this band (ruled, built)                                                                                                                     |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shots           | `proposed-signed-out-dark-{th,en}-1024x768`                                                                                                                                        | `candidate-e-zoom060-signed-out-dark-{th,en}-1024x768`                                                                                                                    |
| Card            | start 32, width 320 (`20rem`)                                                                                                                                                      | start 32, width 336 (`21rem`)                                                                                                                                             |
| Column A x      | 392                                                                                                                                                                                | 408                                                                                                                                                                       |
| Column B x      | 684                                                                                                                                                                                | 656                                                                                                                                                                       |
| Caption start   | 392                                                                                                                                                                                | 408                                                                                                                                                                       |
| Pieces          | `l-logo`, `c-pal`, `bb-logo`, `bb-colour` (440 flow wide, 308 px), all whole                                                                                                       | all five: `l-logo`, `c-pal`, `u-board`, `bb-logo`, `bb-colour`, all whole                                                                                                 |
| Edges           | e22, e23                                                                                                                                                                           | e19, e20, e22, e23                                                                                                                                                        |
| Pictures, bytes | 6 book pages, 19736                                                                                                                                                                | 10 files, 48294                                                                                                                                                           |
| Bands, gaps     | start 32, end 32; gaps 40, 40                                                                                                                                                      | start 32, end 32; gaps 40, 32                                                                                                                                             |
| Row 5           | scale 0.70; card 107640 against the largest piece 56801                                                                                                                            | scale 0.60, the band's zoom in spec v1.1 clause 5; card 113030 against 79047                                                                                              |
| Look            | Calm and whole; the card still leads; loses the brand in use and its pictures, so the stage is pages and the mark only in this band                                                | The full stage, page counts still shown at 0.60, the card leads (113022 against 79046); pieces 14 percent smaller than at 1200                                            |
| What it changes | Parent `signin-stage-1` clause 1's 1024 list and clause 4's per-width set; the parent's row 4 and the tech notes' row 9 play (three edges at 1024); lane L by spec open question 2 | `wide-composition-1` clause 5 and row 5 (zoom 0.60 from 1024 to 1199, 0.70 from 1200), spec v1.1; the parent's 1024 list reads five pieces (parent v1.10); no lane change |

A third answer is to keep today's 1024 form and accept row 1 red under 1200 (the pieces cut at the end edge, parent design B7 line 137). It is not recommended: it is the bug of the parent's V3.

Where D1 would land if the ruling is reversed (not built):

- `CARD_PLACE`: `lg:start-8 lg:w-[20rem] min-[75rem]:start-10 min-[75rem]:w-[22rem]`. Tailwind sorts an arbitrary rem breakpoint after the named ones (parent B2), so `min-[75rem]` would override `xl:` at 1280 and wider; the 1280 values move to `min-[80rem]:start-12 min-[80rem]:w-[24rem]` with them. Same for `CAPTION_PLACE`: `lg:start-[24.5rem] min-[75rem]:start-[30rem] min-[80rem]:start-[33rem]`.
- `account-stage.ts`: a frame `{ from: 1024, a: 392, b: 684, columnB: ["bb-logo", "bb-colour"] }` under the 1200 frame; the narrow form unchanged.

## 5. Builder rows (decided, 1200 and wider)

Every px is a screen px of the screen box's measured width `w` (`[data-account-screen]`, the width `useStageLayout` reads), not the viewport.

**W1. The frame table.** The card stays 400 wide (`min-[90rem]:w-[25rem]`, unchanged) and its top stays `top-[calc(50%-10.5rem)]`.

| `w`          | Card start     | Column A x      | Column B x      | Caption start   | Column B pieces (rule 3 unchanged) |
| ------------ | -------------- | --------------- | --------------- | --------------- | ---------------------------------- |
| 2560 and up  | 0.5 w - 804    | 0.5 w - 64      | 0.5 w + 408     | 0.5 w - 64      | as B7                              |
| 1440 to 2559 | 0.375 w - 484  | 0.55 w - 192    | 0.675 w - 40    | 0.55 w - 192    | as B7                              |
| 1280 to 1439 | 48 (unchanged) | 528 (unchanged) | 844 (unchanged) | 528 (unchanged) | as B7                              |
| 1200 to 1279 | 40 (unchanged) | 480 (unchanged) | 780 (unchanged) | 480 (unchanged) | as B7                              |
| 1024 to 1199 | 32 (E)         | 408 (E)         | 656 (E)         | 408 (E)         | all three, at zoom 0.60 (E)        |

The card is 336 wide (`21rem`) from 1024 to 1199, 352 from 1200 to 1279 and 384 from 1280 to 1439; the stage's zoom is 0.60 from 1024 to 1199 and 0.70 from 1200 (spec clause 5). The two fluid rows meet the rows above them exactly: at 1440 the 1440 row gives 56, 600 and 932 (today's values); at 2560 both rows give 476, 1216 and 1688. Worked values: 1680 gives 146, 732, 1094; 1920 gives 236, 864, 1256; 2560 gives 476, 1216, 1688.

**W2. `account.tsx`, `CARD_PLACE`.** Replace `min-[90rem]:start-14` with `min-[90rem]:start-[calc(37.5%-30.25rem)]` and add `min-[160rem]:start-[calc(50%-50.25rem)]` (484 px = 30.25rem, 804 px = 50.25rem). The percent is of the card wrapper's containing block, the screen box (`relative w-full`), so the card's start follows the same `w` as the stage. Both arbitrary rem breakpoints sort after `xl`, and `160rem` after `90rem`.

**W3. `account.tsx`, `CAPTION_PLACE`.** Replace `min-[90rem]:start-[37.5rem]` with `min-[90rem]:start-[calc(55%-12rem)]` and add `min-[160rem]:start-[calc(50%-4rem)]` (192 px = 12rem, 64 px = 4rem).

**W4. `account-stage.ts`, `FRAMES` and `stageLayout`.** Column x becomes a linear function of `w`: each frame holds a slope and an offset per column, `x = k * w + c`, for instance `{ from: 2560, a: [0.5, -64], b: [0.5, 408] }`, `{ from: 1440, a: [0.55, -192], b: [0.675, -40] }`, `{ from: 1280, a: [0, 528], b: [0, 844] }`, `{ from: 1200, a: [0, 480], b: [0, 780] }`; `stageLayout` finds the frame by `size.w` as today and passes `k * size.w + c` to `column`. `STAGE_ZOOM`, `FLOW_HEIGHT`, `BOOK_WIDTH`, `GAP`, `TOP_MIN`, `BAND`, the columns' lists, the narrow form and `stagePictures` do not change. The form of the frames is the builder's; the numbers are these. A unit test pins `stageLayout` at the six sizes to the places of section 6 and at 360 by 800 to the object of 48bd6be (row 8).

**W5. Live resize.** The card and the caption follow `w` in CSS on every frame. The stage follows through the existing path: the `ResizeObserver` on the screen box sets the size, `stageLayout` gives the new places, and `OriviloStage` re-renders its nodes at them; the view stays at zoom 0.70 (it maps flow 0,0 to screen 0,0, so the places alone move). Rendered: 1280 by 800 resized to 2560 by 1440, then to 1024 by 768, no reload, both locales; after two equal frames every row passed at each size (section 6). One window holds a mismatch: the CSS breakpoints read the viewport and the stage reads `w`, which a classic scrollbar puts up to 15 px under it (ORV-350 S-3). Computed, not rendered: at a viewport of 1440 with `w` 1425 the card ends at 450.4 and column A is at 528 (the 1280 frame), a 77.6 px gutter; at a viewport of 2560 with `w` 2545 the card ends at 868.5 and column A is at 1207.8. Both pass rows 2 to 4. A builder who prefers no mismatch may move the conditions to container queries on the screen box; the values do not change.

**W6. The 1200 frame and the 1024 frame.** Today's 1024 frame (`{ from: 1024, a: 480, b: 780 }`) starts at 1200 instead, with its card (start 40, `22rem`) and caption (30rem) at `min-[75rem]`. From 1024 to 1199 the build draws candidate E: the frame `{ from: 1024, zoom: 0.60, a: 408, b: 656 }`, the card at `lg:start-8 lg:w-[21rem]` and the caption at `lg:start-[25.5rem]`. Because Tailwind sorts an arbitrary rem breakpoint after the named ones, 1280's card and caption values move from `xl:` to `min-[80rem]:` with them, so the whole run `lg`, `min-[75rem]`, `min-[80rem]`, `min-[90rem]`, `min-[160rem]` is one kind. `FRAMES` holds the zoom per frame, `column` takes it, and `STAGE_ZOOM_COMPACT` (0.60) is exported beside `STAGE_ZOOM`.

## 6. Measures

From the renders (section 7); bands and gaps against the bounds of `wide-composition-1` clauses 2 and 3; "whole" is every node box, every node box grown by its visible children (the node name), every `.ds-edge__path` box and the caption inside the window within 0.5 px; row 4 is no node or edge left of the card's right edge and no handle or edge box inside the card grown by 16 px. Thai and English are the same at every size (node boxes equal by id, x, y, width and height; the same node set).

| Size            | Start band / end band / side bound | Gaps / gap bound | Scale | scrollWidth / clientWidth | Whole | Row 4 hits | Card area / largest piece | Glow x in card's end half |
| --------------- | ---------------------------------- | ---------------- | ----- | ------------------------- | ----- | ---------- | ------------------------- | ------------------------- |
| 1024 by 768 (E) | 32 / 32 / 204.8                    | 40, 32 / 153.6   | 0.60  | 1024 / 1024               | yes   | 0          | 113030 / 79047            | 307 in 200 to 368         |
| 1280 by 800     | 48 / 44 / 256                      | 96, 64 / 192     | 0.70  | 1280 / 1280               | yes   | 0          | 129168 / 107591           | 384 in 240 to 432         |
| 1440 by 900     | 56 / 116 / 288                     | 144, 80 / 216    | 0.70  | 1440 / 1440               | yes   | 0          | 134550 / 107591           | 432 in 256 to 456         |
| 1680 by 1050    | 146 / 194 / 336                    | 186, 110 / 252   | 0.70  | 1680 / 1680               | yes   | 0          | 134550 / 107591           | 504 in 346 to 546         |
| 1920 by 1080    | 236 / 272 / 384                    | 228, 140 / 288   | 0.70  | 1920 / 1920               | yes   | 0          | 134550 / 107590           | 576 in 436 to 636         |
| 2560 by 1440    | 476 / 480 / 512                    | 340, 220 / 384   | 0.70  | 2560 / 2560               | yes   | 0          | 134550 / 107591           | 768 in 676 to 876         |

Node boxes (x, y, width by height), the same in both locales:

| Size     | `l-logo`                 | `c-pal`                 | `u-board`                | `bb-logo`                | `bb-colour`              | Edges              | Caption x, y |
| -------- | ------------------------ | ----------------------- | ------------------------ | ------------------------ | ------------------------ | ------------------ | ------------ |
| 1024 (E) | 408, 227.4, 216 by 193.2 | 408, 454.2, 216 by 86.4 | 656, 116.7, 336 by 235.3 | 656, 385.5, 264 by 116.1 | 656, 535.2, 264 by 116.1 | e19, e20, e22, e23 | 408, 720.2   |
| 1280     | 528, 217.3               | 528, 481.9              | 844, 88.1, 392 by 274.5  | 844, 401.8               | 844, 576.4               | e19, e20, e22, e23 | 528, 752.2   |
| 1440     | 600, 267.3               | 600, 531.9              | 932, 138.1               | 932, 451.8               | 932, 626.4               | e19, e20, e22, e23 | 600, 852.2   |
| 1680     | 732, 342.3               | 732, 606.9              | 1094, 213.1              | 1094, 526.8              | 1094, 701.4              | e19, e20, e22, e23 | 732, 1002.2  |
| 1920     | 864, 357.3               | 864, 621.9              | 1256, 228.1              | 1256, 541.8              | 1256, 716.4              | e19, e20, e22, e23 | 864, 1032.2  |
| 2560     | 1216, 537.3              | 1216, 801.9             | 1688, 408.1              | 1688, 721.8              | 1688, 896.4              | e19, e20, e22, e23 | 1216, 1392.2 |

At 1024 (E) every piece is the 0.70 size times 6/7: 216 by 193.2, 216 by 86.4, 336 by 235.3 and 264 by 116.1; the caption is at 408. Sizes from 1280 up are as at 1280 for every piece: `l-logo` 252 by 225.4, `c-pal` 252 by 100.8, `u-board` 392 by 274.5, the book parts 308 by 135.4 or 135.5. The card is 336.4 tall at every size; its top is the window's middle less 168 (216, 232, 282, 357, 372, 552). The caption is 310.6 px wide in Thai and 469.2 in English, one line, inside the group's x range.

Band edges (Thai): 1100 by 768 and 1199 by 768 (E; end band 207 at 1199) pass; 1200 by 768 passes (end band 28); 1279 by 800 (end 107), 1439 by 900 (end 203) and 2559 by 1440 (476 and 480) pass. Wider than 2560 (no row): at 3000 and 3440 the gaps stay 340 and 220 and the bands 696 and 700, 916 and 920, so the composition stays one centred group; the side bound of 0.20 is not met there and the spec does not ask it.

Resize (row 7), both locales, from 1280 by 800 with no reload: at 2560 by 1440 the bands 476 and 480, gaps 340 and 220; at 1024 by 768 the bands 32 and 32, gaps 40 and 32 (E); every row passed after each resize (the build's play measures the same, at the six sizes and after each resize, in both locales).

The current build for comparison (Thai): 2560 by 1440 end band 1236 over 512 (row 2 red), 1920 by 1080 end band 596 over 384 (red), 1024 by 768 the brand in use and the book logo part past the end edge (row 1 red).

## 7. Shots and how they were made

In the scratch folder `orv-352-design/` of the session's scratchpad: `shots/` (29 PNG), `ORV-352-design-contact-sheet.png` (all 29), `measures-main.json`, `measures-bands.json`, `measures-resize.json`, and the scripts `shoot.mjs`, `sheet.mjs` and `sb/account-stage.scratch.js`.

- `proposed-signed-out-dark-{th,en}-{1024x768,1280x800,1440x900,1680x1050,1920x1080,2560x1440}` (12; the 1024 pair is candidate D1)
- `candidate-e-zoom060-signed-out-dark-{th,en}-1024x768` (2)
- `current-signed-out-dark-th-{1024x768,1920x1080,2560x1440}` (3, the build at 1b01bbb)
- `resize-{th,en}-1280-to-{2560x1440,1024x768}` (4)
- `band-check-signed-out-dark-th-{1100x768,1199x768,1200x768,1279x800,1439x900,2559x1440,3000x1440,3440x1440}` (8)

Method: the package's Storybook on a local port, the stories loaded as `iframe.html`; the card's and the caption's places injected as CSS (the W2 and W3 values, and the candidates' values) with `addStyleTag`; `/src/examples/account-stage.ts` answered from the scratch copy with the W1 frames; each shot taken after the node boxes held for two frames in a row and the pictures and fonts had loaded. The server and the browser were stopped after the run.

## 8. Look, judged against the owner's screenshot and the canvas story

- 2560 by 1440: the owner's complaint (the right half empty) is gone; the card sits at 19 percent of the width with the glow behind it, the group ends 480 px from the end edge, and the caption starts under column A. Nothing is plainer than today: the same five pieces, pictures, flowing edges and glass; only the space between them grows.
- 1680 and 1920: the composition reads as one, with the card's gutter visibly wider than the column gap; the edges are longer and their lights travel further.
- 1440 and 1280: identical to the build.
- 1024 (E): the full stage at zoom 0.60, all five pieces and four edges whole, the card at 336 still leading (113030 against 79047); the pieces are 14 percent smaller than at 1200, which is section 4's trade. D1's plainer form is the recorded alternative.

## 9. Screens to check in visual QA

The Signed out and Signed out in English stories, dark, at 1024 by 768, 1280 by 800, 1440 by 900, 1680 by 1050, 1920 by 1080 and 2560 by 1440, then 360 by 800:

- Every piece, its name and every edge whole inside the window; no sideways scroll.
- The start and end bands about equal at 2560 (476 and 480), and the card's gutter wider than the column gap at every width.
- The card alone at the start side, the glow's core behind its end half, no port within 16 px of it.
- The caption on one line under column A, 24 px above the foot, in both languages.
- A live resize from 1280 to 2560 and back to 1024: the pieces settle at the places of section 6, no piece left cut.
- 360 by 800 unchanged.

## 10. Spec lines this design needs

- `docs/specs/ORV-347/design.md` B2's table (lines 66 to 71) and B7 line 142 ("Wider than 1440 the group keeps its x and the end grows open") are replaced from 1440 up by W1; line 137 and section 11 line 371 (the 1024 row cut at the end edge) are replaced by candidate E (section 4, spec v1.1); line 372 ("Wider than 1440 the end grows open") no longer holds. The column C note of B7 line 142 is not needed: option (a) passes rows 2 and 3 at 1680 to 2560 with no added piece.
- `docs/specs/ORV-352/spec.md` v1.1: open questions 1 and 2 answered (E for 1024 to 1199 by comment 11273, options a and c from 1200; no picture, file, piece or edge added, lane M); parent `docs/specs/ORV-347/spec.md` v1.10 carries the changed lines.

## 11. Still weak

- At 2560 by 1440 the composition fills the width but not the height: the pieces are fixed at 0.70 and the column is 624 px of a 1440 px window, so about 400 px of ground lies above and below. The owner's size decides it.
- The crossing of e20 (palette to the brand in use) and e22 (logo to the book logo part) is longer at 1920 and 2560, so the X it draws is more visible. Edge routing is out of this card's scope.
- Wider than about 2700 the glow's centre (30 percent) falls in the card's start half; no row covers it.
- From 1024 to 1199 the pieces are at 0.60, 14 percent smaller than the owner's 0.70 (ruling E, ORV-352 comment 11273); the owner can reverse it (spec open question 1).
- A classic scrollbar puts the screen's measured width up to 15 px under the viewport's, and the stage reads the screen while the card's classes read the viewport (W5): at a viewport of 1200 to 1214 the stage draws the 0.60 frame beside the 1200 card. Not rendered, not in the six sizes.

## Change log

- v1 (2026-12-09, task ORV-352-design-1): the composition from 1200 to 2560 by options (a) and (c), fluid from 1440 with the shares of section 2 and frozen gaps from 2560; builder rows W1 to W6 for `CARD_PLACE`, `CAPTION_PLACE`, `FRAMES` and `stageLayout`; the proof that no lane M form exists at 1024, with candidates D1 and E rendered as an open decision; measures of 29 renders.
- v1.1 (2026-12-09, task ORV-352-b1-layout): the 1024 to 1199 band decided as candidate E (ORV-352 comment 11273, spec v1.1) and built with the rest: sections 1, 4, 5 (W1, W6), 6, 8, 9, 10 and 11 state E in place of the open decision; section 6 gives E's measures at 1024 by 768 from the build's own play (bands 32 and 32, gaps 40 and 32, scale 0.60, card 113030 against 79047). D1 stays in section 4 as the record of the alternative.
