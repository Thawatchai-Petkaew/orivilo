---
issue: ORV-352 (https://tpetkaew.atlassian.net/browse/ORV-352)
parent: ORV-347 (https://tpetkaew.atlassian.net/browse/ORV-347), docs/specs/ORV-347/spec.md v1.9
lane: M (a slice of ORV-347; no risk flag of its own while the solution keeps the parent's pictures and piece lists, open question 2)
mode: POC mode short spec (`.claude/skills/ovl/SKILL.md`, section "POC mode"), a slice spec
version: 1.0
---

# ORV-352: the sign-in screen uses a wide window (slice 4 of ORV-347)

## Goal

On a window from 1024 to 2560 px wide, the sign-in card and the stage of sample work read as one composition that spans the screen: no large empty band at either side, no large hole between the card and the pieces, and every piece of the stage drawn whole inside the window. The owner's size and layout stay: the stage at zoom 0.70, the card alone at the start side and joined to nothing, the pieces as one group at the end side.

Why: on 2026-12-09 the owner saw the production sign-in screen on a large monitor with the card and the stage in the left half and the right half empty, and the designer's sign-off on PR 301 filed the same at 1920 (V4) and pieces cut at 1024 (V3). The stage stays what the parent says it is, a fixed picture of sample work, not the person's data and not a live run ("What is real and what is not"). This spec is not a guard on a tool call, so the guard frame does not apply.

## Acceptance criteria

"Story play" means a play of the story "Signed out" of `Examples/Application: Account` (parent `account-example-1`), run in Thai and in English. "The six sizes" are 1024 by 768, 1280 by 800, 1440 by 900, 1680 by 1050, 1920 by 1080 and 2560 by 1440. "Node box" means the `getBoundingClientRect()` of each `.react-flow__node` inside `[data-signin-stage]`; "the card" is `[data-signin-card]`; "the caption" is `[data-stage-caption]`; "the window" is `0` to `document.documentElement.clientWidth` across and `0` to `clientHeight` down. Every measure has a tolerance of 0.5 px. The rule each row names is defined once, in "Rules and bounds".

<!-- prettier-ignore -->
| # | Given | When | User sees | Data effect | Check |
| --- | --- | --- | --- | --- | --- |
| 1 | `/account`, signed out, no refusal, each locale, at each of the six sizes | The page loads | Every piece of the stage and its caption whole inside the window: no piece cut at the start, end, top or foot; no sideways scroll | None | Story play at the six sizes, both locales: every node box, every `.react-flow__edge` path box inside `[data-signin-stage]` and the caption's box lie inside the window (`wide-composition-1` clause 4); `document.documentElement.scrollWidth` at most `clientWidth`. Red: any box past a window edge by more than 0.5 px, or sideways scroll. Today red at 1024 by 768 (the brand in use and the book logo part end 148 px past the end edge, W1) |
| 2 | Row 1's screen | The page loads | The card and the pieces spread across the window: neither side holds a large empty band | None | Same play: the start band and the end band of `wide-composition-1` clause 1 each at most the side bound of clause 2. Red: either band over its bound. Today red at 1680 (end band 356 over 336), 1920 (596 over 384) and 2560 (1236 over 512), W1 |
| 3 | Row 1's screen | The page loads | The card and the pieces read as one composition: no wide hole between the card and the first column of pieces, or between two columns | None | Same play: every gap of `wide-composition-1` clause 3 at most the gap bound of that clause. Red: a gap over its bound |
| 4 | Row 1's screen | The page loads | The owner's layout: the card alone at the start side with no line, port or node header on or near it; the pieces as one group at the end side | None | Same play, at the six sizes: the card is not inside a `.react-flow__node`; each node box's left and each edge path box's left at or past the card's right edge; no `.react-flow__handle` box and no `.react-flow__edge` path box intersects the card's box grown by the margin of parent `signin-stage-1` clause 2; every edge's source and target are drawn nodes. Red: a box at the card's side, an intersection, or the card inside a node |
| 5 | Row 1's screen | The page loads | The owner's size: the pieces at the same small scale at every width, the card the largest block | None | Same play, at the six sizes: the scale of the transform of `.react-flow__viewport` inside the stage equals the zoom of `wide-composition-1` clause 5 within 0.001; the area of the card's box is greater than the area of each node box, each box taken whole. Red: another scale at any size, or a node box at or above the card's area |
| 6 | Row 1's screen, Thai then English, at each of the six sizes | The page loads in each locale | The same composition in both languages | None | Same play: for each drawn node id, its node box in Thai equals its node box in English (x, y, width, height); the set of drawn node ids is the same in both. Red: a box or a set that differs |
| 7 | `/account`, signed out, at 1280 by 800 | The window is resized to 2560 by 1440, then to 1024 by 768, with no reload | At each size the composition of rows 1 to 5 | None | Story play: after each resize, once two frames in a row report the same node boxes (waited for, no fixed time), rows 1 to 5's checks pass at that size. Red: any of them fails after a resize |
| 8 | `/account`, signed out, each locale, at 360 by 800 | The page loads | The screen as it is today: the card first, the brand in use alone under it, then the caption; no sideways scroll | None | The parent's row 6 play at 360, both locales, passes with no assertion removed or loosened; a unit test pins `stageLayout({ w: 360, h: 800 })` to the object it returns at commit 48bd6be (form `narrow`, its places, view and height). Red: the play fails or the object differs |
| 9 | The PR head | The checks run | Nothing | None | The plays and tests of the parent's rows 1 to 34 (`docs/specs/ORV-347/spec.md` v1.9; rows 4 to 10 and 31 to 33 are also ORV-350's, rows 12, 13 and 34 also ORV-351's) pass with no assertion removed or loosened, but for the assertions open question 2 names, each changed only with the parent clause it reads; `pnpm lint && pnpm typecheck && pnpm test && pnpm build` and `pnpm contrast` pass. Red: any of them fails, or an assertion removed or loosened outside open question 2 |

## Rows that render nothing

- Rows: 9

## Rules and bounds

### wide-composition-1

From 1024 to 2560 px wide, signed out, each locale. Wider than 2560 is the designer's, with no row.

1. **The composition and its bands.** The composition is the smallest box holding the card's box, every node box and the caption's box. The start band is the composition's left; the end band is the window's width less the composition's right.
2. **Side bound.** Each band is at most 0.20 of the window's width (W1). Why 0.20: at zoom 0.70 the content is fixed in size (the card 400 px, column A 252, column B 392, about 1044 px with no gap), so the composition can span a wide window only by spreading or adding to it; 0.20 at each side asks the composition to span at least 0.60 of the window, which today's layout meets at 1024 to 1440 and misses from 1680 (the designer's V4), and which a spread composition or a further column can meet at 2560 (open question 1).
3. **Gap bound.** Take the x ranges of the card's box and of every node box, merge those that overlap, and sort them; each gap between two neighbouring ranges is at most 0.15 of the window's width (W1). Why 0.15: today's widest gap, card to column A, is 144 px at 1440 (0.10); 0.15 lets the designer widen the gaps to spread the composition (row 2) while a card at the start edge and the group pushed to the end edge of a 2560 window (a 690 px hole) is red.
4. **Whole.** Every drawn piece lies whole inside the window, with its edges and the caption. This replaces, from 1024 to 2560, the parent's line that pieces may bleed off the window's edges (`signin-stage-1` clause 1).
5. **Size.** The stage's own board keeps the one zoom 0.70 at every width of this rule, the owner's size (ORV-347 comment 11231). This extends the parent's `signin-stage-1` clause 13, which fixes it at 1280 and wider, down to 1024.

Kept as the parent states them: the card alone at the start side, joined to nothing (`signin-screen-1` clause 2, `signin-stage-1` clause 2); the pieces as one group at the end side (`signin-stage-1` clause 1); English inside the pieces (clause 11); the palette's swatches only (clause 12); the card the largest block (clause 13); the 360 form (clause 6); the drift bound of `signin-refusal-1`.

## Worked examples

Not run: this role has no shell. Inputs copied from `packages/design-system/src/examples/account-stage.ts` (`FRAMES`, `STAGE_ZOOM`, the flow widths 360 and 560 of column A's and column B's widest pieces from the design's piece table) and from `CARD_PLACE` in `packages/design-system/src/examples/account.tsx` (start 2.5, 3 and 3.5 rem; width 22, 24 and 25 rem). Bands and gaps to one decimal place.

W1. Today's start band, end band and gaps per size, with the side and gap bounds of `wide-composition-1` clauses 2 and 3:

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

## Out of scope

- The language switch's look, the board's edge routing, the stage's content and its glass (the card's description).
- Heights other than those of the six sizes, and windows wider than 2560 or narrower than 1024 but for row 8's 360.
- The choice of solution: the designer's next task (open question 1).

## Open questions

1. **How the composition spans a wide window.** Options: (a) centre the whole composition and widen its gaps; (b) a column C with `bb-use` from 1680, as design B7 allows; (c) move the group's start at 1024 so it fits; (d) drop the book logo part at 1024; (e) a smaller zoom at 1024. Default: the designer chooses among (a) to (d) for each width, and (e) is out, since it departs from the owner's size (`wide-composition-1` clause 5); (e) comes back to the owner only if no other option makes row 1 pass at 1024.
2. **A change to the parent's lists.** Option (b) adds a piece, edge e25 and the picture `glass-side.webp` (49172 bytes, over the parent's per-file bound of 16384, W3) to `signin-stage-1` clauses 1 and 4, and option (d) changes clause 1's 1024 list; either makes this card lane L (asset licensing) and bumps the parent spec, with the parent's row 4 and the tech notes' row 9 play (three edges at 1024) changed with it. Default: the designer prefers options that keep the parent's lists; if one is chosen, this spec takes a new version that names the changed assertions before the builder starts.

## Depends on

- `docs/specs/ORV-347/spec.md` v1.9: `signin-screen-1`, `signin-stage-1`, `signin-refusal-1`, `account-example-1`; `docs/specs/ORV-347/design.md` B2, B7 and B8.
- ORV-347 comment 11231 (the owner's size and layout) and comment 11270 (G4 walk, 34 of 34 rows, which this card keeps through rows 8 and 9).
- ORV-334 comment 11252 (the designer's V3 and V4 on PR 301).
- The owner's look at the production sign-in screen on a large monitor, 2026-12-09 about 22:15 +07: the card and the stage in the left half, the right half empty.

## Changelog

- v1.0 (2026-12-09): first version, task ORV-352-spec-1. Adds `wide-composition-1` (rows 1 to 7), which replaces, from 1024 to 2560, the parent's line that pieces may bleed off the window and extends the zoom of `signin-stage-1` clause 13 down to 1024. Review downstream: `docs/specs/ORV-347/spec.md` line 165 (clause 1, "Pieces may bleed off the window's edges") and line 177 (clause 13, "at 1280 and wider"); `docs/specs/ORV-347/design.md` lines 137, 142, 371 and 372 (the 1024 row cut at the end edge; the group keeping its x wider than 1440); the designer's next task, the builder and qa envelopes of this card.
