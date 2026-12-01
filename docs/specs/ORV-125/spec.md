---
issue: ORV-125 (https://tpetkaew.atlassian.net/browse/ORV-125), slice B of ORV-20 (https://tpetkaew.atlassian.net/browse/ORV-20)
lane: L (as ORV-20)
version: 4
---

# ORV-125: color palette per role, with its trace, its checks and the contrast proof (ORV-20 slice B)

## Why

ORV-20 slice A is merged: `decideColor` and `COLOR_RULES` turn a lineup and a personality vector into three color decisions (`signature`, `neutral`, `canvas`) with `status`, `open`, `questions` and a `fingerprint` (`packages/intent-engine/src/color-rules.ts`). A decision is not yet a color. This slice turns the decisions into a hex value per role and mode from curated swatch sets, carries the trace down to each role, and adds the node's own checks.

On 2026-12-01 the owner decided that the color node's indicators become code, and that the code is the gate before a result is shown (ORV-125 comment 10878). So `buildColorPalette` returns seven checks beside `roles` (`palette-checks-1`), and a palette with a failed check is not resolved, names each failed check and carries no values to show (`palette-status-1`).

What is real and what is not, so nobody mistakes one for the other:

- **Real:** the checks, the contrast arithmetic, the trace and the proof over every palette. Deterministic TypeScript with tests.
- **Rule-based, not AI:** no model is called. The output says `method: "rule-based"`.
- **Curated, not generated:** every hex comes from `COLOR_SWATCHES`, a curated table (ADR 0007, "Not chosen: generating token values").
- **Stand-in and hypothesis-grade:** the ORIVILO lineup is ORV-20's stand-in fixture, and the thresholds are hypotheses ([ORV-20 Why](../ORV-20/spec.md#why)). So are the three signature candidates and their order (ORV-318 `reserved-lean-1`, the owner's choice in ORV-318 comment 10895).
- **Three curated signature sets, not any colour:** the node picks `lime`, `cyan` or `magenta`; it cannot give a brand a colour outside them. ORIVILO's own violet is the owner's colour (D1, decided in ORV-125 comment 10889), shown by ORV-314 beside the node's lime, which stays visible in `orivilo-table-1`.
- **No known limit on the separation from feedback since v4:** teal left the candidates, so `teal-success-limit-1` is retired.

## Story

As the Intent Engine's color node, given the color decisions from slice A, I want to return a role palette for light and dark mode in which each value carries the decisions, rule ids and knowledge ids behind it, and seven checks that gate the result, so that a person can see why every color was chosen, an open decision leaves its roles open, and a palette that fails a check is never shown as a result.

## Decisions this version rests on

