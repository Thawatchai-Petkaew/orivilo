# ADR 0022: Teal leaves the color node's signature candidates

- Status: proposed, on spec ORV-125 v4. It becomes accepted when the ORV-318 build PR is merged into `develop`; what confirms it has not run in the repo yet (see the Confirmation line). Decision 2, last bullet, reads with ADR 0030: an offer AI proposed will do too.
- Date: 2026-12-01
- Decided by: the owner took teal out of the signature candidates and named ORIVILO's own signature violet, an owner-chosen colour and not a candidate (ORV-125 comment 10889). The owner chose option A of `docs/specs/ORV-318/tech.md` section 2 as the base rule set, and added that industry and competitor colours should vary the choice later (ORV-318 comment 10895). The `ds-architect` role wrote this ADR (task `ORV-318-adr-tech`) from those notes.
- Builds on: ADR 0006 (rule grammar), ADR 0007 (status words, fingerprint, curated values), ADR 0017 (node-scoped color decisions), ADR 0021 (the node sets `focus.ring`). None is superseded beyond the clauses below.
- Supersedes, clause by clause, and nothing else:
  - ADR 0017 decision 1, the `signature` row of its table (`lime`, `cyan`, `magenta`, `teal`). The `neutral` and `canvas` rows and every other clause of decision 1 stand.
  - ADR 0017 decision 4, the value it names, `version: "color-1"`. The rest of decision 4 stands.
  - ADR 0021 decision 3, its last two bullets ("All four signature values sit outside the families check E5 names ..." and "The limit of that separation, for the teal set ..."). Its first three bullets stand.

## Context

ADR 0017 gave the color node four signature candidates. Under `classifyHex`, the contract's success foreground is itself teal: light `#0B6E4F` and dark `#5CC9A3` both fall in the `teal` band (150 to 185). So no teal signature could sit in a family apart from every feedback foreground. ORV-125 took way A (comment 10879): spec row 23 judged against E5's list only, and ADR 0021 recorded the teal limit. Way C, teal out of the candidates, was left with the owner.

The owner took way C on 2026-12-01 (ORV-125 comment 10889). Teal was the deep, cool brand's preferred family and the deep, warm brand's fallback (`color.signature.teal-cool` at 80, `color.signature.teal-warm-fallback` at 70). So the deep band needs a new order, and the owner chose option A (ORV-318 comment 10895).

## Decision

### 1. The candidates are lime, cyan and magenta

- `COLOR_DECISIONS.signature` is `["lime", "cyan", "magenta"]`. No candidate is added.
- ORIVILO's violet is an owner-chosen colour, not a fourth candidate. ORV-314 slice 3 holds it as the person's own colour beside the rules' result (`own-colour-1`). The rules still give lime for ORIVILO's inputs.

### 2. The rule set is option A: the reserved lean decides

13 rules: 8 signature rules, 3 neutral and 2 canvas, as before. Each signature rule keeps its form, `all [expressive band, warm half, not crowded <value>]`.

<!-- prettier-ignore -->
| Rule id | Priority | When | Then | Since this ADR |
| --- | --- | --- | --- | --- |
| `color.signature.lime-warm` | 80 | expressive ≥ 55, warm ≥ 50, not crowded lime | `lime` | Unchanged |
| `color.signature.cyan-warm-fallback` | 70 | expressive ≥ 55, warm ≥ 50, not crowded cyan | `cyan` | Unchanged |
| `color.signature.cyan-cool` | 80 | expressive ≥ 55, warm ≤ 49, not crowded cyan | `cyan` | Unchanged |
| `color.signature.lime-cool-fallback` | 70 | expressive ≥ 55, warm ≤ 49, not crowded lime | `lime` | Unchanged |
| `color.signature.magenta-warm` | 80 | expressive ≤ 54, warm ≥ 50, not crowded magenta | `magenta` | Unchanged |
| `color.signature.lime-deep-warm-fallback` | 70 | expressive ≤ 54, warm ≥ 50, not crowded lime | `lime` | New |
| `color.signature.magenta-cool` | 80 | expressive ≤ 54, warm ≤ 49, not crowded magenta | `magenta` | New |
| `color.signature.cyan-deep-cool-fallback` | 70 | expressive ≤ 54, warm ≤ 49, not crowded cyan | `cyan` | New |
| `color.neutral.cool`, `.near`, `.warm`; `color.canvas.soft`, `.bright` | 50 | as before | as before | Unchanged |

