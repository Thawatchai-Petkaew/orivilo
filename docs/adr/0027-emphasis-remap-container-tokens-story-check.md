# ADR 0027: The emphasis plane remaps inside a profile, a container re-points what sits in it, and a story check holds the emphasis rule

- Status: proposed, on spec ORV-322 v2.15. It becomes accepted when the ORV-322 round 3 PR, built on slice card ORV-325 (`feature/ORV-325-ui-look-r3`), which adds the tokens, the recipe rules and the story check named below, is merged into `develop`; what confirms it has not run yet (see the Confirmation line).
- Date: 2026-12-03
- Decided by: the main session, under the owner's POC delegation (ADR 0012 decision 4), in its G2 on slice card ORV-325 (ORV-325 comment 10981). The owner said the main session's checks stand in for his review in round 3 (ORV-322 comment 10979). Tech notes section 63 named the three decisions and asked for this ADR; the main session chose the Studio scope over the identity scope (Alternatives). The `ds-architect` role wrote this ADR (task `ORV-325-adr-r3`) from `docs/specs/ORV-322/tech.md` sections 46, 50 and 63, which hold the tables and the rules this ADR does not restate.
- Builds on: ADR 0003 (our own visual layer over shadcn behaviour), ADR 0024 (the system's own UI relaxes the boundary floor), ADR 0025 (the Studio's primary action in ink), ADR 0026 decision 3 (the Studio scope with a remap, first given to the backdrop). None is superseded or amended.

## Context

Round 3 of ORV-322 adds a view's one emphasis plane (design R3-A.4), tiles whose ground depends on what holds them (design R3-A.0 and R3-B.7), and a rule that a view holds at most one emphasis card and one inverse card (`uil-emphasis-1`). The design gave the plane identity scope, so every profile would restate its two stops and its ink. Three choices here change how later work is built, not one value, so they are recorded rather than left inside the tech notes.

## Decision

### 1. The emphasis plane is Studio-scoped and remaps to the profile's signature and ink

`surface.emphasis-start`, `surface.emphasis-end` and `text.on-emphasis` carry the Studio scope. `STUDIO_REMAP` maps both stops to `brand.signature` and the ink to `brand.ink`, so inside any profile boundary (the shipped profiles and every runtime customer palette) the plane is the profile's one signature plane with its ink, held by the floored pair `brand.ink` on `brand.signature`. `Profile.validate` refuses a profile that overrides one of the three, and the Tailwind theme leaves the two stops and the ink out, as ADR 0026 decision 4 leaves out the backdrop.

What a person sees: in the Studio (the neutral set) the plane is the design's violet gradient with white text. In a customer palette preview, or a Professional or Friendly preview, an emphasis card is a flat plane in that profile's `brand.signature` with its text in `brand.ink`: Professional navy.700 with white in light and navy.400 with slate.900 in dark, Friendly coral.400 with cream.900, orivilo violet.600 with white and violet.400 with gray.900. It is not the design's navy and coral gradients.

### 2. A container re-points the component tokens of what sits inside it

A parent names the ground of a tile placed in it and the fill a control on that tile takes, through two recipe locals (the child ground rule); a nested panel or a tile re-points the rest fills of a closed list of controls to that fill (the scoped fill rule). Each rule is written once in `recipes.css`. Custom properties inherit, so the nearest container wins by the tree, not by selector weight. The fills are component tokens re-declared inside a recipe; no new token, no page value and no weight override is needed.

### 3. A project-level story check holds `uil-emphasis-1`

`.storybook/preview.tsx` runs one `afterEach` after every story render, components and examples alike, and fails when a view holds more than one emphasis card or more than one inverse card, or an emphasis card holds a control or a second ink. A Matrix cell counts as one view. It is the first design rule held by a check over every story rather than by a list of named stories.

## Consequences

- `src/profiles/model.ts`: `STUDIO_REMAP` grows from seven entries to ten. `src/tokens/model.ts`: the theme skips the three emphasis colours. `scripts/build-tokens.ts` does not change.
- `packages/intent-engine` does not change: `PALETTE_ROLES`, `PALETTE_PAIRS`, the curated signature cells and every colour node fingerprint stay as they are, and all 18 palettes keep validating.
- A later container that holds tiles joins the child ground rule's list; a later control whose rest fill is the sunken step joins the scoped fill's list. Each list is closed and its test names the stranger.
- A later story that shows two planes fails in CI without a new test; each story pays the cost of one DOM read after its play.

## Alternatives considered

- **Identity scope, as the design wrote it.** Every profile would restate the three tokens, and the plane would keep the design's gradients under Professional and Friendly. Not taken: `Profile.validate` requires every profile, the 18 runtime palettes included, to override an identity token, so every customer palette would be refused until the colour node carries three new roles (`PALETTE_ROLES` 35 to 38, curated values, two more `PALETTE_PAIRS`, new fingerprints) and orivilo carries three more overrides. That is a change to the intent engine's palette contract for one Studio surface; the remap reaches the same aim, a plane in the profile's own brand, through a contract that exists.
- **Component tokens per container and control** (`input.bg-on-panel`, `checkbox.bg-on-tile` and so on). Not taken: about one token per control per container, and each new container would multiply them.
- **A list of named example stories for the emphasis rule.** Not taken: a new story would escape it (tech notes section 65 point 21).

## Confirmation

Confirmation: not confirmed yet; follow-up: the ORV-322 round 3 PR on ORV-325. `packages/design-system/src/profiles/profiles.test.ts` fails when a profile overrides an emphasis token or when `STUDIO_REMAP` does not hold its ten entries. `packages/design-system/src/tokens/tokens.test.ts` fails when the theme block holds an emphasis colour or the list of Studio-scoped tokens lacks the three. `packages/design-system/src/recipes/recipes.test.ts` fails, with its tripwires, when a rule sets `--_tile-g` outside the child ground rule or re-points a fill outside the scoped fill rule. The project `afterEach` turns a story red when a view holds two emphasis cards; the builder runs that mutation once and records it seen red.
