---
issue: ORV-314 (https://tpetkaew.atlassian.net/browse/ORV-314), the rest of the colour node's loop after ORV-20 slice A and ORV-125
lane: L (risk flags: resolver logic, the rule input of `decideColor` and the palette gate; auth and data access, a new foundation entry kind with its migration; `packages/intent-engine`, a path in `.claude/rules/security.md`; an image the person picks, untrusted input)
version: 1.4
---

# ORV-314: the colour node's loop on the board, with the owner's colour, a competitor colour from an image, input guards and the Thai culture caution

## Why

The owner asked on 2026-12-01 to close one node's whole loop, inputs to output, as the reference for the brand harness, starting at the colour node: each node's indicators as code, and code as the gate before a result is shown (ORV-314 comment 10887). ORV-20 slice A gave the rules (`decideColor`), and ORV-125 gave the palette with its seven checks and the gate (`buildColorPalette`, merged as `d5c4743`; `palette-checks-1`, `palette-status-1`). Today the board's Colour view still reads `decideColor` and shows colour families only. This card brings the gated palette to the board and adds the inputs the know-how document of 2026-12-01 found missing: the owner's own colour, a competitor's colour measured from an image, guards on what reaches the rules, the Thai culture caution and a next step when both candidate families are crowded.

User input (the lineup, the personality, and now the owner's colour and image measures) reaches `buildColorPalette` through this card, so the eleven review follow-ups of ORV-314 comment 10884 come first (slice 1).

The know-how document is a working document, not a contract. Where it and the code as merged disagree, this spec follows the code and the ORV-125 spec, and the report of this task lists each difference.

This spec is not a guard. It describes engine checks, a board view and two inputs.

What is real and what is not, so nobody mistakes one for the other:

- **Real:** the palette, its seven checks and the gate (ORV-125), the input bounds of slice 1, the owner's colour checks, the culture caution, the image measure. Deterministic TypeScript with tests.
- **Rule-based, not AI:** no model is called anywhere in this card. Every result says `method: "rule-based"`, and the board says so with `business.label.byRule` (`honest-colour-1`).
- **Curated, not generated:** every palette value comes from `COLOR_SWATCHES` (ORV-125 `swatch-sets-1`). The owner's colour gets checks, not a palette: deriving a palette from any colour is ORV-316.
- **Hypotheses, labelled as such:** the family share of `icon-colour-1` and the lineup size of `lineup-thin-1`, beside the ORV-20 thresholds ([ORV-20 Why](../ORV-20/spec.md#why)).
- **Not measured:** how far the signature sits from each competitor's colour (CIEDE2000, D10), and whether people remember the colour (know-how E12).

## Story

As a founder on the business board, I want the Colour node to show the colours of every role in light and dark with the rule and the reason behind each and the checks it passed, to keep a colour I already have in mind beside the rules' result with its own checks, to measure a competitor's colour from an image I hold instead of typing a hex code, and to be told plainly when an input is thin, a colour carries a Thai cultural reading, or no candidate is free, so that I can trust each colour shown and see what was not checked.

## Decisions this version rests on

- Owner, ORV-314 comment 10887: item 1 (indicators as code, code as the gate) starting at the colour node; run on the defaults of the know-how document's open decisions, D1 excepted; the bounds that hold (no competitor page read, the AI never sets a colour value, every value shown carries its reason and its checks, function before final look, no middot and no em dash in UI text, Thai and English together); the eleven follow-ups of comment 10884 before user input reaches `buildColorPalette`. Lane L; G1 and G2 pass under the owner's POC delegation (ADR 0012 decision 4).
- ORV-314 comment 10884: the follow-ups F1 to F5 (security review `ORV-125-security-1`) and S1 to S6 (code review `ORV-125-review-1`), rows 1 to 11.
- Main session, on the code review `ORV-314-review-1` and the security review `ORV-314-security-1` of PR 258 at `c0bdf67` (ORV-314 comment 10894): the size of a supplied rule, `knowledgeIds` and the colour defaults are bounded in PR 258, row 9 is tightened, and E3 gets a test; rows 32 to 36 and "Review of PR 258, round 0".
- ORV-125 spec v3.1 and its tech.md section 7 (the output shapes as built); ORV-20 spec v1.4; ADR 0007, ADR 0017, ADR 0021.
- ORV-128 rule `competitor-not-read-1` and case 5 (Thai colour culture); ORV-291 `identity-frame-1` (no preset on any scale); ORV-298 `color-node-1` and `lineup-input-1`; ORV-227 `upload-server-1`.

The know-how document's open decisions this card touches, each on the default the owner agreed to run on, except D1, which he has decided:

- **D2, the main source of a competitor's colour:** the app icon. The image control asks for the app icon; no web page is read. Row 26.
- **D3, reading a competitor's page:** stays closed (`competitor-not-read-1`); an image the person picks takes its place. Rows 24 to 29.
- **D4, the family share that makes one colour an icon's colour:** the document's proposal, held as a hypothesis to test on more icons in `icon-colour-1`. Rows 24, 26, 29.
- **D5, a default personality score deciding colour:** no; only a scale point the person chose reaches the rules (`personality-given-1`). Row 17.
- **D6, the least number of competitors:** the document's proposal, held as a hypothesis in `lineup-thin-1`; fewer decides with a warning. Row 16.
- **D7, the owner choosing a colour himself:** yes, kept with its label and its checks, never replacing the rules' result (`own-colour-1`). Rows 19 to 21 and 23.
- **D8, the form of the Thai culture check:** a caution to weigh, never a ban (`color-culture-1`). Rows 22, 23.
- **D11, HSL or OKLCH hue bands:** HSL, as `classifyHex` has it; every family in this card comes from `classifyHex`. Rows 20, 22, 24.
- **D1, decided by the owner on 2026-12-01 (ORV-125 comment 10889):** ORIVILO's signature colour is violet, as the brand spec file and the brand book have it, and nothing in either changes. The rules still give lime for ORIVILO's inputs, and that result is not replaced. ORIVILO's violet is an owner-chosen colour: in this card it is held as slice 3's own colour (`own-colour-1`), with the rules' lime shown beside it, never replaced. ORV-125 `orivilo-table-1` keeps its "differs" rows as records.
- **Teal leaves the signature candidates (owner, the same message, ORV-125 comment 10889):** the candidates become three in ORV-318, a card of its own, built after slice 1 merges. Slices 2 to 4 read the candidates and the counts of candidates and palettes from the engine; the lines of this spec that still name such a count as a literal are listed for review in the v1.2 changelog line.
- **D9 (more than four signature candidates) and D10 (a CIEDE2000 threshold) stay out of this card.**

## Slices, in build order

Four PRs. Each closes a piece a person or the next slice can use. Every slice touches `packages/intent-engine`, so every slice gets the `security` review beside the code review. The modules named are the ones on `develop` at `d5c4743`; "name suggested" marks a new export the builder may rename.

<!-- prettier-ignore -->
| Slice | Delivers | Rows | Modules it touches | Renders | Reviews |
| --- | --- | --- | --- | --- | --- |
| 1 | The eleven follow-ups of comment 10884: the palette uses what it parsed, a ratio that is not a number fails, frozen tables, bounds on `rules` and the brief facts (`engine-bounds-1`), duplicate rules checked in any order, a tighter purity scan, the trace ids checked, two stale texts; then the review of PR 258: the size of one rule and `knowledgeIds` bounded, the colour defaults frozen, row 9 tightened, E3 proved through a mocked decision | 1 to 11, 32 to 36 | `packages/intent-engine/src/color-palette.ts`, `color-rules.ts`, `rules.ts` (`briefFactsSchema`, `checkRuleSet`, `conditionSchema`, `decisionRuleSchema`, `COLOR_DECISIONS`, `COLOR_KEYS`), `knowledge.ts` (`slugSchema`), `color-knowledge.ts` (`COLOR_KNOWLEDGE_IDS`); their tests `color-palette.test.ts`, `color-rules.test.ts`, `rules.test.ts`, `knowledge.test.ts`; `docs/specs/ORV-125/spec.md` (the S4 sentence, its v3.2) | No | security, code review |
| 2 | The board's Colour view reads the palette: values per role and mode with their trace, the seven checks, the gate; the thin-lineup warning; the personality guard | 12 to 18 | `packages/intent-engine/src/business/expression.ts` (`colorOf`, `colorOutcome`, `ColorOutcome`), `business/view.ts` (`colorNodeOf` and the `color` node type); `packages/design-system/src/examples/color-view.tsx`, `business-text.ts`, `expression-fixtures.ts`, `expression.stories.tsx`; `src/i18n/messages/en.ts`, `th.ts`, `business-strings.test.ts` | Yes. **The first slice the owner can see working**: the board shows the palette with its reasons and checks | security, code review, design (DESIGN.md §11), qa |
| 3 | The owner's own colour: one entry, its family, crowd and contrast checks, its label; the Thai culture caution on it and on the rules' signature; the next step when both candidates are crowded | 19 to 23 | `business/foundation.ts` (the entry union, `storedEntrySchema`), `business/foundation-marks.ts` (`entryAllowed`), `business/expression.ts`, `business/view.ts`, `color-audit.ts` (a culture function beside `classifyHex`, name suggested `cultureFlagsOf`); `packages/db/src/schema/business.ts` and a new migration after `0021_business_draft_access.sql` (the pair and a hex check); `packages/auth/src/foundation.ts` and `apps/web/app/business/foundation-actions.ts`, read first, changed only if they list entry kinds; the design-system files of slice 2 | Yes | security (input, data access, migration), code review, design, qa |
| 4 | A competitor's colour from an image the person picks, measured in the browser and offered for one lineup row | 24 to 29 | `packages/intent-engine/src/measures/colour.ts` (`colourAreasOf`, used as is) and a pure function beside it (name suggested `iconColourOf`); `color-view.tsx` (the lineup editor), `FileUpload` and `IMAGE_UPLOAD_LIMITS` used as they are; the messages and stories of slice 2; one PNG fixture for the stories | Yes | security (untrusted image), code review, design, qa |

Rows 30 and 31 hold for every slice. If slice 3 passes about 400 changed lines, its culture rows (21, 22) move to a PR of their own after it, with no other change.

## Acceptance criteria

Every row has a check a test or a walk can run. Engine tests sit beside the module they test; view checks are Storybook plays in `expression.stories.tsx` unless the row names another file. The copy of every key a row names is in "Copy"; a row names the key, the Copy table gives the Thai and the English.

<!-- prettier-ignore -->
| # | Given | When | User sees | Data effect | Check | Slice |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | F1. A `swatches` object whose lime light `brand.signature` is a getter: `#D9F66F` on its first read, `#FF0000` on every later read | `buildColorPalette` with ORIVILO's input | Nothing (engine only) | None | Light `brand.signature` in `roles` is `#D9F66F` and E5 passes: the build reads the copy it parsed, never the raw object. `color-palette.test.ts` › "uses the swatches it parsed" | 1 |
| 2 | F2. ORIVILO's input, with the engine's `contrastRatio` mocked to return `NaN` | `buildColorPalette` | Nothing | None | E7 and E8 have `result: "fail"`, every judged pair is a failure, `status` is `invalid`, `roles` is `{}`. A ratio that is not finite counts as a failure. `color-palette.test.ts` › "a ratio that is not a number fails" | 1 |
| 3 | F5. `COLOR_SWATCHES`, `PALETTE_ROLES` and `PALETTE_PAIRS` | Walking every nested object and array; then assigning to lime light `brand.signature` | Nothing | None | `Object.isFrozen` is true at every level; the assignment throws a `TypeError` (modules run in strict mode); a later build of ORIVILO's input is deep-equal to one before the attempt. `color-palette.test.ts` › "the curated tables are frozen" | 1 |
| 4 | F3. Supplied `rules`: `COLOR_RULES` padded with fixture rules to one more than the `engine-bounds-1` cap; then one rule whose `when` nests seven levels | `decideColor`, and `buildColorPalette`, with each | Nothing | None | Each throws a `ZodError`, at path `rules` and at `rules.0.when` in turn; at the cap it runs. Evaluation uses the parsed rules. `color-rules.test.ts` › "supplied rules are parsed and bounded" | 1 |
| 5 | S2. Supplied `rules` holding a rule that sets `signature` to `violet`, a value outside `COLOR_DECISIONS` | `buildColorPalette` | Nothing | None | Throws a `ZodError` at `rules.0.then.0.to`; no result has `status: "resolved"` with roles missing. `color-palette.test.ts` › "an unknown decision value never resolves" | 1 |
| 6 | F4. Brief facts with one more `audiences` entry than `engine-bounds-1` allows; the same for `avoid`; one slug one character over the cap | `briefFactsSchema.parse`; `slugSchema.parse` | Nothing | None | Each fails at `audiences`, `avoid` and the slug's path; at the caps each parses; every existing test that parses a slug passes with no fixture edit. `rules.test.ts` › "brief facts are bounded", `knowledge.test.ts` › "a slug is bounded" | 1 |
| 7 | S6. Two rules with the id `color.fixture.dup`: one `because` `["color.hue-families"]`, the other `["color.not-in-corpus"]` | `checkRuleSet` in both input orders | Nothing | None | Both orders return the same issues, deep-equal, and both include the `unknown-knowledge` issue for `color.not-in-corpus` beside the `duplicate-id` issue. `rules.test.ts` › "duplicate rules are checked in any order" | 1 |
| 8 | S1. The E2 check of `palette-checks-1` | The slice 1 PR | Nothing | None | E2's failure path is proved as open question 6 decides: by default one line in the PR records a mutant that makes the output depend on rule order, the run red with `failedChecks` `["E2"]`, then green after restore (as ORV-125 row 31) | 1 |
| 9 | S3, R2. The purity scan and the import scan in `color-palette.test.ts`, each run over `color-palette.ts`, `color-rules.ts`, `color-audit.ts` and `color-knowledge.ts` | Each scan, then each scan's own check on sample lines | Nothing | None | The four modules pass both scans. The purity matcher flags each of these sample lines: `import("x")`, `require("x")`, `from "node:fs"`, `Date.now()`, `new Date()`, `Date()`, `performance.now()`, `Math.random()`, `crypto.randomUUID()`, `fetch("x")`, `process.env.X`. The import scan allows only the specifier `zod`, a sibling `./<name>` with no further slash and a name that does not start with a dot (`/^\.\/(?!\.)[^/]+$/`, v1.4) and `./measures/page` by name; a specifier whose name starts with a dot is refused, since `./..` and `./.` leave the folder or name it. It refuses each of these sample specifiers: `./../../db/src`, `./measures/../../db`, `../rules`, `@orivilo/db`, `node:fs`, `./..`, `./.`. `color-palette.test.ts` › "the colour modules are pure" and "stays pure and imports only its siblings and zod" | 1 |
| 10 | S5. ORIVILO's input with `knowledgeIds` equal to `COLOR_KNOWLEDGE_IDS` less `color.action-is-functional`; then less `color.semantics-separate` | `buildColorPalette` | Nothing | None | First: `status` is `invalid`, `roles` is `{}`, and an issue names `color.action-is-functional`. Second: the same naming `color.semantics-separate` (the rules cite it too, so `decideColor` already reports it). `color-palette.test.ts` › "the ids the palette adds are in the corpus" | 1 |
| 11 | S4. The doc comment on `PaletteCheck.judged`; the Worked examples sentence comment 10884 names in the ORV-125 spec | Reading both | Nothing | None | The comment points at `palette-checks-1` for what each check counts and no longer says "the number of items the check looked at"; the ORV-125 spec carries v3.2 with a changelog line for the sentence. `grep -n "items the check looked at" packages/intent-engine/src/color-palette.ts` has no hit | 1 |
| 12 | A project with a given personality at points expressive 4, warm 4, premium 4 and the ORV-20 stand-in lineup | The board view is built (`colorOf`, `colorNodeOf`) | Nothing (the engine half of row 13) | None: computed when the view is built, never stored | The `color` node carries 35 roles equal to `buildColorPalette`'s for the same facts and lineup, the seven checks E1, E2, E3, E4, E5, E7, E8 and `failedChecks` `[]`; `colorOf` calls `buildColorPalette` and no longer calls `decideColor` itself. `expression.test.ts` › "the colour node carries the gated palette" | 2 |
| 13 | The project of row 12 | The person opens the Colour node, in Thai and in English | Together: `palette.title`; for each of the 35 roles its path, its light and its dark hex as text, and its rules and reasons through `palette.trace`; `palette.curated`; `checks.title` with each of the seven check names and `checks.pass`; `business.label.byRule`; `business.color.hypothesis`. `business.color.familyOnly` is not shown in the view (it stays in the guidebook) | None | Play "Colour palette" reads every line in both locales and counts 35 roles and 7 checks | 2 |
| 14 | A given personality and no lineup | The person opens the Colour node | The neutral and canvas roles with their values and trace; no signature-set role and no hex for one, with `palette.signatureRolesOpen` and `business.color.waitsForLineup`; E1 and E5 show `checks.notRun` with `checks.notRunNoSignature`; E7 and E8 show `checks.pass` with their own `judged` | None | Play "Colour palette waits for the lineup" | 2 |
| 15 | A Colour node fixture whose palette is `buildColorPalette`'s result for ORV-125 row 30's E7 input (near light `text.secondary` `#9A99A3`) | The person opens the Colour node | `checks.gate`; E7 with `checks.fail` and six `fail.pair` lines, one per pair ORV-125 row 30 names, each with both roles, the mode, both hexes, the ratio and the floor; every other check `checks.pass`; no role value anywhere (`palette-status-1`) | None | Play "Colour palette gated"; the view lists no role with its light and dark value, and the only hexes on screen are inside the `fail.pair` lines | 2 |
| 16 | A lineup of two entries; then one of three | The Colour node is opened | Two: `lineupThin` with `{count}` 2, and the decisions and palette still shown. Three: no `lineupThin` | None | Play "Colour with a thin lineup" (`lineup-thin-1`) | 2 |
| 17 | A project with the ORV-20 stand-in lineup whose personality node holds a skip; then one with no personality entry | The board view is built | Nothing (the engine half of ORV-298's `business.color.needsPersonality` line) | None | `buildColorPalette` gets `personality: {}`; `questions` holds `personality.expressive`, `personality.premium`, `personality.warm`; `roles` is `{}`; `status` is `needs-input`. `grep -rn "buildColorPalette(" packages/intent-engine/src/business apps/web --include=*.ts --include=*.tsx` shows one call outside tests, in `colorOf` (`personality-given-1`). `expression.test.ts` › "only a chosen scale point reaches the colour rules" | 2 |
| 18 | The views of rows 13 to 16, both locales | Reading all visible text of the Colour view | `business.label.byRule` is present, and it is the only sentence that mentions AI; `business.color.hypothesis` is present; every value shown sits beside its trace (`honest-colour-1`) | None | The plays of rows 13 to 16 assert both | 2 |
| 19 | A member of the project's workspace; then a member of another workspace | Saving the owner's colour `#7a22c7`; then `7A22C7`; then a second colour after a first was saved; then the first from the other workspace | `#7a22c7`: the colour shows as `#7A22C7`. `7A22C7`: the field shows `business.color.hexInvalid` and nothing is saved. Second colour: the save is refused with the foundation door's existing failure line, and the first colour stays. Other workspace: the answer is the one for a project that does not exist | One row in `business_foundation_entry`, node `color`, kind `own`, payload `{"hex":"#7A22C7"}`; none for the refused saves. A direct insert of `{"hex":"7A22C7"}` fails the new check constraint | `foundation.test.ts` › "the owner's colour entry"; `foundation.integration.test.ts` in `packages/auth` › "an own colour is one per project and stays in its workspace" (`own-colour-1`; security rules 2, 3, 9) | 3 |
| 20 | Points expressive 4, warm 3, premium 4, the ORV-20 stand-in lineup, and the owner's colour `#7A22C7` | The board view is built | Nothing (engine half of row 21) | None | The own outcome: family `violet`; the crowd check fails with 3 entries; the feedback check passes; the text check passes with white at 7.289; the page check passes in light at 6.611 on `#F4F4F0` and fails in dark at 2.486 on `#16151D` (W2); no culture flag; label `own`. The rules' palette is deep-equal, fingerprint included, to the one built with no own colour (`own-colour-checks-1`). `expression.test.ts` › "the owner's colour is checked and replaces nothing" | 3 |
| 21 | The project of row 20 | The person opens the Colour node | Together: the rules' result of row 13, unchanged; the owner's colour as hex text with `own.label`, `own.family`, `own.noPalette`, and each of its four checks with its result and numbers (`own.check.crowd` with `fail.crowded`, `own.check.feedback`, `own.check.text` with `own.ink.light`, `own.check.page` once per mode); `business.label.byRule` | None | Play "Colour with the owner's colour" | 3 |
| 22 | The owner's colours `#785A00`, `#FF8A8A`, `#7A22C7`; then the light `brand.signature` of each of the 24 palettes of `COLOR_PALETTE_INPUTS` | The culture check (`color-culture-1`) | Nothing (engine half of row 23) | None | `#785A00` gives `culture.yellow` and `culture.political`; `#FF8A8A` gives `culture.political`; `#7A22C7` and every one of the 24 signatures give none (W3). No check result, status or value changes because of a flag. `color-audit.test.ts` › "Thai culture flags are cautions" | 3 |
| 23 | The owner's colour `#785A00`; then the lineup of ORV-20 row 11 (every candidate crowded) with a given personality and no own colour | The person opens the Colour node | First: `culture.yellow` and `culture.political`, each followed by `culture.source`; the colour stays shown and nothing is blocked. Second: `business.color.bothCrowded` with its two families, then `bothCrowdedNext` and the control `own.give`; no crowded candidate is offered as a choice (`crowded-path-1`) | None | Plays "Colour with a Thai culture caution" and "Colour when both candidates are crowded" | 3 |
| 24 | Colour areas copied from the know-how document's icon table: Canva, Lovable, Relume, Framer | `iconColourOf` (`icon-colour-1`) | Nothing (engine) | None | Families `cyan`, `orange`, `magenta`, `ink` (W1); the same areas in any order give the same result; an empty list gives `null`. `colour.test.ts` › "one colour per icon" | 4 |
| 25 | The PNG fixture of the slice, 512 by 512 px, in a real browser | The image is read as `image-local-1` says | Nothing yet (the measure under row 26) | None | The raster handed to `colourAreasOf` is at most 128 px on its long edge (W4); the proposal's hex and family equal the ones the test records for the fixture in the PR. Story play "Lineup colour from an image" | 4 |
| 26 | The lineup editor with one row named `Canva` and an empty colour | The person presses `image.choose` and picks the fixture | `image.hint` before the pick; after it, together: `image.proposal` with the hex, its family and its share, `image.shares` listing each family's share, `image.rule`, `business.label.byRule`, and `image.use`. The row's colour field stays empty until the person presses `image.use`, then holds the hex and stays editable | None until the person saves the lineup through `business.color.save` | Same play, both locales | 4 |
| 27 | Three files: `logo.svg`; a PNG of 4,000,001 bytes; a text file named `icon.png` | The person picks each in turn | The SVG and the large PNG: `FileUpload`'s own refusal lines for type and size. The text file: `image.unreadable`. No row's colour changes | None | Play "Lineup colour from an image, refused" | 4 |
| 28 | The fixture picked, `image.use` pressed, the lineup saved | Watching requests and the stored entry | No change on screen beyond row 26 | No request leaves the browser between the pick and the save; the saved entry equals one with the same name and hex typed by hand: `{"lineup":[{"name":"Canva","hex":<the kept hex>}]}`, with no file name, image or share in it | The play counts `fetch` and `XMLHttpRequest` calls between the pick and the save (0); `foundation-actions.test.ts` › "a measured colour saves as a typed one" (`image-local-1`) | 4 |
| 29 | A fixture image of five colour families of about a fifth each and no near-black or near-white area | The person picks it | `image.unsure`; the row's colour field unchanged | None | Play "Lineup colour from an image, not sure" | 4 |
| 30 | Every key of "Copy" | Reading its text | Each has non-empty Thai and English; neither holds a middot or an em dash; `check-i18n` passes | None | `business-strings.test.ts`, `check-i18n` | each |
| 31 | Each slice's PR head | `pnpm lint && pnpm typecheck && pnpm test && pnpm contrast && pnpm build`, and CI | All pass; `pnpm contrast` output unchanged from `develop` (no token, no profile change) | None | Quality gate output in the G3 packet | each |
| 32 | R1, security F2. Supplied `rules`: one fixture rule followed by `COLOR_RULES`, its `when` in turn: an `all` of 16 `{ always: true }`, then of 17; a `not` nested 2000 levels, then 20000; an `all` of 120000 `{ always: true }`; a condition of 64 nodes, then of 65 (W5); a `not` whose child is the object itself (a cycle); a condition whose `not` is a getter giving `{ always: true }` on its first read and a `not` nested 2000 levels on every later read | `decideColor`, and `buildColorPalette`, with each | Nothing | None | 16 wide, 64 nodes and the getter run, and the getter is read once. Every other input throws a `ZodError`, never a `RangeError`: 17 wide with the issue paths `["rules.0.when.all"]`; 2000 deep, 20000 deep, 120000 wide, 65 nodes and the cycle each with the issue paths `["rules.0.when"]`. `color-rules.test.ts` › "a supplied rule is bounded in size before it is parsed" | 1 |
| 33 | Security F1. One fixture rule followed by `COLOR_RULES`, its `because` holding `color.audit-the-category` 16 times, then 17 times, then 1600 ids not in the corpus; 64 fixture rules, each `because` holding 17 ids not in the corpus (`color.fixture.k-0` to `color.fixture.k-16`); one fixture rule whose `then` holds 9 actions, each valid alone | `decideColor`, and `buildColorPalette`, with each | Nothing | None | 16 reasons run. 17 and 1600 throw a `ZodError` with the issue paths `["rules.0.because"]`; the 64 rules throw one `ZodError` with 64 issue paths, `rules.0.because` to `rules.63.because`, so no result lists an issue per unknown id; the 9 actions throw a `ZodError` whose every issue path is `rules.0.then`. `color-rules.test.ts` › "a rule's reasons and actions are bounded" | 1 |
| 34 | Security F3. ORIVILO's input with `knowledgeIds` in turn: `COLOR_KNOWLEDGE_IDS` with 54 fixture slugs added (64 ids), then 55 (65 ids); `COLOR_KNOWLEDGE_IDS` with the number `7` added; the same with `{}` added; the string `"color.hue-families"`; a getter that counts its reads and returns `COLOR_KNOWLEDGE_IDS` | `decideColor`, and `buildColorPalette`, with each | Nothing | None | 64 ids: `status` is `resolved`. 65 ids and the string throw a `ZodError` with the issue paths `["knowledgeIds"]`; `7` and `{}` with `["knowledgeIds.10"]`. The getter is read once per call, and the result is `resolved`. `color-rules.test.ts` › "knowledgeIds is parsed and bounded" | 1 |
| 35 | R4, security F4. `COLOR_RULES`, `COLOR_KNOWLEDGE_IDS`, `COLOR_DECISIONS` and `COLOR_KEYS` | Walking every nested object and array; then the writes `COLOR_RULES[0].priority = 10`, `COLOR_RULES[0].then[0].to = "violet"`, `COLOR_KNOWLEDGE_IDS.length = 0`, `COLOR_DECISIONS.signature.push("violet")` and `COLOR_KEYS.push("shape")` | Nothing | None | `Object.isFrozen` is true at every level of the four; each write throws a `TypeError`; `decideColor` and `buildColorPalette` with ORIVILO's input are deep-equal, fingerprint included, before and after the writes, and light `brand.signature` stays `#D9F66F`. `color-rules.test.ts` › "the colour defaults are frozen" | 1 |
| 36 | R3. `decideColor` wrapped through `vi.mock("./color-rules")` as `contrastRatio` is for row 2; in one test it returns, on every call, ORIVILO's real result with the `signature` decision's `because` set to `[]` | `buildColorPalette` with ORIVILO's input | Nothing | None | E3 has `result: "fail"`; its first failure is `{ item: "signature" }`, every other failure names a role whose `decisions` is `["signature"]` and whose `because` is `[]`, and no neutral or canvas role is named. `failedChecks` is `["E3"]`, `status` is `invalid`, `roles` is `{}`. The wrapper is restored after the test. With both `e3Failures.push` calls dropped, this test goes red. `color-palette.test.ts` › "E3 fails on a decision with no reason" | 1 |

## Rows that render nothing

- Rows: 1-12, 17, 20, 22, 24, 25, 28, 30-36

## Rows per PR

- PR 258: rows 1-11, 32-36

Slices 2 to 4 get their line when their PR number exists.

## Copy

Every key sits under `business.color` in `packages/design-system/src/i18n/messages/en.ts` and `th.ts`, unless the key starts with `business.` already. The Thai is written as Thai. The designer may change words; a change keeps the meaning and the placeholders.

<!-- prettier-ignore -->
| Key | Thai | English |
| --- | --- | --- |
| `palette.title` | สีตามหน้าที่ใช้งาน | Colours by role |
| `palette.light` | โหมดสว่าง | Light |
| `palette.dark` | โหมดมืด | Dark |
| `palette.trace` | กฎ: {rules} เหตุผล: {because} | Rules: {rules}. Reasons: {because}. |
| `palette.curated` | ทุกค่าสีมาจากชุดสีที่ ORIVILO คัดและตรวจไว้ล่วงหน้า กฎทำหน้าที่เลือกชุด ไม่ได้สร้างสีขึ้นมาเอง | Every value comes from a colour set ORIVILO picked and checked in advance. The rules choose the set; they do not make up colours. |
| `palette.signatureRolesOpen` | สี {count} รายการที่ขึ้นกับสีประจำแบรนด์ เช่น ปุ่มและลิงก์ ยังรอสีประจำแบรนด์ | The {count} colours that follow the signature colour, such as buttons and links, wait for it. |
| `checks.title` | การตรวจที่ทำก่อนแสดงสี | Checks run before any colour is shown |
| `checks.E1` | กลุ่มของสีประจำแบรนด์ไม่ซ้ำกับคู่แข่งที่คุณระบุ | The signature colour's family is not crowded among your competitors |
| `checks.E2` | ข้อมูลเดิมให้สีเดิม ไม่ว่าจะเรียงลำดับแบบไหน | The same input gives the same colours, in any order |
| `checks.E3` | ทุกการตัดสินและทุกสีระบุกฎและเหตุผล | Every decision and every colour names its rule and its reason |
| `checks.E4` | ไม่มีการเติมสีให้การตัดสินที่ยังเปิดอยู่ | No colour is filled in for a decision that is still open |
| `checks.E5` | สีประจำแบรนด์ไม่อยู่ในกลุ่มสีแจ้งเตือน สีผิดพลาด สีสำเร็จ และสีข้อมูล | The signature colour stays out of the warning, error, success and info families |
| `checks.E7` | ตัวอักษรต่างจากพื้นตั้งแต่ 4.5 ต่อ 1: ตรวจ {judged} ครั้ง ทั้งโหมดสว่างและโหมดมืด | Text contrast of 4.5 to 1 or more: {judged} checks in light and dark |
| `checks.E8` | ขอบและรูปทรงต่างจากพื้นตั้งแต่ 3 ต่อ 1: ตรวจ {judged} ครั้ง ทั้งโหมดสว่างและโหมดมืด | Control and shape contrast of 3 to 1 or more: {judged} checks in light and dark |
| `checks.pass` | ผ่าน | Passed |
| `checks.fail` | ไม่ผ่าน | Not passed |
| `checks.notRun` | ไม่ได้ตรวจ: {why} | Not run: {why} |
| `checks.notRunNoSignature` | ยังไม่มีสีประจำแบรนด์ | there is no signature colour yet |
| `checks.notRunNoPair` | ยังไม่มีคู่สีให้เทียบ | there is no colour pair to compare yet |
| `checks.gate` | มีการตรวจที่ไม่ผ่าน จึงไม่แสดงค่าสี รายการที่ไม่ผ่านอยู่ด้านล่าง | A check did not pass, so no colour values are shown. What did not pass is listed below. |
| `fail.crowded` | {family}: คู่แข่งที่คุณระบุใช้กลุ่มสีนี้ {entries} ราย | {family}: {entries} of the competitors you gave use it. |
| `fail.order` | ข้อมูลชุดเดียวกันให้ผลต่างกันเมื่อเรียงลำดับใหม่ ({first}, {second}) | The same input in another order gave a different result ({first}, {second}). |
| `fail.trace` | {item} ไม่มีกฎหรือไม่มีเหตุผลกำกับ | {item} has no rule or no reason. |
| `fail.open` | {key} ยังตัดสินไม่ได้ แต่มีการเติมสีให้ | {key} is not decided, yet a colour was filled in. |
| `fail.openRole` | {key} ยังตัดสินไม่ได้ แต่ {role} มีค่าสี | {key} is not decided, yet {role} has a colour. |
| `fail.feedback` | {mode}: {hex} อยู่ในกลุ่มสี{family} ซึ่งเป็นกลุ่มของสีแจ้งเตือน สีผิดพลาด สีสำเร็จ หรือสีข้อมูล | {mode}: {hex} is in the {family} family, which the warning, error, success and info colours use. |
| `fail.pair` | {fg} บน {bg} {mode}: {fgHex} บน {bgHex} ได้ {ratio} ต่อ 1 ต้องได้ {floor} | {fg} on {bg}, {mode}: {fgHex} on {bgHex} gives {ratio} to 1, needs {floor}. |
| `lineupThin` | คุณระบุคู่แข่ง {count} ราย ถ้าน้อยกว่า 3 ราย การตรวจสีซ้ำมีข้อมูลน้อย ควรอ่านสีประจำแบรนด์อย่างระวัง ตัวเลข 3 เป็นค่าที่ ORIVILO ตั้งไว้ใช้งาน ยังไม่ได้ทดสอบ | You gave {count} competitors. With fewer than 3 the crowd check rests on little, so read the signature colour with care. Three is ORIVILO's working guess, not a tested number. |
| `own.give` | ระบุสีที่คุณเลือกเอง | Give your own colour |
| `own.field` | สีของคุณ เขียนเป็น # ตามด้วยหกตัวอักษร | Your colour, as # and six characters |
| `own.save` | บันทึกสีของฉัน | Save my colour |
| `own.label` | สีนี้คุณเลือกเอง ไม่ได้มาจากกฎ และไม่ได้แทนที่ผลของกฎ | Your own choice. The rules did not pick it, and it does not replace their result. |
| `own.family` | กลุ่มสี: {family} | Colour family: {family} |
| `own.noPalette` | ตอนนี้ ORIVILO ยังสร้างชุดสีครบจากสีของคุณไม่ได้ จึงแสดงเฉพาะผลตรวจของสีนี้ | ORIVILO cannot build a full set of colours from your colour yet, so it shows the checks for this one colour. |
| `own.check.crowd` | ไม่ซ้ำกับคู่แข่งที่คุณระบุ | Not crowded among your competitors |
| `own.check.feedback` | ไม่อยู่ในกลุ่มสีแจ้งเตือน สีผิดพลาด สีสำเร็จ และสีข้อมูล | Out of the warning, error, success and info families |
| `own.check.text` | วางตัวอักษรบนสีนี้ได้: {ink} ได้ {ratio} ต่อ 1 ต้องได้ 4.5 | Text can sit on it: {ink} gives {ratio} to 1, needs 4.5 |
| `own.check.page` | ต่างจากพื้นหลัง{mode}: ได้ {ratio} ต่อ 1 ต้องได้ 3 | Stands out from the background, {mode}: {ratio} to 1, needs 3 |
| `own.ink.dark` | ตัวอักษรสีเกือบดำ | near-black text |
| `own.ink.light` | ตัวอักษรสีขาว | white text |
| `own.notRunNoLineup` | ยังไม่ได้ระบุคู่แข่ง | no competitors given yet |
| `own.notRunNoCanvas` | ยังไม่ได้ตัดสินพื้นหลัง | the background is not decided yet |
| `culture.yellow` | ในไทย สีเหลืองมักถูกเชื่อมโยงกับสถาบันพระมหากษัตริย์ บางคนอาจมองแบรนด์ของคุณในแง่นี้ นี่เป็นข้อควรพิจารณา ไม่ใช่ข้อห้าม | In Thailand, yellow is widely linked with the monarchy, so some people may read your brand that way. This is a caution to weigh, not a rule against the colour. |
| `culture.political` | ในไทย สีแดงหรือสีเหลืองที่ใช้เพียงสีเดียวเคยเป็นสัญลักษณ์ของกลุ่มการเมืองตั้งแต่ปี 2548 บางคนอาจมองแบรนด์ของคุณในแง่นี้ นี่เป็นข้อควรพิจารณา ไม่ใช่ข้อห้าม | In Thailand, red or yellow used alone has stood for political movements since 2005, so some people may read your brand that way. This is a caution to weigh, not a rule against the colour. |
| `culture.source` | ที่มา: บันทึกค้นคว้าของ ORIVILO เรื่องสีในวัฒนธรรมไทย (K-0040) ความมั่นใจ 0.7 จากรายงานข่าวหนึ่งแหล่งและบทความอธิบายหนึ่งแหล่ง | Source: ORIVILO's research note on Thai colour culture (K-0040), confidence 0.7, from one news report and one explainer. |
| `bothCrowdedNext` | ถ้าคุณมีสีอยู่ในใจ ระบุสีนั้นได้ ORIVILO จะเก็บไว้พร้อมผลตรวจ และแสดงให้เห็นว่ากลุ่มสีนั้นซ้ำกับคู่แข่งหรือไม่ | If you have a colour in mind, you can give it. ORIVILO keeps it with its checks and shows whether its family is crowded. |
| `image.choose` | อ่านสีจากภาพ | Read the colour from an image |
| `image.hint` | ใช้ไอคอนแอปของแบรนด์นี้จะได้ผลดีที่สุด ภาพอยู่ในเครื่องของคุณเท่านั้น ORIVILO วัดสีบนเครื่องนี้ ไม่ได้ส่งและไม่ได้เก็บภาพไว้ | The brand's app icon works best. The image stays on your device: ORIVILO measures it here and does not send or keep it. |
| `image.proposal` | สีที่วัดได้จากภาพ: {hex} กลุ่มสี{family} กินพื้นที่ {share} ของภาพ | Measured from the image: {hex}, {family}, covering {share} of the image. |
| `image.shares` | พื้นที่สีในภาพ: {list} | Colour areas in the image: {list} |
| `image.rule` | ถ้าไม่มีกลุ่มสีใดกินพื้นที่ถึงหนึ่งในสี่ของภาพ จะใช้พื้นที่สีเกือบดำหรือเกือบขาวที่ใหญ่ที่สุดแทน ตัวเลขหนึ่งในสี่เป็นค่าที่ ORIVILO ตั้งไว้ใช้งาน ยังไม่ได้ทดสอบ | When no colour family covers a quarter of the image, the largest near-black or near-white area is used. A quarter is ORIVILO's working guess, not a tested number. |
| `image.use` | ใช้สีนี้ | Use this colour |
| `image.unsure` | เลือกสีจากภาพนี้ไม่ได้ พิมพ์สีเอง หรือลองใช้ไอคอนแอปของแบรนด์ | No colour could be picked from this image. Type the colour yourself, or try the brand's app icon. |
| `image.unreadable` | เปิดไฟล์นี้เป็นภาพไม่ได้ เลือกไฟล์ PNG, JPEG หรือ WebP | This file could not be opened as an image. Choose a PNG, JPEG or WebP file. |

`{mode}` takes `palette.light` or `palette.dark`; `{family}` takes `business.color.family.*`; numbers and shares go through the catalog's number format for the locale. Reused as they are: `business.label.byRule`, `business.color.hypothesis`, `business.color.bothCrowded`, `business.color.waitsForLineup`, `business.color.hexInvalid`, `business.color.save`, `business.positioning.cancel`, and `FileUpload`'s own `fileUpload.*` lines.

## Rules and bounds

ORV-20's input bounds, audit, rules, status words and purity hold ([Rules and bounds](../ORV-20/spec.md#rules-and-bounds)), and so do ORV-125's `palette-output-1`, `palette-roles-1`, `swatch-sets-1`, `palette-pairs-1`, `palette-checks-1` and `palette-status-1`. This card changes none of their outcomes; slice 1 makes the code meet them under user input.

### Engine bounds (`engine-bounds-1`)

- `decideColor`, and so `buildColorPalette`, parse supplied `rules` with `z.array(decisionRuleSchema).max(64)` and evaluate the parsed copy. 64 is about five times the 13 rules the node ships, room for ORV-316 and fixtures. The condition depth stays `MAX_CONDITION_DEPTH`.
- **The size of one rule** (v1.3, rows 32 and 33). These bounds live in `conditionSchema` and `decisionRuleSchema`, so they bind every rule set parsed with them: `COLOR_RULES`, `STARTER_RULES` and the fixtures of `rules.test.ts`, `resolver.test.ts`, `color-rules.test.ts` and `color-palette.test.ts`. Each of these fits every number below, except the fixtures written to break one.
  - `all` and `any` hold at most 16 conditions (name suggested `MAX_CONDITION_WIDTH`), the security review's number: the widest shipped condition, a signature rule's `all`, holds 3, so 16 leaves room for ORV-316.
  - A condition holds at most 64 nodes, where each `all`, `any`, `not` and test counts one (name suggested `MAX_CONDITION_NODES`, W5): a shipped signature condition has 5 and a starter condition 1, so 64 leaves room for ORV-316. Width and depth alone do not bound the work: 16 wide at depth 6 allows 17895697 nodes in one condition (W6).
  - Depth stays at most `MAX_CONDITION_DEPTH` (6), measured as today.
  - Depth and nodes are checked by a walk without recursion that runs before `conditionSchema` parses the condition. The walk stops at the first level past the depth or the first node past the cap, so an over-deep, over-large or cyclic condition is refused after at most 65 nodes, with one `ZodError` issue at the condition's path (`when`, so `rules.<i>.when` on the colour path) and never a `RangeError`; `conditionSchema` does not run on it. The walk judges size only: every other fault of a condition keeps the issue and path it has today (`when`, `when.all`). The schema parses what the walk read, so a getter inside a condition is read once. A width over 16 within the node cap is refused by the schema at `when.all` or `when.any`.
  - `because` holds at most 16 ids, the security review's number: the shipped rules cite at most 5 (`LIGHT_BECAUSE`) and the starter rules 1.
  - `then` holds at most 8 actions, the number of decision keys (5 in `DECISION_VOCABULARY`, 3 in `COLOR_DECISIONS`), the security review's number: the shipped and starter rules set at most 2, and the existing refine still allows each key once and one scope per rule.
  - Why the schema and not only the supplied-rules path: it is one bound per list in `rules.ts`; the resolver's path, which parses rules with the same schema, gains the same bounds; and no stored row holds a rule (a saved snapshot keeps the brief, locks, adjustments and reading, `saved.ts`), so no stored data is refused. The count of 64 rules stays on the supplied-rules path only; `resolveInputSchema` keeps its `rules` and `knowledgeIds` lists without a count cap, as only code fills them (`STARTER_RULES`, `STARTER_KNOWLEDGE_IDS`).
  - Under these bounds one call meets at most 64 rules of at most 64 condition nodes each, 4096 nodes per evaluation, and at most 1152 rule-set issues (W6).
- **`knowledgeIds`** (v1.3, row 34): `parseColorInput` reads it once and parses it with `z.array(slugSchema).max(64)` at the path `knowledgeIds`; without it the default stays `COLOR_KNOWLEDGE_IDS`. The security review sized the cap to the corpus: `COLOR_KNOWLEDGE` holds 10 entries, so 64 leaves room for ORV-316 and fixtures.
- **Frozen defaults** (v1.3, row 35): `COLOR_RULES`, `COLOR_KNOWLEDGE_IDS`, `COLOR_DECISIONS` and `COLOR_KEYS` are deep-frozen like `COLOR_SWATCHES`, `PALETTE_ROLES` and `PALETTE_PAIRS`, because a default call reads each at run time: `decideColor` reads `COLOR_RULES`, `COLOR_KNOWLEDGE_IDS` and `COLOR_KEYS`, and `buildColorPalette` and the rule scope check read `COLOR_DECISIONS`. The other exports of the engine index that are not deeply frozen go to a follow-up card ("Review of PR 258, round 0").
- `briefFactsSchema`: `audiences` and `avoid` at most 20 entries each. `slugSchema`: at most 128 characters. Each is a bound the security reviewer may tighten in the slice 1 PR (open question 7).
- `buildColorPalette` builds from the `swatches` it parsed; a contrast ratio that is not finite is a failure of E7 or E8; `COLOR_SWATCHES`, `PALETTE_ROLES` and `PALETTE_PAIRS` are deep-frozen; the ids the palette adds to a trace (`color.action-is-functional` in a role's `because`, `color.semantics-separate` in `contractRoles`) must be in `input.knowledgeIds`, else the result is `invalid` with an issue naming the id.
- `checkRuleSet` checks the `because` of every rule, a duplicate included, and returns the same issues in any input order.

As built in slice 1 (PR 258), from the builder's report; none of this changes a rule above:

- `parseColorInput`, a new export of `color-rules.ts`, is the one parse of the colour input: it parses the facts, the lineup and the supplied `rules` (with the bound above) once and copies `knowledgeIds`. `decideColor` evaluates that copy, and `buildColorPalette` reads it for the E2 reversal and the trace check. From v1.3 it parses `knowledgeIds` too (the `knowledgeIds` bound above).
- `checkRuleSet` checks the scope of every rule too, so a duplicate rule gets its `wrong-scope` issue as well as its `unknown-knowledge` issue.
- E3 of `palette-checks-1` cannot fail through any input once supplied rules are parsed, because `decisionRuleSchema` asks every rule for at least one reason. The existing test "E3 names a decision and the roles that have no reason" in `color-palette.test.ts` keeps its name and now asserts the `ZodError` at `rules.13.because`. E3 stays as defence in depth, and a test proves its failure path (row 36): the test wraps `decideColor` through `vi.mock`, as row 2 wraps `contrastRatio`, and hands `buildColorPalette` a decided result whose signature has no reason; no production code changes for it. Main session decision on R3 of the review of PR 258, which found that no test kills ORV-125 row 31's E3 mutant at `c0bdf67`.

The rework of PR 258 at `c7664d0` (v1.4), where the rows above left the form open:

- The width cap of `all` and `any` is a refine on the array, not `.max(16)`: in zod 4.6.6 a `.max()` refuses before it parses the items and aborts, so the union around it reports at the condition's own path. The refine runs after the items (at most 63, under the walk's node cap) and keeps the issue at `when.all` or `when.any`, as row 32 expects for 17 wide.
- The `then` cap of 8 never meets a valid rule of 8 actions (each key once and one scope per rule allow at most 5), so the test of row 33 sees it only through its issue code: 9 actions give a `too_big` issue, 8 give none, every issue at `rules.0.then`.
- The walk (`readCondition`, not exported) replaces the old `depth()` check and its `superRefine` in `rules.ts`; it measures depth and nodes in one pass, and the builder reports the issue and path for 7 levels unchanged (`rules.0.when`, row 4).
- `parseColorInput` parses `rules` and `knowledgeIds` through one schema with both optional, so a call with both bad reports both; it reads each once from the input, where it read `knowledgeIds` twice before.
- Row 9's test adds two things to the row: the purity sample `new Date;` (`new Date()` is also matched by the `Date(` alternative, so without it a mutant that drops `new Date` stayed green), and an assertion that the module list both scans read (`SOURCES`) is exactly the four modules (without it a mutant that drops a module from the scan stayed green).
- Row 36's test cannot read a role's `decisions` or `because` from a failed palette, whose `roles` is `{}`. It names the expected failures from `COLOR_SWATCHES.signature.lime`: every role of the lime set but the action roles (`action.*` and `focus.ring`, which carry `color.action-is-functional`), and asserts that E3's `judged` is 3 decisions plus the 35 roles.
- New exports of `rules.ts`, through the engine index: `deepFreeze` (the private copy in `color-palette.ts` is gone; it imports this one), `MAX_CONDITION_WIDTH` and `MAX_CONDITION_NODES`. `COLOR_KEYS` is typed `readonly ColorDecisionKey[]`.

### The palette on the board (`palette-board-1`)

- `colorOf` builds the colour node from `buildColorPalette` with the stored personality and lineup; `ColorOutcome` carries the palette's `roles`, `checks` and `failedChecks` beside what it carries today. Nothing of it is stored.
- The Colour view shows each role present in `roles` with its path, its light and dark value, its rules and its `because` ids; each of the seven checks with its name and its result, and for a check that is not run, why. A role absent from `roles` shows no value.
- A palette with a failed check shows `checks.gate` and every failure of every failed check, and no role value (`palette-status-1`). With curated swatches every palette the rules can produce passes (ORV-125 row 29), so the board reaches this state only through a test fixture.
- Values are curated data, never the person's text. A competitor's name or hex the person typed is still never drawn as a colour (ORV-298 `color-node-1`).

### Personality reaches the rules only as an answer (`personality-given-1`)

Only the axes of a `given` personality entry reach `buildColorPalette`; a skipped node or no entry passes `personality: {}`, and the rules ask (ORV-20 row 12). ORV-291 `identity-frame-1` already sets no point by default. `colorOf` is the one caller outside tests in `business` and `apps/web`, so no other path can pass a default.

### Thin lineup (`lineup-thin-1`)

A lineup of 1 or 2 entries decides as it does today and shows `lineupThin` with the count. Three is a hypothesis (D6), held in one engine constant, and the line says so. It is a warning, not a check: `palette-checks-1` has no E6, and a failed check would hide the palette.

### The owner's own colour (`own-colour-1`)

- **What the person gives:** one colour as `#RRGGBB`, either case, stored in upper case; a foundation entry with node `color`, kind `own`, payload `{ hex }`, written through the existing foundation door and service inside `withWorkspace`, limited as every entry write is. One per project, kept, not replaced (open question 3). The table's pair check gains `('color', 'own')`, and a new check holds the hex form.
- **What comes back:** its family by `classifyHex`, the four checks of `own-colour-checks-1`, the cautions of `color-culture-1`, and the label `own`.
- **Never a silent override:** the rules' palette is built exactly as without it, fingerprint included; the view shows both, the owner's colour with `own.label`. No palette is built from it (ORV-316), and nothing downstream (the guidebook) reads it in this card.

### The owner's colour checks (`own-colour-checks-1`)

Each check is `pass`, `fail` or `not-run` with its numbers, from the engine's `classifyHex` and `contrastRatio`:

1. **Crowd:** passes when E1 of `palette-checks-1` would pass for the colour's family against `audit.entries`; not run with no lineup.
2. **Feedback:** passes when the family is none of the families E5 names.
3. **Text:** the pair `brand.ink` on `brand.signature` of `palette-pairs-1`, with the colour as the signature and the better of the two `brand.ink` values the curated sets use, `#16151D` and `#FFFFFF` (ORV-125 tech.md section 2.1).
4. **Page:** the pair `brand.dot-small` on `surface.canvas` of `palette-pairs-1`, with the colour as the dot and the palette's light and dark `surface.canvas`; not run while the neutral or canvas decision is open.

A failed check is shown and keeps the colour; it never hides it, because the owner chose it (D7).

### Thai culture caution (`color-culture-1`)

ORV-128 case 5 applied to the colour node, with K-0040 (0.7) and K-0038 (0.7) as its ground. The colour judged is the owner's colour and the light `brand.signature` of the rules' palette, each read as the brand's only dominant colour. A colour in `yellow` gets `culture.yellow`; one in `yellow` or `red` gets `culture.political`. The keys are the evidence contract's flag keys. A flag is shown as a caution with `culture.source`; it changes no check, status or value and blocks nothing (D8). The four rule candidates are never yellow or red, so on today's rules only the owner's colour can carry a flag.

### Both candidates crowded (`crowded-path-1`)

When the signature is open with no question (ORV-298's `bothCrowded`), the view keeps `business.color.bothCrowded` and adds `bothCrowdedNext` with the `own.give` control. It does not offer a crowded candidate: a palette whose signature family is crowded fails E1 and shows no values (`palette-status-1`). Adding candidates is D9, out of this card.

### One colour per icon (`icon-colour-1`)

A hypothesis (D4). Over the colour areas of one image (`colourAreasOf`, at most 8 clusters, each with its share and band): sum the shares of the chromatic clusters per family. When the largest family sum is 0.25 or more, the colour is the largest cluster of that family. Otherwise it is the largest `ink` or `paper` cluster. With neither, there is no colour (`image.unsure`). Ties go to the larger share, then to the family name, then to the hex, in text order, so the result never depends on input order. The hex is written as `#RRGGBB` in upper case for the lineup.

### The image stays in the browser (`image-local-1`)

- **What the person gives:** one image per pick for one lineup row, so at most one per competitor and 20 per lineup (`lineupSchema`). PNG, JPEG or WebP, at most 4,000,000 bytes: `IMAGE_UPLOAD_LIMITS` types and size with `maxFiles` 1, judged by `judgeFiles`. SVG is not accepted.
- **How it is read:** the browser decodes the file and draws it at most 128 px on its long edge, aspect kept; `colourAreasOf` measures it (pixels that are not fully opaque are skipped, `quantizeWu`), and `icon-colour-1` picks one colour. A file the browser cannot decode as an image shows `image.unreadable`.
- **What is stored, what is not:** the image, its bytes, its file name and its areas live only in the tab's memory while the editor is open. No request carries them, no model sees them, and nothing is written. Only the hex the person keeps goes into the row, and only through the existing lineup save (`checkEntry`, the table's lineup check), as a typed hex would.
- **Security frame:** this is not an upload, so ADR 0015 decision 11 has nothing to store or serve. The type and size checks in the browser are a courtesy, as `upload-server-1` says. The server-side boundary is unchanged: it receives only a name and a hex and checks both. A hostile file is decoded by the person's own browser, in their own tab. The file name is untrusted and shows, if at all, only as a React text child. No competitor page is read (`competitor-not-read-1`).
- **Honest limit:** browsers resample differently, so one file may measure slightly differently in two browsers. The proposal is shown for the person to check, never saved by itself.

### Honesty (`honest-colour-1`)

Every colour result on the board says it is rule-based with `business.label.byRule`; no text calls any of it AI. A hypothesis is labelled where it acts (`business.color.hypothesis`, `lineupThin`, `image.rule`). A culture flag is a caution with its source, never a ban. A question the rules ask stays visible until it is answered. A check that did not run says so and why.

## Worked examples

The main session ran all four on 2026-12-01 at `edffb9a`, and each printed what is stated below (ORV-314 comment 10888).

- W1, `icon-colour-1` (row 24). Family shares copied from the know-how document, section 5 C, table "ผลจากการรันจริงกับไอคอน 7 ราย": Canva, Lovable, Relume, Framer; the last input is row 29's constructed fixture. `node -e 'const pick=a=>{const fam={};for(const[f,s]of a)if(f!=="ink"&&f!=="paper")fam[f]=(fam[f]||0)+s;const top=Object.entries(fam).sort((x,y)=>y[1]-x[1]||(x[0]<y[0]?-1:1))[0];if(top&&top[1]>=0.25)return top[0];const a2=a.filter(([f])=>f==="ink"||f==="paper").sort((x,y)=>y[1]-x[1])[0];return a2?a2[0]:null};console.log(pick([["cyan",0.53],["violet",0.22],["blue",0.16]]),pick([["orange",0.26],["violet",0.2],["magenta",0.2],["red",0.09]]),pick([["magenta",1]]),pick([["ink",1]]),pick([["red",0.2],["orange",0.2],["lime",0.2],["cyan",0.2],["violet",0.2]]))'` prints `cyan orange magenta ink null`. Shares are compared unrounded. This line picks the family only; the hex is the largest cluster of it.
- W2, `own-colour-checks-1` (row 20). `#7A22C7` from the know-how document, case C12; `#FFFFFF` and `#16151D` from ORV-125 tech.md section 2.1 (`brand.ink`); `#F4F4F0` and `#16151D`, the near set's light and dark `surface.canvas`, from section 2.2. The ratio method is the one copied in the ORV-125 spec's Worked examples. `node -e 'const lc=c=>{const x=c/255;return x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4};const L=h=>{const[r,g,b]=[1,3,5].map(i=>lc(parseInt(h.slice(i,i+2),16)));return 0.2126*r+0.7152*g+0.0722*b};const cr=(a,b)=>{const x=L(a),y=L(b);return Math.round((Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)*1000)/1000};const o="#7A22C7";console.log(cr(o,"#FFFFFF"),cr(o,"#16151D"),cr(o,"#F4F4F0"))'` prints `7.289 2.486 6.611` (rounded to thousandths by the method). White beats near-black, so the text check passes (7.289 against 4.5); the page check passes on light (6.611 against 3) and fails on dark, where the canvas is the same `#16151D` (2.486 against 3).
- W3, `color-culture-1` (rows 20 and 22). `#785A00` from `color-audit.test.ts` line 28 (a yellow band edge), `#FF8A8A` from ORV-125 row 30, `#7A22C7` as W2. The hue method is `classifyHex`'s, as copied in the ORV-125 spec. `node -e 'const f=h=>{const[r,g,b]=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));const mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;let u=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;u*=60;if(u<0)u+=360;return Math.round(u*1e6)/1e6};console.log(f("#785A00"),f("#FF8A8A"),f("#7A22C7"))'` prints `45 0 272`: yellow (45 to 65, the edge belongs to yellow), red (345 to 10), violet (240 to 290). So `#785A00` gets both flags, `#FF8A8A` gets `culture.political`, `#7A22C7` none. Each has chroma 0.12 or more, so none is achromatic.
- W4, `image-local-1` (row 25), the most pixels one measure reads: `node -e 'console.log(128*128)'` prints `16384`.

W5 and W6 were added in v1.3 and have not been run: the spec task had no shell.

- W5, `engine-bounds-1` node count (row 32). The first condition is the `when` of `color.signature.lime-warm` as `signatureRule` in `color-rules.ts` builds it; the other two are row 32's 64-node and 65-node fixtures. Every `all`, `any`, `not` and test counts one. Whole numbers, no rounding. `node -e 'const n=c=>"all"in c?1+c.all.reduce((s,x)=>s+n(x),0):"any"in c?1+c.any.reduce((s,x)=>s+n(x),0):"not"in c?1+n(c.not):1;const a={always:true};const t=k=>({all:Array(k).fill(a)});const sig={all:[{axis:"expressive",atLeast:55},{axis:"warm",atLeast:50},{not:{crowded:"lime"}}]};console.log(n(sig),n({all:[...Array(15).fill(t(3)),t(2)]}),n({all:Array(16).fill(t(3))}))'` prints `5 64 65`.
- W6, `engine-bounds-1` worst case (rows 32 and 33). The most condition nodes one evaluation meets (64 rules of 64 nodes); the most rule-set issues one call can list (64 rules, each with at most one `duplicate-id`, one `wrong-scope` and 16 `unknown-knowledge` issues, as `checkRuleSet` in `rules.ts` adds them); and the nodes one condition could hold at width 16 and depth 6 with no node cap (a full tree of 16 children per level, 7 levels with the leaves). Whole numbers, no rounding; 1152 is an upper bound, since the first rule of an id is never a duplicate. `node -e 'console.log(64*64, 64*(1+1+16), (16**7-1)/15)'` prints `4096 1152 17895697`.

W7 was added in v1.4 and has not been run: the spec task had no shell.

- W7, row 9's sibling pattern, before and after v1.4. Input: `./color-audit`, a specifier `color-palette.ts` imports (line 2 at `c7664d0`), then row 9's refused samples, then `./measures/page`, which only its name allows. The first line is the v1.3 pattern, the second the v1.4 one; true or false, no rounding. `node -e 'const s=["./color-audit","./..","./.","./../../db/src","./measures/../../db","../rules","@orivilo/db","node:fs","./measures/page"];const o=/^\.\/[^/]+$/,n=/^\.\/(?!\.)[^/]+$/;console.log(s.map(x=>o.test(x)).join(" "));console.log(s.map(x=>n.test(x)).join(" "))'` prints `true true true false false false false false false`, then `true false false false false false false false false`: only `./..` and `./.` change.

## Review of PR 258, round 0

The code review `ORV-314-review-1` (request changes) and the security review `ORV-314-security-1` (approve), both at `c0bdf67`. Every finding of both reports, once:

<!-- prettier-ignore -->
| Finding | Severity | Outcome | Where it lands |
| --- | --- | --- | --- |
| R1 | Important | Contract change | `engine-bounds-1`, the size of one rule (width, nodes, the walk before the parse); row 32 |
| R2 | Important | Contract change | Row 9 |
| R3 | Suggestion | Contract change | Row 36; the E3 line of "As built in slice 1"; open question 6 |
| R4 | Suggestion | Contract change | `engine-bounds-1`, frozen defaults; row 35 |
| `ORV-314-security-1-F1` | Suggestion | Contract change | `engine-bounds-1`, the `because` and `then` bounds; row 33 |
| `ORV-314-security-1-F2` | Suggestion | Contract change | `engine-bounds-1`, the size of one rule, with R1; row 32 |
| `ORV-314-security-1-F3` | Suggestion | Contract change | `engine-bounds-1`, `knowledgeIds`; row 34 |
| `ORV-314-security-1-F4` | Suggestion | Contract change and follow-up | `COLOR_RULES`, `COLOR_KNOWLEDGE_IDS`, `COLOR_DECISIONS`, `COLOR_KEYS`: `engine-bounds-1`, frozen defaults; row 35. Follow-up card "Deep-freeze the engine index's exported tables" (key when it is created) for the other 11 the report lists: `KNOWLEDGE_TOPICS`, `DECISION_VOCABULARY`, `RULE_LEXICON`, `RULE_VALUES`, `STARTER_KNOWLEDGE_IDS`, `STARTER_RULES`, `COLOR_KNOWLEDGE`, `PALETTE_CHECK_IDS`, `COLOR_PALETTE_INPUTS`, `RULE_IDS`, `HYPOTHESIS_RULES` |
| `ORV-314-security-1-F5` | Suggestion | No contract change: a release note | The note below |

**Release note for PR 258 (`ORV-314-security-1-F5`).** The tighter `slugSchema` and `briefFactsSchema` of `engine-bounds-1` also parse saved direction versions on every read (`packages/auth/src/directions.ts`, the `snapshotSchema` parse). The app's own interpreters cannot write values over the bounds, but a direction file imported before this head could hold one. Before PR 258 reaches staging (the release PR from `develop` into `main`), the owner or a migration step runs a read-only count of saved direction versions whose snapshot breaks a bound: `reading.facts.audiences` or `reading.facts.avoid` with more than 20 entries, or a slug field over 128 characters (`profileId`, `reading.facts.industry`, an entry of `audiences` or `avoid`). Nothing is written. A version over a bound is refused on read and on export with the handled error `invalid-file` (`DirectionError`); the list and the other versions still work. If the count is not 0, the owner decides whether to repair those versions or leave the refusal.

## Out of scope

- A palette from the owner's colour or any seed colour: ORV-316. Storybook reference pages for the colour node: ORV-317, kept apart from the board.
- D9 (more signature candidates) and D10 (a CIEDE2000 threshold, the `similar-to` check); teal leaving the signature candidates (ORV-318); any change to the brand spec file or the brand book (D1, in "Decisions this version rests on").
- Reading any brand's page (`competitor-not-read-1`); a server upload, storage or a model reading of an image (the `see` job); ORV-128 analyser 4 (another brand's CI), which this card does not build.
- Changing a saved lineup or a saved own colour; the guidebook (it keeps families and `business.color.familyOnly`); the 60/30/10 proportion; testing recall with people (know-how E12).
- Any change to `palette-checks-1`, `palette-status-1`, `swatch-sets-1`, the rules, thresholds, hue bands or the locked feedback group.

## Open questions with defaults

None blocks slice 1.

1. **Where the image is measured.** (a) in the browser, nothing sent or kept (`image-local-1`); (b) uploaded and measured on the server, which needs the full ADR 0015 decision 11 path (magic bytes, private bucket, signed URLs) and ADR 0009 point 5. Default (a).
2. **Whether a lineup row records that its colour was measured from an image.** Default no: the row stores name and hex, as today, and `business.color.givenByYou` stays; the designer checks that its wording still reads true. Option: a source field, which changes the lineup payload and its table check.
3. **Changing the owner's colour.** The entry table allows one entry per kind, so the first colour is kept. Default: one, as the lineup is. Option: replace it, which needs a pattern for a newer entry of the same kind.
4. **How a value is drawn.** Default: compose from the catalog (no new shared component): hex as text, and any sample of the colour rendered through `DesignProfileBoundary` with the palette as a runtime profile (ORV-26), never an inline style from data. The designer decides at G2 of slice 2.
5. **Role names.** Default: the contract path (`text.primary`) as text. Option: plain Thai and English names for the 35 roles, a copy task of its own.
6. **S1 against S6.** Comment 10884's S1 fixture makes E2 fail only because of the S6 defect; once S6 is fixed it passes. Default: S6 is fixed and S1 is met by a mutation proof recorded in the PR (row 8). Option: a test seam that runs E2 over an order-dependent rule evaluation, a code change for a test. S1 stays a mutation proof in v1.3. E3, which v1.2 also left to a mutant, now has a test that needs no code change (row 36, R3 of the review of PR 258).
7. **The numbers of `engine-bounds-1`.** Set in v1.3: `engine-bounds-1` gives each number with its source (the security review of PR 258 or the code) and the reason it leaves room. The review measured the v1 bounds on the brief facts and the slug and proposed nothing tighter, so they stand. No longer open.
8. **Culture copy.** Default: board copy is a caution statement in the locale catalog (`culture.*`); ORV-128's `EVIDENCE_STRINGS` question form for the evidence report stays as it is. Option: one wording for both.
9. **Accepting a crowded candidate (know-how C11).** Not offered, because E1 gates it. Option for the owner: let a person accept it, which changes `palette-status-1` and needs its own card.

## Impact list

<!-- prettier-ignore -->
| Artifact | Change | Review needed |
| --- | --- | --- |
| `packages/intent-engine/src/rules.ts`, `knowledge.ts` | Bounds on `audiences`, `avoid` and `slugSchema` (`engine-bounds-1`); `checkRuleSet` on duplicates; v1.3: the size of one rule in `conditionSchema` and `decisionRuleSchema`, `COLOR_DECISIONS` and `COLOR_KEYS` frozen; v1.4: the new exports `deepFreeze`, `MAX_CONDITION_WIDTH` and `MAX_CONDITION_NODES`, through the engine index | Every `slugSchema` user: `saved.ts`, `resolver.ts`, `interpreter.ts`, `evidence.ts`, `business/reading.ts` and their tests; every `decisionRuleSchema` user: `resolver.ts` (`resolveInputSchema`), `directions.ts` (`STARTER_RULES`); `docs/specs/ORV-17/spec.md` line 19 (the grammar's bounds name only the depth) |
| `packages/intent-engine/src/color-rules.ts`, `color-palette.ts`, `color-knowledge.ts` | `rules` parsed and bounded through the new export `parseColorInput`; parsed swatches; non-finite ratios fail; frozen tables; trace ids checked; v1.3: `knowledgeIds` parsed, `COLOR_RULES` and `COLOR_KNOWLEDGE_IDS` frozen | ORV-125 spec and tech.md section 7.1 (the `judged` comment); `business/expression.ts` (`SIGNATURE_RULES` shares the frozen rule objects) |
| `docs/specs/ORV-125/spec.md` row 31, `docs/specs/ORV-125/tech.md` line 163 | They say the E3 mutant turns the run red; at `c0bdf67` no test kills it, and row 36 restores a test that does | ORV-125 at its next version |
| Saved direction versions on staging | None in code; the read-only count of the release note in "Review of PR 258, round 0" | Owner, before PR 258 reaches staging |
| `docs/specs/ORV-125/spec.md` | The S4 sentence, v3.2, through the slice 1 envelope | ORV-125 |
| `packages/intent-engine/src/business/expression.ts`, `view.ts` | `ColorOutcome` and the `color` node carry the palette, the thin-lineup count and the owner's colour | `guidebook.ts` (reads `ColorOutcome`, unchanged), ORV-298 spec |
| `packages/intent-engine/src/business/foundation.ts`, `foundation-marks.ts`; `packages/db/src/schema/business.ts` and a new migration | Entry `color` `own`; pair and hex checks | ORV-291 and ORV-298 entry contract, `packages/auth` foundation service tests |
| `packages/design-system/src/i18n/messages/en.ts`, `th.ts` | The keys of "Copy" | Designer, `check-i18n` |
| `docs/specs/ORV-298/spec.md` lines 28, 379 and 383, `docs/specs/ORV-128/spec.md` line 104 (case 5) | They call the palette parked and the culture check later; this card builds both | ORV-298, ORV-128 at their next version |

## Depends on

- ORV-125 merged into `develop` (`d5c4743`); ORV-20 slice A; ORV-298 (the Colour view, `colorOf`); ORV-291 (`identity-frame-1`); ORV-227 (`FileUpload`, `upload-server-1`); ORV-128 (`competitor-not-read-1`, case 5, the flag keys).
- ADR 0007, ADR 0009 point 5, ADR 0012, ADR 0015 decisions 9 to 11, ADR 0017, ADR 0021.
- K-0038 (0.7), K-0039 (0.75), K-0040 (0.7).
- Waiting on this card: ORV-316 (a palette by formula from a seed colour, which takes the owner's colour of `own-colour-1` as its input) and ORV-317 (Storybook reference pages).

## Changelog

- v1 (2026-12-01): first spec. Four slices in build order: the eleven follow-ups of comment 10884 (rows 1 to 11), the palette on the board (rows 12 to 18), the owner's colour with the Thai culture caution and the crowded path (rows 19 to 23), a competitor colour from an image (rows 24 to 29); rows 30 and 31 for every slice. On the defaults of comment 10887, D1 open, D9 and D10 out. Review downstream: the ORV-314 Jira description, the ORV-125 spec (v3.2 from slice 1), the ORV-298 and ORV-128 lines of the impact list, and each slice's builder envelope.
- v1.1 (2026-12-01): the main session ran the four worked examples at `edffb9a` (ORV-314 comment 10888). W1, W3 and W4 printed what v1 stated. W2 printed `7.289 2.486 6.611` where v1 gave the hand-computed `about 7.29 2.48 6.61`; W2 now states the run's digits, and row 20's Check quotes them in place of "about 7.29", "about 6.61" and "about 2.48". Every result keeps its outcome (text passes, page passes on light and fails on dark). The Worked examples lead now says who ran them, when and at which commit. No row changes its number, Given, When, User sees or Data effect, and no rule changes; rows 1 to 11 and `engine-bounds-1` are untouched. Review downstream: the slice 3 builder envelope (row 20's test may assert the three digits).
- v1.2 (2026-12-01): "Rows per PR" names PR 258 for rows 1 to 11. D1 is decided by the owner (ORV-125 comment 10889): ORIVILO's signature is violet, held in this card as slice 3's own colour beside the rules' lime, and the brand spec file and the brand book do not change; the Decisions lead and the out-of-scope line follow. Teal leaves the signature candidates in ORV-318, after slice 1; slices 2 to 4 read the candidates and counts from the engine. `engine-bounds-1` records three points of the slice 1 build: the export `parseColorInput`, `checkRuleSet` reporting `wrong-scope` for a duplicate, and E3 unreachable through input, kept as defence in depth and proved by ORV-125 row 31's E3 mutant (main session decision); the impact list names the export. No row, no check and no number of `engine-bounds-1` changes, and no rule changes its behaviour. Review downstream: the lines that name a candidate or palette count as a literal (the D9 line of the Decisions, row 22's "24 palettes" and "24 signatures", `color-culture-1`'s "four rule candidates") at ORV-318; the ORV-125 spec and tech.md lines that call D1 open or keep teal as a candidate; the slice 2 to 4 builder envelopes.
- v1.3 (2026-12-01): the two reviews of PR 258 at `c0bdf67` (`ORV-314-review-1`, `ORV-314-security-1`), every finding recorded in "Review of PR 258, round 0". `engine-bounds-1` gains the size of one rule (a width cap on `all` and `any`, a node cap per condition, depth and nodes checked by a walk before the recursive parse, caps on `because` and `then`, all in the shared schemas), `knowledgeIds` parsed once with a cap, and four colour defaults deep-frozen. Row 9 adds `Date()` and an import scan over the four modules. New rows 32 to 36 (rule size, reasons and actions, `knowledgeIds`, frozen defaults, E3 through a mocked `decideColor`), joined to PR 258 and to "Rows that render nothing". The As built block proves E3 by row 36 in place of a mutant; open questions 6 and 7 follow; worked examples W5 and W6, not run; the slice table, the Decisions and the impact list name the new pieces. Rows 1 to 8, 10, 11 and 12 to 31 and the rest of v1.2 do not change. Review downstream: the PR 258 builder envelope; `docs/specs/ORV-17/spec.md` line 19; ORV-125 spec row 31 and tech.md line 163; the follow-up card for the other index exports; the owner's count of saved direction versions before staging.
- v1.4 (2026-12-01): row 9's sibling pattern becomes `/^\.\/(?!\.)[^/]+$/`, so a specifier whose name starts with a dot is refused, and `./..` and `./.` join its refused samples (the builder's needs_decision of the PR 258 rework, the main session's decision in ORV-314 comment 10894); worked example W7, not run. "As built in slice 1" records what the rework built at `c7664d0` where the rows left the form open: the width cap as a refine, the `then` cap seen through its issue code, the walk in place of `depth()`, one schema for `rules` and `knowledgeIds`, the two additions to row 9's test, how row 36's test names the expected roles, and the new exports, which the impact list's `rules.ts` row names too. No bound, number, error path or test name changes, and rows 1 to 8, 10 to 36 do not change. Review downstream: the builder task that changes the pattern in `color-palette.test.ts` with `./..` and `./.` as failing samples; the PR 258 description.