- Removed: `color.signature.teal-warm-fallback`, `color.signature.teal-cool` and `color.signature.magenta-cool-fallback`. The last one's value moves to priority 80, so a new id says what it is.
- `because` follows the set of the value. Lime and cyan rules cite the light list (`color.audit-the-category`, `color.expressive-signature`, `color.warm-leans-hue`, `color.semantics-separate`, `color.light-chroma-gamut`). Magenta rules cite the same list without `color.light-chroma-gamut`.
- When magenta is crowded, a reserved brand takes a light set: lime when warm, cyan when cool. The crowd outranks the band. The statements of `color.expressive-signature` and `color.warm-leans-hue` change their text to say so. Id, basis, confidence and sources stay.
- Every band and warmth keeps one preferred rule at 80 and one fallback at 70. So `colorCandidates` still returns a pair, and the copy that names a fallback or two crowded families still fits.
- When both families of a quadrant are crowded, `signature` stays open and the status is `needs-input`, as before. Nothing is picked silently. The input this waits for is the person's own colour.

### 3. The grammar stays at "1.0"; the node version becomes `color-2`

- ADR 0006's change rules cover an addition (keep "1.0") and a change to how unknown, priority or ties behave (bump). A removal is neither. This ADR decides this one removal: `schemaVersion` stays "1.0". No rule is stored (the shipped rules are code, and a supplied rule is parsed on each call), so nothing that parsed before is stored where it could now fail. A bump would touch every rule literal in the repo for no reader.
- A supplied rule that sets `signature` to `teal` is refused, never mapped to another value. `decisionRuleSchema` throws a `ZodError` at `then.0.to`. Through `decideColor` and `buildColorPalette` the path is `rules.<i>.then.0.to`, as for `violet` (ORV-314 row 5). A supplied `swatches` that holds a `teal` set throws at `signature`, through the strict `swatchesSchema`.
- `COLOR_NODE_VERSION` becomes `"color-2"`. The same input can now give a different result, and the version tells the two apart. Every `decideColor` and `buildColorPalette` fingerprint changes with it.

### 4. The separation from feedback holds by family, in both modes

- The contract's feedback foregrounds classify, in light and dark, as success `teal`, warning `orange`, danger `red`, info `blue`.
- The remaining signatures are `lime`, `cyan` and `magenta` in both modes. Their actions are `violet`, `magenta` and `cyan`. None shares a feedback foreground's family in the same mode, and none is in E5's list (`red`, `orange`, `yellow`, `green`, `blue`).
- So the teal limit is retired. Row 23 judges each set's `brand.signature` against E5's list and against the family of each feedback foreground in the same mode, light and dark. Its other clauses keep their wording. Every palette the node can produce passes the E0-5 contrast contract (row 21).

### 5. What does not change

- The thresholds (expressive 55, warm 50, the neutral edges 25 and 75, premium 60), the hue bands, `classifyHex` and `CHROMATIC_FAMILIES`.
- The neutral and canvas decisions and their rules, and every swatch value of the lime, cyan and magenta sets and of the neutral sets. `PALETTE_ROLES`, `PALETTE_PAIRS`, the locked feedback group, `semantic.json` and `pnpm contrast` are also unchanged.
- Teal stays a hue family. A competitor's colour may still classify as teal in the audit, `crowded` may hold `teal`, and `{ crowded: "teal" }` stays valid grammar. No shipped rule reads it.

## Consequences