- ORV-20 spec v1.5 with its decisions 1 to 10 ([ORV-20 Decisions](../ORV-20/spec.md#decisions)); [ADR 0017](../../adr/0017-node-scoped-color-decisions.md); ADR 0007 (status words, fingerprint, curated values); ADR 0012 (gates). G1 on ORV-20 covers this slice; the main session follows the ovl skill's POC mode.
- Owner, ORV-125 comment 10878: the seven checks and the gate (`palette-checks-1`, `palette-status-1`).
- Owner, ORV-125 comment 10878: D1 was left open for the owner (open question 1); D9 (then four signature candidates) and D11 (HSL bands) stayed on their defaults. D1 and D9 are decided since in comment 10889 (below); D11 stays on its default.
- ORV-125 comment 10879, under the owner's POC delegation (ADR 0012 decision 4): way A of [tech.md](./tech.md) section 4. Row 23 judged each set's signature against the families check E5 names, and the spec recorded the teal limit (`teal-success-limit-1`). Superseded by way C in v4 (below); kept as the record of v3.
- Owner, ORV-125 comment 10889 (2026-12-01), two decisions. **D1:** ORIVILO's signature colour is violet, as the brand spec file and the brand book have it; neither changes, and the rules' lime for ORIVILO's inputs is not replaced. Violet is an owner-chosen colour, held by ORV-314 slice 3 (`own-colour-1`), not a candidate. **Way C:** teal leaves the signature candidates, so D9 becomes three candidates (`lime`, `cyan`, `magenta`). Built in [ORV-318](../ORV-318/spec.md) under [ADR 0022](../../adr/0022-teal-leaves-signature-candidates.md), on the rule order the owner chose in ORV-318 comment 10895 (option A, a hypothesis). Row 23 now judges each signature and action against the families E5 names and against each feedback foreground's family in light and dark, and `teal-success-limit-1` is retired.
- [tech.md](./tech.md) for this issue: section 2 holds every curated swatch value, section 3 the check run over all 18 palettes, section 4 the teal finding and its close by way C. Where this spec says a value is curated, the value is the one tech.md section 2 gives.
- Owner, ORV-192 comment 10403, and ORV-192 row 9: focus takes the profile's brand hue through `focus.ring`, which is identity-scoped and takes the primitive of `action.primary` in every set (`semantic.json`, `focus.ring` description). This is why the node now sets `focus.ring` (`swatch-sets-1`).
- Owner, ORV-118 comment 10336: the brand spec's signature is violet; lime is the intent action only (`docs/context/brand/orivilo-brand-spec-v1.1.md` §5 and §10).

## Acceptance criteria

Rows 17 to 24 keep their numbers. Rows 17, 20, 22 and 24 keep their v1 wording; rows 18, 19 and 21 are reworded in v2, row 23 in v3, and rows 21, 23, 29 and 31 in v4, with the reasons in the changelog. Rows 29 to 32 are new; ORV-20 uses 1 to 28. "Rows 11 and 12" in row 20 are ORV-20's; "slice B" is this issue. Engine tests are in `packages/intent-engine/src/color-palette.test.ts`, design-system tests in `packages/design-system/src/tokens/color-node-contrast.test.ts`; each named test keeps its name so the G3 packet can point at it.

<!-- prettier-ignore -->
| # | Given | When | Result | Data effect | Test |
| --- | --- | --- | --- | --- | --- |
| 17  | ORIVILO's vector and the stand-in lineup | `buildColorPalette(input)` | Light values equal the "Node output" column of the ORIVILO table below for every row marked "same"; each row marked "differs" or "not in v1.1" equals the value the table gives | None | `color-palette.test.ts` › "ORIVILO light reproduces brand spec v1.1" |
| 18  | The same | `buildColorPalette` | Dark values equal the brand spec's dark set for every role it gives except the signature: `surface.canvas` `#16151D`, `surface.card` `#1E1D26`, `text.primary` `#F2F1EC`, `text.secondary` `#A9A7B3`, `action.primary` `#B07FEE`, `text.on-action` `#16151D`. Dark `brand.signature` is `#D9F66F`, the lime set's value, where the brand spec gives `#B07FEE` (differs, D1). Other dark roles come from the curated set and are listed as "not in v1.1" | None | `color-palette.test.ts` › "ORIVILO dark reproduces brand spec v1.1" |
| 19  | Any resolved palette | Reading `roles` and `contractRoles` | The keys of `roles` equal exactly the 35 paths of `palette-roles-1`. Each role has `light`, `dark`, the decision keys it came from, a non-empty `rules` list and a non-empty `because` list whose ids are all in the corpus, as `swatch-sets-1` builds them. `contractRoles` names `feedback` and the five danger paths of `palette-roles-1`, each with `because: ["color.semantics-separate"]` | None | `color-palette.test.ts` › "every value is traceable" |
| 20  | A palette with an open signature (rows 11 and 12) | `buildColorPalette` | Roles that depend on the signature set are absent from `roles` and listed in `open`; neutral and canvas roles are present; no hex is filled in for an open role | None | `color-palette.test.ts` › "an open decision leaves its roles open" |
| 21  | Every combination of the color decision values (3 signatures × 3 neutrals × 2 canvases = 18 palettes) | Each palette becomes a runtime `Profile` over the base tokens; then `checkContrast` and `unexplainedColours` | Every profile validates with no errors; every pair the E0-5 contract derives passes its floor (text 4.5, UI 3.0) in light and dark, including the pairs whose other side the contract keeps (the feedback, danger, port, edge and status foregrounds, and `surface.board`) against the palette's roles; `unexplainedColours` is empty. A failing pair fails the test by profile, mode, pair and ratio | None | `packages/design-system/src/tokens/color-node-contrast.test.ts` › "every palette the color node can produce passes the contrast contract" |
| 22  | The test in row 21 with ORIVILO's light `text.secondary` changed to `#9A99A3` | `pnpm test` | The test fails and names `text.secondary` on `surface.canvas` with its ratio (mutation proof, recorded in the PR, then reverted) | None | Mutation proof in the slice B PR |
| 23  | Every curated signature set (`lime`, `cyan`, `magenta`), the families check E5 names (`palette-checks-1`), and the contract's four feedback foregrounds (`feedback.success.fg`, `feedback.warning.fg`, `feedback.danger.fg`, `feedback.info.fg`), light and dark | `classifyHex` on each, mode by mode | `brand.signature` and `action.primary` of each set fall in different families from each other; `brand.signature` of each set, in light and in dark, is in none of the families E5 names and in no feedback foreground's family of the same mode; `action.primary` of each set is in no feedback foreground's family of the same mode; the selection foreground is never the signature hex. No set is exempt | None | `color-node-contrast.test.ts` › "brand stays apart from feedback" |
| 24  | The repo after slice B | `pnpm lint && pnpm typecheck && pnpm test && pnpm contrast && pnpm build`, and CI | All pass; `pnpm contrast` output is unchanged from `develop` (the node adds no token and changes no profile) | None | Quality gate output in the G3 packet |
| 29  | ORIVILO's vector and the stand-in lineup; then 18 inputs, one per decision combination (signature `lime`, `cyan`, `magenta` × neutral `cool`, `near`, `warm` × canvas `soft`, `bright`), each reached through a fixture vector and lineup (a crowded family moves the signature to its fallback, ORV-20 rows 9 and 10) | `buildColorPalette` | `checks` holds seven entries in the order E1, E2, E3, E4, E5, E7, E8, each with `result: "pass"` and no failures; `failedChecks` is `[]`; `status` is `resolved`. E7's `judged` is 58 and E8's is 30. For ORIVILO, E1 counts 0 lineup entries in `lime`. Two builds of the same input are deep-equal, `fingerprint` included | None | `color-palette.test.ts` › "every check passes on every palette the node can produce" |
| 30  | Four inputs, each ORIVILO's input with one change: (E1) `rules` is `COLOR_RULES` plus a fixture rule `color.signature.fixture-lime`, topic `color`, priority 90, when `{ axis: "expressive", atLeast: 55 }`, then signature `lime`, because `["color.audit-the-category"]`, and the lineup adds `stand-in-h` `#C6F432` and `stand-in-i` `#B5E61D`; (E5) `swatches` with the lime set's light `brand.signature` `#FF8A8A`; (E7) `swatches` with the near set's light `text.secondary` `#9A99A3`; (E8) `swatches` with the near set's light `border.control` `#E3E2DC` | `buildColorPalette` | Each result has `status: "invalid"`, `failedChecks` exactly `["E1"]`, `["E5"]`, `["E7"]`, `["E8"]` in turn, and `roles` equal to `{}`; every other check passes. The failures name: E1, family `lime` with 2 entries; E5, mode `light`, `#FF8A8A`, family `red`; E7, `text.secondary` on each of `surface.canvas`, `surface.card`, `surface.raised`, `surface.sunken`, `surface.hover`, `surface.selected` in light, each with both hexes, its ratio and floor 4.5; E8, `border.control` on `surface.canvas` and `surface.card` in light, each with both hexes, its ratio and floor 3 | None | `color-palette.test.ts` › "a failed check is named and hides the palette" |
| 31  | Three mutants of the palette code, one at a time: (E2) the output depends on the order of `lineup` or `rules`; (E3) one role loses its `because`; (E4) the roles of an open signature are filled from the lime set | `pnpm --filter @orivilo/intent-engine exec vitest run src/color-palette.test.ts` | The E2 and E4 mutants each turn the run red, and the red run shows the mutated check's id in `failedChecks` (rows 29 and 20 catch them); each is restored and the run is green again. Since ORV-314 slice 1 no input reaches E3's failure path (supplied rules are parsed and every rule needs a reason, ORV-314 "As built in slice 1"), so E3's mutant is killed by ORV-314 row 36: `color-palette.test.ts` › "E3 fails on a decision with no reason" goes red when E3 records no failure | None | Mutation proof in the slice B PR for E2 and E4, one line per check, re-run on the ORV-318 head; ORV-314 row 36's test for E3 |
| 32  | The engine's `PALETTE_ROLES` and `PALETTE_PAIRS`; the design system's `semantic.json`, `LOCKED_GROUPS` and `semanticPairs` of the base set | Comparing them | `PALETTE_ROLES` equals the semantic color paths outside `LOCKED_GROUPS` and outside studio scope, less the nine kept paths of `palette-roles-1`: 35 paths. `PALETTE_PAIRS` equals the pairs of `semanticPairs` whose two sides are both in `PALETTE_ROLES`, compared as fg, bg and floor: 29 at 4.5 and 15 at 3 | None | `color-node-contrast.test.ts` › "the node's roles and pairs match the contract" |

No row shows UI text, so no row names Thai or English copy.

## Rows that render nothing

- Rows: 17-24, 29-32

## Rules and bounds

The input bounds, the audit, the rules, the status words and purity are ORV-20's ([Rules and bounds](../ORV-20/spec.md#rules-and-bounds)). The palette code is pure TypeScript in `packages/intent-engine` and imports nothing from `packages/design-system`; the contract tests live in the design system, which already depends on the engine for tests (ADR 0007 decision 1).

### Input and output (`palette-output-1`)

- `buildColorPalette(input)` takes `decideColor`'s input plus an optional `swatches`, which defaults to `COLOR_SWATCHES` the way `rules` defaults to `COLOR_RULES`. It throws the same `ZodError` as `decideColor` on bad `facts` or `lineup`, and throws on a swatch value that breaks `swatch-sets-1`. `swatches` exists for tests; no caller in this card passes one.
- It returns every field of `decideColor`'s result, with `status` replaced by `palette-status-1`, plus `roles` (keyed by role path), `contractRoles`, `checks` (`palette-checks-1`) and `failedChecks`.
- `fingerprint` is `fingerprintOf` over the whole result except itself, checks included (ADR 0007 decision 5).

### Palette roles (`palette-roles-1`)

- The roles are the 35 paths of the two sets in `swatch-sets-1`. They are the semantic color paths a profile may override on `develop` today (outside `LOCKED_GROUPS`: `feedback`, `canvas`, `port`, `edge`, `status`; outside studio scope: `action.intent`, `action.intent-hover`, `action.intent-press`, `text.on-intent`), less nine paths the node leaves at the contract value:
  - five danger paths, whose meaning is feedback's: `action.destructive`, `action.destructive-hover`, `action.destructive-press`, `text.on-destructive`, `border.error`;
  - four paths that are not brand expression: `surface.scrim` (the overlay ground), `surface.board` (Studio chrome), `ai.gradient-start` and `ai.gradient-end` (the engine-at-work gradient).
- All ten identity-scoped tokens are roles, so every palette makes a valid runtime profile (row 21): `surface.selected`, `text.link`, `text.link-hover`, `text.brand`, `selection.bg`, `selection.fg`, `focus.ring`, `brand.signature`, `brand.ink`, `brand.dot-small`.
- Against spec v1: no v1 role is gone or renamed. `focus.ring` was a locked group in v1 and is now an identity-scoped role. `brand.dot-small` and `text.on-inverse-secondary` are contract roles v1 did not list. `text.body-soft` was never a contract token and still is not.
- `contractRoles` names `feedback` and the five danger paths, each with `because: ["color.semantics-separate"]`. The four other kept paths are not named.

### Curated swatch sets (`swatch-sets-1`)

`COLOR_SWATCHES` holds one set per decision value. Each role has a light and a dark value.

<!-- prettier-ignore -->
| Set | One per | Roles |
| --- | --- | --- |
| Signature set | `lime`, `cyan`, `magenta` | `brand.signature`, `brand.ink`, `brand.dot-small`, `text.brand`, `text.link`, `text.link-hover`, `action.primary`, `action.primary-hover`, `action.primary-press`, `action.primary-disabled`, `text.on-action`, `selection.bg`, `selection.fg`, `surface.selected`, `focus.ring` (15) |
| Neutral set | `cool`, `near`, `warm` | `surface.canvas`, `surface.card`, `surface.raised`, `surface.sunken`, `surface.hover`, `surface.disabled`, `surface.inverse`, `text.primary`, `text.secondary`, `text.tertiary`, `text.placeholder`, `text.disabled`, `text.on-inverse`, `text.on-inverse-secondary`, `border.control`, `border.control-hover`, `border.subtle`, `border.strong`, `border.card`, `border.disabled` (20) |

- `focus.ring` takes the set's `action.primary` value in each mode. `selection.bg` takes the set's `surface.selected` value in each mode.
- `canvas` decides light `surface.canvas`: `soft` takes the neutral set's value, `bright` takes `#FFFFFF`. Dark `surface.canvas` is the neutral set's value under either.
- Trace: a role's `decisions` are `["signature"]` for a signature-set role, `["neutral"]` for a neutral-set role, and `["canvas", "neutral"]` for `surface.canvas`. Its `rules` and `because` are the sorted unions of those decisions' `rules` and `because`. The `action.*` roles and `focus.ring` add `color.action-is-functional` to `because`.
- Values: the `lime` set, the `near` set and `soft` canvas carry the brand spec v1.1 values wherever `orivilo-table-1` marks a row "same". Every other value is the curated value in [tech.md](./tech.md) section 2 and must pass E5, E7, E8 and row 21. Every value is `#RRGGBB` in upper case, except light `border.card`, which is `transparent` as in the contract.
- Margin: every pair of `palette-pairs-1` in every set clears its floor by 0.01 or more under the engine's `contrastRatio`, so the engine's rounded ratio and the design system's check cannot disagree at a floor.

### Palette pairs (`palette-pairs-1`)

- The pairs E7 and E8 judge are the pairs of the E0-5 contract (`semanticPairs` in `packages/design-system/src/tokens/contrast-pairs.ts`: `PAIR_RULES` plus every `contrast` a token declares in `semantic.json`, one pair per fg and bg at the higher floor) whose fg and bg are both in `palette-roles-1`. The engine holds them as `PALETTE_PAIRS` (fg, bg, floor), because it cannot import the design system; row 32 keeps the copy equal to the contract. On `develop` today that is 29 pairs at 4.5 and 15 at 3.
- A pair with one side the contract keeps (for example `feedback.danger.fg` on `surface.canvas`) is not in `PALETTE_PAIRS`. Row 21 proves those pairs for all 18 palettes, which are every palette the node can produce.

### Signature family (`signature-family-1`)

The signature family is `classifyHex` of the light `brand.signature` value in `roles`. With no `brand.signature` role (signature open) there is none.

### The checks (`palette-checks-1`)

Each entry of `checks` is `{ id, result, judged, failures }`: `result` is `pass`, `fail` or `not-run`; `judged` is a count, defined per check under the table; `failures` lists what failed. Ratios come from the engine's `contrastRatio` (`packages/intent-engine/src/measures/page.ts`), which takes six hex digits without the `#` and rounds to thousandths. The ids follow ORV-125 comment 10878, which has no E6.

<!-- prettier-ignore -->
| Id | Passes when | Not run when | A failure names |
| --- | --- | --- | --- |
| E1 | Fewer than 2 entries of `audit.entries` are in the signature family (`signature-family-1`) | There is no signature family | The family and its entry count |
| E2 | A second build from the same input, with `lineup` and `rules` each in reverse order, gives the same `fingerprintOf` over its `decideColor` result, `roles` and `contractRoles` | Never | Both fingerprints |
| E3 | Every entry of `evaluation.decisions` and every role has at least one id in `rules` and at least one id in `because` | Never | The decision key or role path |
| E4 | Every key in `open` is absent from `evaluation.decisions`, and no role lists it in `decisions` | Never | The key, and the role path when a role carries it |
| E5 | `classifyHex` of `brand.signature` in light and in dark is none of `red`, `orange`, `yellow`, `green`, `blue` | There is no `brand.signature` | The mode, the hex and the family |
| E7 | Every pair of `palette-pairs-1` at floor 4.5 whose fg and bg are both in `roles` has a ratio of 4.5 or more, in light and in dark | No such pair has both its roles | Each failing pair: fg, bg, mode, both hexes, ratio, floor |
| E8 | The same as E7 for the pairs at floor 3, with 3 or more | No such pair has both its roles | The same as E7 |

What `judged` counts, check by check:

- E1: the entries of `audit.entries` in the signature family, the count its "Passes when" compares with 2, not every lineup entry; 0 when it is not run.
- E2: one, the second build.
- E3: the entries of `evaluation.decisions` plus the roles present in `roles`.
- E4: the keys in `open`.
- E5: the two modes; 0 when it is not run.

E7 and E8 count `judged` as pairs times modes. E3 and E4 judge nothing on an `invalid` rule set and pass; the status is `invalid` by `palette-status-1` anyway.

### Retired limit: the teal signature and success (`teal-success-limit-1`)

Retired in v4 by ORV-318 (way C, owner, ORV-125 comment 10889; ADR 0022): teal is no longer a signature candidate, so no set shares a feedback foreground's family and row 23 judges every set by family in both modes. History, v3 to v4: the teal set's light `brand.signature` `#0B7570` (hue 177.17) and the contract's light `feedback.success.fg` `#0B6E4F` (hue 161.21) shared the `teal` band, 15.96 degrees apart (13.99 in dark), and row 23 did not measure that pair (way A, comment 10879).

### Status and the gate (`palette-status-1`)

- `status` is `invalid` when `decideColor`'s status is `invalid` or any check has `result: "fail"`. Otherwise it is `decideColor`'s status: `conflicted`, `needs-input` or `resolved`. No new status word (open question 3).
- `failedChecks` lists the ids of the failed checks in check order, `[]` when none failed.
- A palette with a failed check has `roles: {}`, so it carries no value a caller could show as a result. Its `failures` carry the evidence (hexes, ratios, families) instead.
- `resolved` means all three decisions are made and all seven checks pass: with every decision made, every role is present, so no check is `not-run`.

### ORIVILO worked example (`orivilo-table-1`, rows 17 and 18)

Light values. D1 is decided (owner, ORV-125 comment 10889): ORIVILO's signature is violet, an owner-chosen colour, and neither the brand spec nor the brand book changes. The rules still give `lime` for ORIVILO's inputs, and this table keeps showing that result: each difference stays recorded here as "differs".

<!-- prettier-ignore -->
| Role | Brand spec v1.1 | Node output | Note |
| --- | --- | --- | --- |
| `brand.signature` | `#7A22C7` | `#D9F66F` | differs (D1): the rules pick `lime` (ORV-20 row 8); the brand spec and the brand book show violet (owner, ORV-118 comment 10336) |
| `brand.ink` | white (on the violet signature) | `#16151D` | differs (D1): ink on lime |
| `brand.dot-small` | `#7A22C7` (the mark's dot on paper) | curated, in tech.md section 2 | differs (D1): lime `#D9F66F` is under 3.0 on `surface.canvas`, so the small dot cannot take the signature hex |
| `action.primary`, hover, press | `#7A22C7`, `#6B22B0`, `#3F1366` | same three | same; violet is crowded, and the node keeps it on purpose: the action is functional (`color.action-is-functional`), only the signature has to sit in the gap |
| `text.on-action` | white | `#FFFFFF` | same |
| `focus.ring` | `#16151D` | `#7A22C7` | differs: the contract gives focus the action color (owner, ORV-192 comment 10403; ORV-192 row 9), after the brand spec's ink ring was written |
| `selection.fg` | `#6B22B0` | `#6B22B0` | same |
| `surface.selected`, `selection.bg` | `#F4EEFD` (surface.selected) | `#F4EEFD` for both | same; the contract has a separate `selection.bg`, which takes the same value |
| `surface.canvas`, `surface.card` | `#F4F4F0`, `#FFFFFF` | same | same |
| `surface.inverse` | `#16151D` | `#16151D` | same |
| `text.primary`, `text.secondary` | `#16151D`, `#5B5A66` | same | same |
| `border.control`, `border.subtle` | `#85838F`, `#E3E2DC` | same | same |
| `text.body-soft` | `#3A394A` | none | differs: not a semantic token in the contract; the node sets only contract roles |
| `feedback.*` | `#0B6E4F`, `#B54708`, `#B42318`, `#1D6FD6` | none (contract values) | differs: feedback is a locked group. The spec's info `#1D6FD6` is 4.4 on canvas, which the E0-5 contract fails (it has no large-text allowance) |
| Other roles of `swatch-sets-1` (raised, sunken, hover, disabled surface; tertiary, placeholder, disabled, on-inverse, on-inverse-secondary, link, link-hover, brand text; control-hover, strong, card, disabled border; primary-disabled) | not given | curated, in tech.md section 2 | not in v1.1; each passes E7, E8 and row 21. If a brand spec value fails a contract pair the spec never checked (for example secondary text on a hover tint), the curated set uses the nearest passing value and this table gets a "differs" row with both ratios in a version bump |
| Dark roles not named in row 18 | not given | curated, in tech.md section 2 | not in v1.1 |

Why ORIVILO's warm 70 lands on the brand spec's neutrals (the `near` band) is in [ORV-20's rules and bounds](../ORV-20/spec.md#rules-and-bounds), after "Purity".

## Worked examples

Each line copies its input from the named source. The main session ran all five on 2026-12-01 on the PR head `27cd689`, before the merge as `d5c4743`, and each printed what is stated below; the run is recorded in the G2 and G3 comments of ORV-125. In v4 the first line changed (it printed `24` from `4*3*2`) and has not been run: this task had no shell. None of the lines reads the code; each copies its input or is arithmetic, so each prints what is stated whether or not the ORV-318 build has landed. The last line is the history of the retired `teal-success-limit-1`; its output does not change.

- Row 21 and row 29, the number of palettes (`COLOR_DECISIONS` in ORV-20 v1.5: 3 signature, 3 neutral and 2 canvas values): `node -e 'console.log(3*3*2)'` prints `18`.
- Row 32 and row 29, the role and pair counts (`palette-roles-1`; `PAIR_RULES` and the declared `contrast` of `semantic.json` with an fg in the roles, copied from `contrast-pairs.ts` and `semantic.json` on `develop`): `node -e 'const R=new Set(["surface.canvas","surface.card","surface.raised","surface.sunken","surface.hover","surface.selected","surface.disabled","surface.inverse","text.primary","text.secondary","text.tertiary","text.placeholder","text.disabled","text.on-action","text.on-inverse","text.on-inverse-secondary","text.link","text.link-hover","text.brand","border.control","border.control-hover","border.subtle","border.strong","border.card","border.disabled","action.primary","action.primary-hover","action.primary-press","action.primary-disabled","selection.bg","selection.fg","brand.signature","brand.ink","brand.dot-small","focus.ring"]);const TS=["surface.canvas","surface.card","surface.raised","surface.sunken","surface.hover","surface.selected","surface.board"],CC=["surface.canvas","surface.card"];const rules=[[["text.primary","text.secondary"],TS,4.5],[["text.tertiary","text.placeholder"],CC,4.5],[["text.link","text.link-hover","text.brand"],CC,4.5],[["text.on-action"],["action.primary","action.primary-hover","action.primary-press"],4.5],[["text.on-inverse"],["surface.inverse"],4.5],[["selection.fg"],["selection.bg"],4.5],[["brand.ink"],["brand.signature"],4.5],[["brand.dot-small"],["surface.canvas"],3],[["action.primary","action.destructive"],CC,3],[["border.control","border.control-hover","border.strong","border.error"],CC,3],[["focus.ring"],["surface.canvas","surface.card","surface.raised","surface.sunken","surface.hover","selection.bg"],3]];const declared=[["text.primary","surface.canvas",4.5],["text.secondary","surface.canvas",4.5],["text.tertiary","surface.card",4.5],["text.placeholder","surface.card",4.5],["text.on-action","action.primary",4.5],["text.on-inverse","surface.inverse",4.5],["text.on-inverse-secondary","surface.inverse",4.5],["text.link","surface.canvas",4.5],["text.link-hover","surface.canvas",4.5],["text.brand","surface.canvas",4.5],["border.control","surface.card",3],["border.control-hover","surface.card",3],["border.strong","surface.card",3],["action.primary","surface.canvas",3],["selection.fg","selection.bg",4.5],["focus.ring","surface.canvas",3],["brand.ink","brand.signature",4.5],["brand.dot-small","surface.canvas",3]];const m=new Map();const add=(f,b,x)=>{if(!R.has(f)||!R.has(b))return;const k=f+"|"+b;if(!m.has(k)||m.get(k)<x)m.set(k,x)};for(const[fs,bs,x]of rules)for(const f of fs)for(const b of bs)add(f,b,x);for(const[f,b,x]of declared)add(f,b,x);const v=[...m.values()],t=v.filter(x=>x===4.5).length,u=v.filter(x=>x===3).length;console.log(R.size,t,u,t*2,u*2)'` prints `35 29 15 58 30`.
- Rows 22 and 30, the ratio method (`contrastRatio` and `linearChannel`, copied from `measures/page.ts` and `measures/colour.ts`; inputs without `#`): `node -e 'const lc=c=>{const x=c/255;return x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4};const L=h=>{const[r,g,b]=[0,2,4].map(i=>lc(parseInt(h.slice(i,i+2),16)));return 0.2126*r+0.7152*g+0.0722*b};const cr=(a,b)=>{const x=L(a),y=L(b);return Math.round((Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)*1000)/1000};console.log(cr("9A99A3","F4F4F0"),cr("16151D","FF8A8A"))'` prints about `2.553 7.984` (hand computed, rounded to thousandths by the method; the exact thousandths are the run's). The first fails 4.5 (rows 22 and 30, E7); the second passes 4.5, so the E5 fixture of row 30 fails E5 only.
- Row 30 (E1 and E5), the family method (`classifyHex`, copied from `color-audit.ts`, printing the hue in degrees, rounded to six places): `node -e 'const f=h=>{const[r,g,b]=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));const mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;if(d/255<0.12)return(mx+mn)/510<0.5?"ink":"paper";let u=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;u*=60;if(u<0)u+=360;return Math.round(u*1e6)/1e6};console.log(f("#D9F66F"),f("#FF8A8A"),f("#C6F432"),f("#B5E61D"))'` prints `72.888889 0 74.226804 74.626866`: lime (65 to 95), red (345 to 10), lime, lime.
- `teal-success-limit-1` (retired, history), the four hues and the two distances (`classifyHex`'s hue as in the line above; success values from `primitives.json` through `feedback.success.fg`, teal values from tech.md section 2 as it stood in v3, before ORV-318 removed the teal columns): `node -e 'const f=h=>{const[r,g,b]=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));const mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;let u=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;u*=60;if(u<0)u+=360;return Math.round(u*1e6)/1e6};const a=f("#0B6E4F"),b=f("#0B7570"),c=f("#5CC9A3"),d=f("#4FD1C2");console.log(a,b,(b-a).toFixed(2),c,d,(d-c).toFixed(2))'` prints `161.212121 177.169811 15.96 159.082569 173.076923 13.99` (hues rounded to six places, distances to two). All four hues are in `teal` (150 to 185); the spec states them to two places.

## Out of scope

- The board. `buildColorPalette` and its checks stay engine-only in this card. ORV-298's adapter (`colorOf` and `colorOutcome` in `packages/intent-engine/src/business/expression.ts`) keeps calling `decideColor` and is not changed, and the Colour node shows no palette. ORV-314 brings the palette and its checks to the board; there a palette with a failed check shows its failed checks, never values.
- ORV-20's [Out of scope](../ORV-20/spec.md#out-of-scope) applies, with one change: the node now sets `focus.ring` (`swatch-sets-1`), because the contract made it identity-scoped after ORV-20 was written. No feedback values, no UI, no locale strings, no wiring into curated profiles, the resolver, the Direction Studio or the token build (the proof builds runtime profiles in a test only), no model call.
- Any change to ORV-20's rules, thresholds, hue bands or signature candidates in this card's own PR. The candidates became three through ORV-318 (way C, ORV-125 comment 10889), which changes ORV-20 in its v1.5; D11 stays on its default. Anything else slice A owns changes only through ORV-20, except the one sentence of open question 2.
- Any change to the brand spec file or the brand book (D1, decided in ORV-125 comment 10889: neither changes).
- Any change to the locked feedback group, `feedback.success.*` included (way B of tech.md section 4, not taken in ORV-125 comment 10879).

## Open questions with defaults

1. **D1, decided by the owner (ORV-125 comment 10889).** Asked in comment 10878: the rules give lime as the signature and violet as the action color, while the brand spec file and the brand book show violet as the brand color. Decided: ORIVILO's signature is violet, an owner-chosen colour held by ORV-314 slice 3 (`own-colour-1`); the brand spec file and the brand book are not changed; the rules' lime is not replaced, and `orivilo-table-1` keeps each difference as "differs" (`brand.signature`, `brand.ink`, `brand.dot-small`, dark `brand.signature`).
2. **The text of `color.semantics-separate`.** Its English statement in `packages/intent-engine/src/color-knowledge.ts` says "The color node never sets feedback or focus.", which the node no longer meets. Default: this card's PR changes that one sentence, in English and Thai, to say the node never sets feedback and that focus takes the action color as the contract gives it; the id, basis and sources stay.
3. **The status of a palette with a failed check.** Default: `invalid`, an existing ADR 0007 word, with `failedChecks` naming the checks. Not chosen: a new status word, which would change ADR 0007's list.

4. **Way C of tech.md section 4, decided by the owner (ORV-125 comment 10889).** Left open in comment 10879 with the default that teal stays. Decided: teal leaves the signature candidates. The teal columns of tech.md section 2 are gone, rows 21 and 29 judge 18 palettes, and `teal-success-limit-1` is retired; built in ORV-318 (ADR 0022), with this spec's v4 and ORV-20's v1.5.

D9 is three signature candidates (`lime`, `cyan`, `magenta`) since way C (ORV-125 comment 10889); D11 (the HSL bands stay) is on its default.

## Impact list (contract changes)

<!-- prettier-ignore -->
| Artifact | Change | Review needed |
| --- | --- | --- |
| `packages/intent-engine/src/color-palette.ts` (new) | `buildColorPalette`, `COLOR_SWATCHES`, `PALETTE_ROLES`, `PALETTE_PAIRS`, the checks | ORV-314 (the board), ORV-298's adapter |
| `packages/design-system/src/tokens/contrast-pairs.ts` | Read only, by the tests of rows 21 and 32 | ORV-14 (E0-5): a new pair rule with both sides in `palette-roles-1` turns row 32 red until `PALETTE_PAIRS` follows |
| `packages/intent-engine/src/color-knowledge.ts` | One sentence of `color.semantics-separate` (open question 2) | ORV-20 spec, knowledge table |
| `docs/adr/0017-node-scoped-color-decisions.md` decision 6 | Out of date: focus is no longer a locked group, and the node now sets `focus.ring`; its last bullet, on the four signature values, says row 23 proves the separation against the contract's real feedback values, which v3 no longer claims (`teal-success-limit-1`) | ADR 0021 supersedes decision 6; ADR 0017 is not rewritten |
| `packages/design-system/src/tokens/color-node-contrast.test.ts` › "brand stays apart from feedback" | v3: judges each signature against the families E5 names, `action.primary` against the feedback foregrounds' families (row 23) | The builder envelope for row 23 |
| `docs/specs/ORV-125/tech.md` | Holds the curated values (section 2), the teal finding and its close (section 4) and the output shapes as built (section 7) that this spec points at | Its front matter names this spec's version: v4 |
| v4, way C (ORV-318, ADR 0022): `COLOR_DECISIONS.signature`, `COLOR_SWATCHES` (three signature sets), `COLOR_PALETTE_INPUTS` (18), `COLOR_NODE_VERSION` (`color-2`) | Rows 21, 23, 29 and 31 reworded; `teal-success-limit-1` retired; D1 and way C decided | The ORV-318 build envelope (its tech.md section 8); `color-palette.test.ts` and `color-node-contrast.test.ts` (rows 21, 23, 29); ORV-314 (row 22 and `color-culture-1` read 18 palettes); ORV-317 spec and design on their branch |

## Depends on

- ORV-20 slice A merged into `develop`; ORV-20 spec v1.5.
- [tech.md](./tech.md) sections 2 and 4; [ADR 0021](../../adr/0021-color-node-sets-focus-ring.md); [ADR 0022](../../adr/0022-teal-leaves-signature-candidates.md) and [ORV-318](../ORV-318/spec.md) (v4).
- ADR 0005, ADR 0006 with ADR 0017, ADR 0007, ADR 0012.
- ORV-14 (E0-5 contrast check), ORV-25 (profiles and locked groups), ORV-26 (runtime profiles), ORV-192 (focus through `focus.ring`).
- `docs/context/brand/orivilo-brand-spec-v1.1.md` §5 and §10; `DESIGN.md` §8; `packages/design-system/src/tokens/source/semantic.json` on `develop`.
- Lesson L-0016 (a slice issue gets its own spec before its first build).

## Changelog

- v1 (2026-10-26): slice spec split from ORV-20 spec v1 (L-0016). Rows 17 to 24, the curated swatch sets and the ORIVILO worked example table move here with their numbers and wording unchanged; no new requirement. Review downstream: the ORV-125 Jira description, ORV-20's G2 design, and slice B's first builder envelope (fact `test -f docs/specs/ORV-125/spec.md`).
- v2 (2026-12-01): the seven checks and the gate from ORV-125 comment 10878 (`palette-checks-1`, `palette-status-1`, new rows 29 to 32), and the spec brought in line with `develop`. Row 18 reworded: the brand spec now gives dark `brand.signature` as `#B07FEE` and lime as the intent action only, so the lime `#D9F66F` is recorded as differs (D1). Row 19 reworded: the roles are the 35 paths of `palette-roles-1`, `focus.ring` among them, because focus is no longer a locked group (ORV-192 comment 10403); `contractRoles` names `feedback` and the five danger paths, not `focus`. Row 21 reworded: the contract-kept pairs it names are feedback, danger, port, edge and status, not focus. Rows 17, 20, 22, 23 and 24 are unchanged. The ORIVILO table now records `brand.signature`, `brand.ink`, `brand.dot-small` and `focus.ring` as differs (v1 said the brand spec gave `brand.signature` as `#D9F66F`, which it no longer does). `brand.dot-small` and `text.on-inverse-secondary` join the roles; no v1 role is gone or renamed. Review downstream: ORV-20 spec lines 65 (rows 17 to 24 "with the same numbers and wording"), 128 (`color.semantics-separate` gist), 156 (`buildColorPalette` adds only `roles` and `contractRoles`) and 189 (focus values owned by the contract); ADR 0017 decision 6; `color-knowledge.ts` line 219; the ORV-125 Jira description; the next builder envelope.
- v3 (2026-12-01): way A of tech.md section 4, decided in ORV-125 comment 10879 under the owner's POC delegation. Row 23 reworded: the contract's light success foreground `#0B6E4F` classifies as `teal`, so no teal signature could pass "a family apart from every feedback foreground's family"; row 23 now judges each set's `brand.signature` against the families check E5 names and keeps its other clauses (signature and action in different families, `action.primary` in no feedback foreground's family, the selection foreground never the signature hex). Every other row keeps its number and its v2 wording. New rule `teal-success-limit-1` records the limit with both hues; a worked example line for it; open question 4 holds way C, open with the owner and not blocking; D1 and D9 are not decided here; out of scope adds the locked feedback group (way B). The lines that said a value is chosen at G2 (`swatch-sets-1` Values and three cells of `orivilo-table-1`) now point at tech.md section 2, which holds every value. ORV-20 spec v1.4 is cited in place of v1.3. Review downstream: `color-node-contrast.test.ts` › "brand stays apart from feedback" (row 23) and its builder envelope; tech.md front matter (names spec v2); ADR 0017 line 78; the ORV-20 spec lines brought up to date in its v1.4; the ORV-125 Jira description if it quotes row 23.
- v3.1 (2026-12-01): three alignments to the module as built (5240353), read from tech.md section 7. `palette-checks-1` now says what `judged` counts for each check, E1 first (the lineup entries in the signature family, the reading row 29 already uses), where it said "the number of items the check looked at"; its E7 and E8 sentence stays. The impact list row on tech.md says its front matter names this spec's version, and the row on ADR 0017 names decision 6's last bullet where it named line 78. No acceptance row changes its number, Given, When or Result, and no rule changes behaviour; the worked examples are unchanged. Review downstream: tech.md front matter (names spec v3); ORV-314, which reads `judged` from tech.md section 7.1 and now finds the same counts here.
- v3.2 (2026-12-01): follow-up S4 of ORV-314 comment 10884. The lead sentence of the Worked examples now says the main session ran the five examples on 2026-12-01 on the PR head `27cd689`, before the merge as `d5c4743`, and that each printed what is stated (ORV-125 comment 10885), where it said none was run and the builder records the output in the PR. No acceptance row, no rule and no worked example line changed. Review downstream: none required; tech.md front matter still names spec v3, and row 11, the slice table and the impact list of the ORV-314 spec already name this v3.2.
- v4 (2026-12-01): the owner's two decisions of ORV-125 comment 10889, built in ORV-318 (ADR 0022) on the rule order of ORV-318 comment 10895 (option A, a hypothesis). D1 decided: ORIVILO's signature is violet, an owner-chosen colour held by ORV-314 slice 3; the brand spec file and the brand book do not change, and the rules' lime stays and stays shown (`orivilo-table-1` lead, open question 1). Way C taken: teal leaves the signature candidates, D9 becomes three (Decisions, open question 4, the D9 line, out of scope). Row 21 reads 3 × 3 × 2 = 18 palettes; row 23 judges each set's `brand.signature`, light and dark, against E5's families and each feedback foreground's family of the same mode, and `action.primary` against the latter, with no set exempt; row 29 reads three signature values and 18 inputs; row 31 says E3's mutant is killed by ORV-314 row 36, since no input reaches E3's failure path, and E2 and E4 keep their PR lines. `swatch-sets-1` lists three signature sets; `palette-pairs-1` says 18 palettes; `teal-success-limit-1` is marked retired with one line of history, and its worked example stays as history; the first worked example becomes `3*3*2`, `18`, not run. The Why names the candidates and their order as hypotheses and says the node picks among three curated sets. ORV-20 spec v1.5 is cited in place of v1.4. Review downstream: `color-node-contrast.test.ts` › "brand stays apart from feedback" and "every palette the color node can produce passes the contrast contract", `color-palette.test.ts` › "every check passes on every palette the node can produce" (ORV-318 tech.md T4, T9, T10); the ORV-318 build envelope; ORV-314 row 22; the ORV-317 spec and design on their branch; the ORV-125 Jira description if it quotes rows 21, 23 or 29.
