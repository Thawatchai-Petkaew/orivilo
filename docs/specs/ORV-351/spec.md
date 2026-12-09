---
issue: ORV-351 (https://tpetkaew.atlassian.net/browse/ORV-351)
parent: ORV-347 (https://tpetkaew.atlassian.net/browse/ORV-347), docs/specs/ORV-347/spec.md v1.8
lane: L (the parent's lane; the flags this slice carries, semantic token contract, the stage's glass values and its inner layer (`signin-glass-1`); component public API, the `Backdrop`'s `stage` variant (`signin-stage-1` clause 10). The parent's third flag, asset licensing, belongs to slice 2, ORV-350)
mode: POC mode short spec (`.claude/skills/ovl/SKILL.md`, section "POC mode"), a slice spec
version: 1.1
---

# ORV-351: the glass of the sign-in screen (slice 3 of ORV-347)

## Goal

When a person opens the dark sign-in screen, the sign-in card and each piece of sample work beside it look like frosted glass: the soft glow of the screen's ground shows through them, held by a lighter rim, while the pictures and the "Continue with Google" button stay solid. Inside the pieces, the ground behind the logo's mark and between the pictures is a thin light layer the glow shows through, not a flat grey panel. A person whose system asks for less transparency, or whose browser cannot blur, sees every card and layer solid and every text readable.

## Why

This is the third of the three PRs the parent spec's "Size" section sets out for the sign-in screen: the glass, rows 12, 13 and 34 of the parent, built through the tech notes' clauses C16 to C21 (`docs/specs/ORV-347/tech.md` section 18.3). It has its own card because the parent card holds rejecting verdicts on its first PR, and rework rounds are counted per card, so new work on the parent card would count as rework (ORV-347 comment 11246); ORV-350 is its sibling for the stage. The owner chose the third glass strength for the card and the sample pieces (comment 11229) and asked for the ground behind the mark in the logo piece to be translucent (comments 11235 and 11236). The parent's G1 passed under the owner's POC delegation, lane L (comment 11232); its G2 (comment 11237) took the tech notes' readings of section 20, of which items 1 to 3 touch this slice, and the main session's rulings on design round 8 (comment 11238) gave the inner layer its values and left its token names to the tech notes. Every requirement here is the parent's: the rows below are copied from `docs/specs/ORV-347/spec.md` v1.8 with their numbers and their text, and this spec adds none. What is real (the glass, its text pairs proven by the contrast script) and what is not claimed (no accessibility standard for the glass) is stated in the parent's "What is real and what is not". This spec is not a guard on a tool call, so the guard frame does not apply.

## Acceptance criteria

The rows keep the parent's numbers. The words "Story", "page test", "the card" and "the stage" read as the parent's acceptance criteria lead-in defines them (`docs/specs/ORV-347/spec.md` v1.8, line 36).

<!-- prettier-ignore -->
| # | Given | When | User sees | Data effect | Check |
| --- | --- | --- | --- | --- | --- |
| 12 | Row 4's screen and row 6's, dark | The page loads | Each card of the stage and the sign-in card shows the ground's glow through it, frosted, held by a lighter rim; the pictures inside the cards and the button stay solid | None | `pnpm contrast`: the entries of `TRANSLUCENT_RULES` that `signin-glass-1`'s floors name (the node on the stage, the top panel on the stage, and text on the dark backdrop, their member names the tech notes') pass in dark, each of their pairs at or above the floors of `signin-glass-1` over its worst backdrop, and the output differs from `develop`'s only by those entries' lines. The token test reads the stage share of `signin-glass-1` in dark. Play "Signed out" at 1440: each stage card and the card have a computed `backdrop-filter` with the blur and saturate of `signin-glass-1`; the button has `backdrop-filter` "none". Red: a pair under its floor, another share, a card without the filter, or the button with it |
| 13 | Row 12's screen, the system set to reduce transparency; and a browser that cannot blur or clip a background to the border area | The page loads | Every card solid, an opaque dark card with its rim; every text readable | None | A play or Playwright test with `prefers-reduced-transparency: reduce` emulated (the method is the builder's, named in the tech notes): each card's computed `backdrop-filter` is "none" and the alpha of its painted ground is 1, read through the tech notes' glass helper (`expectGlass`), not from the computed `background-color`, which every rim host leaves transparent because it paints its ground as a `background-image` layer. `recipes.test.ts`: each of the two stage glass rules of `signin-glass-1` (the stage's nodes and the sign-in card) has a `prefers-reduced-transparency: reduce` block and an `@supports not` block for blur and border-area clipping, each setting the solid ground. Red: a translucent card under either |
| 34 | Row 4's screen, dark, each locale, at 1280 by 800 and 1440 by 900; then the system set to reduce transparency | The page loads | In the logo piece the mark sits on a thin layer lighter than the card, lit at its top, through which the ground's glow shows, not a flat grey panel; the palette's gaps and the gutters between the pictures of the other pieces show the same layer; the pictures stay opaque; with reduced transparency every layer is solid like the cards (`signin-glass-1`, the inner layer) | None | Story play "Signed out", both locales, at both sizes, the painted ground read by the tech notes' method from the computed `background-image` and `background-color`: the inner strip behind the mark in `l-logo` (its selector the tech notes') paints the layer's values of `signin-glass-1`, each colour it paints with an alpha above 0 and below 1, its top's alpha (0.08) above its foot's (0.03), read to two places, and each colour taken whole lighter than the card's ground by the method of W8; for each node of clause 1's list, its inner strip (its selector the tech notes') paints no colour whose alpha is 1; each `img` inside the stage has a computed `opacity` of 1, and so has each of its ancestors up to its node. `pnpm contrast`: the layer's `TRANSLUCENT_RULES` entry (its name the tech notes') passes in dark, the mark's ink at or above 3.0 and any text on the layer at or above 4.5 over its worst backdrop. With `prefers-reduced-transparency: reduce` emulated (row 13's method): each inner strip paints one colour with alpha 1 and no gradient; `recipes.test.ts`: the layer's rule is set solid in both blocks of row 13. Red: an empty layer, an inner strip painting an opaque colour while the cards are glass, a layer not lighter than the card or not lit at its top, a picture or an ancestor below opacity 1, a pair under its floor, or a translucent layer under either block |

## Rows that render nothing

None of rows 12, 13 and 34 is in the parent's list of rows that render nothing (rows 10, 27, 29 and 30); each of them shows something on the screen, so this section holds no rows line, which the qa recorder reads as an empty list.

## Rows per PR

- PR 302: rows 12-13, 34

## Rules and bounds

No rule is defined here: each rule and worked example the rows cite has its one home in the parent spec, `docs/specs/ORV-347/spec.md` v1.8, and is not restated. The rules the rows cite are `signin-glass-1` with its five points, "A value for this stage only", "Floors", "The inner layer", "Solid where glass cannot be" and "No claim" (rows 12, 13 and 34), and `signin-stage-1` clause 1, the piece list per width (row 34), each under the parent's "Rules and bounds"; the dark screen rows 12 and 34 name is the parent's `signin-dark-1`, built on the parent card's PR 300. The story "Signed out" the plays run is one of the closed list of the parent's `account-example-1`. The worked example the rows cite is the parent's W8 (row 34), under its "Worked examples". The names the rows leave to the tech notes (the member names of the `TRANSLUCENT_RULES` entries, the glass helper `expectGlass`, the inner strip's selector, the layer's tokens, recipe rule and contrast entry, and the emulation of reduced transparency) are in `docs/specs/ORV-347/tech.md` sections 2 to 4, 16 and 20. Rows 12 and 34 lean on parent lines outside this table, read in the parent's acceptance table: row 4's screen and row 6's, which the sibling slice ORV-350 builds.

## Out of scope

- The stage's content, slice 2 (ORV-350): rows 4 to 10 and 31 to 33 of the parent (the pieces, the pictures, the caption, the edges' flow, the scale).
- The card and its states, built on the parent card's PR 300: rows 1 to 3, 11 and 14 to 30 of the parent.
- A light stage, with its own glass values and contrast entries (the parent's open question 3).
- Glass on any board or card elsewhere in the app (the parent's open question 7).

## Depends on

- The sibling slice ORV-350 (the stage), merged into `develop` or stacked under this branch; through it, the parent's PR 300.
- `docs/specs/ORV-347/tech.md` section 18.3, clauses C16 to C21, its section 16 rows 12, 13 and 34, and its section 20 items 1 to 3.
- ADR 0028, "The stage glass", written by clause C21 (`docs/specs/ORV-347/tech.md` section 19) at `docs/adr/0028-stage-glass-studio-scoped-share.md` on this branch, status proposed with PR 3 (PR 302).
- `docs/specs/ORV-347/design.md` round 8 (ec73e0a), its glass construction and the inner layer's values (B12).
- The parent card's gate comments: ORV-347 comment 11232 (G1, lane L, under the owner's POC delegation), comment 11237 (G2) and comment 11238 (the rulings on design round 8).
- ORV-347 comment 11246 (this slice card and why it exists).

## Changelog

- v1.0 (2026-12-09): first version, task ORV-351-spec. Rows 12, 13 and 34 copied from `docs/specs/ORV-347/spec.md` v1.8 with their numbers and text; none of them renders nothing. No rule, requirement, worked example or open question added. Review downstream: the builder envelope of PR 3 (clauses C16 to C20); the ds-architect's envelope for ADR 0028 (clause C21); the designer's sign-off, the reviewer and qa envelopes of that PR.
- v1.1 (2026-12-09): task ORV-351-spec-v1-1. Adds the section "Rows per PR" with the line for PR 302 (rows 12, 13 and 34), and brings the ADR 0028 line of "Depends on" in step: the ADR is written on this branch, status proposed with PR 302. No requirement, rule or row changed. Review downstream: the qa envelope of PR 302 (the recorder reads the new line); `docs/specs/ORV-347/spec.md` "Rows per PR", brought in step in v1.9.
