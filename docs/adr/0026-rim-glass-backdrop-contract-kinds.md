# ADR 0026: The rim, text on glass and the Studio backdrop are contract kinds of their own

- Status: proposed, on spec ORV-322 v2.7. It becomes accepted when the ORV-322 round 2 PR, built on slice card ORV-324, which adds the lists and the model changes named below, is merged into `develop`; what confirms it has not run yet (see the Confirmation line).
- Date: 2026-12-02
- Decided by: the main session, under the owner's POC delegation (ADR 0012 decision 4). G2 for round 2 passed under that delegation in ORV-322 comment 10957, after the owner's go for round 2 on 2026-12-02. Tech notes section 41 point 24 left a short ADR as the main session's call; it chose one. The `ds-architect` role wrote this ADR (task `ORV-322-adr-r2`) from `docs/specs/ORV-322/tech.md` sections 26, 27, 30 and 34, which hold the tables this ADR does not restate.
- Builds on: ADR 0003 (our own visual layer over shadcn behaviour), ADR 0015 (standards and required controls), ADR 0024 (the system's own UI relaxes the boundary floor), ADR 0025 (the Studio's primary action in ink). None is superseded.
- Amends: ADR 0024 decision 1, its third point only, the sentence "A pair a later round adds for a resting or hovered boundary (a rim, a tonal fill, a ladder step) enters the same lists by name, in the PR that adds it": a rim enters `RIM_RULES` (decision 1 below) in place of `BOUNDARY_RULES` or `BOUNDARY_RECIPE_PAIRS`, and a tonal fill or a ladder step still enters those two lists. Everything else in ADR 0024 stands: text at 4.5, the kept non-text pairs at 3.0, resting boundaries and rims reported and never claimed, and no claim of WCAG 2.2 SC 1.4.11. ADR 0024 is not rewritten.

## Context

Round 1 of ORV-322 moved resting boundaries from a floor to a report through two closed lists of token pairs (ADR 0024). Round 2 adds three things those lists cannot express. A rim stop is a share of white or ink mixed into the layer's own ground, so what a person sees is a mix of two tokens into a third, not a pair of two tokens. Text on a frosted layer sits on a surface at a share over whatever is behind it, so its ratio depends on a backdrop the pair lists never name. The tinted backdrop behind round 3's top panels is a Studio look that must never reach a customer preview. Each is a kind of contract, not a value, so it is recorded here rather than left inside the tech notes.

## Decision

### 1. The rim is its own kind, reported by name in a third closed list

- A semantic token whose path starts with `rim.` is a rim: five kinds of four tokens each (start colour, start share, end colour, end share), no `$extensions.orivilo.contrast`, no scope, no `EXEMPT` entry (tech notes section 26).
- `contrast-pairs.ts` gains `RIM_RULES`, a closed list of rules, each naming a kind, the ground it mixes into and the parents it is read on. `reportRim` mixes each stop into its ground and returns its exact ratio on each parent: named, reported, no floor, no pass, the same kind as ADR 0024's two lists (tech notes section 34.1).

### 2. Text on glass holds its floor over its worst backdrop

`contrast-pairs.ts` gains `TRANSLUCENT_RULES`, a closed list of glass members, each with its foregrounds and floors, its surface, its share token and a closed backdrop set. `checkTranslucent` mixes the surface at its share over every backdrop, unrounded as the spec's W2 does, keeps the lowest exact ratio and fails under the floor. A member in a mode where it is opaque has no translucent check in that mode; its ordinary pairs hold it. These pairs are floored, not reported (tech notes sections 34.2 and 34.3).

### 3. The backdrop colours are Studio-scoped and remap to the canvas

`backdrop.ground`, `backdrop.glow-start` and `backdrop.glow-end` carry the Studio scope, so `Profile.validate` refuses a profile that overrides one, and `STUDIO_REMAP` maps each to `surface.canvas`. Inside any profile boundary (the shipped profiles and every runtime palette) the backdrop renders as the page, flat. The two glow shares are numbers and carry no scope (tech notes sections 27 and 30).

### 4. The Tailwind theme leaves out the rim and backdrop colours

`TokenSet.emitCss` writes no `--color-*` theme line for a semantic colour whose path starts with `rim.` or `backdrop.`, so no page can paint a rim colour or a glow outside its recipe (tech notes section 30).

## Consequences

- `pnpm contrast` prints the rim report lines beside the boundary report and fails on a translucent pair under its floor (tech notes section 34.7).
- Two model files change: `src/tokens/model.ts` (decision 4) and `src/profiles/model.ts` (decision 3, `STUDIO_REMAP` from four entries to seven). `scripts/build-tokens.ts` does not change.
- A runtime customer palette overrides no rim and no backdrop token: it mixes the base rim shares into its own grounds, its visible outline paints over the rim (ADR 0024 decision 3), and its backdrop is its canvas.
- A later glass member enters `TRANSLUCENT_RULES` with its backdrop set in the PR that adds it; a later rim kind enters `RIM_RULES` the same way.

## Alternatives considered

- **Put the rim in `EXEMPT`.** Tech notes section 19.1 sketched it. Not chosen: an exemption reports nothing, and once `RIM_RULES` covers the rim colours an `EXEMPT` entry for them fails `staleExemptions`.
- **Force the rim into `BOUNDARY_RULES` as a raw white or ink pair.** Not chosen: a raw white against a ground is not what is drawn, so the reported ratio would mean nothing.
- **Check text on glass on the solid ground only.** Not chosen: the round 1 share passes on its solid ground, yet secondary text on it reads 3.40 over black (W2).
- **Keep the backdrop out of profiles by convention.** Not chosen: a convention leaks into a customer preview the first time a recipe reads the token inside a boundary.

## Confirmation

Confirmation: not confirmed yet; follow-up: the ORV-322 round 2 PR. `packages/design-system/src/tokens/tokens.test.ts` fails when a `rim.*` colour carries a contrast extension or is not named by `RIM_RULES`, when a kind does not hold exactly its four tokens, when a `rim.*` path sits in `PAIR_RULES`, `BOUNDARY_RULES` or `EXEMPT`, or when the theme block holds a `--color-rim-` or `--color-backdrop-` line. `packages/design-system/src/tokens/contrast-pairs.test.ts` fails when `RIM_RULES` or `TRANSLUCENT_RULES` is not its closed list, when a translucent pair falls under its floor over its worst backdrop (its tripwire is W2 at the round 1 share), or when the opaque dark card falls under 1.07 on a dark backdrop stop (with a failing sample at the old share). `packages/design-system/src/profiles/profiles.test.ts` fails when a shipped profile overrides a `backdrop.*` token or when the Studio-scoped list stops equalling the `STUDIO_REMAP` keys.
