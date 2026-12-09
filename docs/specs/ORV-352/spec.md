---
issue: ORV-352 (https://tpetkaew.atlassian.net/browse/ORV-352)
parent: ORV-347 (https://tpetkaew.atlassian.net/browse/ORV-347), docs/specs/ORV-347/spec.md v1.10
lane: M (a slice of ORV-347; no risk flag of its own: the ruled form adds no picture, file, piece, edge, token or component API, it draws the parent's five pieces, four edges and ten files at a narrower width too, open question 2)
mode: POC mode short spec (`.claude/skills/ovl/SKILL.md`, section "POC mode"), a slice spec
version: 1.1
---

# ORV-352: the sign-in screen uses a wide window (slice 4 of ORV-347)

## Goal

On a window from 1024 to 2560 px wide, the sign-in card and the stage of sample work read as one composition that spans the screen: no large empty band at either side, no large hole between the card and the pieces, and every piece of the stage drawn whole inside the window. The owner's layout stays: the card alone at the start side and joined to nothing, the pieces as one group at the end side. The stage's size is the zoom of `wide-composition-1` clause 5, the owner's size from 1200 px wide.

Why: on 2026-12-09 the owner saw the sign-in screen on the staging site (<https://orivilo.vercel.app/account>) on a large monitor with the card and the stage in the left half and the right half empty, and the designer's sign-off on PR 301 filed the same at 1920 (V4) and pieces cut at 1024 (V3). The stage stays what the parent says it is, a fixed picture of sample work, not the person's data and not a live run ("What is real and what is not"). This spec is not a guard on a tool call, so the guard frame does not apply.

## Acceptance criteria

"Story play" means a play of the story "Signed out" of `Examples/Application: Account` (parent `account-example-1`), run in Thai and in English. "The six sizes" are 1024 by 768, 1280 by 800, 1440 by 900, 1680 by 1050, 1920 by 1080 and 2560 by 1440. "Node box" means the `getBoundingClientRect()` of each `.react-flow__node` inside `[data-signin-stage]`; "the card" is `[data-signin-card]`; "the caption" is `[data-stage-caption]`; "the window" is `0` to `document.documentElement.clientWidth` across and `0` to `clientHeight` down. Every measure has a tolerance of 0.5 px. The rule each row names is defined once, in "Rules and bounds".

<!-- prettier-ignore -->
| # | Given | When | User sees | Data effect | Check |
| --- | --- | --- | --- | --- | --- |
| 1 | `/account`, signed out, no refusal, each locale, at each of the six sizes | The page loads | Every piece of the stage and its caption whole inside the window: no piece cut at the start, end, top or foot; no sideways scroll | None | Story play at the six sizes, both locales: every node box, every `.react-flow__edge` path box inside `[data-signin-stage]` and the caption's box lie inside the window (`wide-composition-1` clause 4); `document.documentElement.scrollWidth` at most `clientWidth`. Red: any box past a window edge by more than 0.5 px, or sideways scroll. Today red at 1024 by 768 (the brand in use and the book logo part end 148 px past the end edge, W1) |
| 2 | Row 1's screen | The page loads | The card and the pieces spread across the window: neither side holds a large empty band | None | Same play: the start band and the end band of `wide-composition-1` clause 1 each at most the side bound of clause 2. Red: either band over its bound. Today red at 1680 (end band 356 over 336), 1920 (596 over 384) and 2560 (1236 over 512), W1 |
| 3 | Row 1's screen | The page loads | The card and the pieces read as one composition: no wide hole between the card and the first column of pieces, or between two columns | None | Same play: every gap of `wide-composition-1` clause 3 at most the gap bound of that clause. Red: a gap over its bound |
| 4 | Row 1's screen | The page loads | The owner's layout: the card alone at the start side with no line, port or node header on or near it; the pieces as one group at the end side | None | Same play, at the six sizes: the card is not inside a `.react-flow__node`; each node box's left and each edge path box's left at or past the card's right edge; no `.react-flow__handle` box and no `.react-flow__edge` path box intersects the card's box grown by the margin of parent `signin-stage-1` clause 2; every edge's source and target are drawn nodes. Red: a box at the card's side, an intersection, or the card inside a node |
| 5 | Row 1's screen | The page loads | The pieces at the small scale of their width's band (`wide-composition-1` clause 5), the same at every width of a band; the card the largest block | None | Same play, at the six sizes: the scale of the transform of `.react-flow__viewport` inside the stage equals, within 0.001, the zoom clause 5 gives that size's band: 1024 by 768 lies in the band from 1024 to 1199, the other five sizes in the band from 1200 to 2560. A unit test pins the zoom `stageLayout` gives at `w` 1199 and at `w` 1200 (its view's zoom, or the field the builder names in the PR) to the zoom of each one's band. The area of the card's box is greater than the area of each node box, each box taken whole (W2 at 1024). Red: another scale at any size, a band edge at the other band's zoom, or a node box at or above the card's area |
| 6 | Row 1's screen, Thai then English, at each of the six sizes | The page loads in each locale | The same composition in both languages | None | Same play: for each drawn node id, its node box in Thai equals its node box in English (x, y, width, height); the set of drawn node ids is the same in both. Red: a box or a set that differs |
| 7 | `/account`, signed out, at 1280 by 800 | The window is resized to 2560 by 1440, then to 1024 by 768, with no reload | At each size the composition of rows 1 to 5 | None | Story play: after each resize, once two frames in a row report the same node boxes (waited for, no fixed time), rows 1 to 5's checks pass at that size. Red: any of them fails after a resize |
| 8 | `/account`, signed out, each locale, at 360 by 800 | The page loads | The screen as it is today: the card first, the brand in use alone under it, then the caption; no sideways scroll | None | The parent's row 6 play at 360, both locales, passes with no assertion removed or loosened; a unit test pins `stageLayout({ w: 360, h: 800 })` to the object it returns at commit 48bd6be (form `narrow`, its places, view and height). Red: the play fails or the object differs |
| 9 | The PR head | The checks run | Nothing | None | The plays and tests of the parent's rows 1 to 34 (`docs/specs/ORV-347/spec.md` v1.10; rows 4 to 10 and 31 to 33 are also ORV-350's, rows 12, 13 and 34 also ORV-351's) pass with no assertion removed or loosened, but for the assertions the answer to open question 2 lists, each changed only with the parent line it reads; `pnpm lint && pnpm typecheck && pnpm test && pnpm build` and `pnpm contrast` pass. Red: any of them fails, or an assertion removed or loosened outside that list |

## Rows that render nothing

- Rows: 9

## Rules and bounds

### wide-composition-1

From 1024 to 2560 px wide, signed out, each locale. Wider than 2560 is the designer's, with no row.

1. **The composition and its bands.** The composition is the smallest box holding the card's box, every node box and the caption's box. The start band is the composition's left; the end band is the window's width less the composition's right.
2. **Side bound.** Each band is at most 0.20 of the window's width (W1, W2). Why 0.20: at zoom 0.70 the content is fixed in size (the card 400 px, column A 252, column B 392, about 1044 px with no gap), so the composition can span a wide window only by spreading or adding to it; 0.20 at each side asks the composition to span at least 0.60 of the window, which the v1.0 layout met at 1024 to 1440 and missed from 1680 (the designer's V4), and which the design's spread composition meets at 2560 (open question 1).
3. **Gap bound.** Take the x ranges of the card's box and of every node box, merge those that overlap, and sort them; each gap between two neighbouring ranges is at most 0.15 of the window's width (W1, W2). Why 0.15: the v1.0 layout's widest gap, card to column A, is 144 px at 1440 (0.10); 0.15 lets the designer widen the gaps to spread the composition (row 2) while a card at the start edge and the group pushed to the end edge of a 2560 window (a 690 px hole) is red.
4. **Whole.** Every drawn piece lies whole inside the window, with its edges and the caption. The parent's `signin-stage-1` clause 1 points here from 1024 (parent v1.10).
5. **Size.** The stage's own board takes one zoom per band of the screen's width: 0.70 from 1200 to 2560, the owner's size (ORV-347 comment 11231); 0.60 from 1024 to 1199, the main session's ruling (ORV-352 comment 11273). Why the smaller zoom under 1200: at 0.70 no form that keeps the owner's layout and the parent's piece list draws every piece whole there (design section 3); at 0.60 all five pieces fit whole with the card still the largest block (W2). The owner is told of the ruling and can reverse it (open question 1). The parent's `signin-stage-1` clause 13 points here.

Kept as the parent states them: the card alone at the start side, joined to nothing (`signin-screen-1` clause 2, `signin-stage-1` clause 2); the pieces as one group at the end side (`signin-stage-1` clause 1); English inside the pieces (clause 11); the palette's swatches only (clause 12); the card the largest block (clause 13); the 360 form (clause 6); the drift bound of `signin-refusal-1`. The pieces and edges at each size are the parent's `signin-stage-1` clause 1 list (parent v1.10).

## Worked examples

Not run: this role has no shell. Bands and gaps to one decimal place (`toFixed(1)`), bounds to two (`toFixed(2)`), areas to whole square px (`Math.round`).

W1. The v1.0 build's start band, end band and gaps per size, with the side and gap bounds of `wide-composition-1` clauses 2 and 3. Inputs copied from `packages/design-system/src/examples/account-stage.ts` (`FRAMES`, `STAGE_ZOOM`, the flow widths 360 and 560 of column A's and column B's widest pieces from the design's piece table) and from `CARD_PLACE` in `packages/design-system/src/examples/account.tsx` (start 2.5, 3 and 3.5 rem; width 22, 24 and 25 rem):

```sh
node -e 'const z=0.7,A=360*z,B=560*z;const card=w=>w>=1440?[56,400]:w>=1280?[48,384]:[40,352];const fr=w=>w>=1440?[600,932]:w>=1280?[528,844]:[480,780];for(const w of [1024,1280,1440,1680,1920,2560]){const[cs,cw]=card(w),[a,b]=fr(w);const end=w-(b+B);console.log(w,"start",cs,"end",+end.toFixed(1),"side",+(w*0.2).toFixed(1),"gaps",+(a-cs-cw).toFixed(1),+(b-a-A).toFixed(1),"gapMax",+(w*0.15).toFixed(1))}'
```

Expected output:

```text
1024 start 40 end -148 side 204.8 gaps 88 48 gapMax 153.6
1280 start 48 end 44 side 256 gaps 96 64 gapMax 192
1440 start 56 end 116 side 288 gaps 144 80 gapMax 216
1680 start 56 end 356 side 336 gaps 144 80 gapMax 252
1920 start 56 end 596 side 384 gaps 144 80 gapMax 288
2560 start 56 end 1236 side 512 gaps 144 80 gapMax 384
```

A negative end band is a piece past the window's end (row 1 red at 1024: 1024 less 780 leaves 244 of the brand in use's 392 px, the designer's V3). The caption sits inside the group's x range, so it does not move the composition's right.

W2. The ruled form at the two ends of the band from 1024 to 1199, and the parent's 1024 frame where it now starts, at 1200, with the bounds of clauses 2 and 3 and the card against the largest piece at zoom 0.60 (row 5). Inputs copied from `docs/specs/ORV-352/design.md` section 4, column E (card start 32, width 336; column A x 408; column B x 656), section 5 row W1 at 1200 to 1279 (card start 40, width 352; column A 480; column B 780) and section 6 (the card 336.4 tall); the flow widths 360 and 560 as W1; the brand in use's flow height 392.1 from `docs/specs/ORV-347/design.md` B7, the piece table:

```sh
node -e 'const f=(w,z,cs,cw,a,b)=>{const A=360*z,B=560*z;console.log(w,z,"start",cs,"end",+(w-(b+B)).toFixed(1),"side",+(w*0.2).toFixed(2),"gaps",+(a-cs-cw).toFixed(1),+(b-a-A).toFixed(1),"gapMax",+(w*0.15).toFixed(2))};f(1024,0.6,32,336,408,656);f(1199,0.6,32,336,408,656);f(1200,0.7,40,352,480,780);const card=336*336.4,use=560*0.6*392.1*0.6;console.log(Math.round(card),Math.round(use),card>use)'
```

Expected output:

```text
1024 0.6 start 32 end 32 side 204.8 gaps 40 32 gapMax 153.6
1199 0.6 start 32 end 207 side 239.8 gaps 40 32 gapMax 179.85
1200 0.7 start 40 end 28 side 240 gaps 88 48 gapMax 180
113030 79047 true
```

At both ends of the band the bands and gaps are within their bounds, and since the places are fixed and the bounds grow with the width, every width between passes too. At 1200 the parent's 1024 frame leaves a 28 px end band (it is whole from 1172, 780 plus 392). The card's area, 113030 square px, is over the brand in use's 79047 at 0.60; the design measured 113022 and 79046 on the render, the difference being the rounding of the measured heights.

## Out of scope

- The language switch's look, the board's edge routing, the stage's content and its glass (the card's description).
- Heights other than those of the six sizes, and windows wider than 2560 or narrower than 1024 but for row 8's 360.
- The places, gaps and frames inside the bounds of `wide-composition-1`: the design's (`docs/specs/ORV-352/design.md` sections 4 and 5).

