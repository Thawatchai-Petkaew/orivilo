# ADR 0024: The system's own UI relaxes the non-text floor for resting and hovered boundaries

- Status: proposed, on spec ORV-322 v1. It becomes accepted when the ORV-322 round 1 PR, which adds the boundary lists named below, is merged into `develop`; what confirms it has not run yet (see the Confirmation line). Decision 1, its third point only, is amended by ADR 0026.
- Date: 2026-12-02
- Decided by: the owner. His words on ORV-322 (the card's description, 2026-12-02) say the contrast rule may be traded for the look of the system's own UI. The reading that only the non-text rule for boundaries is relaxed, and text keeps its floor, is the main session's default in ORV-322 comment 10928; the owner approved the direction and the plan in comment 10929 and chose three rounds in comment 10930. The `ds-architect` role wrote this ADR (task `ORV-322-tech-r1`) beside `docs/specs/ORV-322/tech.md`.
- Builds on: ADR 0003 (our own visual layer over shadcn behaviour), ADR 0015 (standards and required controls), ADR 0021 (the colour node sets `focus.ring` for a customer). None is superseded.
- Amends: ADR 0015 decision 1, the WCAG row, and only the words "success criteria 1.4.3 and 1.4.11 for those pairs" in its "Check that runs today" cell. Read with this ADR, `pnpm contrast` checks 1.4.3 for every text pair and 1.4.11 for the kept non-text pairs only (decision 2 below). ADR 0015 is decided and is not rewritten; its Status line should point here.

## Context

Until now every colour pair a recipe puts together was held to a floor: 4.5 for text, 3.0 for a non-text pair, under the neutral set, Professional, Friendly and the ORIVILO brand profile in both modes. The floor lives in three places: `packages/design-system/src/tokens/contrast-pairs.ts` (the semantic pairs, `pnpm contrast`), `packages/design-system/src/recipes/pairs.ts` (the recipe pairs, `recipes.test.ts`), and the words of DESIGN.md §11 (the design gate) and `.claude/rules/design-system.md` (Tokens and layers, "text ≥ 4.5, UI ≥ 3.0").

The 3.0 floor on a resting control boundary is what forced the mid grey outline (`border.control`, gray.500 #85838F, 3.6 on white): no lighter neutral line reaches 3.0 on a white card, so a lighter edge or no edge was not allowed. The owner asked for the opposite look: border colours that are not dark, or no border at all, with surfaces that separate by tone (ORV-322, his words O3 and O8 in the spec's list). Both cannot hold at once, so one gives way, and the owner chose which.

## Decision

### 1. What is relaxed

- The resting and hovered boundary of a control or a container has no contrast floor in the four token sets the Studio ships: `neutral`, `professional`, `friendly` and `orivilo` (`CONTRAST_SETS`). The pair is still computed and printed, with its ratio and no pass or fail.
- The relaxed pairs are two closed lists, and nothing else:
  - semantic: `border.control` and `border.control-hover`, each on `surface.canvas` and on `surface.card` (`BOUNDARY_RULES` in `contrast-pairs.ts`; their `$extensions.orivilo.contrast` floor in `semantic.json` becomes `null`);
  - recipe: the 26 slots of `BOUNDARY_RECIPE_PAIRS` in `pairs.ts`, each a resting or hovered edge, a control's fill against its ground, or an off switch's track and thumb. `docs/specs/ORV-322/tech.md` section 13 names them.
- A pair a later round adds for a resting or hovered boundary (a rim, a tonal fill, a ladder step) enters the same lists by name, in the PR that adds it.

### 2. What stays, at the floor it has today

- Every text pair, at 4.5 (WCAG 2.2 success criterion 1.4.3).
- The keyboard focus line and its halo: `focus.ring` on every ground it is listed on, with its own shape, a 1 px line with a 3 px halo touching it, so it never reads as selection (DESIGN.md §7 and §8; ORV-192 comment 10403).
- The error edge: `border.error` and every component token that reads it (`input.border-error`, `checkbox.border-error`, `radio.border-error`, `switch.edge-error`, `file-upload.zone-border-invalid`, `node.border-error`), at 3.0.
- The selection edge: `selection.fg`, `canvas.selection` and `border.strong` where they mark a selected chip, row, option, day, node, edge or group, at 3.0.
- The other non-text pairs that carry meaning rather than bound a resting shape: filled actions against their ground, the checkbox glyph, the radio dot, an on switch, progress fills, badge dots, featured-icon glyphs, ports, edges, status words and the AI gradient. In the semantic layer these are the 19 names the spec's worked example W3 lists, each with a floor of 3 in `semantic.json`.

### 3. Where it applies, and where it does not

- It applies to the system's own UI: the Studio shell, Storybook, the docs pages, and the four hand-made sets above, which share one recipe set.
- It does not apply to a runtime profile the colour node builds for a customer's brand. `border.control` and `border.control-hover` are palette roles there, the palette gate (`PALETTE_PAIRS` in `packages/intent-engine/src/color-palette.ts`, its checks E7 and E8) keeps them at 3.0 and does not change, and `color-node-contrast.test.ts` keeps the boundary floor for every palette profile. A customer preview drawn from such a palette therefore keeps a control outline at 3.0, because the components read the outline through `border.control`.
- A preview drawn under Professional or Friendly takes the relaxed look, as the spec's open question Q6 chooses by default.

### 4. No claim

No UI text, story, docs page, report, gate packet or PR says that the UI meets WCAG 2.2 success criterion 1.4.11. ADR 0015 decision 13 already forbids a conformance claim; this ADR narrows what `pnpm contrast` proves, and its output says so in the line that prints the boundary pairs.

### 5. The lists are guarded

A test fails when a boundary list holds anything other than its closed list, or when a pair in it has a foreground whose reference chain passes through `focus.*`, `border.error`, `selection.*`, `feedback.*`, `action.*`, `brand.*`, `status.*`, `port.*`, `edge.*` or `canvas.selection`. Moving a pair back under its floor is one deletion from a list.

## Consequences

- The neutral outline of inputs, secondary buttons and the other controls can go, and a control is found by its fill tone (`tech.md` section 5). A hairline lighter than 3.0 (`border.control-hover`, neutral.300 #C6C6C6 on white is 1.7) may stand where a small control needs one.
- DESIGN.md §2 (the shell passes contrast on real pairs), §3.1 (the pair column of `border.control` and `border.control-hover`), §11 (the gate line on contrast) and §12 (the contrast check row), and `.claude/rules/design-system.md` (the line on contrast checks), change in the round 1 PR to "text pairs and the kept non-text pairs", pointing here.
- `pnpm contrast` prints three groups: the floored semantic and recipe pairs, then the boundary pairs with their ratios and the words "no floor, ADR 0024". The Foundations › Semantic page shows a boundary pair's ratio with no pass or fail.
- A person using the Studio with low vision may find a resting control less easily than before. The fill tone, the label, the placeholder at 4.5 and the focus line are what remain to find it by.

## Alternatives considered

- **Relax text contrast too.** The owner's words allow it. Not chosen: secondary text and placeholders would lose their reading floor, and the look the owner chose does not need it (the spec's open question Q3).
- **Keep the 3.0 floor and lighten nothing.** gray.500 is the lightest neutral of the ramp at 3.0 on white, which is the dark outline the owner rejected. Not chosen.
- **Relax only the neutral set and keep Professional and Friendly at 3.0.** Possible with the same lists, by restating `border.control` and `border.control-hover` in those two files. Not chosen as the default, since the spec's Q6 default keeps one look across the hand-made sets; it stays one edit away if the owner asks.
- **A waiver per component.** Not traceable, and a new component would start outside any rule. Not chosen.
- **Rewrite ADR 0015's WCAG row.** Decided ADRs are amended by a new one, never rewritten (AGENTS.md, `docs/adr/`). Not chosen.

## Confirmation

Confirmation: not confirmed yet; follow-up: the ORV-322 round 1 PR. `packages/design-system/src/tokens/contrast-pairs.test.ts` fails when `BOUNDARY_RULES` is not exactly `border.control` and `border.control-hover` on `surface.canvas` and `surface.card`, when one of the 19 kept names loses its floor of 3 in `semantic.json` or falls under it, or when a text pair falls under 4.5. `packages/design-system/src/recipes/recipes.test.ts` fails when `BOUNDARY_RECIPE_PAIRS` is not its closed list of 26 slots, when a pair in it has a foreground in a kept family (decision 5), or when a floored recipe pair falls under its floor. `packages/design-system/src/tokens/color-node-contrast.test.ts` fails when a palette profile's `border.control` or `border.control-hover` falls under 3.0, or when `PALETTE_PAIRS` stops equalling the contract's floored pairs plus the boundary pairs at 3.0.
