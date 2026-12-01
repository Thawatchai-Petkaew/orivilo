---
issue: ORV-318 (https://tpetkaew.atlassian.net/browse/ORV-318)
spec: docs/specs/ORV-318/spec.md v1 and docs/specs/ORV-125/spec.md v4, both written by the product task beside this note; docs/specs/ORV-20/spec.md at the revision that task gives it
adr: ADR 0022 (teal leaves the signature candidates); it supersedes the signature row of ADR 0017 decision 1, the value of ADR 0017 decision 4 and the last two bullets of ADR 0021 decision 3
task: ORV-318-design (sections 1 to 9); ORV-318-adr-tech (re-anchored on cad06ba, ADR 0022, the second run)
author: ds-architect
date: 2026-12-01
---

# ORV-318 tech notes: teal leaves the colour node's signature candidates

The owner took way C of ORV-125 tech.md section 4 on 2026-12-01 (ORV-125 comment 10889): teal is no longer a signature candidate. ORIVILO's own violet is an owner-chosen colour, not a fourth candidate, and is out of this card. The owner chose option A of section 2 as the base rule set (ORV-318 comment 10895). The owner added that industry and competitor colours should vary the choice later, which is ORV-316's to design (ADR 0022, Consequences). No candidate is added; every other default of D9, the thresholds, the hue bands and `classifyHex` stay.

This note holds the three-candidate rule set and why (sections 1 to 3), the scratch runs that prove it (section 4), the survey of every place that depends on teal or on four candidates (section 5), stored data (section 6), the contract change (section 7), the build plan (section 8) and the impact list (section 9).

**What is real.** Rule-based, no model. Two scratch runs used the real source of this worktree; nothing in the repo was edited by either. The first, at `d5c4743`, passed the options as supplied rules. The second, at `cad06ba`, applied the build of section 8 to a scratch copy and ran that copy's own tests. The choice between the options of section 2 rests only on hypothesis-grade knowledge entries; section 2 says so plainly.

**Anchors.** Line numbers are those of `cad06ba`: this branch, with `develop` at `fbdc5af` merged in, so ORV-314 slice 1 (supplied rules parsed and bounded, frozen colour tables) is in. Each line is cited beside its constant, function, rule id or test name, so a later shift can be found again.

## 1. The rules today, and which lead to teal

`COLOR_RULES` (`color-rules.ts` lines 73 to 112) holds 13 rules: 8 signature rules built by `signatureRule` (lines 38 to 61), 3 neutral and 2 canvas. The signature rules split the axes into four quadrants: band by `expressive` (55 and up is light) and warmth by `warm` (50 and up is warm). In each, a rule at priority 80 names the preferred family and one at 70 its fallback, each `not crowded` on its own family.

<!-- prettier-ignore -->
| Quadrant | Priority 80 (preferred) | Priority 70 (fallback) | Leads to teal |
| --- | --- | --- | --- |
| light, warm | `color.signature.lime-warm` lime | `color.signature.cyan-warm-fallback` cyan | No |
| light, cool | `color.signature.cyan-cool` cyan | `color.signature.lime-cool-fallback` lime | No |
| deep, warm | `color.signature.magenta-warm` magenta | `color.signature.teal-warm-fallback` teal (line 79) | Yes, as the fallback when magenta is crowded |
| deep, cool | `color.signature.teal-cool` teal (line 80) | `color.signature.magenta-cool-fallback` magenta (line 81) | Yes, as the preferred family; its fallback exists only because teal was preferred |

So teal covers the reserved half: it is preferred for every reserved, cool brand and is the way out for every reserved, warm brand whose category crowds magenta. The light band never reaches teal.

## 2. Options for the reserved quadrant

The deep band keeps one deep candidate, magenta (`color.light-chroma-gamut`: light, high-chroma signatures come from the yellow to cyan arc, so lime and cyan are the light sets). Every option keeps the light band as it is, changes no threshold and adds no axis.

Knowledge entries, with their confidence in `color-knowledge.ts`: `color.audit-the-category` 0.6, `color.hue-families` 0.3, `color.roles-before-values` 0.6, `color.expressive-signature` 0.3, `color.light-chroma-gamut` 0.6, `color.warm-leans-hue` 0.3, `color.premium-canvas` 0.3, `color.semantics-separate` 0.7, `color.action-is-functional` 0.3, `color.contrast-computed` 0.85.

<!-- prettier-ignore -->
| Option | Deep, warm (80, then 70) | Deep, cool (80, then 70) | Supported by | Goes against | Preferred family crowded | Brand at expressive 54, warm 49 |
| --- | --- | --- | --- | --- | --- | --- |
| A. The reserved lean decides (**the owner's choice**, ORV-318 comment 10895) | magenta, then lime | magenta, then cyan | `color.expressive-signature` (0.3): every uncrowded reserved brand keeps a deep signature that carries paper. `color.light-chroma-gamut` (0.6): magenta is the one deep set. `color.warm-leans-hue` (0.3): warmth orders the fallback, lime for warm, cyan for cool. `color.audit-the-category` (0.6): a crowd moves to a free family instead of leaving the signature open. `color.action-is-functional` (0.3): the magenta set's action family is cyan (light `action.primary` `#0A627F`), so a reserved, cool brand still reads cool in its actions, links, selection and focus | `color.warm-leans-hue` read as "cool prefers the cooler candidate": a reserved, cool brand gets the warmer family first. Under a magenta crowd the fallback is a light set, so `color.expressive-signature` gains a clause (section 8.1) | The fallback crosses to a light set: warm gets lime, cool gets cyan. Both crowded: open, as today | magenta |
| B. The cool lean decides (cyan takes teal's two places) | magenta, then cyan | cyan, then magenta | `color.warm-leans-hue` (0.3): cool takes cyan in both bands. `color.hue-families` (0.3): cyan is teal's neighbouring band (teal 150 to 185, cyan 185 to 205), the smallest hue move. `color.audit-the-category` (0.6) | `color.expressive-signature` (0.3) for every uncrowded reserved, cool brand, not only under a crowd: it gets the light cyan set, which carries ink. Its trace would cite that entry while doing the opposite | Deep, warm with magenta crowded crosses to cyan; deep, cool with cyan crowded goes to magenta | cyan |
| C. A third axis the rules already read (`premium` splits deep, cool) | magenta, then cyan | premium 60 and up magenta, else cyan | None: `color.premium-canvas` (0.3) ties premium to the canvas only | Every entry that orders hue; and `personality.premium` becomes a new signature question for reserved, cool brands | As A or B per premium | depends on premium |
| D. Magenta only, no fallback in the deep band | magenta | magenta | `color.expressive-signature` (0.3) in full | `color.audit-the-category` (0.6): a crowded magenta leaves every reserved brand open. `colorCandidates` (`business/expression.ts` lines 81 to 100) needs exactly two fired rules and returns `null`, so `business.color.bothCrowded` has no pair to name | Open (needs-input) | magenta |
| E. A second fallback step at priority 60 (all three candidates in every quadrant) | magenta, lime, then cyan | magenta, cyan, then lime | `color.audit-the-category` (0.6): open only when all three are crowded | `color.expressive-signature` (0.3) in the light band too (magenta for expressive brands). Three rules fire, so `colorCandidates` returns `null` and "Both candidate families" is wrong copy | Next step, then the third | magenta |

**Why A was recommended, and the owner chose it.** It keeps the band, the first split the rules make, for every uncrowded brand. It uses a light set only where a crowd forces it. It keeps one preferred and one fallback in every quadrant, which `colorCandidates`, `colorOutcome` and the copy `business.color.because.fallback` and `business.color.bothCrowded` already assume. **It is a hypothesis.** No entry at 0.7 or more decides between A and B. The two such entries, `color.semantics-separate` (0.7) and `color.contrast-computed` (0.85), support removing teal (the contract's success foreground `#0B6E4F` is in the teal band) and the contrast proof, not the order of the remaining candidates. A rests on entries at 0.3 and 0.6, as the four-candidate set did.

## 3. The chosen set: 13 rules

Removed: `color.signature.teal-warm-fallback`, `color.signature.teal-cool`, `color.signature.magenta-cool-fallback` (its value moves to priority 80, so its id would lie). Added: three. Unchanged: ten. Every signature rule keeps the form `all [expressive band, warm half, not crowded <value>]`. `because` follows the value's set: lime and cyan cite the light list (`SIGNATURE_BECAUSE` plus `color.light-chroma-gamut`, the `LIGHT_BECAUSE` of today), magenta `SIGNATURE_BECAUSE`.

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

- **Counts.** 13 rules, 8 of them signature rules, as today; `checkRuleSet` returns no issue (section 4). ORV-20 row 12's "the other six are false" stays true: for ORIVILO with `lineup: null` rules 1 and 2 wait for `lineup` and six are false. `engine-bounds-1`'s "about five times the 13 rules the node ships" (`color-rules.ts` line 143) stays true.
- **All three families crowded.** Both rules of every quadrant are false, no signature rule fires and none waits. `signature` is open, `open` is `["signature"]` and `status` is `needs-input`. `questions` is `[]` with a lineup and every axis given, and `neutral` and `canvas` are decided. That is ORV-20 row 11 today. `needs-input` still fits, and no status is added: the decision is open and nothing conflicts. The input it waits for is the person's own colour, which ORV-314 slice 3 holds beside the rules' result (`own-colour-1`); ORIVILO's violet is that case. With one fallback step, two crowded families of a quadrant already open it, as today.
- **The middle of the axes** (stand-in lineup): expressive 50, warm 50 gives magenta (today magenta); 54 and 49 gives magenta (today teal); 54 and 50 magenta; 55 and 49 cyan; 55 and 50 lime. Stored answers take 0, 25, 50, 75 or 100 per axis (`AXIS_VALUES`, `business/foundation.ts` line 22), so a stored brand at the middle point is deep and warm: magenta.

## 4. Proof: two scratch runs

Both runs live outside the repo, in `/private/tmp/claude-501/-Users-tawatchaipetkaew-My-Work-NOXIOUS-ORIVILO/1a700de3-9f5f-41df-9e15-cdbbfd48f205/scratchpad/orv-318-design/`, and are run with the worktree's `tsx` (`node_modules/.pnpm/tsx@4.23.15/node_modules/tsx/dist/cli.mjs`).

<!-- prettier-ignore -->
| Run | At | Files | What it does |
| --- | --- | --- | --- |
| 1, the design | `d5c4743` | `run.mts`, `grid128.mts`, `fp.mts`, `edge.mts`, `floors.mts`, output `out.txt` | Imports the worktree's engine and design-system source and passes options A, B, D and E as supplied `rules` |
| 2, the build applied | `cad06ba` | `adr-run/`: `apply_source.py` and `apply_tests.py` (the build of section 8 on a scratch copy, `adr-run/repo`, its own git history `ea4dc4f`, `b6b7c18`, `311e123`), `run.mts` (old source against the copy), `runB.mts` (A and B as supplied rules), `mutate.sh` (section 8.5), `survey.sh` (section 5.1), outputs `out.txt`, `outB.txt` | Runs the copy's own test suites and compares the copy with this branch's source |

**Fidelity.** Run 2 reproduced today's recorded numbers from this branch's own source before it computed the new ones: signature values `lime`, `cyan`, `magenta`, `teal`; `COLOR_NODE_VERSION` `color-1`; swatch fingerprint `14ecba3c` (the tripwire in `color-palette.test.ts` line 718); 24 `COLOR_PALETTE_INPUTS`; the smallest band-edge distance 7.83 (teal light `#0B7570`). Every number of run 1 that run 2 also computed came out the same, so run 1's tables below stand as written.

**The grid.** The grid has 5355 inputs. `expressive` takes 0, 30, 54, 55, 70, 100 or missing (7); `warm` takes 0, 25, 26, 49, 50, 74, 75, 100 or missing (9); `premium` takes 0, 59, 60, 100 or missing (5). The lineup is `null`, or the stand-in lineup plus two entries in each family of every subset of lime, cyan, magenta and teal (17 in all; ORV-20 row 9's crowd is the subset {lime}, row 11's is all four). Each input runs under today's 13 rules and under the option, then again with ORV-20 row 13's fixture rule (`color.fixture-cyan`, priority 80) added to both. Run 2 printed A from the scratch copy's shipped rules and A and B again as supplied rules; all three agree with run 1.

<!-- prettier-ignore -->
| Set | Rules (signature) | Signature changed | Winning rule changed | Resolved to needs-input | Needs-input to resolved | To conflicted or invalid | Resolved to needs-input with no named reason |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A (chosen) | 13 (8) | 960 | 1200 | 192 | 192 | 0 | 0 |
| B | 13 (8) | 1080 | 1080 | 192 | 192 | 0 | 0 |
| D | 10 (5) | 840 | 1560 | 384 | 0 | 0 | 0 |
| E | 17 (12) | 1320 | 1560 | 96 | 480 | 0 | 0 |

"Named reason": the lineup and both axes are given, and both families the set names for that band and warmth are crowded. Run 2 also checked that `colorOutcome` gives `bothCrowded` for each of A's 192. With the row 13 fixture, A prints the same counts, and the 480 inputs conflicted today stay conflicted (the fixture fires only in the light band, which no option changes). Under A no input reaches `teal`; the values reached are `cyan`, `lime`, `magenta`. Run 2's transitions under A: teal to magenta 240, teal to cyan 120, teal to lime 120, teal to open 240, open to cyan 120, open to lime 120.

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

**Every status change under A** (premium given; with premium missing, `canvas` is open, so the status is `needs-input` either way). There are 96 deep, cool inputs: expressive 0, 30 or 54 × warm 0, 25, 26 or 49 × premium 0, 59, 60 or 100 × the two lineups. Those crowding cyan and magenta go from resolved (teal) to needs-input, and the 96 crowding magenta and teal go the other way, to cyan. The 96 deep, warm inputs (warm 50, 74, 75 or 100) crowding lime and magenta go from resolved (teal) to needs-input, and the 96 crowding magenta and teal go to lime. Each needs-input case names its reason through `colorOutcome`: `bothCrowded` with the pair magenta and cyan, or magenta and lime.

**Palettes under A** (run 2, through the copy's `buildColorPalette`): the 18 inputs of section 8.3 give 18 distinct combinations of signature, neutral and canvas, each through the rule section 8.3 names. Every check passes, `status` is `"resolved"`, and E7 judged 58, E8 30, E3 38, E1 0, E5 2, E2 1. `PALETTE_PAIRS`: 44 (29 at 4.5, 15 at 3). 18 × 44 × 2 = 1584 pair results; every pair is at or above its floor plus 0.01. The smallest margin at floor 4.5 is 0.016: `text.on-action` `#16151D` on `action.primary-press` `#9A63E0`, lime set, dark (ratio 4.516). At floor 3 it is 0.362: `border.control` `#7E8693` on `surface.canvas` `#F3F5F8`, cool set, `soft`, light (ratio 3.362). Both are the margins ORV-125 tech.md section 3 printed for 24 palettes (`floors.mts` rerun on `cad06ba`).

**Rows 21 and 23** (run 2, the copy's design-system source). `semanticPairs(tokens).length` is 112. 18 profiles, `validate()` empty for each; 18 × 112 × 2 = 4032 results, 0 failing; `unexplainedColours` empty. The smallest engine margin on a contract-kept pair is 0.115 (`status.stale` `#B54708` on warm `surface.sunken` `#F1ECE4`, light), as before. The feedback foregrounds classify in both modes as success `teal` (`#0B6E4F`, `#5CC9A3`), warning `orange`, danger `red` and info `blue`. The remaining signatures are `lime`, `cyan`, `magenta` in both modes, and their actions, hovers and presses `violet`, `magenta`, `cyan`. None shares a feedback foreground's family in the same mode, so `teal-success-limit-1` has nothing left to record. The smallest distance from a signature-family or action-family value to a band edge becomes 7.89 degrees (lime light `brand.signature` `#D9F66F`, hue 72.89, edge 65); it was 7.83 (teal).

**What a supplied teal gives after the change** (run 2): `decisionRuleSchema.parse` of a rule setting `signature` to `teal` throws a `ZodError` at `then.0.to` ("Invalid option: expected one of lime, cyan, magenta"). Through `decideColor` and `buildColorPalette`, as `rules[0]`, it throws at `rules.0.then.0.to`. On this branch today the same rule parses and wins with `teal`. A `swatches` with a `teal` set added throws at `signature` (unrecognized key). `{ not: { crowded: "teal" } }` still parses.

**The grid test of section 8.2** (run 2, as a test in the copy): expressive 0, 54, 55, 100 × warm 0, 49, 50, 100 × the 8 subsets of {lime, cyan, magenta} crowded on the stand-in lineup gives 128 inputs. 96 decide a signature in {lime, cyan, magenta} and 32 leave it open, each with both families of `colorCandidates` crowded. 0 are conflicted or invalid, and every result equals the run with reversed rules and lineup, fingerprint included.

**The copy's suites with the build applied** (run 2). `packages/intent-engine`: 2481 tests, 2479 pass. The 2 that fail also fail before any edit, because the copy holds no `apps/` tree: `business-read.test.ts` and `positioning-draft.test.ts` › "of the source files under packages and apps, only ... reads it". `tsc --noEmit` on the copy exits 0. `packages/design-system` (node project): `color-node-contrast.test.ts` passes; `business-strings.test.ts` fails exactly on the coupling of section 8.2 (T21).

## 5. Survey

### 5.1 Searches (tracked files, `pnpm-lock.yaml` left out; `survey.sh` at each revision)

<!-- prettier-ignore -->
| # | Command | Hits at `d5c4743` | Hits at `cad06ba` | What the new hits are |
| --- | --- | --- | --- | --- |
| S1 | `git grep -I -i -w teal <rev> -- . ':!pnpm-lock.yaml'` | 192 lines in 38 files (196 in 41 without `-w`; the extra files match inside other words) | 273 lines in 47 files (277 in 50 without `-w`) | This note, 68; seven ORV-315 knowledge files (`K-0414`, `K-0415`, `K-0417`, `K-0419`, `K-0420`, `K-0421`, `K-0422`), 8 lines naming a third-party palette's teal, unrelated; the ORV-314 spec, 3; `color-rules.test.ts`, 2 (T18) |
| S2 | `git grep -n -I -E "\b24 (palettes\|inputs\|profiles\|distinct\|decision\|runtime)\|24 palette\|four signature\|4 signature\|4 × 3\|4 x 3\|4\*3\|2112\|2,112\|5376\|5,376\|\b13 (colour\|color) rules\|\b13 rules\|thirteen\|six palettes\|eight signature\|8 signature\|other six\|toHaveLength\(24\)\|toBe\(24\)\|24 \*\|four candidate\|ทั้งสี่" <rev>` | 117 lines; 29 in the colour node's files: 27 are rows of section 5.2, and 2 stay (ORV-20 row 12's "the other six", line 55, and a changelog line, 233) | 139 lines | This note, 17; the ORV-314 spec, 3 (D26, D27 and a changelog line); `K-0418` and `K-0449`, 1 each, unrelated |
| S3 | `git grep -n -I -E "signature\.(teal\|magenta\|cyan\|lime)-\|teal-cool\|teal-warm\|magenta-cool-fallback" <rev>` | 62 lines in 17 files; the three ids that leave are on 12 lines in 4 files | 101 lines in 19 files; the three ids on 23 lines in 5 files | This note, 38 (11 with the three ids); the ORV-314 spec, 1 |
| S4 | `git grep -n -I -E "15 ?(x\|×\|\*) ?4\|\b60 (signature\|values)\|\b120 (values\|cells\|hex)\|four (sets\|signature sets\|columns)\|eighteen\|\b18 palettes" <rev>` | 33 lines, none in the colour node's files. Run 1 named ORV-125 tech.md line 87 here; that line is an S2 hit ("4 signature"), not an S4 one. The 15 × 8 cells of `SIGNATURE_CELLS` are named nowhere | 34 lines | This note, 1 |
| S5 | S1 to S3 on `packages/db`, `packages/auth/src` and `apps/web` | S1 0, S3 0. S2 8, all other counts: "thirteen" in grapheme-length tests (`packages/auth/src/foundation.integration.test.ts`, `apps/web/app/business/foundation-actions.test.ts`) and a cookie age `60 * 60 * 24 * 365` (`apps/web/i18n/actions.ts`). Run 1 reported 0 for all three | The same | None |
| S6 | `git grep -l -E "toMatchSnapshot\|toHaveScreenshot" <rev> -- . ':!docs'` and `git ls-tree -r --name-only <rev> \| grep -E "\.snap$\|__snapshots__"` | 0 and 0 | 0 and 0 | None outside docs (this note's own S6 row is the one docs hit) |
| S7 | S1 and S2 on the ORV-317 spec and design (worktree `orv-317`, now at `e34b24d`) | Run 1: 5 lines of the ORV-317 spec at `bdcb363` | Spec lines 46, 93, 121, 189, 198; design lines 64, 70, 156 (D28 to D31) | ORV-317's design, added at `e34b24d` |
| S8 | `git grep -n -I -E "เขียวน้ำทะเล\|เขียวอมฟ้า\|เขียวอมน้ำเงิน\|ทั้งสี่" <rev>` (new: the Thai words for teal and "all four") | 8 lines in 5 files | 11 lines in 6 files | This note, 3. The colour node's own: C5's Thai line (`color-knowledge.ts` line 172, "ม่วงแดงก่อนเขียวน้ำทะเล"), L1's Thai line (`th.ts` line 854), L2 and L3, D24 (`ORV-298/spec.md` lines 239, 259) |

### 5.2 Every place that depends on teal as a candidate or on four candidates

Unchanged means the hit names teal as a hue family or classified colour, which stays. "Product" marks a spec line that product revises; "architect" a line of an ADR or tech notes, done in the commit that brings this note to `cad06ba` unless the row says otherwise.

<!-- prettier-ignore -->
| # | File:line at `cad06ba` | Constant, test or section | What changes |
| --- | --- | --- | --- |
| C1 | `packages/intent-engine/src/rules.ts:48` | `COLOR_DECISIONS.signature` (lines 47 to 51) | `["lime", "cyan", "magenta"]`. Through the type, `SignatureValue` and `Swatches` (`color-palette.ts` lines 66, 75), `swatchesSchema` (line 304, `bySet` at 306), `RuleAction` and `actionSchema` (`rules.ts` lines 266 to 274) follow |
| C2 | `packages/intent-engine/src/color-rules.ts:26` | `COLOR_NODE_VERSION` | `"color-2"` (section 7) |
| C3 | `color-rules.ts:44`, `:59` | `signatureRule`, its `to` and `because` | `to` typed `ColorDecisionValue<"signature">`; `because` from the value's set, not the band |
| C4 | `color-rules.ts:79` to `:81` | `COLOR_RULES`: `teal-warm-fallback`, `teal-cool`, `magenta-cool-fallback` | Removed; rules 6, 7, 8 of section 3 added in their place |
| C5 | `packages/intent-engine/src/color-knowledge.ts:172` to `:173` | `color.warm-leans-hue` statement (id at line 169), "magenta over teal" | New text, section 8.1 |
| C6 | `color-knowledge.ts:113` to `:114` | `color.expressive-signature` statement (id at line 110) | Adds the crowd clause, section 8.1 |
| C7 | `packages/intent-engine/src/color-palette.ts:83` to `:234` | `SIGNATURE_CELLS`, cells 7 and 8 of each of the 15 rows | Removed (90 cells remain of 120). Positional: a row left at 8 cells is silently ignored by `setsOf` (line 259) today, a route S1 cannot see; section 8.1 adds a guard |
| C8 | `packages/intent-engine/src/color-fixtures.ts:20`, `:36` to `:49`, `:51` to `:55` | `paletteFacts` comment, `PALETTE_ROWS`, the `COLOR_PALETTE_INPUTS` comment (rows at 43, 46, 47, 48 name teal) | 9 rows, 18 inputs (section 8.3) |
| C9 | `packages/intent-engine/src/business/expression.ts:22` | `SignatureFamily` comment | "lime, cyan, magenta". The code needs no change: every quadrant keeps two rules, so `colorCandidates` (lines 81 to 100) still returns a pair |
| C10 | `packages/intent-engine/src/color-audit.ts:11`, `:24` | `HUE_BANDS`, `CHROMATIC_FAMILIES` | Unchanged: teal stays a family a competitor's colour can fall in, and `{ crowded: "teal" }` stays valid grammar |
| L1 | `packages/design-system/src/i18n/messages/en.ts:861`, `th.ts:854` | `business.color.hypothesis`: "the four candidate colour families", "กลุ่มสีตัวเลือกทั้งสี่" | Changes: "The thresholds and the candidate colour families are ORIVILO's working rules, not a tested method." / "เกณฑ์และกลุ่มสีตัวเลือกเป็นกฎที่ ORIVILO ใช้ทำงาน ยังไม่ใช่วิธีที่ผ่านการทดสอบ" (count-free, so the next change of candidates needs no copy edit). Lands with D24 (T21) |
| L2 | `en.ts:829`, `th.ts:823` | `business.color.family.teal` | Kept: the lineup's crowded families can still show teal |
| L3 | `en.ts:625`, `th.ts:622` | `hue.teal` of the brand report | Kept: a colour read from a page can still be teal |
| T1 | `packages/intent-engine/src/color-rules.test.ts:81` | "ORIVILO decides lime, near, soft" | `"color-2"` |
| T2 | `color-rules.test.ts:131` | "personality moves signature, neutrals and canvas" (ORV-20 row 10) | `magenta`, from `color.signature.magenta-cool` |
| T3 | `color-rules.test.ts:54` to `:55`, `:155` | `everyCandidateCrowded` (ORV-20 row 11) | Kept: the crowded list stays `["cyan", "lime", "magenta", "teal"]` and now also shows a teal crowd changes nothing |
| T4 | `packages/intent-engine/src/color-palette.test.ts:371` | "every check passes on every palette the node can produce" (ORV-125 row 29) | `toHaveLength(18)`; the index arithmetic at lines 400 to 404 (`Math.floor(at / 6)`) holds for 18, and so does line 622's in "the canvas decision sets the light surface.canvas only" |
| T5 | `color-palette.test.ts:718` | "the curated table is the table of tech.md section 2" | `"302861f9"` (run 2, on the copy's own `COLOR_SWATCHES`) |
| T6 | `color-palette.test.ts:766`, `:771` | "a swatch value that breaks swatch-sets-1 throws, and bad facts throw" | Set `"teal"` becomes `"cyan"`; the cyan set holds the same `selection.bg` values, so `#FCEDF7` and `#3A1831` still break it |
| T7 | `color-palette.test.ts:822` | same test, the shape list | Deletes `magenta` in place of `teal`, and adds `teal = {}` as an extra set that throws |
| T8 | `color-palette.test.ts:571`, `:263` to `:264` | "E5 names red, orange, yellow, green and blue and no other family" pass list (`#0B7570`); the row 20 lineup | Kept: E5 still does not name teal; the lineup's teal pair is a crowd, not a candidate |
| T9 | `packages/design-system/src/tokens/color-node-contrast.test.ts:103`, `:135` to `:136` | "every palette the color node can produce passes the contrast contract" (ORV-125 row 21) | 18, 18 and `18 * semanticPairs(tokens).length * MODES.length` (4032). The id at line 110 is built from the decision values, so it follows |
| T10 | `color-node-contrast.test.ts:145` to `:147`, `:167`, `:176`, `:180` to `:184` | "brand stays apart from feedback" (row 23): `feedbackFamilies` read in light only, `sharingFeedbackFamily`, the `teal-success-limit-1` block | Families read per mode; the action check and `sharingFeedbackFamily` judged in light and dark; the limit block goes; `sharingFeedbackFamily` is `[]` (section 8.2) |
| T11 | `packages/intent-engine/src/business/expression.test.ts:83` | `HEX.teal` | Unused after T14; may go |
| T12 | `expression.test.ts:429`, `:488` to `:492` | W4 "prints W4's six lines", "case 5" | `magenta cool bright`; case 5 named "gives magenta", rule `color.signature.magenta-cool` |
| T13 | `expression.test.ts:549`, `:550`, `:555` | "gives the pair of each band and warmth, priority 80 first", "switches at the edges of the band and of the warmth" | `["magenta", "lime"]`, `["magenta", "cyan"]`, `["magenta", "lime"]` |
| T14 | `expression.test.ts:570` to `:571` | "a fallback's preferred is the first candidate, not the fallback's own family" | `[{25, 75}, "magenta", "lime"]`, `[{25, 25}, "magenta", "cyan"]` |
| T15 | `expression.test.ts:589` | "both crowded names the pair in order, in each band" | `{ first: "magenta", second: "cyan" }` |
| T16 | `expression.test.ts:91` to `:92`, `business/view.test.ts:1025` to `:1026`, `packages/design-system/src/examples/expression-fixtures.ts:58`, `:66` to `:67` | row 11 lineups | Kept, as T3. The stories that read them use `POINT_4` (light, warm) or `FIXTURE_POINTS` (`foundation-fixtures.ts` line 27: expressive 2, warm 5, so deep, warm, magenta), whose results do not change. No story uses `POINT_2` |
| T17 | `packages/intent-engine/src/color-audit.test.ts:20`, `:31`, `:32` | band edges | Unchanged |
| T18 | `color-rules.test.ts:264`, `:271` (new since run 1, from ORV-314 slice 1) | "supplied rules are parsed and bounded": the getter fixture `color.fixture.flip` sets `signature` to `teal` | `to: "cyan"` and expects `cyan`. Left as `teal`, the parse refuses it and the test fails (run 2) |
| T19 | `color-rules.test.ts:422`, `color-palette.test.ts:936` (new since run 1) | "the colour defaults are frozen", "the curated tables are frozen" | No change. They walk `COLOR_RULES`, `COLOR_KNOWLEDGE_IDS`, `COLOR_DECISIONS`, `COLOR_KEYS`, `COLOR_SWATCHES`, `PALETTE_ROLES` and `PALETTE_PAIRS` and only try writes that must throw; both pass on the copy with the build applied |
| T20 | `color-palette.test.ts:959` (new since run 1) | "an unknown decision value never resolves" (ORV-314 row 5, `violet`) | No change. The new "teal is not a signature value" test asserts the same refusal for `teal` |
| T21 | `packages/design-system/src/i18n/business-strings.test.ts`, describe "expression, colour strings" › "en: each PR 1 line is the spec's, word for word" and "th: ..." | Reads the ORV-298 spec's Strings table and holds the catalog to it | No test edit, but L1 and D24 must land in the same PR, word for word: with L1 alone both tests fail on `business.color.hypothesis` (run 2) |
| D1 | `docs/specs/ORV-20/spec.md:53` | row 10, "`teal`" | Product: `magenta` from `color.signature.magenta-cool` |
| D2 | `ORV-20/spec.md:54` | row 11 | Product: "lime, cyan and magenta (and teal, no longer a candidate)"; result unchanged |
| D3 | `ORV-20/spec.md:111` | decision table, signature values | Product: `lime`, `cyan`, `magenta` |
| D4 | `ORV-20/spec.md:124`, `:126` | knowledge table gists of `color.expressive-signature` and `color.warm-leans-hue` | Product: the texts of section 8.1 |
| D5 | `ORV-20/spec.md:138` to `:145` | color rules table | Product: section 3's eight signature rules |
| D6 | `ORV-20/spec.md:152` | "All four signature candidates ... teal candidate is not separated" | Product: three candidates sit outside every feedback foreground's family under `classifyHex`, in both modes |
| D7 | `ORV-20/spec.md:216` | decision 7, "Signature candidates: four" | Product: three, teal left by the owner (ORV-125 comment 10889) |
| D7a | `ORV-20/spec.md:156` | Status and output names, `version: "color-1"` | Product: `"color-2"` |
| D7b | `docs/adr/0017-node-scoped-color-decisions.md:62` | decision 4, `version: "color-1"` | Architect, done: not rewritten; ADR 0022 records `"color-2"` and the Status line points to it |
| D8 | `docs/specs/ORV-125/spec.md:21`, `:32`, `:33` | Why and decisions: the known limit, way A, "all 24 palettes" | Product: way C taken; 18 palettes |
| D9 | `ORV-125/spec.md:31`, `:185`, `:197` | "D9 (four signature candidates)" | Product: D9 now three |
| D10 | `ORV-125/spec.md:48`, `:101`, `:175` | row 21 "4 signatures × 3 neutrals × 2 canvases = 24 palettes"; worked example `4*3*2` | Product: 3 × 3 × 2 = 18; `node -e 'console.log(3*3*2)'` |
| D11 | `ORV-125/spec.md:50` | row 23, "The teal set passes under a known limit" | Product: judged against E5's list and each feedback foreground's family, light and dark; no limit |
| D12 | `ORV-125/spec.md:52` | row 29, "signature `lime`, `cyan`, `magenta`, `teal`" and "24 inputs" | Product: three values, 18 inputs |
| D13 | `ORV-125/spec.md:89` | `swatch-sets-1` signature set values | Product: `lime`, `cyan`, `magenta` |
| D14 | `ORV-125/spec.md:132` to `:136`, `:179` | `teal-success-limit-1` and its worked example | Product: removed, or kept as a record that says it ended with way C |
| D15 | `ORV-125/spec.md:195`, `:207`, `:209` | open question 4, impact rows | Product: way C decided |
| D16 | `docs/specs/ORV-125/tech.md`, intro and section 1 | "teal takes magenta", "`magenta` and `teal` are deep", 7.83 degrees | Architect, done: teal goes; 7.89 degrees, lime light `#D9F66F` |
| D17 | `ORV-125/tech.md` section 2.1 | the teal columns | Architect, done: removed |
| D18 | `ORV-125/tech.md` section 3 | the check run | Architect, done: run 2's values (section 8.4) |
| D19 | `ORV-125/tech.md` section 4 | the conflict | Architect, done: closed by way C; the table and the way A bullets stay as the record |
| D20 | `ORV-125/tech.md` sections 5.1 and 5.2 (row 23 line) | three values; row 23 | Architect, done |
| D21 | `ORV-125/tech.md` sections 5.3, 5.4 and 6 | the inputs, "any of the 24", the impact rows | Architect, done: section 8.3's table |
| D22 | `docs/adr/0017-node-scoped-color-decisions.md:29`, `:78` | decision 1 table, decision 6 last bullet | Architect, done: not rewritten; ADR 0022 supersedes the signature row of decision 1 (decision 6 is already superseded by ADR 0021) |
| D23 | `docs/adr/0021-color-node-sets-focus-ring.md:40`, `:41` | decision 3, "All four signature values", the teal limit bullet | Architect, done: not rewritten; ADR 0022 supersedes these two bullets |
| D24 | `docs/specs/ORV-298/spec.md:48`, `:259`, `:441`, `:444`; `ORV-298/tech.md:230` | "four candidate colour families"; `business.color.hypothesis` row; W4 "teal cool bright" and its script's order arrays; the type comment | Product: copy as L1 (T21); W4 `magenta cool bright`, orders `["magenta","lime"]` and `["magenta","cyan"]`. Architect, done: the `ORV-298/tech.md` comment as C9. `:239` (`business.color.family.teal`) kept |
| D25 | `docs/specs/ORV-126/spec.md:420` | "All four ORV-20 signature candidates (lime, cyan, magenta, teal)" | Product: three, (lime, cyan, magenta); the sentence stays true |
| D26 | `docs/specs/ORV-314/spec.md:95`, row 22 | "each of the 24 palettes of `COLOR_PALETTE_INPUTS`" | Product: 18 |
| D27 | `ORV-314/spec.md:51` | "D9 (more than four signature candidates)" | Product: three. "13 rules" (`engine-bounds-1`) stays true |
| D28 | ORV-317 spec (worktree `orv-317`, `e34b24d`):46 | row 3, the palette choice | Product: no teal choice |
| D29 | ORV-317 spec:93, :121 | "The 24 inputs", "all 24 palettes" | Product: 18 |
| D30 | ORV-317 spec:189, :198 | cites `teal-success-limit-1`; W1 counts `COLOR_DECISIONS` | Product: drop the rule; W1 `3 3 2 18` |
| D31 | ORV-317 design (`e34b24d`):64, :70, :156 | an engine count list with 24; the list example "Lime, Cyan, Magenta, Teal"; "the 24 `COLOR_PALETTE_INPUTS`" | Designer of ORV-317: 18; "Lime, Cyan, Magenta" |

History, unchanged: `docs/specs/ORV-118/tech.md:547`, `docs/lessons/L-0025-spec-deviation-went-to-review.md:12`, the changelog lines of the ORV-20, ORV-125 and ORV-314 specs, and the ORV-314 spec's decision lines that already name ORV-318 (50, 319). Unrelated to the colour node (S1 hits of another teal): the port graphic palette (`DESIGN.md:98`, `primitives.json:370`, `semantic.json:1274`, `tokens/generated.css`, `docs/specs/ORV-41/spec.md`), the Friendly profile ramp (`profiles/source/friendly.json`, `profiles/generated.css`, `docs/specs/ORV-221/design.md`), the board's edge colours (`docs/specs/ORV-312/`), the culture check (`docs/specs/ORV-128/spec.md:356`), the hue words (`docs/specs/ORV-266/spec.md:175`), a Tailwind class list (`eslint/no-raw-style-classes.mjs`), a story's read colours (`brand-report.stories.tsx:672`) and the ORV-315 knowledge files of S1.

**Routes a search could miss.** Positional cells (C7). Ids built by concatenation, `node-${signature}-${neutral}-${canvas}` (`color-node-contrast.test.ts` line 110), and `family[value]` locale lookups, which follow the vocabulary. The index arithmetic of `color-palette.test.ts` lines 400 to 404 and 622. A test that reads a spec table (T21). Fingerprints, which change with `COLOR_NODE_VERSION` and are pinned only for the swatch table (T5); ORIVILO's `decideColor` fingerprint moves from `b084c6db` to `483d3532` and no test pins it. No snapshot, screenshot baseline or recorded JSON holds a colour outcome (S6).

## 6. Stored data

Read from the code at `cad06ba`. No migration and no compatibility read is needed.

<!-- prettier-ignore -->
| Question | Answer, with where it is read |
| --- | --- |
| What reads `COLOR_NODE_VERSION`? | Only the result it stamps: the type `version: typeof COLOR_NODE_VERSION` (`color-rules.ts` line 125) and the value set in `decideColor` (line 204), which `buildColorPalette` keeps. One test reads it (T1). No module branches on it, and nothing outside `packages/intent-engine` names it (`git grep -n "COLOR_NODE_VERSION\|color-1" -- ':!docs'`) |
| What does a stored result with `color-1` do after the bump? | None exists. No table, column or file stores a `decideColor` or `buildColorPalette` result, its version or its fingerprint: S1 to S3 find nothing in `packages/db`, `packages/auth/src` or `apps/web` (S5), and no migration names a colour decision |
| Is a decided signature stored anywhere? | No. `business_foundation_entry` holds the answers the rules read, not their result: the `identity-frame` axes and the `competitive-frame` lineup (name and hex). Its checks (`packages/db/migrations/0017_lineup_entry.sql`) bound names and hex form only. `business_draft` (`0020_business_draft.sql`) holds AI drafts of options with their model and prompt versions, not colour. Saved directions store the resolver's profile-scope snapshot and fingerprint (`packages/auth/src/directions.ts`), which never holds a colour decision |
| So what happens to a stored teal? | There is none to change. Decisions are worked out on each read: `colorOf` (`business/expression.ts` line 165) runs `decideColor` on the stored entries every time (ORV-298 tech.md section 11, question 2, default (a)). A stored project whose axes are deep and cool shows magenta on the next view, or cyan, lime or an open signature under a crowd (section 4), where it showed teal. Nothing records the old result, so nothing disagrees |
| A competitor's colour that is teal? | It stays teal in the audit: `classifyHex` and the hue bands do not change, and `crowded` may still hold `teal`. No shipped rule reads it |

## 7. Contract change

ADR 0022 records it.

- **Vocabulary.** `COLOR_DECISIONS.signature` loses `teal`. ADR 0006's change rules cover additions (keep "1.0") and changes to unknown, priority or ties (bump); a removal is neither. ADR 0022 keeps `schemaVersion: "1.0"` for this removal: no rule is stored (the shipped rules are code, and a rule a caller supplies is parsed per call), and a bump would touch every rule literal in the repo, which ORV-20 row 16 protects.
- **Where the parse enforces the list.** The list lives in one place, `COLOR_DECISIONS` (`rules.ts` lines 47 to 51). `actionSchema` (lines 266 to 271) builds `z.enum(ALL_DECISIONS[key])` from it, and `decisionRuleSchema` (line 276) uses that for `then`. Since ORV-314 slice 1, `parseColorInput` (`color-rules.ts` line 158) parses supplied rules with `suppliedSchema` (lines 147 to 150), `z.array(decisionRuleSchema).max(64)`. `swatchesSchema` (`color-palette.ts` line 304) builds its signature sets from the same list. So the change of C1 alone changes all four.
- **What a rule with `to: teal` gives** (run 2, the row the product spec asserts): a `ZodError` at `then.0.to` from `decisionRuleSchema`, and at `rules.<i>.then.0.to` through `decideColor` or `buildColorPalette`, exactly as `violet` does in ORV-314 row 5. Refused, never mapped to another value. A supplied `swatches` with a `teal` set throws at `signature`.
- **Node version.** `COLOR_NODE_VERSION` becomes `"color-2"`: the same input now gives a different result, and the version is what tells the two apart. Every `decideColor` and `buildColorPalette` fingerprint changes with it.
- **Superseded, never rewritten.** ADR 0022 supersedes the signature row of ADR 0017 decision 1, the value ADR 0017 decision 4 names, and the last two bullets of ADR 0021 decision 3. Each older Status line points to ADR 0022.

## 8. Build plan

One builder. ORV-314 slice 1 is merged (`fbdc5af`), so the parse refuses `teal` once C1 lands. The product task's spec revisions and ADR 0022 land before the build or in the same PR. The build edits the literals in source. `COLOR_RULES`, `COLOR_DECISIONS`, `COLOR_KEYS` and `COLOR_SWATCHES` are deep-frozen at module load (`deepFreeze`, `rules.ts` line 21), so nothing can change them at run time and no test tries to, beyond the writes T19 expects to throw.

### 8.1 Files

<!-- prettier-ignore -->
| File | Constant or function | Change |
| --- | --- | --- |
| `packages/intent-engine/src/rules.ts` | `COLOR_DECISIONS` | `signature: ["lime", "cyan", "magenta"]` |
| `packages/intent-engine/src/color-rules.ts` | `COLOR_NODE_VERSION` | `"color-2"` |
| same | `signatureRule` | `to: ColorDecisionValue<"signature">` (import the type from `./rules`); `because: to === "magenta" ? SIGNATURE_BECAUSE : LIGHT_BECAUSE` (the set of the value, `color.light-chroma-gamut`) |
| same | `COLOR_RULES` | The 13 rules of section 3, in its order |
| `packages/intent-engine/src/color-knowledge.ts` | `color.warm-leans-hue` | en: "Warm 50 or more prefers the warmer candidate: lime over cyan in the light band, and lime as the fallback in the deep band; under 50, cyan comes first in the light band and is the fallback in the deep band. Warm also moves neutrals: 25 or less cool, 75 or more warm, near in between." th: "ความอบอุ่น 50 ขึ้นไปเลือกตัวเลือกที่อุ่นกว่า: เขียวมะนาวก่อนฟ้าอมเขียวในกลุ่มสีสว่าง และเขียวมะนาวเป็นตัวสำรองในกลุ่มสีเข้ม ต่ำกว่า 50 ฟ้าอมเขียวมาก่อนในกลุ่มสีสว่างและเป็นตัวสำรองในกลุ่มสีเข้ม ความอบอุ่นยังเลื่อนสีกลาง: 25 ลงไปเย็น 75 ขึ้นไปอุ่น ช่วงกลางใกล้เป็นกลาง" |
| same | `color.expressive-signature` | en: "Expressive 55 or more takes one light, high-chroma signature that carries ink. Under 55, a deep signature that carries paper; magenta is the one deep candidate, and when it is crowded a light candidate stands in, because the crowd outranks the band." th: "แบรนด์ที่มีความโดดเด่น 55 ขึ้นไปใช้สีลายเซ็นสว่างและสดจัดที่รองรับตัวอักษรสีเข้ม ต่ำกว่า 55 ใช้สีลายเซ็นเข้มที่รองรับตัวอักษรสีอ่อน ม่วงแดงเป็นตัวเลือกสีเข้มเพียงตัวเดียว เมื่อม่วงแดงแออัด ตัวเลือกสีสว่างจะมาแทน เพราะความแออัดของหมวดสำคัญกว่าระดับความโดดเด่น". Both entries keep id, kind, basis, confidence 0.3 and sources, as ORV-125 did for `color.semantics-separate`; `color-knowledge.test.ts` passes with both texts (run 2) |
| `packages/intent-engine/src/color-palette.ts` | `SIGNATURE_CELLS` | Each of the 15 rows loses its last two cells (teal light, dark) |
| same | `setsOf` | Throws when a row's length is not `values.length * 2`, so a leftover or missing cell fails at load instead of being ignored |
| `packages/intent-engine/src/color-fixtures.ts` | `PALETTE_ROWS`, `COLOR_PALETTE_INPUTS`, comments | Section 8.3; "24" becomes "18", order "(lime, cyan, magenta)" |
| `packages/intent-engine/src/business/expression.ts` | `SignatureFamily` comment | "lime, cyan, magenta"; no code change |
| `packages/design-system/src/i18n/messages/en.ts`, `th.ts` | `business.color.hypothesis` | L1's text, both catalogs in one commit, with D24 in the same PR (T21) |

### 8.2 Tests

Every expectation below ran green on the scratch copy with the build applied (run 2, `adr-run/repo` at `311e123`). The three new tests ran there as one scratch file; the build puts them in `color-rules.test.ts`.

<!-- prettier-ignore -->
| Test | Spec row it proves | New expectation |
| --- | --- | --- |
| `color-rules.test.ts` › "ORIVILO decides lime, near, soft" | ORV-20 row 8 | Unchanged decisions and `overridden`; `version` `"color-2"` |
| › "personality moves signature, neutrals and canvas" | ORV-20 row 10 | expressive 30, warm 30: `magenta` by `color.signature.magenta-cool`; expressive 30, warm 80: `magenta` by `color.signature.magenta-warm` |
| › "supplied rules are parsed and bounded" | ORV-314 row 4 | The `color.fixture.flip` getter rule sets `cyan` and the result is `cyan` (T18) |
| › new: "a crowded magenta moves a reserved brand to a light fallback" | New ORV-20 row (number product's) | Stand-in lineup plus `#D020B0`, `#E030C0`: expressive 30, warm 30 gives `cyan`, priority 70, `color.signature.cyan-deep-cool-fallback`; warm 80 gives `lime`, priority 70, `color.signature.lime-deep-warm-fallback`; `color.signature.magenta-cool` and `-warm` not in `fired` |
| › new: "every band and warmth has a candidate and a fallback" | ORV-20 rows 11, 13, 15 over the grid | Section 4's 128 inputs: 96 decided in {lime, cyan, magenta}, 32 open with `needs-input` and both families of `colorCandidates` crowded, 0 conflicted or invalid, each equal to its run with reversed rules and lineup |
| › new: "teal is not a signature value" | ORV-20 rows 6 and 25 | `COLOR_DECISIONS.signature` is `["lime", "cyan", "magenta"]`; `decisionRuleSchema` rejects a rule setting `signature` to `teal` at `then.0.to`; every `COLOR_RULES` value is in the vocabulary |
| › "every candidate crowded leaves the signature open", "a missing input becomes a question", "a tie is a conflict", "the colour defaults are frozen" | ORV-20 rows 11, 12, 13; ORV-314 row 35 | Unchanged |
| `color-palette.test.ts` › "every check passes on every palette the node can produce" | ORV-125 row 29 | 18 inputs (`COLOR_DECISIONS` lengths 3 × 3 × 2); each E7 58, E8 30, E3 38, E1 0 |
| › "the shipped swatches keep each pair above its floor by 0.01" | `swatch-sets-1` margin | 18 × 44 × 2 = 1584 ratios, each at or above its floor plus 0.01 (smallest 0.016) |
| › "the curated table is the table of tech.md section 2" | `swatch-sets-1` | `"302861f9"` |
| › "a swatch value that breaks swatch-sets-1 throws, and bad facts throw" | `palette-output-1` | T6 and T7 |
| › "the curated tables are frozen", "an unknown decision value never resolves" | ORV-314 rows 5 and 35 | Unchanged (T19, T20) |
| `color-node-contrast.test.ts` › "every palette the color node can produce passes the contrast contract" | ORV-125 row 21 | 18 profiles, all valid; 18 × 112 × 2 = 4032 results, 0 failing; `unexplainedColours` empty |
| › "brand stays apart from feedback" | ORV-125 row 23 | Every set's `brand.signature`, light and dark, outside E5's list and outside each feedback foreground's family in the same mode; `action.primary` outside them in the same mode; `sharingFeedbackFamily` is `[]` |
| `expression.test.ts` W4, candidates, fallback, both crowded | ORV-298 `color-node-1`, W4 | T12 to T15 |
| `business-strings.test.ts` › "en: each PR 1 line is the spec's, word for word", "th: ..." | ORV-298 row 16 | No edit; green only with L1 and D24 together (T21) |

Derivations: 18 = 3 × 3 × 2, the lengths of `COLOR_DECISIONS` after C1; 58 = 29 × 2 and 30 = 15 × 2 from the floors of `PALETTE_PAIRS` (44); 1584 = 18 × 44 × 2; 4032 = 18 × 112 × 2, 112 printed by `semanticPairs(tokens).length`; 38 = 3 decisions + 35 roles (`PALETTE_ROLES`). None depends on teal except the 18.

Determinism is proven by row 29 (two builds deep-equal), E2 inside every build, and the grid test's reversed run. Conflicts are proven by ORV-20 row 13 (unchanged) and the grid test (no conflict across every quadrant and crowd).

### 8.3 The 18 inputs of ORV-125 row 29

ORIVILO's facts with `expressive`, `warm` and `premium` (70 gives `soft`, 40 `bright`), on `STAND_IN_LINEUP` plus a crowd where named. Run 2 built these from the copy's `COLOR_PALETTE_INPUTS` and printed each with no mismatch.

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

### 8.4 ORV-125 tech.md

Done in the commit that re-anchors this note. Sections 1, 2.1, 3, 4, 5.1, 5.2, 5.3, 5.4 and 6 changed, and its front matter names the ORV-125 spec's new version. Section 3 now holds run 2: 18 palettes, 1584 judged, smallest margins 0.016 and 0.362, 18 profiles and 4032 results with 0 failing, action families violet, magenta and cyan, and row 23 with no shared family in light or dark. Section 7 is unchanged: no shape it records names the candidate list.

### 8.5 Mutation proofs the PR records

Run 2 ran each on the scratch copy (`mutate.sh`), saw it red and restored it. The PR re-runs them on its own head.

<!-- prettier-ignore -->
| # | Mutant | Expected red | Run 2 |
| --- | --- | --- | --- |
| M1 | `color.signature.magenta-cool` sets `teal` | `pnpm typecheck`; "teal is not a signature value" | 1 `tsc` error; "teal is not a signature value" and "every band and warmth has a candidate and a fallback" red |
| M2 | `color.signature.cyan-deep-cool-fallback` at priority 80 | "every band and warmth has a candidate and a fallback" (deep, cool inputs conflicted) | That test red (`conflicted`), and "a crowded magenta moves a reserved brand to a light fallback" (priority 80) |
| M3 | `color.signature.lime-deep-warm-fallback` removed | "a crowded magenta moves a reserved brand to a light fallback"; `colorCandidates` returns `null` for deep, warm (T13) | Both, plus T14 and `expression.test.ts` › "gives a pair exactly when both rules of a band fire, over every axis from 0 to 100 in steps of 5" (line 606) |
| M4 | The magenta set's light `brand.signature` set to `#0B7570` | "brand stays apart from feedback" (shares `teal` with success), while E5 still passes: row 23 measures what E5 does not | Red: `sharingFeedbackFamily` is `["magenta light"]` |
| M5 | `COLOR_NODE_VERSION` left at `"color-1"` | "ORIVILO decides lime, near, soft" | Red |
| M6 | One `SIGNATURE_CELLS` row keeps its 8 cells | Module load throws (the `setsOf` guard) | `color-palette.test.ts` fails to load: "brand.ink holds 8 cells for 3 sets." |

ORV-125 rows 22 and 31 (the `text.secondary` mutant; the E2, E3, E4 mutants) are re-run on the new head as recorded.

## 9. Impact list

<!-- prettier-ignore -->
| Artifact | Change | Review needed |
| --- | --- | --- |
| Rule grammar (`decisionRuleSchema`, `actionSchema`, `swatchesSchema`) | `signature` accepts three values; `schemaVersion` stays "1.0"; a supplied `teal` is refused at its path | ADR 0022 (written) |
| `decideColor`, `COLOR_RULES`, `COLOR_NODE_VERSION` | Section 3; `color-2`; every fingerprint changes | ORV-20 spec (D1 to D7a) |
| `buildColorPalette`, `COLOR_SWATCHES`, `COLOR_PALETTE_INPUTS` | Three signature sets, 18 palettes; no value of the remaining sets moves; swatch fingerprint `302861f9` | ORV-125 spec (D8 to D15); ORV-125 tech.md (D16 to D21, done) |
| ADR 0017, ADR 0021 | Superseded on the clauses ADR 0022 names; Status lines point to it | Done (D7b, D22, D23) |
| Knowledge entries `color.warm-leans-hue`, `color.expressive-signature` | Statement text only | ORV-317 renders entries (in design) |
| Profiles, recipes, tokens, `DECISION_VOCABULARY`, `pnpm contrast` | None: the node adds no token and changes no profile | None |
| Components | None | None |
| Screens: the board's Colour node and the guidebook's colour item (ORV-298, ORV-302) | A deep, cool project shows magenta; a reserved brand under a magenta crowd shows a light fallback; `business.color.hypothesis` copy (L1) | ORV-298 spec (D24, with T21); stories unchanged (T16) |
| ORV-314 slices 2 to 4, ORV-317 palette page | Read three candidates and 18 palettes from the engine; literal counts in their docs | D26 to D31 |
| Stored data | None (section 6) | None |
