# ADR 0028: The stage glass: Studio-scoped values, the saturated backdrop and the surface under

- Status: proposed, on spec ORV-347 v1.8. It becomes accepted when the glass PR of ORV-347 (PR 3 of 3), built on slice card ORV-351 (`feature/ORV-351-sign-in-glass`), which adds the tokens, the grammar terms and the entries named below, is merged into `develop`. Decision 5's entry is already on `develop` with the sign-in card (PR 300). What confirms the rest has not run yet (see the Confirmation line).
- Date: 2026-12-09
- Decided by: the main session, under the owner's POC delegation (ADR 0012 decision 4), at G2 of ORV-347 (comment 11239), which ruled that the `ds-architect` writes this ADR before the glass PR's G3 and accepted the inner layer's token names and the `under` term of the tech notes as revised for design round 8. The owner chose the third glass strength after seeing it rendered (comment 11229); the inner layer's values are design round 8's, as the main session ruled them (comment 11238). Tech notes D13 and section 19 named this ADR. The `ds-architect` role wrote it (task `ORV-351-adr-0028`) from `docs/specs/ORV-347/tech.md` sections 1, 2, 4, 17 and 21.2, which hold the tables and the figures this ADR does not restate.
- Builds on: ADR 0003 (our own visual layer over shadcn behaviour), ADR 0024 (the system's own UI relaxes the boundary floor), ADR 0026 (the rim, text on glass and the Studio backdrop as contract kinds), ADR 0027 (the Studio scope with a remap to a profile's own tokens). None is superseded or amended: this ADR extends the contract kinds of ADR 0026 and ADR 0027.

## Context

ORV-347's signed-out sign-in screen puts glass cards in dark on the Studio's backdrop: the sign-in card, every node of the sample board beside it, and a thin tonal layer inside each node's media strip (`signin-glass-1`). The cards use a share no other member uses, a backdrop filter that saturates what shows through, and a layer that sits on another translucent member. Text with no card under it (the language switch, the caption, the node names) sits directly on the backdrop. ADR 0026 gave the Studio scope to the backdrop's colours and a closed grammar to text on glass; neither could say a Studio-only glass share, a saturated backdrop, or a surface over another surface. These are kinds of contract, not values, so they are recorded here rather than left inside the tech notes.

## Decision

### 1. A glass share of the Studio's own chrome carries the Studio scope

`elevation.glass.stage-opacity` is one new semantic share, 0.40 in dark and solid in light, where no stage is drawn (`signin-dark-1`). It carries the Studio scope, and `STUDIO_REMAP` maps it to `elevation.glass.panel-opacity`, so inside a customer boundary the stage card reads as that profile's own top panel. A profile that restates it fails `Profile.validate()` with the existing Studio-only error, and its set still resolves the base value: the conflict is returned, never silently applied (tech notes D1 and section 17).

### 2. The stage rim is an ordinary rim kind, unscoped

`rim.stage` is a new kind of four tokens with no scope. It enters `RIM_RULES` on `surface.card` over `backdrop.ground`, reported with no floor (tech notes D2 and section 4.1). A profile may restate it as it may any rim kind today.

### 3. Each glass member keeps its own component group with its own solid ground

`card.panel-stage-*` and `node.stage-*` are two groups of eight component tokens, each with its own solid ground (`card.panel-stage-bg`, `node.stage-bg`), so the glass reader test (`glassReaderFindings` in `recipes.test.ts`) and the play helper `expectGlass` find each member's opacity, blur, saturate and fallback ground under one group name (tech notes D3).

### 4. A translucent rule may name the member's backdrop saturation

`TranslucentRule` gains an optional `saturate`, a semantic number path: the member's own backdrop-filter saturation, applied to each backdrop before the mix, because the filter changes what shows through. It belongs to the member, not to a backdrop, since the filter saturates everything behind the card. An entry that leaves it out computes exactly as before, so no pinned figure moves (tech notes D7 and section 4.1).

### 5. Text placed directly on the dark backdrop is a translucent entry of the glows over the ground

The entry "Text on the dark backdrop" holds the text that sits on no card, in today's grammar: its surface is the violet glow at its share, over the bare ground and over the lime glow on the ground, the two brightest points; dark only. No new list is added for text on a ground (tech notes D8 and section 4.2).

### 6. A tonal layer inside a Studio glass member is a Studio-scoped ink and two shares outside `elevation.glass`

The inner layer of every stage node's media strip is `surface.stage-layer` (an ink) with `opacity.stage-layer-start` and `opacity.stage-layer-end` (0.08 at the strip's top and 0.03 at its foot in dark, none in light), all three Studio-scoped, read through four component tokens `node.stage-layer*` and one recipe rule with its two solid fallback blocks. The ink has a semantic name because a component token may not name a primitive. The shares sit outside `elevation.glass`, so the glass reader test keeps holding only members that carry a backdrop filter, which the strip does not. The remaps (`surface.sunken` for the ink, `elevation.glass.panel-opacity` for both shares) render the profile's solid `surface.sunken` inside a customer boundary (tech notes D17, sections 2 and 21.2).

