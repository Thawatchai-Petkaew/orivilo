---
issue: ORV-348 (https://tpetkaew.atlassian.net/browse/ORV-348)
spec: docs/specs/ORV-348/spec.md v1.2
task: ORV-348-tech
author: ds-architect
date: 2026-12-08
base: c5ffbaa (develop, the base commit of every row)
---

# ORV-348 tech notes: the fourteen hue-less greys, the brand profile's own ramp, and the build order

This settles the five points of the spec's section "Needs the ds-architect" and gives a builder the order of work by clause number (section 9). It was checked against the sources on the base commit: `packages/design-system/src/tokens/source/primitives.json`, `semantic.json`, `component.json`, `src/profiles/source/orivilo.json`, `professional.json`, `friendly.json`, `src/profiles/index.ts`, `src/profiles/model.ts`, `scripts/build-tokens.ts`, `scripts/check-contrast.ts`, `src/tokens/contrast-pairs.ts`, `src/recipes/pairs.ts`, the tests named in section 7, `DESIGN.md` sections 3.1 and 3.2, and `.claude/rules/design-system.md`.

The spec stays the one home of every rule; this note cites a rule by its id and adds only how it is built. Where the sources disagree with a spec line, section 11 names the line; the spec is not edited here.

## 1. Decisions

<!-- prettier-ignore -->
| # | Decision | Reason |
| --- | --- | --- |
| D1 | The fourteen values of section 2: steps 25 to 300 take the six values the neutral ramp holds today; steps 400 to 950 take the 8-bit grey whose relative luminance is nearest the old step's. No step was moved for a floor. | `orv348-hueless-1` and `orv348-lightness-1` hold (section 2); the forecast of section 3 finds no pair that changes side of its floor, so no floor asks for a move. |
| D2 | The bound of `orv348-lightness-1` is tightened from 1.0200 to 1.0050. | The largest ratio measured is 1.0046 (step 500), rounded up at the third decimal. At every step from 25 to 900 a move of one channel level off the chosen grey exceeds 1.0050 (the smallest such move is 1.0063); the closed table of section 2 pins the exact values in any case. |
| D3 | `shadow.overlay` takes the new `gray.900` as channels: `0 12px 32px rgba(22, 22, 22, 0.16)`. The brand profile does not restate `elevation.overlay`. | One grey everywhere, as the owner asked. Over white at 0.16 the old and new shadow differ by at most 1.12 of 255 on one channel (blue 218.84 against 217.72), which no eye sees; `orv348-brand-1` covers colour tokens only. The dark overlay is `shadow.overlay-dark`, black, and does not change. |
| D4 | The brand profile `orivilo` gets its own ramp `color.ink`, fourteen steps holding the old values of `orv348-steps-1`, and restates 21 more tokens (section 4). | The profile convention names a ramp after its colour (`slate`, `navy`, `cream`, `coral`, `teal`); brand spec v1.1 calls these greys ink and paper. `color.ink` collides with no base primitive and no name in the repo (search in section 10, check V4). |
| D5 | Two PRs, the vertical split of the spec's "Size" rule (section 9). | The changed lines without the generated CSS are about 660: `orivilo.json` alone is 238 (measured, see section 3.1), `primitives.json` 57 and `semantic.json` 20 (measured), the tests and `DESIGN.md` about 340 (estimated). |
| D6 | Five tokens that read the grey under `orivilo` cannot be restated, because their groups are locked, and follow the Studio's grey: `canvas.grid`, `port.text`, `edge.stroke`, `edge.stroke-hover`, `status.locked`. The row 8 table holds them with the new values in PR 2. | `Profile` refuses an override in `LOCKED_GROUPS` (`canvas`, `port`, `edge`, `status`, `feedback`; `model.ts` line 26 and the check at line 175). Changing that is a model change with an ADR, out of this spec's scope. The one visible effect: the dot grid of the brand book's page 30 mini screen moves from #2B2A36 to #2B2B2B. Raised for a decision (section 11, item 1). |
| D7 | No new ADR. | Values change; no layer, scope, profile rule, token name or resolver changes. D6's other reading would need one. |

## 2. The fourteen values

The ratio is the WCAG 2.x contrast ratio of the new value against the old value of the same step, unrounded and then rounded to 4 decimals, as in worked example 2. Readers are the semantic tokens of the base set that read the step after the change (72 references, 42 tokens); component tokens follow their semantic token.

<!-- prettier-ignore -->
| Step | Old hex | New hex | New to old | New to old neutral | Luminance new | Semantic readers (mode) |
| --- | --- | --- | --- | --- | --- | --- |
| 25 | #FCFCFA | #FCFCFC | 1.0012 | 1.0000 | 0.97345 | surface.raised (light) |
| 50 | #F4F4F0 | #F4F4F4 | 1.0025 | 1.0000 | 0.90466 | surface.canvas (light), surface.inverse (dark) |
| 100 | #F2F1EC | #F1F1F1 | 1.0013 | 1.0000 | 0.87962 | surface.board (light), text.primary (dark), text.on-inverse (light), text.on-row-current (both), border.strong (dark), action.primary (dark), port.text (dark), edge.stroke-hover (dark) |
| 150 | #EBEAE4 | #EAEAEA | 1.0019 | 1.0000 | 0.82279 | surface.sunken (light), surface.panel-tile-fill (light), backdrop.ground (light) |
| 200 | #E3E2DC | #E2E2E2 | 1.0020 | 1.0000 | 0.76052 | surface.hover (light), surface.disabled (light), text.on-row-current-secondary (dark), action.primary-press (dark) |
| 300 | #C6C5CC | #C6C6C6 | 1.0028 | 1.0000 | 0.56471 | border.control-hover (light), action.primary-disabled (light), canvas.grid (light) |
| 400 | #A9A7B3 | #A8A8A8 | 1.0038 | none | 0.39157 | text.secondary, text.tertiary, text.placeholder (dark), text.on-inverse-secondary (light), text.on-row-current-secondary (light), edge.stroke (dark), status.locked (dark) |
| 500 | #85838F | #848484 | 1.0046 | none | 0.23074 | text.disabled (both) |
| 600 | #5B5A66 | #5B5B5B | 1.0022 | none | 0.10462 | surface.row-current (dark), text.secondary, text.tertiary, text.placeholder (light), text.on-inverse-secondary (dark), border.control-hover (dark), edge.stroke (light), status.locked (light) |
| 700 | #2B2A36 | #2B2B2B | 1.0027 | none | 0.02416 | surface.hover, surface.disabled (dark), action.primary-hover (light), action.primary-disabled (dark), canvas.grid (dark) |
| 750 | #25242E | #252525 | 1.0003 | none | 0.01850 | surface.sunken, surface.panel-tile (dark) |
| 800 | #1E1D26 | #1E1E1E | 1.0006 | none | 0.01298 | surface.card, surface.raised, surface.panel-tile-fill (dark) |
| 900 | #16151D | #161616 | 1.0012 | none | 0.00802 | surface.canvas (dark), surface.inverse, surface.row-current, text.primary, border.strong, action.primary (light), text.on-action, text.on-destructive, text.on-inverse, brand.ink (dark), text.on-intent (both), the six rim stops `rim.container.end`, `rim.control.start`, `rim.control.end`, `rim.check.start`, `rim.check.end`, `rim.float.end` (light), port.text, edge.stroke-hover (light) |
| 950 | #060509 | #060606 | 1.0029 | none | 0.00182 | surface.board (dark), action.primary-press (light), backdrop.ground (dark) |

Checks on the fourteen:

- `orv348-hueless-1`: every new value matches `^#([0-9A-F]{2})\1\1$`. Worked example 1 on the new values gives `true` fourteen times.
- `orv348-lightness-1` (a): the largest ratio is 1.0046 (step 500), inside 1.0050 (D2) and inside the old default 1.0200. (b): steps 25 to 300 equal the old neutral values, ratio 1.0000, so the ten readers render in light exactly as on the base commit. (c): luminance falls strictly from 0.97345 (step 25) to 0.00182 (step 950); the closest neighbours are 750 and 800 (0.01850 and 0.01298).
- Worked example 2 still gives `1.0025 1.0028`, both inside 1.0050.
- How each value was chosen: for steps 400 to 950 every grey `#NNNNNN` from 00 to FF was measured and the one with the smallest luminance difference to the old step kept. Its neighbours one level up and down give 1.0079 to 1.0183 (step 400 to 900) and 1.0030 or 1.0088 (step 950), so no other grey is closer.

## 3. The contrast forecast

This is a forecast, not the proof. The proof is the builder's `pnpm contrast` and `contrast-pairs.test.ts` on the real files (row 3, clauses C8 and C21).

### 3.1 How it was computed

A helper script, `forecast.ts`, in the ds-architect's scratch folder (`/private/tmp/claude-501/-Users-tawatchaipetkaew-My-Work-NOXIOUS-ORIVILO/1a700de3-9f5f-41df-9e15-cdbbfd48f205/scratchpad/orv-348-tech/`; a scratch folder can be cleared, so the method is written here in full). It reads the six source files of the base commit as JSON and builds the branch's sources in memory: the fourteen values of section 2 in `color.gray`, `color.neutral` deleted, `shadow.overlay` as in D3, the ten readers of `orv348-readers-1` pointed at `color.gray` at the same step, and `orivilo` as section 4 describes (own ramp `ink`, every `{color.gray.` reference re-pointed, the 21 tokens restated). It builds the four sets of `CONTRAST_SETS` with the repo's own `TokenSet` and `Profile` (neutral, professional, friendly, orivilo, in that order), runs `Profile.validate()` (0 errors for all three profiles) and `TokenSet.validate()` (0 errors), and then calls the repo's own functions by import, unchanged, on the base sets (imported from `src/profiles/index.ts`) and on the forecast sets: `checkContrast(sets, { boundary: "report" })`, `recipePairResults` with `RECIPE_PAIRS` and with `BOUNDARY_RECIPE_PAIRS`, `checkTranslucent`, `reportBoundary`, `reportRim`, `unexplainedColours` and `staleExemptions`. The ladder of `uil-layer-1` and the round 3 ladder were recomputed with the same formulas as `contrast-pairs.test.ts`. A second script, `palettes.ts`, turns each of the 18 palettes of `COLOR_PALETTE_INPUTS` into a runtime profile the way `color-node-contrast.test.ts` does and runs `checkContrast(..., { boundary: "floor" })` on both bases. The base side reproduces the real `pnpm contrast` on the base commit line for line (936, 3104 and 168 checks, 0 under floor, lowest 3.1, focus.ring on surface.sunken, friendly light; 504 reported), which is how the harness was checked.

### 3.2 Result

<!-- prettier-ignore -->
| Measure | Base commit | Forecast |
| --- | --- | --- |
| Semantic checks (117 pairs x 4 sets x 2 modes) | 936 | 936 |
| Recipe checks (388 pairs x 4 x 2) | 3104 | 3104 |
| Translucent checks | 168 | 168 |
| Reported with no floor (4 semantic, 29 recipe boundary, 30 rim pairs x 4 x 2) | 504 | 504 |
| Under floor | 0 | 0 |
| Unexplained or stale | 0 | 0 |
| Pairs that change side of their floor | none | none |
| Lowest semantic ratio as the script prints it | 3.1, focus.ring on surface.sunken, friendly light | the same |
| Smallest exact margin, floor 3 (all lists) | 3.0460, recipe button secondary disabled, professional light | the same pair, unchanged |
| Smallest exact margin, floor 4.5 (all lists) | 4.5023, status.stale on surface.sunken, orivilo light | the same pair, unchanged |
| Ladder `uil-layer-1`, every set and mode, hover on fill for neutral and orivilo | no finding | no finding; lowest 1.0739, professional light, card on canvas |
| Colour node palettes (18 profiles, 4356 checks, boundary floored) | 0 failures | 0 failures |

Smallest exact margin per floor among the checks whose values change (277 semantic, 703 recipe, 35 translucent):

<!-- prettier-ignore -->
| List | Floor | Pair | Base | Forecast |
| --- | --- | --- | --- | --- |
| Semantic | 3 | neutral dark, focus.ring on surface.hover | 4.7852 | 4.7981 |
| Semantic | 4.5 | friendly dark, status.locked on surface.card | 5.1498 | 5.1301 |
| Recipe | 3 | neutral light, button secondary disabled | 3.0947 | 3.1089 |
| Recipe | 4.5 | friendly dark, node locked on glass | 5.1498 | 5.1301 |
| Translucent | 3 | neutral dark, NodeToolbar text.disabled | 3.1058 | 3.0879 |
| Translucent | 4.5 | neutral dark, CanvasControls text.secondary | 4.8816 | 4.8570 |

The largest relative drop is neutral dark, text.secondary on surface.board, 8.5789 to 8.5211. 62 of the 936 semantic ratios change at one decimal, so the script's lines differ only in those figures. The figures that tests pin and that change are listed in section 7.2.

## 4. The brand profile `orivilo`

`orv348-brand-1` is built by giving the profile its own ramp and restating every colour token that reads the grey and that a profile may carry. `Profile` emits the brand profile's CSS at runtime (`BRAND_PROFILES`, `emitCss`); `scripts/build-tokens.ts` writes `src/profiles/generated.css` from `profiles` only, so that file holds Professional and Friendly and does not change in either PR.

### 4.1 The ramp

`primitives.color.ink`, placed before `semantic` as in `professional.json`, steps 25, 50, 100, 150, 200, 300, 400, 500, 600, 700, 750, 800, 900, 950, each `{"$type": "color", "$value": <old hex of orv348-steps-1>}`. `ownPrimitives` becomes the fourteen paths `color.ink.25` to `color.ink.950` in that order.

### 4.2 The eleven re-pointed overrides

Each keeps its step and changes `color.gray` to `color.ink` in both modes.

<!-- prettier-ignore -->
| Token | Light | Dark |
| --- | --- | --- |
| surface.raised | {color.ink.25} | {color.ink.800} |
| surface.canvas | {color.ink.50} | {color.ink.900} |
| surface.board | {color.ink.100} | {color.ink.950} |
| surface.sunken | {color.ink.150} | {color.ink.750} |
| surface.hover | {color.ink.200} | {color.ink.700} |
| surface.disabled | {color.ink.200} | {color.ink.700} |
| surface.panel-tile | {color.ink.150} | {color.ink.750} |
| surface.panel-tile-fill | {color.white} | {color.ink.800} |
| brand.ink | {color.white} | {color.ink.900} |
| action.primary-disabled | {color.ink.300} | {color.ink.700} |
| border.control-hover | {color.ink.300} | {color.ink.600} |

### 4.3 The 21 newly restated tokens

Each is the base set's own reference with `color.gray` read as `color.ink`.

<!-- prettier-ignore -->
| Token | Light | Dark |
| --- | --- | --- |
| surface.card | {color.white} | {color.ink.800} |
| surface.inverse | {color.ink.900} | {color.ink.50} |
| surface.row-current | {color.ink.900} | {color.ink.600} |
| text.primary | {color.ink.900} | {color.ink.100} |
| text.secondary | {color.ink.600} | {color.ink.400} |
| text.tertiary | {color.ink.600} | {color.ink.400} |
| text.placeholder | {color.ink.600} | {color.ink.400} |
| text.disabled | {color.ink.500} | {color.ink.500} |
| text.on-action | {color.white} | {color.ink.900} |
| text.on-destructive | {color.white} | {color.ink.900} |
| text.on-inverse | {color.ink.100} | {color.ink.900} |
| text.on-inverse-secondary | {color.ink.400} | {color.ink.600} |
| text.on-row-current | {color.ink.100} | {color.ink.100} |
| text.on-row-current-secondary | {color.ink.400} | {color.ink.200} |
| border.strong | {color.ink.900} | {color.ink.100} |
| rim.container.end | {color.ink.900} | {color.white} |
| rim.control.start | {color.ink.900} | {color.white} |
| rim.control.end | {color.ink.900} | {color.white} |
| rim.check.start | {color.ink.900} | {color.white} |
| rim.check.end | {color.ink.900} | {color.white} |
| rim.float.end | {color.ink.900} | {color.white} |

The spec's reading of 26 is corrected to 21: the other five of its list are in locked groups (D6). The override count goes from 24 to 45 (10 identity, 3 action, 3 panel, 8 light surface, 21 new). `Profile.validate()` on the forecast source returns no error.

### 4.4 Studio-scoped tokens, through `STUDIO_REMAP`

`text.on-intent` renders as `text.on-action` (restated, 4.3); `backdrop.ground`, `backdrop.glow-start` and `backdrop.glow-end` render as `surface.canvas` (re-pointed, 4.2); `surface.emphasis-start` and `surface.emphasis-end` as `brand.signature` (violet, unchanged); `text.on-emphasis` as `brand.ink` (re-pointed); `action.intent` and its states as `action.primary` and its states (violet, unchanged). So every Studio-scoped token keeps its rendered value. Read directly from the token set, without the remap, two of them change under `orivilo` in PR 2, because each still reads the base grey: `text.on-intent` in both modes (`color.gray.900`, #16151D to #161616) and `backdrop.ground` in dark (`color.gray.950`, #060509 to #060606; its light value reads `color.gray.150`, #EAEAEA, the value `color.neutral.150` held). The component tokens that read them change raw with them: `button.intent.fg` and `node.fg-on-missing` (through `text.on-intent`) and `backdrop.ground` (through the semantic `backdrop.ground`). Nothing renders these raw values, but `pnpm contrast` and `contrast-pairs.test.ts` read them, so some orivilo figures move in PR 2; section 7.2 lists them, and none is pinned.

### 4.5 What the forecast found under `orivilo`

Of the 96 semantic colour tokens, in both modes and with Studio-scoped tokens through `STUDIO_REMAP`, exactly ten values change, the five locked tokens of D6: `canvas.grid` #C6C5CC to #C6C6C6 and #2B2A36 to #2B2B2B, `port.text` #16151D to #161616 and #F2F1EC to #F1F1F1, `edge.stroke` #5B5A66 to #5B5B5B and #A9A7B3 to #A8A8A8, `edge.stroke-hover` #16151D to #161616 and #F2F1EC to #F1F1F1, `status.locked` #5B5A66 to #5B5B5B and #A9A7B3 to #A8A8A8. The brand book reads only `canvas.grid` of these, in dark, for the dots of page 30's mini screen (`GRID_ON_INK`). The paper, the ink and the dark set's six colours (row 12) do not move, and the departure list of `orv52-match-1` is unchanged.

### 4.6 The `$description` of `orivilo.json`

New text (it keeps "hand-copied" and "not generated", which `orivilo.test.ts` asserts):

"ORIVILO's own brand as a profile (ORV-52). Its own ramp `ink` holds the fourteen warm grey steps the base gray ramp held before the Studio's grey lost its hue (ORV-348), so the brand keeps the brand spec's paper #F4F4F0 and ink #16151D. It overrides the ten identity-scoped tokens, the three action tokens with the brand spec's violet (the Studio's own action is ink, ADR 0025), the three panel tokens, and every other colour token that reads the grey, each at the same step of `ink`; the locked canvas, port, edge and status groups follow the Studio's grey. The values are hand-copied from the base set and are not generated: the resolver chooses this profile through ORIVILO's brand locks, it does not compute its values. Departures from brand spec v1.1 are listed in docs/specs/ORV-52/spec.md."

## 5. `shadow.overlay`

D3. `primitives.json` `shadow.overlay.$value` becomes `0 12px 32px rgba(22, 22, 22, 0.16)`. `elevation.overlay` reads it in light under every set, `orivilo` included; no test types the old channels (the `[22, 21, 29]` in `src/testing/visual-asserts.test.ts` line 1397 is an input to a pure function and stays).

## 6. Impact list

<!-- prettier-ignore -->
| Layer | What changes | PR |
| --- | --- | --- |
| Primitives | `color.gray` 14 values (section 2); `color.neutral` and its `$description` removed (6 names); `shadow.overlay` channels; the colour ramps' `$description` | 2 |
| Semantic tokens | The ten readers of `orv348-readers-1`, light value only. Every token of the spec's Impact list (42 tokens, 72 references) follows the new values; no name changes | 2 |
| Component tokens | None changes; each follows its semantic token | none |
| Profiles | Professional and Friendly: no file changes; the tokens they do not restate follow the new grey (section 3 covers them). `orivilo`: own ramp `ink`, 11 re-pointed, 21 restated, `$description` (section 4) | 1 |
| Recipes, components, pages, `apps/web` | None | none |
| Intent engine | None (`orv348-palette-1`); a palette's fallback tokens follow the new grey and all 18 palettes keep every floor (section 3.2) | none |
| Generated CSS | `src/tokens/generated.css` (PR 2: fourteen `--op-color-gray-*` values, the six `--op-color-neutral-*` lines gone, ten `var(--op-color-neutral-*)` become `var(--op-color-gray-*)`, the overlay shadow). `src/profiles/generated.css`: no change in either PR | 2 |
| Screens and stories | Every Studio screen and story under neutral, Professional and Friendly: the greys lose their warm or violet cast, light surfaces do not move (steps 25 to 300 equal), dark grounds and all text, ink buttons, rims and the inverse surfaces shift by at most 1.0046. Under `orivilo`: nothing but the five locked tokens of D6 (page 30's dot grid) | 1: none; 2: as described |
| Docs | `DESIGN.md` sections 3.1 and 3.2, version and change log (section 8) | 2 |

## 7. Tests and stories that change

### 7.1 Files that type an old grey or read `color.neutral`

Found by searching `packages` and `apps` for each of the 14 old gray hex, the 6 neutral hex, the old values written as `rgb()`, `color.neutral`, `color-neutral` and `neutral.<digit>`, then reading each hit. Files that hold brand content or fixtures of their own and stay: `examples/orivilo-canvas.*` (the brand book under `orv348-brand-1`; `orivilo-canvas.test.ts` line 1358 stays because the new `gray.50` is #F4F4F4), `examples/logo-mark-fixtures.ts` and its test and story (a fixture picture's own ground), `testing/visual-asserts.*` (fixtures of the helpers), `foundations/contrast.test.ts` (pure function samples), `examples/business-text.test.ts` (sample data), `examples/fixtures/image-fixtures.ts`, and every file under `packages/intent-engine` (`orv348-palette-1`). The generated logo files (`apps/web/app/icon1.svg`, `icon2.png`, `apple-icon.png`, `.storybook/static/*`, `orv-274/scene-lockup-*.svg`) stay byte for byte, and `assets.ts` and `assets.test.ts` do not stay with them: the generator read the base set, whose ink moves from #16151D to #161616, so it now reads the tokens of the brand profile `orivilo`, which keeps #16151D (`orv348-names-1`, ORV-348 comment 11214); both are PR 2 rows below. The `neutral` hits in `i18n/business-strings.test.ts`, `examples/guidebook.stories.tsx`, `examples/expression*.ts*`, `examples/knowledge-palettes.tsx` and `examples/business-text.ts` are the colour node's `color.neutral.<decision>` rule ids and stay (`orv348-one-grey-1`).

<!-- prettier-ignore -->
| File | Lines on the base commit | Change | PR |
| --- | --- | --- | --- |
| `src/profiles/orivilo.test.ts` | 61-76, 157-169, 171-184, 200-214, new describe | Section 7.3 (done by PR 295) | 1 |
| `src/profiles/orivilo.test.ts` | describe "row 3: orivilo renders the base look on its ten identity tokens" (269-277 on the base commit) and the constant `BRAND_COLOURS` (the row 8 table, added by PR 295) | Section 7.3 | 2 |
| `src/tokens/tokens.test.ts` | 44, 47 | `button.primary.bg` light value `#161616`, dark `#F1F1F1`; the chain stays | 2 |
| `src/tokens/tokens.test.ts` | 280, 301, 304, 305 | The action literal `{ light: "#161616", dark: "#F1F1F1" }`; the test name and the two hex of line 301 to 305 likewise | 2 |
| `src/tokens/tokens.test.ts` | 388-393 | gray.150 `#EAEAEA`, gray.750 `#252525`, gray.100 `#F1F1F1`, gray.200 `#E2E2E2`, gray.700 `#2B2B2B`, gray.800 `#1E1E1E` | 2 |
| `src/tokens/tokens.test.ts` | 397, 398, 400 | `{color.neutral.150}`, `.200`, `.300` become `{color.gray.150}`, `.200`, `.300` | 2 |
| `src/tokens/tokens.test.ts` | 574-678, describe "the neutral grey (ORV-322 rework, R1-B)" | Replaced by the ORV-348 describe of section 10.1; its reader list and the eight light hexes move into it | 2 |
| `src/tokens/tokens.test.ts` | 890 | `backdrop.ground` light `{color.gray.150}` | 2 |
| `src/tokens/tokens.test.ts` | 938-939 | `"#EAEAEA"`, `"#060606"` | 2 |
| `src/tokens/tokens.test.ts` | 1188 | `surface.panel-tile-fill` light `{color.gray.150}` | 2 |
| `src/tokens/contrast-pairs.test.ts` | 365-373 | The sample reads `{color.gray.100}` (#F1F1F1, the same value, still 1.02 on #F4F4F4); the test name says `color.gray.100` | 2 |
| `src/tokens/contrast-pairs.test.ts` | pinned figures | Section 7.2 | 2 |
| `src/profiles/profiles.test.ts` | 158 | Test name: "as color.gray.300 and gray.600 are in the base set" | 2 |
| `src/profiles/profiles.test.ts` | 644 | `expect(t?.raw).toBe("#161616")` | 2 |
| `src/components/logo/Logo.stories.tsx` | 30, 31, 184 | `NEUTRAL_LIGHT.ink` `#161616`, `NEUTRAL_DARK.ink` `#F1F1F1`, `GROUND = { light: "#F4F4F4", dark: "#161616" }`: the neutral set's ink and canvas | 2 |
| `src/foundations/primitives.stories.tsx` | 8, 9 | `families` without `neutral` (seven ramps); `INK = "#161616"`, the Studio's ink the page measures each step against | 2 |
| `src/foundations/profiles.stories.tsx` | 19 | `INK = "#161616"`, the same reference ink | 2 |
| `src/components/logo/assets.ts` | the default token set | `BRAND_TOKENS`, the tokens of the brand profile `orivilo` (found in `BRAND_PROFILES`), is the generator's default set; the base set is no longer imported; the seven generated files do not change | 2 |
| `src/components/logo/assets.test.ts` | `setWith` and a new describe | `setWith` rebuilds the profile `orivilo` from a copy of its source with one brand colour changed; the new describe pins that the ink is the profile's (#16151D) and that a render with the base set differs in all seven files | 2 |
| `src/components/canvas-board/CanvasBoard.stories.tsx` | 1301 and the comment on 1298 | `neutral: "neutral-100"` becomes `"gray-100"` (read as `--op-color-gray-100`); the comment names `gray.100` | 2 |
| `src/recipes/recipes.test.ts` | 2584 | The pinned hover 4.37 and press 3.69 become 4.38 and 3.70, the values the real files give | 2 |
| `src/tokens/tokens.test.ts` | 899 | The layer-size test counts 226 primitives where it counted 232 (six names deleted) | 2 |

PR 295 changed only `orivilo.test.ts` among the files of the first rows, so every other line number of the table holds on 6411144 too. The last five rows were not in the forecast: the build found them when the full package test went red on `assets.test.ts`, `CanvasBoard.stories.tsx` and `recipes.test.ts`, and the primitive count when it counted the names.

### 7.2 Pinned figures in `contrast-pairs.test.ts` that change (forecast)

The builder runs the file, updates every figure that fails to the branch's value, and names each in the PR (row 3). The forecast:

<!-- prettier-ignore -->
| Line | Assertion | Base | Forecast |
| --- | --- | --- | --- |
| 492 | neutral dark `tileOnPanel` | 1.0886, 1.0886, 1.0886 | 1.0876, 1.0876, 1.0876 |
| 493-496 | neutral `fillOnTile`, light then dark | 1.2030, 1.0886 | 1.2030, 1.0876 |
| 551 | neutral current row on card and on sunken, light then dark | 18.12, 15.06, 2.46, 2.26 | 18.10, 15.04, 2.45, 2.26 |
| 697 | rim `control` on `surface.sunken` over `surface.card`, neutral | 1.35, 1.20, 1.35, 1.09 | 1.35, 1.20, 1.34, 1.09 |
| 709 | rim `check` on `surface.card` over `surface.sunken`, neutral | 1.07, 1.28, 1.75, 1.24 | 1.07, 1.28, 1.76, 1.24 |
| 756 | rim extremes, professional dark `float` on card over board, start | 2.75 | 2.74 |
| 892 | WORST NodeToolbar text.disabled dark | 3.11 | 3.09 |
| 894 | WORST CanvasControls text.secondary dark | 4.88 | 4.86 |
| 908 | WORST Note card text.secondary dark | 4.88 | 4.86 |
| 911, 913, 917 | WORST Card top panel, Table on a top panel, TopNavigation text.primary light | 15.12 | 15.10 |
| 947-948 | neutral panel, text.primary to 2 decimals, text.secondary to 3 | 15.12, 5.655 | 15.10, 5.668 |

Line numbers are on the base commit; PR 295 did not touch the file, so they hold on 6411144 too.

The build found four pinned figures the forecast missed (old to new, by the real files):

<!-- prettier-ignore -->
| Assertion | Old | New |
| --- | --- | --- |
| Tripwire W2 (name and assertions), `text.primary` then `text.secondary` | 9.09, 3.40 | 9.08, 3.41 |
| The 34.3 ladder, neutral | 1.218, 1.078, 1.092 | 1.215, 1.076, 1.087 |
| The 34.3 ladder, professional | 1.665, 1.268, 1.493 | 1.660, 1.270, 1.485 |
| Lime share 0.08 on the dark card | 1.0693 | 1.0644 |

`recipes.test.ts` line 2584 pins two more figures that moved (section 7.1). The orivilo figures (lines 499, 518, 533), the lowest current row 1.495, the hover hairline 1.7 and the boundary rows do not change.

The forecast reads raw values, as `pnpm contrast` does, so it already holds the raw-only changes of section 4.4. Rerun on 6411144, it finds these orivilo figures moving, none pinned by the file: the dark `panelOnStop` ladder, 1.2183, 1.0779, 1.0921 to 1.2147, 1.0764, 1.0868 (`backdrop.ground` dark; the file pins the light one only); the rim `panel` on `surface.card` over `backdrop.ground`, dark, start 2.0195 to 2.0136 and end 1.3592 to 1.3552 (the rim table pins neutral and the Professional and Friendly extremes only); the six semantic checks of `text.on-intent` and the six recipe checks of `button` intent and `node` missing, whose printed ratios stay 15, 13.9 and 12.2; and the 24 semantic and 18 recipe checks of the five locked tokens of D6, where the printed figure moves on six semantic lines (`edge.stroke` light on `surface.canvas` 6.1 to 6.2; `port.text` and `edge.stroke-hover` dark on `surface.card` 14.7 to 14.8; `edge.stroke` and `status.locked` dark on `surface.board` 8.6 to 8.5; `status.locked` dark on `surface.sunken` 6.5 to 6.4). No orivilo translucent row moves.

### 7.3 `orivilo.test.ts`

PR 1 (done by PR 295; the line numbers are on the base commit):

- `SURFACE_TOKENS` (lines 67-76): each step name reads `ink.<step>` in place of `gray.<step>`, the dark one too (`ink.800`, `ink.900`, `ink.950`, `ink.750`, `ink.700`, `ink.700`, `ink.600`, `ink.700`); the light hex column stays.
- Lines 157-169: the expected override list adds the 21 tokens of section 4.3 as a closed constant `RESTATED`; `toHaveLength(45)`; `ownPrimitives` equals the fourteen paths `color.ink.25` to `color.ink.950` in source order; the test name says so.
- Lines 171-184: `surface.panel-tile` `{color.ink.150}` and `{color.ink.750}`; `surface.panel-tile-fill` dark `{color.ink.800}`.
- Lines 207-210: the dark assertion compares with the row 8 table of base values, not with the base set (it would go red in PR 2 otherwise). Lines 211-212 and 216-219 stay: they hold in both PRs.
- The comment above `SURFACE_TOKENS` names the ramp `ink`.
- New describe for row 8, section 10.2.

PR 2:

- The row 8 table, the constant `BRAND_COLOURS`: the ten cells of the five locked tokens take the new values of section 4.5, each with a comment naming D6. The test that holds it, "renders every token of the table in light and in dark as on the base commit", then holds those ten cells at their PR 2 values; its name says so.
- Row 3 of ORV-52, the describe "row 3: orivilo renders the base look on its ten identity tokens" (it compares each identity token with the base set): `brand.ink` dark is compared with `BRAND_COLOURS` (#16151D), the other nine identity tokens and `brand.ink` light still with the base set. Under `orv348-brand-1` the brand's ink on the signature stays #16151D while the base set's moves to #161616.

## 8. `DESIGN.md`

### 8.1 Section 3.1, table cells

Each cell names the primitive step and its hex. Every other cell of these rows, and every other row, stays.

<!-- prettier-ignore -->
| Token | Light cell | Dark cell |
| --- | --- | --- |
| `surface.canvas` | gray.50 #F4F4F4 | gray.900 #161616 |
| `surface.card` | (stays) white #FFFFFF | gray.800 #1E1E1E |
| `surface.raised` | gray.25 #FCFCFC | gray.800 #1E1E1E |
| `surface.sunken` | gray.150 #EAEAEA | gray.750 #252525 |
| `surface.hover` | gray.200 #E2E2E2 | gray.700 #2B2B2B |
| `surface.disabled` | gray.200 #E2E2E2 | gray.700 #2B2B2B |
| `surface.inverse` | gray.900 #161616 | gray.50 #F4F4F4 |
| `text.primary` | gray.900 #161616 | gray.100 #F1F1F1 |
| `text.secondary` | gray.600 #5B5B5B | gray.400 #A8A8A8 |
| `text.tertiary` | gray.600 #5B5B5B | gray.400 #A8A8A8 |
| `text.placeholder` | gray.600 #5B5B5B | gray.400 #A8A8A8 |
| `text.disabled` | gray.500 #848484 | gray.500 #848484 |
| `text.on-action` | (stays) white #FFFFFF | gray.900 #161616 |
| `text.on-intent` | gray.900 #161616 | gray.900 #161616 |
| `text.on-destructive` | (stays) white #FFFFFF | gray.900 #161616 |
| `text.on-inverse` | gray.100 #F1F1F1 | gray.900 #161616 |
| `text.on-inverse-secondary` | gray.400 #A8A8A8 | gray.600 #5B5B5B |
| `border.control-hover` | gray.300 #C6C6C6 | gray.600 #5B5B5B |
| `border.strong` | gray.900 #161616 | gray.100 #F1F1F1 |
| `action.primary` | gray.900 #161616 | gray.100 #F1F1F1 |
| `action.primary-hover` | gray.700 #2B2B2B | (stays) white #FFFFFF |
| `action.primary-press` | gray.950 #060606 | gray.200 #E2E2E2 |
| `action.primary-disabled` | gray.300 #C6C6C6 | gray.700 #2B2B2B |
| `brand.ink` | (stays) white #FFFFFF | gray.900 #161616 |
| `surface.board` | gray.100 #F1F1F1 | gray.950 #060606 |
| `canvas.grid` | gray.300 #C6C6C6 | gray.700 #2B2B2B |
| `port.text` | gray.900 #161616 | gray.100 #F1F1F1 |
| `edge.stroke` | gray.600 #5B5B5B | gray.400 #A8A8A8 |
| `edge.stroke-hover` | gray.900 #161616 | gray.100 #F1F1F1 |
| `status.locked` | gray.600 #5B5B5B | gray.400 #A8A8A8 |

### 8.2 Section 3.1, the two paragraphs under the table

- In "Ratios recorded elsewhere", "card on canvas 1.100 in light and 1.086 in dark, and the fill on a card 1.203 and 1.089" becomes "card on canvas 1.100 in light and 1.085 in dark, and the fill on a card 1.203 and 1.088".
- In "Rims and the tinted backdrop", after "Professional and Friendly restate the light board in their own ramp (`slate.100`, `cream.100`)." add: "The brand profile `orivilo` keeps the brand spec's warm greys in its own ramp `ink` (the fourteen steps gray held before ORV-348) and restates every colour token that reads the grey, except the locked canvas, port, edge and status groups, which follow the Studio's grey."

### 8.3 Section 3.2, the first paragraph

From its start to "plus the radius, space, size, font, shadow, blur, opacity, duration, easing, breakpoint, and z scales." the paragraph becomes:

"`primitives.json` holds seven colour ramps for gray, violet, lime, red, amber, green, and blue: twelve steps each (25 to 950) except gray, which has fourteen (`gray.150` and `gray.750` since ORV-322). The gray ramp has no hue: every step is R = G = B, each at the lightness of the warm step it replaced (ORV-348, owner, ORV-348 comment 11193), so every Studio screen reads one plain grey in both modes and a change to the grey is one edit here. The other six ramps are anchored on the brand spec v1.1 values and interpolated in OKLCH. There is no neutral ramp. Plus the radius, space, size, font, shadow, blur, opacity, duration, easing, breakpoint, and z scales."

The rest of the paragraph, from "Primitives carry no meaning", stays.

### 8.4 Version and change log

The title line becomes `v1.81`. Add after the v1.80 line:

"Change log: v1.81 (2026-12-08) ORV-348 (spec `docs/specs/ORV-348/spec.md`, tech notes `docs/specs/ORV-348/tech.md`): the Studio's grey has no hue at any step. `color.gray` takes fourteen values with R = G = B (#FCFCFC, #F4F4F4, #F1F1F1, #EAEAEA, #E2E2E2, #C6C6C6, #A8A8A8, #848484, #5B5B5B, #2B2B2B, #252525, #1E1E1E, #161616, #060606), each within 1.0050 of the step it replaces; the six `color.neutral` primitives are removed and the ten semantic tokens that read them read `color.gray` at the same step, so the light surfaces do not move. `shadow.overlay` takes the new ink as channels. The brand profile `orivilo` keeps the brand spec's paper and ink through its own ramp `ink`. No token name changes; sections 3.1 and 3.2."

## 9. Two PRs and the build order

Each clause names the file, the change and the spec row it proves, so a builder objective can cite clause numbers. Every clause of a PR is done before its gate. PR 1 is built from this branch; PR 2 from `develop` after PR 1 merges.

### 9.1 PR 1: the brand profile's own ramp, no visible change (rows 7-8, 12, 14)

Done by PR 295, merged into `develop` as 6411144.

- C1. `orivilo.json`: add `primitives.color.ink` with the fourteen old values (section 4.1), before `semantic`. Row 8.
- C2. `orivilo.json`: re-point the eleven overrides of section 4.2 from `color.gray` to `color.ink`, both modes. Row 8.
- C3. `orivilo.json`: add the 21 overrides of section 4.3 in the groups they belong to (`surface`, `text`, `border`, and a new `rim` group). Row 8.
- C4. `orivilo.json`: the `$description` of section 4.6. Row 8.
- C5. `orivilo.test.ts`: the PR 1 edits of section 7.3. Row 8.
- C6. `orivilo.test.ts`: the row 8 describe of section 10.2, its table taken from the base commit. Rows 8 and 7 (the brand profile's half, through `emitCss`).
- C7. Run `pnpm --filter @orivilo/design-system tokens`; `git status` shows no change to either `generated.css`. Row 7.
- C8. Gate: `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm contrast` (all four counts and the lowest line equal to the base commit's, pasted), `pnpm build`; the plays `playBookPaper` and `expectDarkSetPage` of `orivilo-canvas.stories.tsx` pass with no edit. Rows 12 (plays) and 14.

Files: `src/profiles/source/orivilo.json`, `src/profiles/orivilo.test.ts`, and this issue's docs. About 370 changed lines.

### 9.2 PR 2: the grey loses its hue (rows 1 to 14)

- C9. `primitives.json`: the fourteen new values of `color.gray` (section 2). Rows 1 and 2.
- C10. `primitives.json`: delete `color.neutral` with its `$description`. Rows 4 and 5.
- C11. `primitives.json`: `shadow.overlay` as in section 5; the colour ramps' `$description` becomes "12-step ramps (25 to 950), anchored on brand spec v1.1 values and interpolated in OKLCH, except gray: fourteen steps with no hue (R = G = B), each at the lightness of the warm step it replaced (ORV-348). violet is action and selection; lime is the signature." Row 13.
- C12. `semantic.json`: the light value of the ten tokens of `orv348-readers-1` reads `{color.gray.<same step>}`. Row 4.
- C13. Run `pnpm --filter @orivilo/design-system tokens`; commit `src/tokens/generated.css`; `src/profiles/generated.css` stays unchanged. Row 7.
- C14. `tokens.test.ts`: the ORV-348 describe of section 10.1 and the edits of section 7.1. Rows 1, 2, 4 and 7.
- C15. `contrast-pairs.test.ts`: the sample of section 7.1 and the pinned figures of section 7.2, each named in the PR. Row 3.
- C16. `profiles.test.ts`: the two lines of section 7.1. Row 4.
- C17. `orivilo.test.ts`: the PR 2 edits of section 7.3. Row 8.
- C18. `Logo.stories.tsx`, `primitives.stories.tsx`, `profiles.stories.tsx`: the literals of section 7.1, each named in the PR with its reason. Rows 10 and 13.
- C19. `DESIGN.md`: section 8. Row 13.
- C20. Search: `grep -rn "color\.neutral\.[0-9]\|color-neutral" packages/design-system/src` gives no line outside the colour node's rule ids; `grep -c "color.neutral" packages/design-system/src/tokens/source/semantic.json` gives 0 and `grep -c "{color.gray." packages/design-system/src/tokens/source/semantic.json` gives 72 (the forecast file gives both). Rows 4 and 5.
- C21. Gate and evidence: the six gate commands; `pnpm contrast` on the base commit and the branch with both count lines pasted; the token-name diffs of row 5; `git diff --name-only` against the base commit matched to the allowed paths of `orv348-names-1` (row 6); `color-palette.test.ts` passing and no path under `packages/intent-engine` (row 9); the screenshot pairs and computed styles of rows 10 to 12 under the names the spec gives. Rows 3, 5, 6, 9, 10, 11, 12, 14.

Files: `src/tokens/source/primitives.json`, `src/tokens/source/semantic.json`, `src/tokens/generated.css`, `src/tokens/tokens.test.ts`, `src/tokens/contrast-pairs.test.ts`, `src/profiles/profiles.test.ts`, `src/profiles/orivilo.test.ts`, `src/components/logo/Logo.stories.tsx`, `src/foundations/primitives.stories.tsx`, `src/foundations/profiles.stories.tsx`, `src/components/logo/assets.ts`, `src/components/logo/assets.test.ts`, `src/components/canvas-board/CanvasBoard.stories.tsx`, `src/recipes/recipes.test.ts`, `DESIGN.md`. About 290 changed lines without the generated CSS.

## 10. Tests that prove the rules

Every value is static JSON resolved by the existing pure `TokenSet`; no resolver code changes, so determinism is the existing resolver tests plus the closed tables below, which give the same result on every run. A conflict is a profile that tries to change what it may not: the existing tests that `Profile` refuses a `color.gray` ramp (`profiles.test.ts` line 635, "a primitive that collides with the base") and a locked group stay and are not weakened.

### 10.1 `tokens.test.ts`, describe "the grey with no hue (ORV-348)"

- Row 1, `orv348-hueless-1`: a closed list `STEPS` of the fourteen step names of `orv348-steps-1`; the gray primitives of the set are exactly that list; each value matches `^#([0-9A-F]{2})\1\1$`. Tripwire: the same check on an in-memory copy with `gray.900` at `#161617` names `color.gray.900`.
- Row 2, `orv348-lightness-1`: closed tables `OLD_GRAY` (fourteen) and `OLD_NEUTRAL` (six) copied from `orv348-steps-1`, a constant `LIGHTNESS_BOUND = 1.005`, and the closed table `NEW_GRAY` of section 2. (a) every step's exact ratio to `OLD_GRAY` is at most the bound; (b) steps 25 to 300 equal `OLD_NEUTRAL` and so are within it; (c) luminance falls strictly along `STEPS`. Tripwires: `gray.500` at `#868686` (1.0226) fails (a); `gray.50` at `#F3F3F3` (1.0089 against #F4F4F4) fails (b); `gray.750` and `gray.800` swapped fails (c).
- Row 4, `orv348-readers-1` and `orv348-one-grey-1`: the ten readers, each `{ light: "{color.gray.<step>}", dark: <the base dark reference> }`, as a closed table; no primitive path starts `color.neutral.`; no semantic or component token and no source of `profiles` or `BRAND_PROFILES` references `color.neutral`; the eight light hexes of the old R1-B block still render (#FCFCFC, #F4F4F4, #F1F1F1, #EAEAEA, #E2E2E2, #E2E2E2, #C6C6C6, #C6C6C6).
- Row 7: the existing stale-file test of the `generated.css` block passes and goes red on a JSON value changed without a rerun.

### 10.2 `orivilo.test.ts`, describe "row 8 of ORV-348: the brand keeps its colours (orv348-brand-1)"

- A closed table `BRAND_COLOURS` of every semantic token of `$type` color, one line each, `[path, light hex, dark hex]`, generated once from the base commit by resolving each path under `orivilo` through `STUDIO_REMAP` (the `renders` helper of row 7) and pasted as literals. Its length equals the count of semantic colour tokens (96); every path renders its two hexes. The ten cells of D6 change in PR 2 with a comment.
- `orivilo.ownPrimitives` resolve, in order, to the fourteen old values of `orv348-steps-1`.
- `orivilo.emitCss()` contains `--op-color-ink-50: #F4F4F0;` and `--ds-surface-canvas: var(--op-color-ink-50);` (the brand half of row 7: the brand profile's CSS is emitted at runtime).
- Tripwire: a profile built in memory from `orivilo.json` with `ink.50` at `#F4F4F4` fails the table on `surface.canvas` light, and through `STUDIO_REMAP` on `backdrop.ground` light.
- The existing row 7 test (`orv52-match-1`) is not edited.

## 11. Spec lines that disagree with the sources

For the main session; the spec is not edited here.

1. `spec.md` line 60, `orv348-brand-1`, says every semantic colour token keeps its hex under `orivilo`. Five cannot: `canvas.grid`, `port.text`, `edge.stroke`, `edge.stroke-hover` and `status.locked` sit in groups `Profile` refuses to override (`model.ts` lines 26 and 175). Chosen reading: the rule holds for every colour token outside `LOCKED_GROUPS`, and these five follow the Studio's grey (D6). Other reading: let a brand profile override the locked groups, a model change with its own ADR. Row 8 (line 24) and the Impact line 72 follow whichever is chosen.
2. `spec.md` line 72 counts 26 newly restated tokens; the sources give 21 (section 4.3), plus the five of item 1. Lines 98 and 103 repeat "26".
3. `spec.md` line 23, row 7, says `src/profiles/generated.css` holds the brand profile's change. It does not hold `orivilo` at all: `build-tokens.ts` writes `profiles` only, and the brand profile's CSS is emitted at runtime by `Profile.emitCss`. The brand half of row 7 is proven by the `emitCss` assertion of section 10.2; `src/profiles/generated.css` does not change.
4. `spec.md` line 72 names only the `$description`, `ownPrimitives` and override-count assertions of `orivilo.test.ts`; the `SURFACE_TOKENS` dark references, the panel raw assertions, the dark comparison of lines 207-210 and, in PR 2, row 3's `brand.ink` dark also change (section 7.3).
5. `spec.md` line 74 says `orivilo.test.ts` has two checks that the light canvas is #F4F4F4 that change; they stay, since the new `gray.50` is #F4F4F4. Its `contrast-pairs.test.ts` item also misses the pinned rim and translucent figures (section 7.2).
6. `spec.md` line 56: the bound 1.0200 is tightened to 1.0050 here (D2), as the rule allows.

## Change log

- 2026-12-08, task ORV-348-tech-r1: in step with spec v1.2 and the Suggestions S1 and S2 of review ORV-348-review-1. Front matter and the row lists of sections 9.1 and 9.2; section 9.1 marked done by PR 295; section 4.4 names `backdrop.ground` dark and the three component tokens beside `text.on-intent` as raw-only changes under `orivilo`; section 7.2 lists the unpinned orivilo figures they move (forecast rerun on 6411144); sections 7.1 and 7.3 name the `orivilo.test.ts` describe and constant in place of base-commit line numbers, and section 7.3 has the name of the test that holds `BRAND_COLOURS` say its ten cells moved. No decision or value changes.
- 2026-12-08, task ORV-348-b2-docs: in step with spec v1.3 and the build of PR 2. Section 7.1 moves the logo files out of the files that stay (the generated files stay byte for byte, the generator reads the brand profile `orivilo`) and gains the PR 2 rows for `assets.ts`, `assets.test.ts`, `CanvasBoard.stories.tsx`, `recipes.test.ts` and the `tokens.test.ts` primitive count; section 7.2 lists the four pinned figures the forecast missed; section 9.2 names the four files. No decision or value changes.
