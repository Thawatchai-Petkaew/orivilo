---
issue: ORV-125 (https://tpetkaew.atlassian.net/browse/ORV-125), slice B of ORV-20
spec: docs/specs/ORV-125/spec.md v4
adr: ADR 0021 (the node sets `focus.ring`); ADR 0022 (teal leaves the signature candidates)
task: ORV-125-swatch-values; section 7 and the bookkeeping, ORV-125-tech-shapes; teal out (sections 1 to 6), ORV-318-adr-tech
author: ds-architect
date: 2026-12-01
---

# ORV-125 tech notes: the curated swatch values and the build plan

These notes hold three things the spec leaves to the architect: the full `COLOR_SWATCHES` table that `swatch-sets-1` asks for (section 2), with the check run that chose it (section 3); a build plan that names the modules, exports and test files per acceptance row (section 5), so a builder envelope can point at a section; and the output shapes the build chose where the spec fixes none (section 7), which ORV-314 reads.

**What is real.** The module of section 5 is built on this branch: `buildColorPalette`, `COLOR_SWATCHES` with the values of section 2, `PALETTE_ROLES`, `PALETTE_PAIRS` and `COLOR_PALETTE_INPUTS`. Rule-based, no model call. Two test files prove it: `packages/intent-engine/src/color-palette.test.ts` (rows 17 to 20, 29 and 30, and the table of section 2) and `packages/design-system/src/tokens/color-node-contrast.test.ts` (rows 21, 23 and 32). Section 3 is the scratch run of the three-set table (ORV-318), kept as the record; the tests are the proof that counts. Rows 22 and 31 (mutation proofs) and row 24 (the quality gate) are recorded in the PR and the G3 packet, not here.

**One conflict was found and is closed (section 4).** The teal set could not pass row 23 as it was worded: the contract's light `feedback.success.fg` `#0B6E4F` is itself in the `teal` family under `classifyHex`, and no value in the teal band avoids that. ORV-125 comment 10879 first took way A and recorded the limit. The owner then took way C (ORV-125 comment 10889, ADR 0022): teal left the signature candidates, so the table holds three signature sets and the limit is retired.

## 1. How the values were chosen

The rules are the spec's (`swatch-sets-1`, `palette-pairs-1`, `palette-checks-1`, `orivilo-table-1`, row 23); this is only the reading used to fill the table.

- **Brand expression takes the signature family; function takes the action family.** `brand.signature`, `brand.dot-small` and `text.brand` sit in the family the set is named for, in both modes. `action.*`, `text.link*`, `selection.*`, `surface.selected` and `focus.ring` sit in the set's action family.
- **The action family.** Each set pairs its action near the signature's opposite hue (`color.action-is-functional`), skipping every feedback foreground family: lime takes violet (fixed by `orivilo-table-1`), cyan takes magenta, magenta takes cyan (its opposite, green, and the next band, teal, are both feedback families under `classifyHex`, section 4).
- **Light and deep signatures.** `lime` and `cyan` are the light high-chroma signatures (ORV-20, `color.light-chroma-gamut`): one value in both modes, `brand.ink` `#16151D`, and a deep shade of the same family for `brand.dot-small` and `text.brand` in light, where the signature is under 3.0 on the page. `magenta` is deep: `brand.ink` `#FFFFFF` in light, a lighter value of the same family in dark.
- **Centre of the band.** The cyan band is 20 degrees wide (185 to 205), so every cyan value sits at 195 degrees, 10 degrees from each edge. Over the signature, dot, brand text, action, hover, press and selection foreground values, the smallest distance to a band edge is 7.89 degrees (lime light `brand.signature` `#D9F66F`, hue 72.89, edge 65).
- **The near set is the base set.** All 20 near values equal the base set's resolved values on `develop` (the run found 0 differences), so the ORIVILO palette reads like the Studio. The lime set equals the base set in 23 of its 30 values; the 7 that differ are `brand.signature` (both modes), light `brand.ink`, `brand.dot-small` (both modes) and `text.brand` (both modes), all from D1.
- **D1-dependent values.** Light lime `brand.dot-small` `#5E7A0C` and `text.brand` `#4A6108`, and dark `#D9F66F` for both, exist only because the rules pick lime over violet. If the owner answers D1 toward violet, these four and the `brand.*` rows of `orivilo-table-1` move with it.
- **Disabled roles.** `action.primary-disabled` is a gray tinted toward the set's action hue (exempt from contrast, `EXEMPT` in `contrast-pairs.ts`). The lime set keeps the base value `#C6C5CC` / `#2B2A36`.

## 2. `COLOR_SWATCHES` (`swatch-sets-1`)

Every value is `#RRGGBB` in upper case, except light `border.card`, which is `transparent`. Wherever `orivilo-table-1` marks a row "same", the lime, near and soft values carry the brand spec value; section 3 lists which values the run held fixed.

### 2.1 Signature sets (15 roles)

<!-- prettier-ignore -->
| Role | lime light | lime dark | cyan light | cyan dark | magenta light | magenta dark |
| --- | --- | --- | --- | --- | --- | --- |
| `brand.signature` | `#D9F66F` | `#D9F66F` | `#45C3ED` | `#45C3ED` | `#B0247E` | `#E87BC0` |
| `brand.ink` | `#16151D` | `#16151D` | `#16151D` | `#16151D` | `#FFFFFF` | `#16151D` |
| `brand.dot-small` | `#5E7A0C` | `#D9F66F` | `#0D7091` | `#45C3ED` | `#B0247E` | `#E87BC0` |
| `text.brand` | `#4A6108` | `#D9F66F` | `#0A5E7B` | `#45C3ED` | `#9A1F6E` | `#E87BC0` |
| `text.link` | `#6B22B0` | `#C49AF2` | `#8A135D` | `#F5A6D7` | `#075169` | `#84D1EB` |
| `text.link-hover` | `#3F1366` | `#D3B6F7` | `#5E0B3F` | `#F8C2E3` | `#043749` | `#ADE0F1` |
| `action.primary` | `#7A22C7` | `#B07FEE` | `#A3196F` | `#F28BCB` | `#0A627F` | `#5FC2E3` |
| `action.primary-hover` | `#6B22B0` | `#C49AF2` | `#8A135D` | `#F5A6D7` | `#075169` | `#84D1EB` |
| `action.primary-press` | `#3F1366` | `#9A63E0` | `#5E0B3F` | `#E46FB8` | `#043749` | `#35ACD4` |
| `action.primary-disabled` | `#C6C5CC` | `#2B2A36` | `#CDC3C9` | `#2F2A2D` | `#C3C9CB` | `#262C2E` |
| `text.on-action` | `#FFFFFF` | `#16151D` | `#FFFFFF` | `#16151D` | `#FFFFFF` | `#16151D` |
| `selection.bg` | `#F4EEFD` | `#2A2140` | `#FCEDF6` | `#3A1830` | `#E9F6F9` | `#102F37` |
| `selection.fg` | `#6B22B0` | `#B07FEE` | `#8A135D` | `#F28BCB` | `#075169` | `#5FC2E3` |
| `surface.selected` | `#F4EEFD` | `#2A2140` | `#FCEDF6` | `#3A1830` | `#E9F6F9` | `#102F37` |
| `focus.ring` | `#7A22C7` | `#B07FEE` | `#A3196F` | `#F28BCB` | `#0A627F` | `#5FC2E3` |

### 2.2 Neutral sets (20 roles)

<!-- prettier-ignore -->
| Role | cool light | cool dark | near light | near dark | warm light | warm dark |
| --- | --- | --- | --- | --- | --- | --- |
| `surface.canvas` | `#F3F5F8` | `#111827` | `#F4F4F0` | `#16151D` | `#F6F3EE` | `#1C1915` |
| `surface.card` | `#FFFFFF` | `#1A2230` | `#FFFFFF` | `#1E1D26` | `#FFFFFF` | `#25211C` |
| `surface.raised` | `#FAFBFC` | `#1A2230` | `#FCFCFA` | `#1E1D26` | `#FCFBF8` | `#25211C` |
| `surface.sunken` | `#EEF1F5` | `#070A10` | `#F2F1EC` | `#060509` | `#F1ECE4` | `#0A0806` |
| `surface.hover` | `#EEF1F5` | `#263040` | `#F2F1EC` | `#2B2A36` | `#F1ECE4` | `#332E27` |
| `surface.disabled` | `#DFE3EA` | `#263040` | `#E3E2DC` | `#2B2A36` | `#E5DED3` | `#332E27` |
| `surface.inverse` | `#111827` | `#F3F5F8` | `#16151D` | `#F4F4F0` | `#1C1915` | `#F6F3EE` |
| `text.primary` | `#111827` | `#F1F3F7` | `#16151D` | `#F2F1EC` | `#1C1915` | `#F4F0EA` |
| `text.secondary` | `#4B5563` | `#A3AAB6` | `#5B5A66` | `#A9A7B3` | `#5E5850` | `#ADA59A` |
| `text.tertiary` | `#4B5563` | `#A3AAB6` | `#5B5A66` | `#A9A7B3` | `#5E5850` | `#ADA59A` |
| `text.placeholder` | `#4B5563` | `#A3AAB6` | `#5B5A66` | `#A9A7B3` | `#5E5850` | `#ADA59A` |
| `text.disabled` | `#8A919C` | `#7E8693` | `#85838F` | `#85838F` | `#8C857B` | `#888072` |
| `text.on-inverse` | `#F3F5F8` | `#111827` | `#F2F1EC` | `#16151D` | `#F6F3EE` | `#1C1915` |
| `text.on-inverse-secondary` | `#A3AAB6` | `#4B5563` | `#A9A7B3` | `#5B5A66` | `#ADA59A` | `#5E5850` |
| `border.control` | `#7E8693` | `#7E8693` | `#85838F` | `#85838F` | `#888072` | `#888072` |
| `border.control-hover` | `#4B5563` | `#A3AAB6` | `#5B5A66` | `#A9A7B3` | `#5E5850` | `#ADA59A` |
| `border.subtle` | `#DFE3EA` | `#263040` | `#E3E2DC` | `#2B2A36` | `#E5DED3` | `#332E27` |
| `border.strong` | `#111827` | `#F1F3F7` | `#16151D` | `#F2F1EC` | `#1C1915` | `#F4F0EA` |
| `border.card` | `transparent` | `#263040` | `transparent` | `#2B2A36` | `transparent` | `#332E27` |
| `border.disabled` | `#DFE3EA` | `#263040` | `#E3E2DC` | `#2B2A36` | `#E5DED3` | `#332E27` |

### 2.3 Canvas

`soft` adds no value of its own. `bright` holds one: light `surface.canvas` `#FFFFFF`. How each applies is `swatch-sets-1`.

## 3. The check run

The ORV-318 build was applied to a scratch copy of `packages/intent-engine/src` and `packages/design-system/src` outside the repo, taken from `feature/ORV-318-drop-teal` at `cad06ba`: `COLOR_DECISIONS.signature` without `teal`, the 13 rules of ADR 0022, the 15 rows of `SIGNATURE_CELLS` without their teal cells, the 18 inputs of section 5.3, and the test edits of ORV-318 tech.md section 8.2. A script then built all 18 palettes (3 signature sets x 3 neutral sets x 2 canvases, the `canvas` rule of `swatch-sets-1` applied) through that copy's `buildColorPalette` and checked them with its `contrastRatio` and `classifyHex`, and the design system's `Profile`, `semanticPairs`, `checkContrast` and `unexplainedColours`. The copy's own tests ran green: `color-palette.test.ts` (rows 17 to 20, 29 and 30, and the table of section 2) and `color-node-contrast.test.ts` (rows 21, 23 and 32). What the script and the tests printed:

<!-- prettier-ignore -->
| Check | What the run printed |
| --- | --- |
| Roles (row 32) | "the node's roles and pairs match the contract" passed: the semantic color paths outside `LOCKED_GROUPS` and studio scope, less the nine kept paths of `palette-roles-1`, are the 35 roles of the tables |
| `PALETTE_PAIRS` (row 32) | 44 pairs: 29 at 4.5, 15 at 3 |
| Fixed values | "ORIVILO light reproduces brand spec v1.1" and "ORIVILO dark reproduces brand spec v1.1" passed: every lime, near and soft value that `orivilo-table-1` marks "same", the "differs" values `brand.signature` `#D9F66F`, `brand.ink` `#16151D`, `focus.ring` `#7A22C7`, and the six dark values row 18 names, equal the tables. Swatch fingerprint `302861f9`, was `14ecba3c` with the teal set |
| Shape | The shipped table parses under `swatchesSchema`: every role present in light and dark in every set; every value `#RRGGBB` upper case, `transparent` only at light `border.card`; `focus.ring` equals `action.primary` and `selection.bg` equals `surface.selected` in each set and mode |
| `palette-pairs-1` with its margin (E7, E8) | 18 palettes x 44 pairs x 2 modes = 1584 judged; no pair under its floor plus 0.01. Every palette `resolved`, every check `pass`, E7 judged 58, E8 30, E3 38, E1 0 |
| Smallest margin, floor 4.5 | 0.016: `text.on-action` `#16151D` on `action.primary-press` `#9A63E0`, lime set, dark (ratio 4.516). Both sides are lime-set roles, so the neutral set and canvas do not change it; the run printed it for `node-lime-cool-soft`. `#9A63E0` is the base set's own dark `action.primary-press` |
| Smallest margin, floor 3 | 0.362: `border.control` `#7E8693` on `surface.canvas` `#F3F5F8`, cool set with `soft` canvas, light (ratio 3.362) |
| Row 21 | 18 profiles, `Profile.validate()` empty for each; 112 contract pairs x 2 modes x 18 = 4032 results, 0 failing under `checkContrast`; `unexplainedColours` empty for all 18 |
| Row 21, contract-kept pairs | Smallest engine margin over the floor on a pair with one side a palette role and the other kept by the contract: 0.115, `status.stale` `#B54708` on `surface.sunken` `#F1ECE4`, warm set, light (ratio 4.615) |
| E5 and the set families | Every `brand.signature` falls in its set's family in light and dark; none is in `red`, `orange`, `yellow`, `green`, `blue` |
| Action families | Every `action.primary`, hover and press is in the set's action family (violet, magenta, cyan), never the signature's, in light and dark; `selection.fg` is never the signature hex |
| Row 23 | Feedback foreground families, light and dark alike: `teal`, `orange`, `red`, `blue` (success, warning, danger, info). The signatures are `lime`, `cyan`, `magenta` and the actions `violet`, `magenta`, `cyan` in both modes: no signature and no action is in a feedback foreground's family in the same mode, so `sharingFeedbackFamily` is empty |
| Row 30 fixtures on the ORIVILO palette | "a failed check is named and hides the palette" passed. Near light `text.secondary` `#9A99A3`: 6 pairs fail, exactly the six row 30 names. Near light `border.control` `#E3E2DC`: 2 fail, `surface.canvas` and `surface.card`. Lime light `brand.signature` `#FF8A8A`: E5 fails and every other check passes |

`checkContrast` rounds to one decimal (`foundations/contrast.ts`); the engine rounds to thousandths. The margin of `swatch-sets-1` is what keeps the two from disagreeing at a floor, and the run's smallest margin is 0.016.

The first run of this section (ORV-125, four signature sets) judged 24 palettes, 2112 pair results and 5376 row 21 results, with the same smallest margins; teal's sets held none of them. This run replaces it.

## 4. Conflict: the teal set and row 23 (closed by way C)

Row 23 compares each set's `brand.signature` with the families of the contract's four light feedback foregrounds, through `classifyHex`. The contract's light `feedback.success.fg` is `#0B6E4F`, hue 161.21, which the hue bands put in `teal` (150 to 185); dark `#5CC9A3` is 159.08, also `teal`. The teal set's signature must be in `teal`, so row 23 fails for the teal set whatever value it takes, and so for the six palettes that use it. The table's teal values sit as far from success as the band allows while keeping its contrast (177.17 light, 173.08 dark, against 161.21), and pass every other check.

The claim that broke is in the docs, not in the values: ORV-20's rules and bounds lists the feedback families as red, orange, green, blue and yellow, and E5 uses that list, but the contract's success foreground classifies as teal. Three ways out were weighed; way A is chosen (below the table):

<!-- prettier-ignore -->
| Way out | What changes | Cost | Whose |
| --- | --- | --- | --- |
| A. Row 23 judges against E5's list (`red`, `orange`, `yellow`, `green`, `blue`), not the classified family of each feedback foreground | Spec row 23 wording and its test; ADR 0017 and ADR 0021 sentences stay true as written | A teal signature 16 degrees from the success hue passes; the row no longer measures the real feedback values | Spec change, under the owner's POC delegation |
| B. The success foreground moves into `green` (95 to 150) in light and dark | `semantic.json` `feedback.success.*`, a locked group, every profile, `pnpm contrast` output | Contract change outside this card; row 24 (`pnpm contrast` unchanged) no longer holds; needs its own issue and impact list | Owner (contract) |
| C. Teal leaves the signature candidates | ORV-20's rules (`color.signature.teal-cool`, `color.signature.teal-warm-fallback`), its fallbacks, rows 29 and 21 lose six palettes | Changes D9, which the owner kept on its default | Owner (D9) |

**Decision: way A** (ORV-125 comment 10879, under the owner's POC delegation, ADR 0012 decision 4).

- Row 23 judges each set's `brand.signature` against E5's list, `red`, `orange`, `yellow`, `green`, `blue`, not against the family `classifyHex` gives each feedback foreground. Under that reading every set passes, and section 2 stands as written: no value moves and the run is not repeated.
- The limit is recorded with both hues: the success foreground `#0B6E4F` at 161.21 and the teal signature `#0B7570` at 177.17 sit in the same band, `teal` (150 to 185), 15.96 degrees apart. Row 23 no longer measures that pair, so the separation for the teal set rests on that hue distance, not on a family boundary. ADR 0021 (What decision 6 said that still holds) states the limit.
- D9 stays on its default: teal remains a signature candidate. The locked feedback group, `semantic.json` and `pnpm contrast` (row 24) do not change.
- Way C stays open for the owner and blocks nothing: if the owner takes it later, the teal columns of section 2 go and rows 29 and 21 lose six palettes. Way B is not taken; it would need its own issue and impact list.

**Closed: way C** (the owner, ORV-125 comment 10889; ADR 0022; built in ORV-318). Teal left the signature candidates, so the teal columns of section 2 are gone and rows 29 and 21 judge 18 palettes. With no teal signature, no signature shares a feedback foreground's family in light or dark (section 3), so row 23 judges against both E5's list and each feedback foreground's family, and the limit above is retired. The table and the way A bullets stay as the record of what held from comment 10879 until then.

## 5. Build plan

The palette code imports nothing from `packages/design-system` (spec, Rules and bounds). Function behaviour is `palette-output-1`; nothing below adds to it.

### 5.1 Modules and exports

<!-- prettier-ignore -->
| File | Change | Exports |
| --- | --- | --- |
| `packages/intent-engine/src/color-palette.ts` (new) | The palette, its trace (`swatch-sets-1`), the seven checks (`palette-checks-1`), the status (`palette-status-1`) | `buildColorPalette`, `COLOR_SWATCHES`, `PALETTE_ROLES`, `PALETTE_PAIRS` (the spec's impact list) |
| `packages/intent-engine/src/color-fixtures.ts` | The 18 row 29 inputs of section 5.3, so both test files read one list | `COLOR_PALETTE_INPUTS` (new): 18 `ColorInput` values in the order signature, then neutral, then canvas, as in section 5.3 |
| `packages/intent-engine/src/index.ts` | Re-export the new module | `export * from "./color-palette";` |
| `packages/intent-engine/src/color-knowledge.ts` | The one sentence of `color.semantics-separate`, English and Thai (open question 2); id, basis and sources unchanged | None new |

`COLOR_SWATCHES` holds section 2 keyed by decision key, then decision value, then role path, each role `{ light, dark }`: `signature` (`lime`, `cyan`, `magenta`), `neutral` (`cool`, `near`, `warm`), `canvas` (`soft` with no roles, `bright` with light `surface.canvas` only). The check that throws on a bad `swatches` (`palette-output-1`) judges the shape only: every role of its set present with both modes, the value form of `swatch-sets-1`, `focus.ring` equal to `action.primary` and `selection.bg` equal to `surface.selected`. It never judges family or contrast: row 30 passes a lime signature `#FF8A8A` and a near `text.secondary` `#9A99A3` and expects an `invalid` palette with a named failure, not a throw.

`contrastRatio` takes six hex digits without `#` (`palette-checks-1`); the checks strip it before the call.

The module exports more than the four names above; section 7 lists them.

### 5.2 Tests per row

<!-- prettier-ignore -->
| Row | File | Test name (the spec's) | What it reads |
| --- | --- | --- | --- |
| 17 | `packages/intent-engine/src/color-palette.test.ts` | "ORIVILO light reproduces brand spec v1.1" | `orivilo-table-1`; section 2 for the rows marked curated |
| 18 | same | "ORIVILO dark reproduces brand spec v1.1" | Row 18's six values and dark `brand.signature` `#D9F66F` |
| 19 | same | "every value is traceable" | `palette-roles-1`, `swatch-sets-1` trace, `COLOR_KNOWLEDGE_IDS` |
| 20 | same | "an open decision leaves its roles open" | ORV-20 rows 11 and 12 inputs |
| 29 | same | "every check passes on every palette the node can produce" | `COLOR_PALETTE_INPUTS` (section 5.3) and ORIVILO's input; two builds deep-equal |
| 30 | same | "a failed check is named and hides the palette" | Row 30's four inputs; the expected failures are the ones section 3 printed |
| 21 | `packages/design-system/src/tokens/color-node-contrast.test.ts` | "every palette the color node can produce passes the contrast contract" | `buildColorPalette` over `COLOR_PALETTE_INPUTS`; each palette as a runtime `Profile` (section 5.4) |
| 23 | same | "brand stays apart from feedback" | `COLOR_SWATCHES` signature sets judged against E5's list and against the base set's `feedback.*.fg` families in the same mode, light and dark (section 4, way C); the same families for the action and selection checks |
| 32 | same | "the node's roles and pairs match the contract" | `semantic.json` through the base `TokenSet`, `LOCKED_GROUPS`, `semanticPairs` |
| 22 | Mutation proof in the PR | Row 21's test with near light `text.secondary` `#9A99A3` | Expected red: `text.secondary` on `surface.canvas`, light, ratio 2.6 under the design system's one-decimal rounding (2.553 under the engine's) |
| 31 | Mutation proof in the PR | One line per mutant E2, E3, E4 | `color-palette.test.ts` run red, then green |
| 24 | Quality gate output in the G3 packet | `pnpm lint && pnpm typecheck && pnpm test && pnpm contrast && pnpm build` | `pnpm contrast` unchanged from `develop` |

Determinism is proven by row 29 (two builds deep-equal, `fingerprint` included), by E2 inside every build (reversed `lineup` and `rules`, same fingerprint), and by row 31's E2 mutant. Conflicts are proven by row 20 with ORV-20 row 13's tie: a `conflicted` signature leaves the signature roles open and fills no hex; nothing is picked silently.

### 5.3 The 18 inputs of row 29

Each input is ORIVILO's facts (`playful` 65, `structured` 80, as in `color-rules.test.ts`) with `expressive`, `warm` and `premium` as below, and `STAND_IN_LINEUP` plus a two-entry crowd where named. `premium` 70 gives `soft`, 40 gives `bright`. The scratch run of section 3 built these 18 inputs with the rules of ADR 0022 and gave `status: "resolved"` and exactly the named decisions for each, through the rule named: 18 distinct combinations.

<!-- prettier-ignore -->
| Signature | Neutral | `expressive` | `warm` | Crowd added | Signature rule that fires |
| --- | --- | --- | --- | --- | --- |
| lime | cool | 70 | 20 | cyan: `#00B8D9`, `#22C5E8` | `color.signature.lime-cool-fallback` |
| lime | near | 70 | 70 | none | `color.signature.lime-warm` |
| lime | warm | 70 | 80 | none | `color.signature.lime-warm` |
| cyan | cool | 70 | 20 | none | `color.signature.cyan-cool` |
| cyan | near | 70 | 40 | none | `color.signature.cyan-cool` |
| cyan | warm | 70 | 80 | lime: `#C6F432`, `#B5E61D` (ORV-20 row 9) | `color.signature.cyan-warm-fallback` |
| magenta | cool | 30 | 20 | none | `color.signature.magenta-cool` |
| magenta | near | 30 | 70 | none | `color.signature.magenta-warm` |
| magenta | warm | 30 | 80 | none | `color.signature.magenta-warm` |

No crowd is in the family of the signature it leads to, so E1 counts 0 entries for each, as for ORIVILO. The magenta, cool row had a teal crowd while teal was a candidate (it sent the signature to `color.signature.magenta-cool-fallback`); the three teal rows left with it. The deep fallbacks of ADR 0022 reach no new palette, as their values are the lime and cyan sets, so ORV-318's rule tests prove them, not this list.

### 5.4 The runtime profile of row 21

The test turns each palette into a `ProfileSource` and builds a `Profile` over the base sources, as the scratch run did:

- `primitives`: one own primitive per role and mode, each a `$type: "color"` hex, under one ramp name that is not in `primitives.json` (the run used `color.node-palette`).
- `semantic`: each of the 35 roles with `$value: { light, dark }` referencing those primitives; light `border.card` references the base `{color.transparent}`.
- `$decisions`: `shape: "rounded"`, `surfaceTreatment: "flat"`, the base set's own shape and ORIVILO's profile decisions; `validate()` returned no error for any of the 18.
- Then `checkContrast([{ id, set: profile.tokens }])` and `unexplainedColours(profile.tokens)`. A failure message names the profile id, mode, pair and ratio (row 21).

## 6. Impact list

<!-- prettier-ignore -->
| Artifact | Change from these notes | Review needed |
| --- | --- | --- |
| `packages/intent-engine/src/color-palette.ts` | `COLOR_SWATCHES` takes the section 2 values, three signature sets since ORV-318; the output shapes of section 7 | ORV-314 (the board shows these values and reads the shapes of section 7) |
| `packages/intent-engine/src/color-fixtures.ts` | New export `COLOR_PALETTE_INPUTS`, 18 inputs since ORV-318 | Both test files of section 5.2 |
| Spec row 23, ADR 0017 decision 6 (the bullet on the four signature values), ADR 0021 decision 3 (the same bullet as restated), ORV-20 spec Rules and bounds (the sentence under the color rules on the feedback families) | Each said all four signatures sit outside the feedback families; under `classifyHex` the teal set does not (section 4). Way A: row 23, ADR 0021 decision 3 and the ORV-20 sentence now name E5's list and the teal limit; ADR 0017 is superseded on this point by ADR 0021 and is not rewritten | Done: spec row 23 and `teal-success-limit-1`, ADR 0021 decision 3, and the ORV-20 sentence (its changelog lists it). Then way C (ORV-318): ADR 0022 supersedes ADR 0021 decision 3's last two bullets, and the product task revises row 23 and the ORV-20 sentence |
| `docs/specs/ORV-125/spec.md` `orivilo-table-1` | The rows "curated, chosen at G2" now have values (section 2); no "differs" row is added, because no brand spec value failed a contract pair | None; the spec points here |
| `packages/design-system` | Nothing changes; the tests of rows 21, 23 and 32 read it | ORV-14 (E0-5), as the spec's impact list says |

## 7. Output shapes as built

Read from `packages/intent-engine/src/color-palette.ts` as committed in 5240353; the line numbers are that file's. Where the spec fixes a shape, the rule is named; everywhere else the build chose it, and a change to it is a change for ORV-314, which reads these shapes.

### 7.1 The checks

Fixed by `palette-checks-1`: each entry is `{ id, result, judged, failures }` (`PaletteCheck`, lines 432 to 438), and `checks` holds E1, E2, E3, E4, E5, E7, E8 in that order (row 29; lines 661 to 669). Chosen: a failure carries no check id. `PaletteFailure` (lines 424 to 430) is a union with no tag field, so a reader tells failures apart by the `id` of the check that holds them. Failures come in the order the check walks: E3 decisions before roles, E7 and E8 in `PALETTE_PAIRS` order with light before dark.

<!-- prettier-ignore -->
| Id | What `judged` counts | Fields of one failure | Spec or build |
| --- | --- | --- | --- |
| E1 | The `audit.entries` in the signature family, so 0 for ORIVILO; `not-run` with 0 when there is no `brand.signature` (lines 584 to 598) | `{ family, entries }` (lines 425, 597) | `judged`: chosen, read from row 29's "E1 counts 0 lineup entries"; what a failure names: `palette-checks-1`; field names: chosen |
| E2 | Always 1 (line 616) | `{ first, second }`, the fingerprint of this build and of the reversed one (lines 426, 617) | `judged` and field names: chosen; both fingerprints: `palette-checks-1` |
| E3 | The entries of `evaluation.decisions` plus the roles: 38 on a resolved palette, 0 on an invalid rule set, which decides nothing (lines 622 to 632) | `{ item }`, a decision key or a role path (lines 427, 626, 631) | Count and field name: chosen; 0 and pass on an invalid rule set: `palette-checks-1` |
| E4 | The keys in `open`, 0 on an invalid rule set (lines 636 to 645) | `{ key }` when the open key has a decision, `{ key, role }` for each role that lists it, so one key can give several failures (lines 428, 640, 642) | Count and field names: chosen; what a failure names: `palette-checks-1` |
| E5 | 2, the two modes; `not-run` with 0 when there is no `brand.signature` (lines 656 to 659) | `{ mode, hex, family }` (lines 429, 653) | Count and field names: chosen; what a failure names: `palette-checks-1` |
| E7 | Pairs at 4.5 with both roles present, times two modes: 58; `not-run` when 0 (lines 547 to 572) | `PairFailure`: `{ fg, bg, mode, fgHex, bgHex, ratio, floor }`, the hexes with `#`, the ratio in thousandths from `contrastRatio` (lines 413 to 421, 555 to 563) | Count: `palette-checks-1` and row 29; field names: chosen |
| E8 | The same at 3: 30 (lines 547 to 572) | The same as E7 | The same as E7 |

The checks run on the roles before the gate empties them (lines 684, 697), so a failed palette has `roles: {}` and its failures still carry the hexes and ratios (`palette-status-1`). `failedChecks` is typed `PaletteCheckId[]` (line 446).

### 7.2 `contractRoles`, `PALETTE_ROLES` and the exports

- **`contractRoles`** is `Record<string, ContractRole>`, `ContractRole` being `{ because: string[] }` (lines 345, 443). Its keys are `feedback`, `action.destructive`, `action.destructive-hover`, `action.destructive-press`, `text.on-destructive`, `border.error` (lines 347 to 354), each with `because: ["color.semantics-separate"]` (lines 512 to 515). The names and the `because` are `palette-roles-1` and row 19; the record keyed by path is chosen. It is filled on every result, an open or failed palette included (lines 528, 698): chosen.
- **`PALETTE_ROLES`** is `readonly string[]` (line 63): the 15 signature-set roles, then the 20 neutral-set roles, each in the row order of the table in `swatch-sets-1` (lines 16 to 55). The 35 paths are `palette-roles-1`; the order and the plain string type are chosen. The keys of `roles` follow this order, less the roles left open (line 477). The fingerprint sorts object keys (`canonical` in `resolver.ts`), so the order of `roles` never reaches it; the order of `checks` and of `failures` does.
- **Exports beyond the four of section 5.1**, all chosen: `PALETTE_CHECK_IDS` (line 410), and the types `SwatchValue` (65), `Swatches` (68), `ColorPaletteInput` (331), `PaletteRole` (333), `ContractRole` (345), `PalettePair` (356), `PaletteCheckId` (411), `PairFailure` (413), `PaletteFailure` (424), `PaletteCheck` (432) and `ColorPaletteResult` (440). `index.ts` re-exports the module with `export *`.
- **Which throw comes first**, chosen: `swatches` is parsed before `decideColor` reads `facts` and `lineup` (lines 682, 683), so an input bad in both throws the swatch error.