### 7. A translucent rule may name the translucent member a surface sits on

`TranslucentRule` gains an optional `under`, a surface and its share: per backdrop, the backdrop, then the `saturate`, then `under`, then the entry's own surface. The entry "Inner layer on the stage" sets it to the node's glass, because leaving the glass out is not a worse case for every ink: it lowers one ink's lowest ratio and raises another's (tech notes D18 and section 4.3). An entry that leaves it out computes exactly as before.

### What stays as decided

- Rims stay unscoped, reported by name with their exact ratio and no floor, and claimed for nothing (ADR 0024 decision 1, ADR 0026 decision 1).
- Text on a translucent surface holds its floor over its worst backdrop (ADR 0026 decision 2): text at 4.5 and the kept non-text pairs at 3.0 (ADR 0024 decision 2). The inner layer's entry holds the mark's ring and dot at 3.0, because no text sits on the layer (`signin-glass-1`).
- A member opaque in a mode has no translucent check in that mode; the stage entries run in dark only, and the solid fallbacks are held by their ordinary recipe pairs.

## Consequences

- `src/profiles/model.ts`: `STUDIO_REMAP` grows from ten entries to fourteen, and the closed list of Studio-scoped tokens in `tokens.test.ts` gains the same four names. Professional, Friendly and `orivilo` gain the four remap lines only; no existing variable changes value.
- `src/tokens/model.ts`: the Tailwind theme leaves `surface.stage-layer` out, as it leaves out the backdrop colours (ADR 0026 decision 4) and the emphasis plane (ADR 0027 decision 1), so no page paints the stage nodes' inner layer outside its recipe (ruling of ORV-351 comment 11250). `tokens.test.ts` fails when the theme block holds a `--color-surface-stage-layer` line.
- `src/tokens/contrast-pairs.ts`: `RimKind` gains `"stage"`, `TranslucentRule` gains `saturate` and `under`, and the glass PR adds three entries ("Node on the stage", "Top panel on the stage", "Inner layer on the stage") beside decision 5's.
- Only the signed-out `/account` screen and the new stage stories render the stage (tech notes section 14). No existing token value, recipe output or screen changes.
- A light stage needs its own shares and its own entries; today's values and entries hold the dark stage only.
- A later Studio glass member with a share of its own follows decision 1; a later member with a filter that changes what shows through sets `saturate`; a later surface on a translucent member sets `under`.

## Alternatives considered

- **No scope on the stage share.** Not chosen: Professional, Friendly and `orivilo` restate `elevation.glass.*` today, so the share would be open to a profile, and its contrast entry would be judged on values that never render.
- **Scope the rim too.** Not chosen: it breaks ADR 0026's rim rule for no floor it protects.
- **The design's grounds `node.bg` and `card.panel-bg` for the members.** Not chosen: the glass reader test would report the fallbacks as borrowed.
- **A `saturate` per backdrop on the mix kind.** Not chosen: the filter saturates every backdrop behind the card, the dots included, so it belongs to the member.
- **A new closed list for text on a ground.** Not chosen: more grammar for one screen.
- **The design's layer names `elevation.glass.stage-layer-*-opacity` and `node.stage-layer` = `{color.white}`, or the layer unscoped.** Not chosen: the glass reader test would report the strip's rule, a component token naming a primitive fails `validate()`, and an unscoped layer is a set of values a profile could restate that render nowhere.
- **Leave the node's glass out of the layer's entry as the worse case, or nest a backdrop form in the grammar.** Not chosen: the first is not the worse case for both inks, and the second is recursion in the grammar for one entry.

## Confirmation

Confirmation: not confirmed yet; follow-up: the ORV-347 glass PR on ORV-351. `packages/design-system/src/profiles/profiles.test.ts` fails when `STUDIO_REMAP` does not hold its fourteen entries, and its cases "refuses the stage share in a profile" and the same case for `opacity.stage-layer-start` fail when a profile that restates the token validates or its set resolves another value than the base. `packages/design-system/src/tokens/tokens.test.ts` fails when `elevation.glass.stage-opacity` does not read 1 in light and 0.4 in dark, when the three layer tokens lose their values per mode or their Studio scope, or when a `rim.*` token carries a scope. `packages/design-system/src/tokens/contrast-pairs.test.ts` fails when an entry of rows 12 and 34 falls under its floor over its worst backdrop, with three tripwires: the node entry without `saturate` reads 6.84, not 6.65, for neutral `text.secondary`; the layer entry without `under` reads 4.01, not 4.23, for neutral `brand.signature`; and a darker `color.gray.400` makes the stage entries fail. `packages/design-system/src/recipes/recipes.test.ts` fails when a stage glass member or the inner layer's rule lacks its reduced-transparency block, its `@supports not` block or its own solid ground (rows 13 and 34). `pnpm contrast` prints which floor each entry holds; no accessibility standard is claimed.