- The same brand can get a different signature. A scratch run took a grid of 5355 inputs: every axis value at and around each threshold, with or without the stand-in lineup, and every crowd of lime, cyan, magenta and teal. Against the four-candidate set, the signature changes on 960 inputs and the winning rule on 1200. 192 go from resolved to `needs-input`, each with both families of its quadrant crowded. 192 go the other way, and none becomes conflicted or invalid. A deep, cool brand with no crowd now gets magenta where it got teal.
- The palettes become 18: 3 signature sets × 3 neutral sets × 2 canvases. The swatch fingerprint moves from `14ecba3c` to `302861f9`, with no value of the remaining sets changed. `docs/specs/ORV-125/tech.md` sections 2 and 3 hold the table and the run.
- No stored data changes and no migration is needed. No table stores a color result, its version or a signature. The board works the colour out on each read (`colorOf` calls `decideColor` on the stored answers), so a stored project shows its new signature on the next view.
- The owner asked that industry and competitor colours vary the choice later (ORV-318 comment 10895). That is design work for ORV-316, not a decision here. A rule set that reads industry, or weighs a competitor's colour other than through `crowded`, changes the rule set this ADR fixes, so it needs its own ADR or a superseding one.
- **The choice of A over B is a hypothesis.** Option B gives cyan teal's two places (cyan first for deep, cool brands). No knowledge entry at 0.7 or more decides between A and B. The two such entries, `color.semantics-separate` (0.7) and `color.contrast-computed` (0.85), support taking teal out and the contrast proof, not the order of the remaining candidates. A rests on entries at 0.3 and 0.6, as the four-candidate set did. On the same 5355 inputs, A changes the signature on 960 and the winning rule on 1200. B changes both on 1080. Each moves 192 from resolved to `needs-input` and 192 back, and neither makes any input conflicted or invalid. The owner chose A.

## Alternatives considered

- **Option B, the cool lean decides** (cyan takes teal's two places). Every uncrowded, reserved, cool brand would get the light cyan set, which carries ink. Its trace would cite `color.expressive-signature` while doing the opposite. Not chosen by the owner.
- **Option C, `premium` splits the deep, cool quadrant.** No entry ties premium to hue (`color.premium-canvas` ties it to the canvas only), and it adds a signature question. Not chosen.
- **Option D, magenta only in the deep band.** A crowded magenta would leave every reserved brand open, and `colorCandidates` would find no pair to name. Not chosen.
- **Option E, a second fallback at 60 in every quadrant.** Three rules fire, so `colorCandidates` returns no pair, and the copy that names two families would be wrong. Not chosen.
- **Keep teal under way A.** That is what this ADR replaces, by the owner's decision.
- **Move the success foreground into `green`** (way B of ORV-125 tech.md section 4). It changes a locked contract group, every profile and `pnpm contrast`, outside this card. Not chosen.
- **Bump `schemaVersion` to "2.0"** for the removal. No stored rule exists to migrate, and every rule literal would change. Not chosen (decision 3).
- **Map a supplied `teal` to another value at parse.** That would change a value without saying so. A refusal at the path is the grammar's rule. Not chosen.
- **Rewrite ADR 0017 and ADR 0021 in place.** Decided ADRs are superseded, never rewritten (AGENTS.md, `docs/adr/`). Not chosen. Each Status line points here.

## Confirmation

Confirmation: not confirmed in the repo yet; follow-up: the ORV-318 build PR. A scratch copy of the engine and design-system source, with the build applied, passed every test named here, and each mutant below went red there. `docs/specs/ORV-318/tech.md` sections 4 and 8 hold that run.

- **Decisions 1 and 3:** in `packages/intent-engine/src`, `color-rules.test.ts` › "teal is not a signature value" fails when `COLOR_DECISIONS.signature` is not `["lime", "cyan", "magenta"]`, when `decisionRuleSchema` stops refusing `teal` at `then.0.to`, or when a shipped rule sets a value outside the vocabulary. "ORIVILO decides lime, near, soft" fails when `version` is not `"color-2"`.
- **Decision 2:** "a crowded magenta moves a reserved brand to a light fallback" fails when the deep fallbacks change. "every band and warmth has a candidate and a fallback" fails on a conflict or an unnamed open signature in any quadrant, or when a result differs from its run with reversed rules and lineup. `business/expression.test.ts` › "gives the pair of each band and warmth, priority 80 first" holds `colorCandidates` to the new pairs.
- **Decision 4:** `packages/design-system/src/tokens/color-node-contrast.test.ts` › "brand stays apart from feedback" fails when any signature shares a feedback foreground's family in light or dark. "every palette the color node can produce passes the contrast contract" fails on any of the 18 palettes.
- **Decision 5:** `color-palette.test.ts` › "the curated table is the table of tech.md section 2" (`302861f9`) fails on any change to a remaining swatch value.
