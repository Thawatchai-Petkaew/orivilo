---
issue: ORV-318 (https://tpetkaew.atlassian.net/browse/ORV-318)
spec: docs/specs/ORV-20/spec.md v1.4 and docs/specs/ORV-125/spec.md v3.1, as on develop d5c4743; product revises both after this note
adr: proposes a new ADR (section 7); ADR 0017 and ADR 0021 are superseded on two points, not rewritten
task: ORV-318-design
author: ds-architect
date: 2026-12-01
---

# ORV-318 tech notes: teal leaves the colour node's signature candidates

The owner took way C of ORV-125 tech.md section 4 on 2026-12-01 (ORV-125 comment 10889): teal is no longer a signature candidate. ORIVILO's own violet is an owner-chosen colour, not a fourth candidate, and is out of this card. No candidate is added; every other default of D9, the thresholds, the hue bands and `classifyHex` stay.

This note holds the three-candidate rule set and why (sections 1 to 3), the scratch run that proves it (section 4), the survey of every place that depends on teal or on four candidates (section 5), stored data (section 6), the contract change (section 7), the build plan (section 8) and the impact list (section 9).

**What is real.** Rule-based, no model. The run of section 4 used the real engine and design-system source of this worktree at d5c4743. The choice between the options of section 2 rests only on hypothesis-grade knowledge entries; section 2 says so plainly.

Line numbers are those of d5c4743. ORV-314 slice 1 is changing `rules.ts`, `color-rules.ts`, `color-palette.ts` and `knowledge.ts` in another worktree, so each line is cited beside its constant, function or rule id; the build starts after that slice merges.

## 1. The rules today, and which lead to teal

`COLOR_RULES` (`color-rules.ts` lines 70 to 109) holds 13 rules: 8 signature rules built by `signatureRule`, 3 neutral and 2 canvas. The signature rules split the axes into four quadrants, band by `expressive` (55 and up is light) and warmth by `warm` (50 and up is warm); in each, a rule at priority 80 names the preferred family and one at 70 its fallback, each `not crowded` on its own family.

<!-- prettier-ignore -->
| Quadrant | Priority 80 (preferred) | Priority 70 (fallback) | Leads to teal |
| --- | --- | --- | --- |
| light, warm | `color.signature.lime-warm` lime | `color.signature.cyan-warm-fallback` cyan | No |
| light, cool | `color.signature.cyan-cool` cyan | `color.signature.lime-cool-fallback` lime | No |
| deep, warm | `color.signature.magenta-warm` magenta | `color.signature.teal-warm-fallback` teal (line 76) | Yes, as the fallback when magenta is crowded |
| deep, cool | `color.signature.teal-cool` teal (line 77) | `color.signature.magenta-cool-fallback` magenta (line 78) | Yes, as the preferred family; its fallback exists only because teal was preferred |

So teal covers the reserved half: it is preferred for every reserved, cool brand and is the way out for every reserved, warm brand whose category crowds magenta. The light band never reaches teal.

## 2. Options for the reserved quadrant

The deep band keeps one deep candidate, magenta (`color.light-chroma-gamut`: light, high-chroma signatures come from the yellow to cyan arc, so lime and cyan are the light sets). Every option keeps the light band as it is, changes no threshold and adds no axis.

Knowledge entries, with their confidence in `color-knowledge.ts`: `color.audit-the-category` 0.6, `color.hue-families` 0.3, `color.roles-before-values` 0.6, `color.expressive-signature` 0.3, `color.light-chroma-gamut` 0.6, `color.warm-leans-hue` 0.3, `color.premium-canvas` 0.3, `color.semantics-separate` 0.7, `color.action-is-functional` 0.3, `color.contrast-computed` 0.85.

<!-- prettier-ignore -->
| Option | Deep, warm (80, then 70) | Deep, cool (80, then 70) | Supported by | Goes against | Preferred family crowded | Brand at expressive 54, warm 49 |
| --- | --- | --- | --- | --- | --- | --- |
| A. The reserved lean decides (recommended) | magenta, then lime | magenta, then cyan | `color.expressive-signature` (0.3): every uncrowded reserved brand keeps a deep signature that carries paper. `color.light-chroma-gamut` (0.6): magenta is the one deep set. `color.warm-leans-hue` (0.3): warmth orders the fallback, lime for warm, cyan for cool. `color.audit-the-category` (0.6): a crowd moves to a free family instead of leaving the signature open. `color.action-is-functional` (0.3): the magenta set's action family is cyan (light `action.primary` `#0A627F`), so a reserved, cool brand still reads cool in its actions, links, selection and focus | `color.warm-leans-hue` read as "cool prefers the cooler candidate": a reserved, cool brand gets the warmer family first. Under a magenta crowd the fallback is a light set, so `color.expressive-signature` gains a clause (section 8.1) | The fallback crosses to a light set: warm gets lime, cool gets cyan. Both crowded: open, as today | magenta |
| B. The cool lean decides (cyan takes teal's two places) | magenta, then cyan | cyan, then magenta | `color.warm-leans-hue` (0.3): cool takes cyan in both bands. `color.hue-families` (0.3): cyan is teal's neighbouring band (teal 150 to 185, cyan 185 to 205), the smallest hue move. `color.audit-the-category` (0.6) | `color.expressive-signature` (0.3) for every uncrowded reserved, cool brand, not only under a crowd: it gets the light cyan set, which carries ink. Its trace would cite that entry while doing the opposite | Deep, warm with magenta crowded crosses to cyan; deep, cool with cyan crowded goes to magenta | cyan |
| C. A third axis the rules already read (`premium` splits deep, cool) | magenta, then cyan | premium 60 and up magenta, else cyan | None: `color.premium-canvas` (0.3) ties premium to the canvas only | Every entry that orders hue; and `personality.premium` becomes a new signature question for reserved, cool brands | As A or B per premium | depends on premium |
| D. Magenta only, no fallback in the deep band | magenta | magenta | `color.expressive-signature` (0.3) in full | `color.audit-the-category` (0.6): a crowded magenta leaves every reserved brand open. `colorCandidates` (`business/expression.ts` lines 81 to 100) needs exactly two fired rules and returns `null`, so `business.color.bothCrowded` has no pair to name | Open (needs-input) | magenta |
| E. A second fallback step at priority 60 (all three candidates in every quadrant) | magenta, lime, then cyan | magenta, cyan, then lime | `color.audit-the-category` (0.6): open only when all three are crowded | `color.expressive-signature` (0.3) in the light band too (magenta for expressive brands). Three rules fire, so `colorCandidates` returns `null` and "Both candidate families" is wrong copy | Next step, then the third | magenta |

**Recommendation: A.** It keeps the band, the first split the rules make, for every uncrowded brand, uses a light set only where a crowd forces it, and keeps one preferred and one fallback in every quadrant, which `colorCandidates`, `colorOutcome` and the copy `business.color.because.fallback` and `business.color.bothCrowded` already assume. **It is a hypothesis.** No entry at 0.7 or more decides between A and B: the two such entries, `color.semantics-separate` (0.7) and `color.contrast-computed` (0.85), support removing teal (the contract's success foreground `#0B6E4F` is in the teal band) and the contrast proof, not the order of the remaining candidates. A rests on entries at 0.3 and 0.6, as the four-candidate set did.

## 3. The recommended set: 13 rules

Removed: `color.signature.teal-warm-fallback`, `color.signature.teal-cool`, `color.signature.magenta-cool-fallback` (its value moves to priority 80, so its id would lie). Added: three. Unchanged: ten. Every signature rule keeps the form `all [expressive band, warm half, not crowded <value>]`; `because` follows the value's set: lime and cyan cite the light list (`SIGNATURE_BECAUSE` plus `color.light-chroma-gamut`, the `LIGHT_BECAUSE` of today), magenta `SIGNATURE_BECAUSE`.

<!-- prettier-ignore -->
| # | Id | Priority | When | Then | State |
| --- | --- | --- | --- | --- | --- |
| 1 | `color.signature.lime-warm` | 80 | expressive ≥ 55, warm ≥ 50, not crowded lime | signature `lime` | Unchanged |
| 2 | `color.signature.cyan-warm-fallback` | 70 | expressive ≥ 55, warm ≥ 50, not crowded cyan | signature `cyan` | Unchanged |
| 3 | `color.signature.cyan-cool` | 80 | expressive ≥ 55, warm ≤ 49, not crowded cyan | signature `cyan` | Unchanged |
| 4 | `color.signature.lime-cool-fallback` | 70 | expressive ≥ 55, warm ≤ 49, not crowded lime | signature `lime` | Unchanged |
| 5 | `color.signature.magenta-warm` | 80 | expressive ≤ 54, warm ≥ 50, not crowded magenta | signature `magenta` | Unchanged |
| 6 | `color.signature.lime-deep-warm-fallback` | 70 | expressive ≤ 54, warm ≥ 50, not crowded lime | signature `lime` | New |
| 7 | `color.signature.magenta-cool` | 80 | expressive ≤ 54, warm ≤ 49, not crowded magenta | signature `magenta` | New |
| 8 | `color.signature.cyan-deep-cool-fallback` | 70 | expressive ≤ 54, warm ≤ 49, not crowded cyan | signature `cyan` | New |
| 9 to 13 | `color.neutral.cool`, `color.neutral.near`, `color.neutral.warm`, `color.canvas.soft`, `color.canvas.bright` | 50 | as today | as today | Unchanged |

- **Counts.** 13 rules, 8 of them signature rules, as today; `checkRuleSet` returns no issue (section 4). ORV-20 row 12's "the other six are false" stays true: for ORIVILO with `lineup: null` rules 1 and 2 wait for `lineup` and six are false.
- **All three families crowded.** Both rules of every quadrant are false, no signature rule fires and none waits: `signature` is open, `open` is `["signature"]`, `status` is `needs-input`, `questions` is `[]` with a lineup and every axis given, and `neutral` and `canvas` are decided. That is ORV-20 row 11 today (the run printed it for expressive 70, warm 70 and expressive 30, warm 30, with and without a teal crowd). `needs-input` still fits, and no status is added: the decision is open and nothing conflicts, and the input it waits for is the person's own colour, which ORV-314 slice 3 holds beside the rules' result (`own-colour-1`); ORIVILO's violet is that case. With one fallback step, two crowded families of a quadrant already open it, as today.
- **The middle of the axes** (stand-in lineup): expressive 50, warm 50 gives magenta (today magenta); 54 and 49 gives magenta (today teal); 54 and 50 magenta; 55 and 49 cyan; 55 and 50 lime. Stored answers take 0, 25, 50, 75 or 100 per axis (`AXIS_VALUES`, `business/foundation.ts` line 22), so a stored brand at the middle point is deep and warm: magenta.

## 4. Proof: the scratch run

Kept outside the repo in `/private/tmp/claude-501/-Users-tawatchaipetkaew-My-Work-NOXIOUS-ORIVILO/1a700de3-9f5f-41df-9e15-cdbbfd48f205/scratchpad/orv-318-design/` (`run.mts`, `grid128.mts`, `fp.mts`, `edge.mts`, `floors.mts`, output `out.txt`). Each imports the worktree's own `decideColor`, `COLOR_RULES`, `buildColorPalette`, `COLOR_SWATCHES`, `PALETTE_PAIRS`, `contrastRatio`, `classifyHex`, `fingerprintOf`, and for row 21 the design system's `tokens` and `semanticPairs`. The options of section 2 are passed as supplied `rules`; nothing in the repo was edited. Run from that folder:

```bash
node "<worktree>/node_modules/.pnpm/tsx@4.23.15/node_modules/tsx/dist/cli.mjs" run.mts "<worktree>"
```

**Fidelity.** The same scripts reproduce today's recorded numbers before they compute the new ones: swatch fingerprint `14ecba3c` (the tripwire in `color-palette.test.ts` line 706), row 21's 5376 results, and the smallest band-edge distance 7.83 (ORV-125 tech.md section 1).

**The grid.** `expressive` 0, 30, 54, 55, 70, 100 or missing (7) × `warm` 0, 25, 26, 49, 50, 74, 75, 100 or missing (9) × `premium` 0, 59, 60, 100 or missing (5) × lineup (17): `null`, or the stand-in lineup plus two entries in each family of every subset of lime, cyan, magenta and teal (16; the crowd of ORV-20 row 9 is the subset {lime}, row 11's is all four). 5355 inputs, each run under today's 13 rules and under the option, then again with ORV-20 row 13's fixture rule (`color.fixture-cyan`, priority 80) added to both.

<!-- prettier-ignore -->
| Set | Rules (signature) | Signature changed | Winning rule changed | Resolved to needs-input | Needs-input to resolved | To conflicted or invalid | Resolved to needs-input with no named reason |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A | 13 (8) | 960 | 1200 | 192 | 192 | 0 | 0 |
| B | 13 (8) | 1080 | 1080 | 192 | 192 | 0 | 0 |
| D | 10 (5) | 840 | 1560 | 384 | 0 | 0 | 0 |
| E | 17 (12) | 1320 | 1560 | 96 | 480 | 0 | 0 |

"Named reason": the lineup and both axes are given, and both families the set names for that band and warmth are crowded. With the row 13 fixture, A, B and D print the same counts (the fixture fires only in the light band, which no option changes); every input conflicted today stays conflicted. Under A no input reaches `teal`, and the values reached are `cyan`, `lime`, `magenta`.

**Every signature change under A** (every axis given; each line holds 12 vectors, 3 expressive values × 4 warm values of the half, with premium folded):

<!-- prettier-ignore -->
| Quadrant | Crowded besides the stand-in's | Today | Under A |
| --- | --- | --- | --- |
| deep, cool | none, lime, cyan, or lime and cyan | teal (`teal-cool`) | magenta (`magenta-cool`) |
| deep, cool | magenta, or lime and magenta | teal (`teal-cool`) | cyan (`cyan-deep-cool-fallback`) |
| deep, cool | cyan and magenta, with or without lime | teal (`teal-cool`) | open |
| deep, cool | teal, with any of lime and cyan | magenta (`magenta-cool-fallback`) | magenta (`magenta-cool`): same value, new rule, `because` "signature" in place of "fallback" |
| deep, cool | magenta and teal, with or without lime | open | cyan (`cyan-deep-cool-fallback`) |
| deep, warm | magenta, or cyan and magenta | teal (`teal-warm-fallback`) | lime (`lime-deep-warm-fallback`) |
| deep, warm | lime and magenta, with or without cyan | teal (`teal-warm-fallback`) | open |
| deep, warm | magenta and teal, with or without cyan | open | lime (`lime-deep-warm-fallback`) |

**Every status change under A** (premium given; with premium missing, `canvas` is open, so the status is `needs-input` either way): the 96 deep, cool inputs (expressive 0, 30 or 54 × warm 0, 25, 26 or 49 × premium 0, 59, 60 or 100 × the two lineups) crowding cyan and magenta go from resolved (teal) to needs-input, and the 96 crowding magenta and teal go the other way, to cyan; the 96 deep, warm inputs (warm 50, 74, 75 or 100) crowding lime and magenta go from resolved (teal) to needs-input, and the 96 crowding magenta and teal go to lime. Each needs-input case names its reason through `colorOutcome`: `bothCrowded` with the pair magenta and cyan, or magenta and lime.

**Palettes under A** (`run.mts`, last part): the 18 inputs of section 8.3 give 18 distinct combinations of signature, neutral and canvas, each through the rule section 8.3 names; every check passes, `status: "resolved"`, E7 judged 58, E8 judged 30, E1 judged 0. `PALETTE_PAIRS`: 44 (29 at 4.5, 15 at 3). 18 × 44 × 2 = 1584 pair results; the smallest margin over a floor is 0.016, `text.on-action` on `action.primary-press`, lime set, dark (ratio 4.516), the same pair ORV-125 tech.md section 3 printed; every pair is at or above its floor plus 0.01.

**Row 21 and row 23 inputs.** `semanticPairs(tokens).length` is 112, so row 21 judges 18 × 112 × 2 = 4032 results. The contract's feedback foregrounds classify in both modes as success `teal` (`#0B6E4F`, `#5CC9A3`), warning `orange`, danger `red`, info `blue`. The remaining signatures are `lime`, `cyan`, `magenta` in both modes, their actions `violet`, `magenta`, `cyan`: none shares a feedback foreground's family, so `teal-success-limit-1` has nothing left to record. The smallest distance from a signature-family or action-family value to a band edge becomes 7.89 degrees (lime light `brand.signature` `#D9F66F`, hue 72.89, edge 65), was 7.83 (teal).

**The repo grid test of section 8.2** (`grid128.mts`): expressive 0, 54, 55, 100 × warm 0, 49, 50, 100 × the 8 subsets of {lime, cyan, magenta} crowded on the stand-in lineup = 128 inputs; 96 decide a signature in {lime, cyan, magenta}, 32 leave it open (per quadrant, its 4 vectors × the 2 subsets that hold both its families), 0 conflicted or invalid, and every result equals the run with reversed rules and lineup, fingerprint included.

## 5. Survey

### 5.1 Searches (whole repo at d5c4743, tracked files, `pnpm-lock.yaml` left out)

<!-- prettier-ignore -->
| # | Command | Hits |
| --- | --- | --- |
| S1 | `git grep -I -i -w teal -- . ':!pnpm-lock.yaml'` | 192 lines in 38 files (196 in 41 without `-w`; the 3 extra files match inside "steals", "StateAlignment" and similar) |
| S2 | `git grep -n -I -E "\b24 (palettes\|inputs\|profiles\|distinct\|decision\|runtime)\|24 palette\|four signature\|4 signature\|4 × 3\|4 x 3\|4\*3\|2112\|2,112\|5376\|5,376\|\b13 (colour\|color) rules\|\b13 rules\|thirteen\|six palettes\|eight signature\|8 signature\|other six\|toHaveLength\(24\)\|toBe\(24\)\|24 \*\|four candidate\|ทั้งสี่"` | 117 lines; 29 are in the colour node's files: 27 are rows of section 5.2, and 2 stay (ORV-20 row 12's "the other six", line 55, and a changelog line, 233). The rest are other counts (byte sizes, twelve nodes and thirteen edges, a 24 px size) |
| S3 | `git grep -n -I -E "signature\.(teal\|magenta\|cyan\|lime)-\|teal-cool\|teal-warm\|magenta-cool-fallback"` | 62 lines in 17 files; the three ids that leave are on 12 of them |
| S4 | `git grep -n -I -E "15 ?(x\|×\|\*) ?4\|\b60 (signature\|values)\|\b120 (values\|cells\|hex)\|four (sets\|signature sets\|columns)\|eighteen\|\b18 palettes"` | 1 line of the colour node (ORV-125 tech.md line 87); the 15 × 8 cells of `SIGNATURE_CELLS` are named nowhere |
| S5 | S1 to S3 on `packages/db`, `packages/auth/src` and `apps/web` | 0 |
| S6 | `git grep -l -E "toMatchSnapshot\|toHaveScreenshot"` and `git ls-files \| grep -E "\.snap$\|__snapshots__"` | 0 |
| S7 | S1 and S2 on the specs of ORV-314 (worktree `orv-314`, with its uncommitted edits) and ORV-317 (worktree `orv-317`, commit bdcb363) | 5 and 5 lines (rows D26 to D30) |

### 5.2 Every place that depends on teal as a candidate or on four candidates

Unchanged means the hit names teal as a hue family or classified colour, which stays. "Product" marks a spec line that product revises after this note; "architect" a line of an ADR or of ORV-125 tech.md.

<!-- prettier-ignore -->
| # | File:line | Constant, test or section | What changes |
| --- | --- | --- | --- |
| C1 | `packages/intent-engine/src/rules.ts:36` | `COLOR_DECISIONS.signature` | `["lime", "cyan", "magenta"]`. Through the type, `Swatches`, `swatchesSchema` (`color-palette.ts` lines 69, 299), `RuleAction` and `actionSchema` follow |
| C2 | `packages/intent-engine/src/color-rules.ts:23` | `COLOR_NODE_VERSION` | `"color-2"` (section 7) |
| C3 | `color-rules.ts:41`, `:56` | `signatureRule` | `to` typed from `COLOR_DECISIONS.signature`; `because` from the value's set, not the band |
| C4 | `color-rules.ts:76` to `:78` | `COLOR_RULES`: `teal-warm-fallback`, `teal-cool`, `magenta-cool-fallback` | Removed; rules 6, 7, 8 of section 3 added |
| C5 | `packages/intent-engine/src/color-knowledge.ts:171` to `:172` | `color.warm-leans-hue` statement, "magenta over teal" | New text, section 8.1 |
| C6 | `color-knowledge.ts:112` to `:113` | `color.expressive-signature` statement | Adds the crowd clause, section 8.1 |
| C7 | `packages/intent-engine/src/color-palette.ts:76` to `:226` | `SIGNATURE_CELLS`, cells 7 and 8 of each of the 15 rows | Removed (90 cells remain of 120). Positional: a row left at 8 cells is silently ignored by `setsOf` today, a route S1 cannot see; section 8.1 adds a guard |
| C8 | `packages/intent-engine/src/color-fixtures.ts:20`, `:36` to `:49`, `:51` to `:55` | `PALETTE_ROWS`, `COLOR_PALETTE_INPUTS` and their comments (rows at 43, 46, 47, 48 name teal) | 9 rows, 18 inputs (section 8.3) |
| C9 | `packages/intent-engine/src/business/expression.ts:22` | `SignatureFamily` comment | "lime, cyan, magenta". The code needs no change: every quadrant keeps two rules, so `colorCandidates` still returns a pair |
| C10 | `packages/intent-engine/src/color-audit.ts:17`, `:30` | `HUE_BANDS`, `CHROMATIC_FAMILIES` | Unchanged: teal stays a family a competitor's colour can fall in, and `{ crowded: "teal" }` stays valid grammar |
| L1 | `packages/design-system/src/i18n/messages/en.ts:861`, `th.ts:854` | `business.color.hypothesis`: "the four candidate colour families", "กลุ่มสีตัวเลือกทั้งสี่" | Changes: "The thresholds and the candidate colour families are ORIVILO's working rules, not a tested method." / "เกณฑ์และกลุ่มสีตัวเลือกเป็นกฎที่ ORIVILO ใช้ทำงาน ยังไม่ใช่วิธีที่ผ่านการทดสอบ" (count-free, so the next change of candidates needs no copy edit) |
| L2 | `en.ts:829`, `th.ts:823` | `business.color.family.teal` | Kept: the lineup's crowded families can still show teal |
| L3 | `en.ts:625`, `th.ts:622` | `hue.teal` of the brand report | Kept: a colour read from a page can still be teal |
| T1 | `packages/intent-engine/src/color-rules.test.ts:76` | "ORIVILO decides lime, near, soft" | `"color-2"` |
| T2 | `color-rules.test.ts:126` | "personality moves signature, neutrals and canvas" (ORV-20 row 10) | `magenta`, from `color.signature.magenta-cool` |
| T3 | `color-rules.test.ts:49` to `:50` | `everyCandidateCrowded` (ORV-20 row 11) | Kept: the crowded list stays `["cyan", "lime", "magenta", "teal"]` and now also shows a teal crowd changes nothing |
| T4 | `packages/intent-engine/src/color-palette.test.ts:353` | "every check passes on every palette the node can produce" (ORV-125 row 29) | `toHaveLength(18)`; line 384's index arithmetic holds for 18 |
| T5 | `color-palette.test.ts:706` | "the curated table is the table of tech.md section 2" | `"302861f9"` (section 4, `fp.mts`); recompute after ORV-314 slice 1 merges |
| T6 | `color-palette.test.ts:754`, `:759` | "a swatch value that breaks swatch-sets-1 throws" | Set `"teal"` becomes `"cyan"`; the cyan set holds the same `selection.bg` values, so `#FCEDF7` and `#3A1831` still break it |
| T7 | `color-palette.test.ts:810` | same test, the shape list | Deletes `magenta` in place of `teal`, and adds `teal = {}` as an extra set that throws |
| T8 | `color-palette.test.ts:559`, `:245` to `:246` | E5 pass list (`#0B7570`); the row 20 lineup | Kept: E5 still does not name teal; the lineup's teal pair is a crowd, not a candidate |
| T9 | `packages/design-system/src/tokens/color-node-contrast.test.ts:103`, `:134` to `:136` | "every palette the color node can produce passes the contrast contract" (ORV-125 row 21) | 18, 18 and `18 * semanticPairs(tokens).length * MODES.length` (4032) |
| T10 | `color-node-contrast.test.ts:140` to `:141`, `:180` to `:184` | "brand stays apart from feedback" (row 23), the `teal-success-limit-1` block | The limit block goes; `sharingFeedbackFamily` is `[]`, judged in light and dark (section 8.2) |
| T11 | `packages/intent-engine/src/business/expression.test.ts:83` | `HEX.teal` | Removed when unused |
| T12 | `expression.test.ts:429`, `:488` to `:492` | W4 "prints W4's six lines", "case 5" | `magenta cool bright`; case 5 named "gives magenta", rule `color.signature.magenta-cool` |
| T13 | `expression.test.ts:549`, `:550`, `:555` | "gives the pair of each band and warmth", "switches at the edges" | `["magenta", "lime"]`, `["magenta", "cyan"]`, `["magenta", "lime"]` |
| T14 | `expression.test.ts:570` to `:571` | "a fallback's preferred is the first candidate" | `[{25, 75}, "magenta", "lime"]`, `[{25, 25}, "magenta", "cyan"]` |
| T15 | `expression.test.ts:589` | "both crowded names the pair in order" | `{ first: "magenta", second: "cyan" }` |
| T16 | `expression.test.ts:91` to `:92`, `business/view.test.ts:1025` to `:1026`, `packages/design-system/src/examples/expression-fixtures.ts:58`, `:66` to `:67` | row 11 lineups | Kept, as T3. The stories that read them use personality point 4 (light, warm) or `FIXTURE_POINTS` (expressive 2, warm 5: deep, warm, magenta), whose results do not change |
| T17 | `packages/intent-engine/src/color-audit.test.ts:20`, `:31`, `:32` | band edges | Unchanged |
| D1 | `docs/specs/ORV-20/spec.md:53` | row 10, "`teal`" | Product: `magenta` from `color.signature.magenta-cool` |
| D2 | `ORV-20/spec.md:54` | row 11 | Product: "lime, cyan and magenta (and teal, no longer a candidate)"; result unchanged |
| D3 | `ORV-20/spec.md:111` | decision table, signature values | Product: `lime`, `cyan`, `magenta` |
| D4 | `ORV-20/spec.md:124`, `:126` | knowledge table gists of `color.expressive-signature` and `color.warm-leans-hue` | Product: the texts of section 8.1 |
| D5 | `ORV-20/spec.md:138` to `:145` | color rules table | Product: section 3's eight signature rules |
| D6 | `ORV-20/spec.md:152` | "All four signature candidates ... teal candidate is not separated" | Product: three candidates sit outside every feedback foreground's family under `classifyHex`, in both modes |
| D7 | `ORV-20/spec.md:216` | decision 7, "Signature candidates: four" | Product: three, teal left by the owner (ORV-125 comment 10889) |
| D7a | `ORV-20/spec.md:156` | Status and output names, `version: "color-1"` | Product: `"color-2"` |
| D7b | `docs/adr/0017-node-scoped-color-decisions.md:62` | decision 4, `version: "color-1"` | Not rewritten: the new ADR records `"color-2"` |
| D8 | `docs/specs/ORV-125/spec.md:21`, `:32`, `:33` | Why and decisions: the known limit, way A, "all 24 palettes" | Product: way C taken; 18 palettes |
| D9 | `ORV-125/spec.md:31`, `:185`, `:197` | "D9 (four signature candidates)" | Product: D9 now three |
| D10 | `ORV-125/spec.md:48`, `:101`, `:175` | row 21 "4 signatures × 3 neutrals × 2 canvases = 24 palettes"; worked example `4*3*2` | Product: 3 × 3 × 2 = 18; `node -e 'console.log(3*3*2)'` |
| D11 | `ORV-125/spec.md:50` | row 23, "The teal set passes under a known limit" | Product: judged against E5's list and each feedback foreground's family, light and dark; no limit |
| D12 | `ORV-125/spec.md:52` | row 29, "signature `lime`, `cyan`, `magenta`, `teal`" and "24 inputs" | Product: three values, 18 inputs |
| D13 | `ORV-125/spec.md:89` | `swatch-sets-1` signature set values | Product: `lime`, `cyan`, `magenta` |
| D14 | `ORV-125/spec.md:132` to `:136`, `:179` | `teal-success-limit-1` and its worked example | Product: removed, or kept as a record that says it ended with way C |
| D15 | `ORV-125/spec.md:195`, `:207`, `:209` | open question 4, impact rows | Product: way C decided |
| D16 | `docs/specs/ORV-125/tech.md:16`, `:23` to `:25` | intro; section 1 bullets: "teal takes magenta", "`magenta` and `teal` are deep", 7.83 degrees | Architect: teal goes; 7.89 degrees, lime light `#D9F66F` |
| D17 | `ORV-125/tech.md:37` to `:53` | section 2.1, the teal columns | Architect: removed |
| D18 | `ORV-125/tech.md:87`, `:96`, `:99`, `:102`, `:103` | section 3, the check run | Architect: the values of section 8.4 |
| D19 | `ORV-125/tech.md:108` to `:126` | section 4 | Architect: a closing line, way C taken in comment 10889, the limit ends; the table stays as the record |
| D20 | `ORV-125/tech.md:142`, `:160` | sections 5.1 and 5.2 (row 23 line) | Architect: three values; row 23 as D11 |
| D21 | `ORV-125/tech.md:168` to `:188`, `:206` | section 5.3 and the impact row | Architect: section 8.3's table |
| D22 | `docs/adr/0017-node-scoped-color-decisions.md:29`, `:78` | decision 1 table, decision 6 last bullet | Not rewritten: the new ADR supersedes the signature row of decision 1 (decision 6 is already superseded by ADR 0021) |
| D23 | `docs/adr/0021-color-node-sets-focus-ring.md:40`, `:41` | decision 3, "All four signature values", the teal limit bullet | Not rewritten: the new ADR supersedes these two bullets |
| D24 | `docs/specs/ORV-298/spec.md:48`, `:259`, `:441`, `:444`; `ORV-298/tech.md:230` | "four candidate colour families"; `business.color.hypothesis` row; W4 "teal cool bright" and its script's order arrays | Product: copy as L1; W4 `magenta cool bright`, orders `["magenta","lime"]` and `["magenta","cyan"]`; the type comment as C9. `:239` (`business.color.family.teal`) kept |
| D25 | `docs/specs/ORV-126/spec.md:420` | "All four ORV-20 signature candidates (lime, cyan, magenta, teal)" | Product: three, (lime, cyan, magenta); the sentence stays true |
| D26 | ORV-314 spec (worktree `orv-314`), row 22 | "each of the 24 palettes", "every one of the 24 signatures" | Product: 18 |
| D27 | ORV-314 spec, D9 bullet under the decisions | "more than four signature candidates" | Product: three. "13 rules" (bounds section) stays true |
| D28 | ORV-317 spec (worktree `orv-317`, bdcb363):46 | row 3 value words "Teal" / "เขียวอมฟ้า" | Product: removed from the palette choice |
| D29 | ORV-317 spec:93, :121 | "The 24 inputs", "all 24 palettes" | Product: 18 |
| D30 | ORV-317 spec:189, :198 | cites `teal-success-limit-1`; W1 expects `4 3 2 24` | Product: drop the rule; W1 `3 3 2 18` |

History, unchanged: `docs/specs/ORV-118/tech.md:547`, `docs/lessons/L-0025-spec-deviation-went-to-review.md:12`, and the changelog lines of the ORV-20 and ORV-125 specs. Unrelated to the colour node (S1 hits of another teal): the port graphic palette (`DESIGN.md:98`, `primitives.json:370`, `semantic.json:1274`, `tokens/generated.css`, `docs/specs/ORV-41/spec.md`), the Friendly profile ramp (`profiles/source/friendly.json`, `profiles/generated.css`, `docs/specs/ORV-221/design.md`), the board's edge colours (`docs/specs/ORV-312/`), the culture check (`docs/specs/ORV-128/spec.md:356`), the hue words (`docs/specs/ORV-266/spec.md:175`), a Tailwind class list (`eslint/no-raw-style-classes.mjs`) and a story's read colours (`brand-report.stories.tsx:672`).

**Routes a search could miss.** Positional cells (C7); ids built by concatenation, `node-${signature}-${neutral}-${canvas}` (`color-node-contrast.test.ts` line 110) and `family[value]` locale lookups, which follow the vocabulary; the index arithmetic of `color-palette.test.ts` lines 384 to 386 and 613; fingerprints, which change with `COLOR_NODE_VERSION` and are pinned only for the swatch table (T5). No snapshot, screenshot baseline or recorded JSON holds a colour outcome (S6).

## 6. Stored data

No stored row holds a signature value, and no migration or compatibility read is needed:

- `business_foundation_entry` holds the answers the rules read, not their result: `identity-frame` axes and the `competitive-frame` lineup (name and hex). Its checks (`packages/db/migrations/0017_lineup_entry.sql`, `business_foundation_entry_lineup` and `_pair`) bound names and hex form only; no check constraint names a family or a signature.
- Decisions are worked out on each read (ORV-298 tech.md section 11, question 2, default (a)): `colorOf` runs `decideColor` on the stored entries every time. No seed, `business_draft` or saved direction holds a colour decision (S5); saved directions replay the profile scope only.
- A competitor's colour that classifies as teal stays teal in the audit: `classifyHex` and the hue bands do not change, and `crowded` may still hold `teal`. No rule reads it any more.
- What a person sees changes on the next view: a stored project whose axes are deep and cool (expressive 0, 25 or 50; warm 0 or 25) shows magenta, or cyan or lime or an open signature under a crowd (section 4), where it showed teal. Nothing records the old result, so nothing disagrees.

## 7. Contract change

- **Vocabulary.** `COLOR_DECISIONS.signature` loses `teal`. ADR 0006's change rules cover additions (keep "1.0") and changes to unknown, priority or ties (bump); a removal is neither. Recommendation: keep `schemaVersion: "1.0"`. No rule is stored: the shipped rules are code, and a rule a caller supplies is parsed per call. After ORV-314 slice 1, which this build waits for, a supplied rule that sets `signature` to `teal` throws a `ZodError` at `then.N.to`, exactly as `violet` does in ORV-314 row 5: refused, never mapped to another value. A supplied `swatches` with a `teal` set throws (strict `swatchesSchema`). Bumping would touch every rule literal in the repo, which ORV-20 row 16 protects.
- **Node version.** `COLOR_NODE_VERSION` becomes `"color-2"`: the same input now gives a different result, and the version is what tells the two apart. Every `decideColor` and `buildColorPalette` fingerprint changes with it.
- **New ADR (the main session dispatches it; this task's write set is this note).** It records: the signature values are lime, cyan and magenta (superseding the signature row of ADR 0017 decision 1 only); removing a node-scoped value keeps "1.0" for the reason above; the node version moves to `"color-2"` (superseding the value ADR 0017 decision 4 names); the deep band's fallback crosses to a light set; and it supersedes ADR 0021 decision 3's last two bullets (four values, the teal limit), whose separation now holds by family in both modes. Neither older ADR is rewritten; each Status line gets a pointer.

## 8. Build plan

One builder, after ORV-314 slice 1 merges. The ORV-20 and ORV-125 spec revisions (product) and the new ADR land first or in the same PR.

### 8.1 Files

<!-- prettier-ignore -->
| File | Constant or function | Change |
| --- | --- | --- |
| `packages/intent-engine/src/rules.ts` | `COLOR_DECISIONS` | `signature: ["lime", "cyan", "magenta"]` |
| `packages/intent-engine/src/color-rules.ts` | `COLOR_NODE_VERSION` | `"color-2"` |
| same | `signatureRule` | `to: ColorDecisionValue<"signature">`; `because: to === "magenta" ? SIGNATURE_BECAUSE : LIGHT_BECAUSE` (the set of the value, `color.light-chroma-gamut`) |
| same | `COLOR_RULES` | The 13 rules of section 3, in its order |
| `packages/intent-engine/src/color-knowledge.ts` | `color.warm-leans-hue` | en: "Warm 50 or more prefers the warmer candidate: lime over cyan in the light band, and lime as the fallback in the deep band; under 50, cyan comes first in the light band and is the fallback in the deep band. Warm also moves neutrals: 25 or less cool, 75 or more warm, near in between." th: "ความอบอุ่น 50 ขึ้นไปเลือกตัวเลือกที่อุ่นกว่า: เขียวมะนาวก่อนฟ้าอมเขียวในกลุ่มสีสว่าง และเขียวมะนาวเป็นตัวสำรองในกลุ่มสีเข้ม ต่ำกว่า 50 ฟ้าอมเขียวมาก่อนในกลุ่มสีสว่างและเป็นตัวสำรองในกลุ่มสีเข้ม ความอบอุ่นยังเลื่อนสีกลาง: 25 ลงไปเย็น 75 ขึ้นไปอุ่น ช่วงกลางใกล้เป็นกลาง" |
| same | `color.expressive-signature` | en: "Expressive 55 or more takes one light, high-chroma signature that carries ink. Under 55, a deep signature that carries paper; magenta is the one deep candidate, and when it is crowded a light candidate stands in, because the crowd outranks the band." th: "แบรนด์ที่มีความโดดเด่น 55 ขึ้นไปใช้สีลายเซ็นสว่างและสดจัดที่รองรับตัวอักษรสีเข้ม ต่ำกว่า 55 ใช้สีลายเซ็นเข้มที่รองรับตัวอักษรสีอ่อน ม่วงแดงเป็นตัวเลือกสีเข้มเพียงตัวเดียว เมื่อม่วงแดงแออัด ตัวเลือกสีสว่างจะมาแทน เพราะความแออัดของหมวดสำคัญกว่าระดับความโดดเด่น". Both entries keep id, kind, basis, confidence 0.3 and sources, as ORV-125 did for `color.semantics-separate` |
| `packages/intent-engine/src/color-palette.ts` | `SIGNATURE_CELLS` | Each of the 15 rows loses its last two cells (teal light, dark) |
| same | `setsOf` | Throws when a row's length is not `values.length * 2`, so a leftover or missing cell fails at load instead of being ignored |
| `packages/intent-engine/src/color-fixtures.ts` | `PALETTE_ROWS`, `COLOR_PALETTE_INPUTS`, comments | Section 8.3; "24" becomes "18", order "(lime, cyan, magenta)" |
| `packages/intent-engine/src/business/expression.ts` | `SignatureFamily` comment | "lime, cyan, magenta"; no code change |
| `packages/design-system/src/i18n/messages/en.ts`, `th.ts` | `business.color.hypothesis` | L1's text, both catalogs in one commit |

### 8.2 Tests

<!-- prettier-ignore -->
| Test | Spec row it proves | New expectation |
| --- | --- | --- |
| `color-rules.test.ts` › "ORIVILO decides lime, near, soft" | ORV-20 row 8 | Unchanged decisions and `overridden`; `version` `"color-2"` |
| › "personality moves signature, neutrals and canvas" | ORV-20 row 10 | expressive 30, warm 30: `magenta` by `color.signature.magenta-cool`; expressive 30, warm 80: `magenta` by `color.signature.magenta-warm` |
| › new: "a crowded magenta moves a reserved brand to a light fallback" | New ORV-20 row (number product's) | Stand-in lineup plus `#D020B0`, `#E030C0`: expressive 30, warm 30 gives `cyan`, priority 70, `color.signature.cyan-deep-cool-fallback`; warm 80 gives `lime`, priority 70, `color.signature.lime-deep-warm-fallback`; `color.signature.magenta-cool` and `-warm` not in `fired` |
| › new: "every band and warmth has a candidate and a fallback" | ORV-20 rows 11, 13, 15 over the grid | Section 4's 128 inputs: 96 decided in {lime, cyan, magenta}, 32 open with `needs-input` and both families of `colorCandidates` crowded, 0 conflicted or invalid, each equal to its run with reversed rules and lineup |
| › new: "teal is not a signature value" | ORV-20 rows 6 and 25 | `COLOR_DECISIONS.signature` is `["lime", "cyan", "magenta"]`; `decisionRuleSchema` rejects a rule setting `signature` to `teal` at `then.0.to`; every `COLOR_RULES` value is in the vocabulary |
| › "every candidate crowded leaves the signature open", "a missing input becomes a question", "a tie is a conflict" | ORV-20 rows 11, 12, 13 | Unchanged |
| `color-palette.test.ts` › "every check passes on every palette the node can produce" | ORV-125 row 29 | 18 inputs (`COLOR_DECISIONS` lengths 3 × 3 × 2); each E7 58, E8 30, E3 38, E1 0 |
| › "the shipped swatches keep each pair above its floor by 0.01" | `swatch-sets-1` margin | 18 × 44 × 2 = 1584 ratios, each at or above its floor plus 0.01 (smallest 0.016) |
| › "the curated table is the table of tech.md section 2" | `swatch-sets-1` | `"302861f9"` |
| › "a swatch value that breaks swatch-sets-1 throws" | `palette-output-1` | T6 and T7 |
| `color-node-contrast.test.ts` › "every palette the color node can produce passes the contrast contract" | ORV-125 row 21 | 18 profiles, all valid; 18 × 112 × 2 = 4032 results, 0 failing; `unexplainedColours` empty |
| › "brand stays apart from feedback" | ORV-125 row 23 | Every set's `brand.signature`, light and dark, outside E5's list and outside each feedback foreground's family in the same mode; `sharingFeedbackFamily` is `[]` |
| `expression.test.ts` W4, candidates, fallback, both crowded | ORV-298 `color-node-1`, W4 | T12 to T15 |

Derivations: 18 = 3 × 3 × 2, the lengths of `COLOR_DECISIONS` after C1; 58 = 29 × 2 and 30 = 15 × 2 from the floors of `PALETTE_PAIRS` (44); 1584 = 18 × 44 × 2; 4032 = 18 × 112 × 2, 112 printed by `semanticPairs(tokens).length`; 38 = 3 decisions + 35 roles (`PALETTE_ROLES`). None depends on teal except the 18.

Determinism is proven by row 29 (two builds deep-equal), E2 inside every build, and the grid test's reversed run. Conflicts are proven by ORV-20 row 13 (unchanged) and the grid test (no conflict across every quadrant and crowd).

### 8.3 The 18 inputs of ORV-125 row 29

ORIVILO's facts with `expressive`, `warm` and `premium` (70 gives `soft`, 40 `bright`), on `STAND_IN_LINEUP` plus a crowd where named. Printed by `run.mts` with no mismatch.

<!-- prettier-ignore -->
| Signature | Neutral | `expressive` | `warm` | Crowd added | Signature rule that fires |
| --- | --- | --- | --- | --- | --- |
| lime | cool | 70 | 20 | cyan: `#00B8D9`, `#22C5E8` | `color.signature.lime-cool-fallback` |
| lime | near | 70 | 70 | none | `color.signature.lime-warm` |
| lime | warm | 70 | 80 | none | `color.signature.lime-warm` |
| cyan | cool | 70 | 20 | none | `color.signature.cyan-cool` |
| cyan | near | 70 | 40 | none | `color.signature.cyan-cool` |
| cyan | warm | 70 | 80 | lime: `#C6F432`, `#B5E61D` | `color.signature.cyan-warm-fallback` |
| magenta | cool | 30 | 20 | none (was teal) | `color.signature.magenta-cool` |
| magenta | near | 30 | 70 | none | `color.signature.magenta-warm` |
| magenta | warm | 30 | 80 | none | `color.signature.magenta-warm` |

The three teal rows leave. The new fallback rules reach no new palette (their values are the lime and cyan sets), so they are proven in `color-rules.test.ts`, not here.

### 8.4 What changes in ORV-125 tech.md, and what its new check run shows

Sections 1 (three bullets, D16), 2.1 (the teal columns), 3 (the run), 4 (a closing line), 5.1 and 5.2 (row 23), 5.3 (section 8.3's table) and 6 change; section 7 does not. The new run of section 3 must show: 18 palettes (3 signature sets × 3 neutral sets × 2 canvases); 18 × 44 × 2 = 1584 judged, every remaining palette at or above its floor plus 0.01, smallest 0.016 at floor 4.5 and 0.362 at floor 3 (both unchanged; neither is in the teal set); 18 profiles, 4032 results, 0 failing; action families violet, magenta, cyan; row 23 with no conflict, in light and dark.

### 8.5 Mutation proofs the PR records

<!-- prettier-ignore -->
| # | Mutant | Expected red |
| --- | --- | --- |
| M1 | `color.signature.magenta-cool` sets `teal` | `pnpm typecheck`; "teal is not a signature value" |
| M2 | `color.signature.cyan-deep-cool-fallback` at priority 80 | "every band and warmth has a candidate and a fallback" (deep, cool inputs conflicted) |
| M3 | `color.signature.lime-deep-warm-fallback` removed | "a crowded magenta moves a reserved brand to a light fallback"; `colorCandidates` returns `null` for deep, warm (T13) |
| M4 | The magenta set's light `brand.signature` set to `#0B7570` | "brand stays apart from feedback" (shares `teal` with success), while E5 still passes: row 23 measures what E5 does not |
| M5 | `COLOR_NODE_VERSION` left at `"color-1"` | "ORIVILO decides lime, near, soft" |
| M6 | One `SIGNATURE_CELLS` row keeps its 8 cells | Module load throws (the `setsOf` guard) |

ORV-125 rows 22 and 31 (the `text.secondary` mutant; the E2, E3, E4 mutants) are re-run on the new head as recorded.

## 9. Impact list

<!-- prettier-ignore -->
| Artifact | Change | Review needed |
| --- | --- | --- |
| Rule grammar (`decisionRuleSchema`, `actionSchema`) | `signature` accepts three values; `schemaVersion` stays "1.0" | New ADR (section 7); ADR 0006's change rules gain the removal case through it |
| `decideColor`, `COLOR_RULES`, `COLOR_NODE_VERSION` | Section 3; `color-2`; every fingerprint changes | ORV-20 spec (D1 to D7) |
| `buildColorPalette`, `COLOR_SWATCHES`, `COLOR_PALETTE_INPUTS` | Three signature sets, 18 palettes; no value of the remaining sets moves | ORV-125 spec and tech.md (D8 to D21) |
| Knowledge entries `color.warm-leans-hue`, `color.expressive-signature` | Statement text only | ORV-317 renders entries (in design) |
| Profiles, recipes, tokens, `DECISION_VOCABULARY`, `pnpm contrast` | None: the node adds no token and changes no profile | None |
| Components | None | None |
| Screens: the board's Colour node and the guidebook's colour item (ORV-298, ORV-302) | A deep, cool project shows magenta; a reserved brand under a magenta crowd shows a light fallback; `business.color.hypothesis` copy (L1) | ORV-298 spec (D24); stories unchanged (T16) |
| ORV-314 slices 2 to 4, ORV-317 palette page | Read three candidates and 18 palettes from the engine; literal counts in their specs | D26 to D30 |
| Stored data | None (section 6) | None |