## Open questions

1. **How the composition spans a wide window.** Options were: (a) centre the whole composition and widen its gaps; (b) a column C with `bb-use` from 1680, as design B7 allows; (c) move the group's start at 1024 so it fits; (d) drop the book logo part at 1024; (e) a smaller zoom at 1024. Answered. From 1200 px wide, options (a) and (c): the design (v1, commit 9080783, sections 1, 2 and 5) spreads and centres the composition from 1440, and the parent's 1024 frame starts at 1200, where it is whole. From 1024 to 1199, the design's candidate E (section 4), which is option (e) with all five pieces drawn: the main session's ruling in ORV-352 comment 11273, which states its reason; the owner is told and can reverse it. Options (b) and (d) are not taken. If the owner reverses the ruling, the design's candidate D1 (section 4) is the rendered alternative; it changes the parent's lists and the lane (question 2), so it takes a new version of this spec before a builder builds it.
2. **A change to the parent's lists.** Answered with comment 11273: no picture, file, piece or edge is added (no column C, no edge e25, no `glass-side.webp`), so the lane stays M. Candidate E draws at 1024 by 768 the five pieces and four edges the parent draws at 1280 by 800, with their ten files of the parent's `signin-stage-1` clause 4 (48294 bytes, within the parent's total bound). Parent v1.10 takes the changed lines: `signin-stage-1` clause 1 (the 1024 list; every drawn piece whole from 1024), clause 6 (a pointer here), clause 13 (the zoom per band, pointing to `wide-composition-1` clause 5; the card the largest block from 1024) and the parent's W4 (the 1024 picture set). The assertions row 9 lets change, each only with the parent line it reads: the 1024 piece, edge and picture lists and the 1024 total of W4 (the tech notes' row 9 play that reads three edges at 1024 among them); the zoom from 1024 to 1199; the places of the card, the columns and the caption that the design's rows W1 to W6 and column E move; the start of the parent's 1024 frame, now 1200.

## Depends on

- `docs/specs/ORV-347/spec.md` v1.10: `signin-screen-1`, `signin-stage-1`, `signin-refusal-1`, `account-example-1`; `docs/specs/ORV-347/design.md` B2, B7 and B8.
- `docs/specs/ORV-352/design.md` v1 (commit 9080783): section 3 (why no form at zoom 0.70 fits under 1200), section 4 (candidates D1 and E), section 5 (builder rows W1 to W6), section 6 (measures).
- ORV-352 comment 11273: the main session's ruling of candidate E for 1024 to 1199, zoom 0.70 from 1200, with its reason and the owner's right to reverse it.
- ORV-347 comment 11231 (the owner's size and layout) and comment 11270 (G4 walk, 34 of 34 rows, which this card keeps through rows 8 and 9).
- ORV-334 comment 11252 (the designer's V3 and V4 on PR 301).
- The owner's look at the sign-in screen on the staging site (<https://orivilo.vercel.app/account>) on a large monitor, 2026-12-09 about 22:15 +07: the card and the stage in the left half, the right half empty.

## Changelog

- v1.0 (2026-12-09): first version, task ORV-352-spec-1. Adds `wide-composition-1` (rows 1 to 7), which replaces, from 1024 to 2560, the parent's line that pieces may bleed off the window and extends the zoom of `signin-stage-1` clause 13 down to 1024. Review downstream: `docs/specs/ORV-347/spec.md` line 165 (clause 1, "Pieces may bleed off the window's edges") and line 177 (clause 13, "at 1280 and wider"); `docs/specs/ORV-347/design.md` lines 137, 142, 371 and 372 (the 1024 row cut at the end edge; the group keeping its x wider than 1440); the designer's next task, the builder and qa envelopes of this card.
- v1.1 (2026-12-09): task ORV-352-spec-2, the main session's ruling of candidate E for 1024 to 1199 (ORV-352 comment 11273) and the design's decided layout (v1, commit 9080783). `wide-composition-1` clause 5: zoom 0.70 from 1200 to 2560 and 0.60 from 1024 to 1199, citing comments 11231 and 11273 (it no longer extends 0.70 down to 1024); clause 4 and clause 5 now say the parent points to them; clauses 2 and 3 cite W2. Row 5 checks the zoom per band at the six sizes and pins the band edge at `w` 1199 and 1200 by a unit test; row 9 reads parent v1.10 and the list of changeable assertions in open question 2's answer. Open questions 1 and 2 answered (E for 1024 to 1199; options (a) and (c) from 1200; no picture, file, piece or edge added; lane M). The Goal points to clause 5 for the size; the Why and Depends on say the owner looked at the staging site, not production. New worked example W2 (the ruled form at 1024 and 1199, the 1200 frame, the card against the brand in use at 0.60). No row added and none renumbered; "Rows that render nothing" unchanged. Parent `docs/specs/ORV-347/spec.md` to v1.10 in the same task (clause 1, clause 6, clause 13, W4). Review downstream: `docs/specs/ORV-352/design.md` section 1 (the 1024 to 1199 row "Open"), section 4 ("Default: D1"; E's "What it changes"), section 5 (W1's "1024 to 1199 open" row, W6's "until section 4 is decided"), section 6 (the 1024 rows measured for D1), section 9, section 10 and section 11's last point; `docs/specs/ORV-347/design.md` lines 25, 53, 70, 101, 112, 113, 137, 182, 200, 213, 245, 257, 269, 272, 274, 276, 278, 280, 284, 339, 341 and 371 (the 1024 frame from 1024, the 88 px gutter, zoom 0.70 from 1024, pieces cut at 1024, four pieces and three edges or three lights at 1024, seven files and 41110 bytes at 1024, the 1024 measures), and lines 142 and 372 (the group keeping its x wider than 1440); `docs/specs/ORV-347/tech.md` lines 425, 431, 440, 647 and 761 (`STAGE_ZOOM` at 1024 and wider, the 1024 piece list, three edges at 1024 in row 9's play, 41110 bytes); the builder and qa envelopes of this card (qa reads the changed row 5 and row 9).
