---
issue: ORV-318 (https://tpetkaew.atlassian.net/browse/ORV-318)
lane: L (risk flags: resolver logic, the colour rule set and the `COLOR_DECISIONS` vocabulary that `decisionRuleSchema` parses; the colour node's output contract, `COLOR_NODE_VERSION` and the curated swatch table `COLOR_SWATCHES`)
mode: POC mode short spec (`.claude/skills/ovl/SKILL.md`, section "POC mode")
version: 1
---

# ORV-318: teal leaves the colour node's signature candidates

## Why

**The limit.** The contract's success foreground is itself teal under `classifyHex`: light `#0B6E4F` and dark `#5CC9A3` both fall in the `teal` band (150 to 185). So no teal signature can sit in a family apart from every feedback foreground. ORV-125 took way A (comment 10879): its row 23 judged against the families check E5 names only, and the spec recorded the limit as `teal-success-limit-1` ([ORV-125](../ORV-125/spec.md), tech.md section 4).

**The owner's two decisions.**

- ORV-125 comment 10889 (2026-12-01): **D1**, ORIVILO's signature colour is violet, as the brand spec file and the brand book have it; neither changes, and the rules' lime for ORIVILO's inputs is not replaced. Violet is an owner-chosen colour, held by ORV-314 slice 3 beside the rules' result (`own-colour-1`), not a candidate. **Way C**: teal leaves the signature candidates.
- ORV-318 comment 10895: the base rule set is **option A** of [tech.md](./tech.md) section 2, "the reserved lean decides": in the deep band magenta comes first, and when magenta is crowded the fallback is lime for a warm brand and cyan for a cool one. Industry and competitor colours should vary the choice later; that design is ORV-316's (ADR 0022, Consequences).

**Option A is a hypothesis.** No knowledge entry at 0.7 or more decides between option A and option B (cyan takes teal's two places). A rests on entries at 0.3 and 0.6, as the four-candidate set did (tech.md section 2). On the scratch run's grid of 5355 inputs (tech.md section 4), A against today's rules changes the signature on 960 inputs and the winning rule on 1200; 192 go from resolved to `needs-input`, each with both candidate families of its band and warmth crowded, 192 go the other way, and none becomes conflicted or invalid. B changes the signature and the winning rule on 1080 each, with the same 192 and 192.

This spec is not a guard on a tool call, so the guard frame does not apply.

## Story

As the Intent Engine's colour node, I want my signature candidates to be only families that sit apart from every feedback colour in both modes, and a reserved brand whose preferred family is crowded to fall back to a free candidate, so that a person never gets a signature that reads as success, and the board says plainly that the candidates and their order are ORIVILO's working rules.

## What is real

- **Real:** the rule set, the vocabulary, the parse that refuses teal, the 18 palettes and their checks, the contrast proof. Deterministic TypeScript with tests.
- **Rule-based, not AI:** no model is called. Every result keeps `method: "rule-based"`.
- **Curated, not generated:** every palette value comes from `COLOR_SWATCHES`; no value of the lime, cyan, magenta or neutral sets moves. The node chooses among three curated signature sets; it cannot give a brand any colour it likes. A colour of the person's own is ORV-314 slice 3, and a palette from it is ORV-316.
- **Hypothesis:** the candidates, their order and the fallbacks (`reserved-lean-1`), beside ORV-20's thresholds. The board says so with `business.color.hypothesis` (row 13).
- **ORIVILO:** the rules still give `lime` for ORIVILO's inputs (row 2). The owner's violet is shown by ORV-314 slice 3 beside that result, never in place of it, and nothing here hides the lime.
- **Proven so far in a scratch copy only:** tech.md section 4 ran the build of section 8 on a copy outside the repo. The rows below are proven when the build PR runs them on its own head.

## Delivery

One PR, the build of [tech.md](./tech.md) section 8: source literals, test expectations, the copy line and the spec lines of ORV-298 that the copy test reads (T21). The product spec revisions of this task (ORV-20 v1.5, ORV-125 v4, ORV-298 v1.8, ORV-126 v1.5, ORV-17 v1.1, ORV-314 v1.5) and ADR 0022 land before the build or in the same PR.

## Acceptance criteria

Test files are named by tech.md section 8.2. Each named test keeps its name so the G3 packet can point at it. Every number below is the one tech.md gives, by section.

<!-- prettier-ignore -->
| # | Given | When | User sees | Data effect | Check |
| --- | --- | --- | --- | --- | --- |
| 1 | `COLOR_DECISIONS` and `COLOR_RULES` after the build | Reading them; `checkRuleSet(COLOR_RULES, COLOR_KNOWLEDGE_IDS, "color")` | Nothing (engine only) | None | `COLOR_DECISIONS.signature` is `["lime", "cyan", "magenta"]` (`signature-candidates-1`). `COLOR_RULES` holds exactly the 13 rules of tech.md section 3, by id and priority, in its order (`reserved-lean-1`); `checkRuleSet` returns `[]`; every value a shipped rule sets is in the vocabulary. `color-rules.test.ts` › "teal is not a signature value" and "rules parse and rest on known knowledge" |
| 2 | ORIVILO's vector and the stand-in lineup (ORV-20 row 8) | `decideColor` | Nothing | None | `signature` `lime` from `color.signature.lime-warm`, `neutral` `near`, `canvas` `soft`, `overridden` as today; `version` is `"color-2"` (`node-version-1`). `color-rules.test.ts` › "ORIVILO decides lime, near, soft" |
| 3 | The stand-in lineup with expressive 30 and warm 30; then expressive 30 and warm 80 (ORV-20 row 10) | `decideColor` | Nothing | None | `magenta` from `color.signature.magenta-cool`; then `magenta` from `color.signature.magenta-warm`. `color-rules.test.ts` › "personality moves signature, neutrals and canvas" |
| 4 | The stand-in lineup plus `#D020B0` and `#E030C0` (magenta crowded), with expressive 30 and warm 30; then warm 80 | `decideColor` | Nothing | None | `cyan`, priority 70, from `color.signature.cyan-deep-cool-fallback`; then `lime`, priority 70, from `color.signature.lime-deep-warm-fallback`. Neither `color.signature.magenta-cool` nor `color.signature.magenta-warm` is in `fired`. `color-rules.test.ts` › "a crowded magenta moves a reserved brand to a light fallback" |
| 5 | The 128 inputs of tech.md section 4, "The grid test of section 8.2" (expressive 0, 54, 55, 100 × warm 0, 49, 50, 100 × the 8 subsets of lime, cyan and magenta crowded on the stand-in lineup) | `decideColor`, then again with `rules` and `lineup` reversed | Nothing | None | 96 decide a signature in `lime`, `cyan`, `magenta`; 32 leave it open with `status` `needs-input`, each with both families of `colorCandidates` crowded; 0 are `conflicted` or `invalid`; each result equals its reversed run, `fingerprint` included (W2). `color-rules.test.ts` › "every band and warmth has a candidate and a fallback" |
| 6 | A rule that sets `signature` to `teal`; the same rule supplied as `rules[0]`; a `swatches` with a `teal` signature set added | `decisionRuleSchema.parse`; `decideColor` and `buildColorPalette`; `buildColorPalette` | Nothing | None | Each throws a `ZodError`, never maps teal to another value (`signature-candidates-1`): at `then.0.to`; at `rules.0.then.0.to` through both functions; at `signature` for the swatch set. `color-rules.test.ts` › "teal is not a signature value" (the schema and the supplied-rule paths); `color-palette.test.ts` › "a swatch value that breaks swatch-sets-1 throws, and bad facts throw" (the `teal = {}` set, tech.md T7) |
| 7 | ORV-20 row 11's lineup, where lime, cyan, magenta and teal each have two entries, with ORIVILO's vector; a colour rule with `{ not: { crowded: "teal" } }` | `auditLineup` and `decideColor`; `decisionRuleSchema.parse` | Nothing | None | `crowded` holds `teal` and the signature stays open as ORV-20 row 11 says: a teal competitor still classifies as teal and crowds no candidate. The condition parses. `grep -n teal packages/intent-engine/src/color-rules.ts packages/intent-engine/src/rules.ts` has no hit: no shipped rule or vocabulary entry names teal. `color-rules.test.ts` › "every candidate crowded leaves the signature open" (its crowded list keeps `teal`, tech.md T3) and "teal is not a signature value" (the condition) |
| 8 | The knowledge entries `color.warm-leans-hue` and `color.expressive-signature` | Reading their `statement` | Nothing: no view renders a statement in this card | None | Each English and Thai statement is the text of tech.md section 8.1, word for word; id, kind, basis, confidence and sources are unchanged. `grep -n "magenta over teal" packages/intent-engine/src/color-knowledge.ts` has no hit. `color-knowledge.test.ts` › "entries parse and hold together" |
| 9 | `COLOR_PALETTE_INPUTS` after the build (the 18 inputs of tech.md section 8.3) and ORIVILO's input | `buildColorPalette` on each | Nothing | None | 18 inputs, one per combination of the decision values; each `resolved`, every one of the seven checks `pass`, E7 judged 58, E8 30, E3 38, E1 0; two builds deep-equal. The 1584 ratios of `palette-pairs-1` each clear their floor by 0.01 or more (smallest 0.016, tech.md section 4). The swatch fingerprint is `302861f9`. Every `SIGNATURE_CELLS` row holds 6 cells, and a row of any other length throws at module load. `color-palette.test.ts` › "every check passes on every palette the node can produce", "the shipped swatches keep each pair above its floor by 0.01", "the curated table is the table of tech.md section 2" |
| 10 | The 18 palettes as runtime profiles over the base tokens (ORV-125 row 21) | `validate()`, `checkContrast`, `unexplainedColours` | Nothing | None | 18 profiles, no validation error; 18 × 112 × 2 = 4032 results, 0 failing (W1); `unexplainedColours` empty. `color-node-contrast.test.ts` › "every palette the color node can produce passes the contrast contract" |
| 11 | The three signature sets (`lime`, `cyan`, `magenta`) and the contract's four feedback foregrounds (`feedback.success.fg`, `feedback.warning.fg`, `feedback.danger.fg`, `feedback.info.fg`), light and dark (ORV-125 row 23) | `classifyHex` on each, mode by mode | Nothing | None | The feedback foregrounds classify `teal`, `orange`, `red`, `blue` in both modes. Each set's `brand.signature`, in light and in dark, is in none of E5's families and in no feedback foreground's family of the same mode; each set's `action.primary` is in no feedback foreground's family of the same mode; `sharingFeedbackFamily` is `[]`. `color-node-contrast.test.ts` › "brand stays apart from feedback" |
| 12 | A project with every personality axis at point 2 and the stand-in lineup; the same with two magenta entries added; the same with two magenta and two cyan entries added | The person opens the Colour node, in Thai and in English | First: `business.field.signature` (Signature colour family / กลุ่มสีประจำแบรนด์) shows Magenta / บานเย็น (`business.color.family.magenta`) with the rule line "Rule: color.signature.magenta-cool" / "กฎ: color.signature.magenta-cool" (`business.decision.rule`), where it showed Teal / เขียวอมฟ้า. Second: Cyan / ฟ้าอมเขียว with "Rule: color.signature.cyan-deep-cool-fallback" / "กฎ: color.signature.cyan-deep-cool-fallback", and `business.color.because.fallback` naming Magenta / บานเย็น as `{preferred}` and Cyan / ฟ้าอมเขียว as `{family}`. Third: `business.color.bothCrowded` with `{first}` Magenta / บานเย็น and `{second}` Cyan / ฟ้าอมเขียว. No story holds these three states: the colour stories use points whose results do not change (tech.md T16, open question 3) | None: worked out on each read, never stored (`no-migration-1`) | `expression.test.ts` › "prints W4's six lines" and "case 5: every axis at point 2 gives magenta, cool greys and a bright background"; "gives the pair of each band and warmth, priority 80 first"; "a fallback's preferred is the first candidate, not the fallback's own family"; "both crowded names the pair in order, in each band" (tech.md T12 to T15) |
| 13 | A colour node that shows a decision or an open signature, and the guidebook's colour item | The person opens the Colour node, then the guidebook, in Thai and in English | `business.color.hypothesis` reads "The thresholds and the candidate colour families are ORIVILO's working rules, not a tested method." / "เกณฑ์และกลุ่มสีตัวเลือกเป็นกฎที่ ORIVILO ใช้ทำงาน ยังไม่ใช่วิธีที่ผ่านการทดสอบ", with no count of candidates. Stories that hold it, reading the line from the catalog: `expression.stories.tsx` "ColorPartly", "ColorDecided", "ColorBothCrowded" and their English stories (`expectLabels`); `guidebook.stories.tsx` "GuidebookVisual" and "GuidebookVisualEnglish" (`expectVisualDone`) | None | `business-strings.test.ts` › "en: each PR 1 line is the spec's, word for word" and "th: each PR 1 line is the spec's, word for word": the catalog equals the `business.color.hypothesis` row of the [ORV-298 Strings](../ORV-298/spec.md) table, which is the copy of record; the plays of the stories named |
| 14 | The repo after the build | `git grep -n "COLOR_NODE_VERSION\|color-1" -- ':!docs'`; `git diff --stat origin/develop -- packages/db packages/auth apps/web` | Nothing | No migration, no stored row changes (`no-migration-1`) | The first shows only `color-rules.ts` and `color-rules.test.ts`; the second lists no migration, schema or service file. A stored project shows its new signature on its next view (row 12) |
| 15 | The mutants M1 to M6 of tech.md section 8.5, one at a time; then ORV-125 rows 22 and 31 | The test or command each names | Nothing | None | Each goes red as tech.md section 8.5 expects, then green after restore. One line per mutant in the PR description, with the red line |
| 16 | The PR head | `pnpm lint && pnpm typecheck && pnpm test && pnpm contrast && pnpm build`, and CI | Nothing | None | All pass; `pnpm contrast` output is unchanged from `develop` (no token and no profile changes) |

## Rows that render nothing

- Rows: 1-11, 14-16

## Rules and bounds

ORV-20's input bounds, audit, thresholds, hue bands and status words hold ([ORV-20 Rules and bounds](../ORV-20/spec.md#rules-and-bounds)), and so do ORV-125's palette rules ([ORV-125 Rules and bounds](../ORV-125/spec.md#rules-and-bounds)). ORV-314's `engine-bounds-1` is unchanged.

### Signature candidates (`signature-candidates-1`)

- The signature values are `lime`, `cyan` and `magenta`, in one list, `COLOR_DECISIONS.signature`; the parse, the action schema and the swatch schema read it (tech.md section 7). No candidate is added.
- Teal stays a hue family: `classifyHex`, `HUE_BANDS`, `CHROMATIC_FAMILIES` and the `crowded` condition keep it. It is not a value a rule may set or a swatch set may hold.
- A supplied rule or swatch set naming teal is refused at its path, never mapped to another value. `schemaVersion` stays "1.0" for this one removal (ADR 0022 decision 3); no general rule for removals is made here.

### The reserved lean (`reserved-lean-1`)

- The rule set is the 13 rules of [tech.md](./tech.md) section 3, which ADR 0022 decision 2 records. Each band and warmth keeps one preferred rule at priority 80 and one fallback at 70, so `colorCandidates` still returns a pair and the copy that names a fallback or two crowded families still fits.
- When both families of a band and warmth are crowded, the signature stays open and the status is `needs-input`. Nothing is picked silently; the input this waits for is the person's own colour (ORV-314 `own-colour-1`).
- A hypothesis, owner-chosen (ORV-318 comment 10895). A rule set that reads industry or weighs a competitor's colour other than through `crowded` changes this rule and needs its own ADR (ORV-316).

### Node version (`node-version-1`)

`COLOR_NODE_VERSION` is `"color-2"`: the same input can now give a different result. Every `decideColor` and `buildColorPalette` fingerprint changes with it.

### Stored data (`no-migration-1`)

No table stores a colour result, its version, its fingerprint or a signature; the board works the colour out from the stored answers on each read (tech.md section 6). So nothing migrates, and a stored project shows the new result on its next view.

### What does not change

The thresholds, the hue bands, `classifyHex`, the neutral and canvas rules, every swatch value of the lime, cyan, magenta and neutral sets, `PALETTE_ROLES`, `PALETTE_PAIRS`, the locked feedback group, `semantic.json`, every profile and `pnpm contrast` (ADR 0022 decision 5).

## Worked examples

Not run: this task had no shell. The main session runs them. None reads the code: each copies its input, so each prints the same before and after the build lands.

- W1, rows 9 and 10, the counts. Inputs: the lengths of `COLOR_DECISIONS` after the build (3, 3, 2; tech.md section 8.1); `PALETTE_PAIRS`, 29 at 4.5 and 15 at 3 (ORV-125 tech.md section 3); 112 contract pairs (`semanticPairs(tokens).length`, tech.md section 4); 3 decisions and 35 roles for E3. Whole numbers, no rounding. `node -e 'const p=3*3*2;console.log(p, p*(29+15)*2, p*112*2, 29*2, 15*2, 3+35)'` prints `18 1584 4032 58 30 38`.
- W2, rows 3 to 5, `reserved-lean-1` as a method. The order per band and warmth is tech.md section 3's (light at expressive 55 or more, warm at 50 or more); the inputs are row 5's grid, then rows 3 and 4, then the edge 54 and 49, then ORIVILO (expressive 70, warm 70). Counts are whole numbers; values are family names. `node -e 'const A=(e,w,c)=>{const o=e>=55?(w>=50?["lime","cyan"]:["cyan","lime"]):(w>=50?["magenta","lime"]:["magenta","cyan"]);return o.find(f=>!c.includes(f))||"open"};const F=["lime","cyan","magenta"];const S=[...Array(8).keys()].map(m=>F.filter((_,i)=>m>>i&1));let d=0,o=0;for(const e of [0,54,55,100])for(const w of [0,49,50,100])for(const s of S)A(e,w,s)==="open"?o++:d++;console.log(d,o,A(30,30,[]),A(30,80,[]),A(30,30,["magenta"]),A(30,80,["magenta"]),A(54,49,[]),A(70,70,[]))'` prints `96 32 magenta magenta cyan lime magenta lime`.
- W3, the band-edge distance of tech.md section 4 (7.89 degrees, lime light `brand.signature` `#D9F66F` against the lime band's edge at 65). The hue method is `classifyHex`'s, as copied in the ORV-125 spec's Worked examples; hue to six places, distance to two. `node -e 'const f=h=>{const[r,g,b]=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));const mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;let u=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;u*=60;if(u<0)u+=360;return Math.round(u*1e6)/1e6};const h=f("#D9F66F");console.log(h,(h-65).toFixed(2))'` prints `72.888889 7.89`.
- W4, row 9's smallest margins (tech.md section 4: `#16151D` on `#9A63E0`, floor 4.5; `#7E8693` on `#F3F5F8`, floor 3). The ratio method is `contrastRatio`'s, as copied in the ORV-125 spec's Worked examples, rounded to thousandths; margins to three places. `node -e 'const lc=c=>{const x=c/255;return x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4};const L=h=>{const[r,g,b]=[0,2,4].map(i=>lc(parseInt(h.slice(i,i+2),16)));return 0.2126*r+0.7152*g+0.0722*b};const cr=(a,b)=>{const x=L(a),y=L(b);return Math.round((Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)*1000)/1000};const a=cr("16151D","9A63E0"),b=cr("7E8693","F3F5F8");console.log(a,b,(a-4.5).toFixed(3),(b-3).toFixed(3))'` prints `4.516 3.362 0.016 0.362`.

## Out of scope

- Violet, or any other colour, as a fourth candidate (open question 1). ORIVILO's violet stays the owner's colour of ORV-314 slice 3.
- Industry and competitor colours varying the choice: ORV-316 (open question 2).
- Moving the success foreground into `green` (way B of ORV-125 tech.md section 4): a locked contract group, every profile and `pnpm contrast`.
- The thresholds, hue bands, the neutral and canvas rules, the brand spec file and the brand book (D1).
- The ORV-317 spec and design, revised on their own branch after this card merges.
- A general removal rule in ADR 0006, and the status lines of ADR 0017 and ADR 0021 (left as the architect left them).
- A new story for a deep, cool project on the board (open question 3).

## Open questions with defaults

None blocks this card.

1. **Violet as a candidate.** Default: no. Violet is the action colour of the lime set, and D9 otherwise stays. A deep, cool signature from a seed colour is ORV-316's to derive.
2. **An industry lean as its own card.** Default: no card; it is an input to ORV-316's design.
3. **A story for the states of row 12.** Default: no new story in this card; the engine tests hold the values the view reads, and the view's copy is unchanged. Option: a "Colour, reserved and cool" story pair, which adds a fixture and a play.

## Decisions it depends on

- [ADR 0022](../../adr/0022-teal-leaves-signature-candidates.md) (the candidates, the rule set, "1.0" and `color-2`, the separation by family); it supersedes clauses of ADR 0017 and ADR 0021.
- ADR 0006 (rule grammar), ADR 0007 (status words, fingerprint, curated values), ADR 0012 (gates), ADR 0017, ADR 0021.
- [tech.md](./tech.md) sections 3 to 9; [ORV-20 spec](../ORV-20/spec.md) v1.5; [ORV-125 spec](../ORV-125/spec.md) v4; [ORV-298 spec](../ORV-298/spec.md) v1.8; [ORV-314 spec](../ORV-314/spec.md) v1.5.
- Owner: ORV-125 comment 10889, ORV-318 comment 10895. Main session (ORV-318 comment 10895): "1.0" for this removal only; ADR 0017 and ADR 0021 status lines as left; the count-free copy.

## Changelog

- v1 (2026-12-01): first spec. Teal leaves the signature candidates (way C, ORV-125 comment 10889) on option A (ORV-318 comment 10895), a hypothesis; rows 1 to 16, rules `signature-candidates-1`, `reserved-lean-1`, `node-version-1`, `no-migration-1`; W1 to W4, not run. Review downstream: the build envelope (tech.md section 8), the qa envelope (row 13's stories), the ORV-317 spec and design on their branch.
