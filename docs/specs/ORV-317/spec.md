---
issue: ORV-317 (https://tpetkaew.atlassian.net/browse/ORV-317)
lane: M (a normal story; example pages with stories, no shared component API, token, recipe or profile change)
mode: POC mode short spec (`.claude/skills/ovl/SKILL.md`, section "POC mode")
version: 1.3
---

# ORV-317: knowledge pages in Storybook, the palette page first

## Goal

Three example pages in Storybook let a person read what the Intent Engine knows and how it decides, straight from the engine's code. Page 1, the palette page, ships with the public Storybook; pages 2 and 3 are built and stay out of the public build (owner, ORV-317 comment 10890, open question 4). Page 1 is specified here in full and is built in one PR once ORV-318 is on `develop`: every palette the colour node can produce, each role in light and dark, the contract pairs with their measured ratios, each check with its result, the reason behind each value, ORIVILO's own palette, and one worked case of a failed check. Page 2 (the knowledge entries) and page 3 (the node map) are later PRs of this card; this spec gives their rows, their data sources and what each waits on.

## Why

On 2026-12-01 the owner approved this card; his words, what he approved, the open question about public pages with its default, and the bounds that hold are recorded in ORV-317 comment 10886. G2 Plan passes under his POC delegation (ADR 0012 decision 4), with the design of page 1 (`design.md`, rows D1 to D17) accepted in ORV-317 comment 10892. On the same day the owner decided the public question (ORV-317 comment 10890, open question 4) and D1, ORIVILO's signature colour, together with teal leaving the signature candidates (ORV-125 comment 10889).

ORV-125 made the colour node's palette, its trace and its seven checks real code (`buildColorPalette` in `packages/intent-engine/src/color-palette.ts`, merged into `develop` in d5c4743), but nothing shows them: the board's Colour view still reads `decideColor` (ORV-125 Out of scope), and ORV-314 brings the palette to the board later. A page that draws every palette from the engine at build or render time lets the owner and a reviewer see, in one place, what the node produces and why, and a test fails when someone types a value into it in a form `palette-page-data-1` names.

ORV-318 takes teal out of the signature candidates on its own branch (option A, ORV-318 comment 10901): the engine then has three signature colours (lime, cyan, magenta) and 18 palettes. Page 1 is built after ORV-318 merges, so this version is written for the engine as it will then be.

The owner said the POC cares that the system works per concept, and that screen flow and the final look come later (2026-10-26). He also rejects plain compositions in demos, so the page must still read clearly at first look (row 1).

This spec is not a guard on a tool call, so the guard frame does not apply.

## Story

As the owner or a reviewer of ORIVILO, I want to open one Storybook page and read every palette the colour node can produce, with each value's reason and each check's result, so that I can judge whether the node works per its concept without reading the code.

## What is real and what is not

- **Real:** every value, ratio, check result, count and reason on page 1 is computed from the engine's exports when the page is built or rendered (`palette-page-data-1`). The checks and the contrast arithmetic are ORV-125's tested code.
- **Rule-based, not AI:** no model is called. The node's output says `method: "rule-based"`.
- **Curated, not generated:** every hex comes from the engine's curated swatch table (ORV-125 `swatch-sets-1`, ADR 0007).
- **Stand-in:** ORIVILO's competitor lineup is ORV-20's stand-in fixture (`STAND_IN_LINEUP`), not read from real brands, and the thresholds are hypotheses tested on one brand (ORV-125 Why). So are the three signature candidates and their order (ORV-318 `reserved-lean-1`).
- **Owner-chosen, not a rule result:** ORIVILO's violet is the owner's choice (D1, ORV-125 comment 10889). Page 1 names it in words beside the rules' result (row 4), draws no violet value and does not replace the rules' result with it.
- **Demonstration:** the failed-check case on page 1 runs a test rule the product never uses (`palette-page-demo-1`).
- **Not a recommendation:** nothing on any page is a colour recommendation for a customer (`palette-page-honest-1`).

## Acceptance criteria

Rows 1 to 15 are page 1, built in one PR after ORV-318 merges. Rows 16 to 19 are page 2, rows 20 to 22 are page 3, and row 23 holds both out of the public build, each a later PR of this card (sections "Page 2" and "Page 3" below). Files page 1 adds, by default (open question 6): `packages/design-system/src/examples/knowledge-palettes.tsx` (the view), `knowledge-palettes.data.ts` (the inputs of `palette-page-inputs-1`), `knowledge-palettes.stories.tsx` (title `Examples/Knowledge: Colour palettes`), `knowledge-palettes.test.ts`, and keys in `src/i18n/messages/th.ts` and `en.ts` under one group, `knowledgePalettes`. Every story renders under the Storybook toolbar's mode and profile; story plays follow `palette-page-timing-1`.

<!-- prettier-ignore -->
| # | Given | When | User sees | Data effect | Check |
| --- | --- | --- | --- | --- | --- |
| 1 | Page 1 stories `Default` (English) and `InThai`, light and dark stage | A person opens the page | The title "Colour palettes of the colour node" / "ชุดสีของโหนดสี", the note and limits of row 2, the palette choice of row 3 with ORIVILO's palette chosen first, and, without opening anything, that palette's status, its three decisions in words and every role with its light and dark value side by side. The pairs (row 6), the checks (row 7) and the reasons (row 8) are visible or one choice away; the demonstration (row 9) sits apart from the palettes and reads as a demonstration. The page reads clearly at first look: a person can say which palette they are looking at and whether it passed, without scrolling a long undifferentiated list | None | Judged by eye in the qa walk on shots taken on the build, a light and a dark shot of each story the walk photographs, named as the result recorder accepts (`<story id>-<mode>.png` in the run's `screenshots/` folder). At least: `examples-knowledge-colour-palettes--default-light.png`, `examples-knowledge-colour-palettes--default-dark.png`, `examples-knowledge-colour-palettes--in-thai-light.png`, `examples-knowledge-colour-palettes--in-thai-dark.png`, `examples-knowledge-colour-palettes--narrow-light.png`, `examples-knowledge-colour-palettes--narrow-dark.png`, `examples-knowledge-colour-palettes--failed-check-light.png` and `examples-knowledge-colour-palettes--failed-check-dark.png`. A walk that photographs another story adds its light and dark shot in the same form |
| 2 | Page 1 stories `Default` and `InThai` | Rendering | Near the title, the note: "Curated colour sets chosen by fixed rules. No AI made these values. Every value on this page is computed by the colour node's code, not typed in. None of them is a colour recommendation for any brand." / "ชุดสีที่คัดไว้ล่วงหน้า เลือกด้วยกฎตายตัว ไม่มี AI สร้างค่าเหล่านี้ ทุกค่าบนหน้านี้คำนวณด้วยโค้ดของโหนดสี ไม่ได้พิมพ์ใส่ และไม่มีค่าใดเป็นคำแนะนำสีสำหรับแบรนด์ใด". Then the limits: "Known limits: there are only {count} signature colours ({names}). The thresholds are hypotheses, tested on one brand." / "ข้อจำกัดที่รู้อยู่: สีประจำแบรนด์มีเพียง {count} สี ({names}) เกณฑ์ทั้งหมดยังเป็นสมมติฐานที่ทดสอบกับแบรนด์เดียว" | `{count}` is the length of `COLOR_DECISIONS.signature`; `{names}` are its values in order through the existing words `business.color.family.*`. The limits are ORV-125's Why in plain words (`palette-page-honest-1`); ORV-125 v4 names no limit on the separation from feedback, so the page names none | `Default` play; `InThai` play |
| 3 | Page 1 story `ChoosePalette` | A person moves to the palette choice with the keyboard and picks another signature | The choice offers the signature colours, the greys and the background under the existing labels "Signature colour family" / "กลุ่มสีประจำแบรนด์", "Greys" / "สีเทา", "Background" / "พื้นหลัง" (`business.field.*`), with the existing value words: "Lime", "Cyan", "Magenta" / "เขียวมะนาว", "ฟ้าอมเขียว", "บานเย็น"; "Cool greys", "Near neutral greys", "Warm greys" / "เทาโทนเย็น", "เทากลาง", "เทาโทนอุ่น"; "Soft off-white, with white cards on it", "Bright white" / "ขาวนวล มีการ์ดสีขาววางอยู่ด้านบน", "ขาวสว่าง". ORIVILO's palette is offered as its own choice, "ORIVILO, worked example" / "ORIVILO ตัวอย่างการทำงาน". After the pick, every part of the page that shows a palette shows the picked one. Every choice is reached with Tab and the arrow keys and shows the focus line of DESIGN.md section 7 | The shown palette is the build of the input of `palette-page-inputs-1` whose decision values, read from its result, equal the picks | `ChoosePalette` play: one pick, then the shown status and one role's hex equal the engine's for that input |
| 4 | Page 1 story `Default` (ORIVILO chosen) | Rendering | Beside ORIVILO's palette: "ORIVILO, worked example. Its competitor colours are stand-ins, not read from real brands. The node's rules pick the {signature} signature for ORIVILO; the owner chose violet as ORIVILO's brand colour. This page shows the rules' result and does not replace that choice." / "ORIVILO ตัวอย่างการทำงาน สีของคู่แข่งเป็นค่าสมมติ ไม่ได้อ่านจากแบรนด์จริง กฎของโหนดให้สีประจำแบรนด์ของ ORIVILO เป็นสี{signature} ส่วนเจ้าของเลือกสีม่วงเป็นสีแบรนด์ของ ORIVILO หน้านี้แสดงผลตามกฎ โดยไม่ได้เปลี่ยนสีที่เจ้าของเลือก" | Built from the ORIVILO input of `palette-page-inputs-1`; `{signature}` is that build's signature decision through the existing words `business.color.family.*`. The difference is D1, decided by the owner in ORV-125 comment 10889 (violet is his chosen colour, the rules' result stays shown), and ORV-125 `orivilo-table-1` | `Default` play |
| 5 | Page 1 story `Default` | Rendering | Every role of the chosen palette in the order of `PALETTE_ROLES`, each with its path as text (`brand.signature`), its light value as text and a swatch, and its dark value as text and a swatch. Each swatch's accessible name is "{role}, light: {hex}" / "{role} โหมดสว่าง: {hex}" or "{role}, dark: {hex}" / "{role} โหมดมืด: {hex}". The value `transparent` shows the words "No fill (transparent)" / "ไม่มีสี (โปร่งใส)" and no swatch fill. Under "Left at the contract value" / "ใช้ค่าตามสัญญาเดิม", each key of `contractRoles` with its knowledge id | Swatches follow `palette-page-swatch-1`; values follow `palette-page-data-1` | `Default` play: the role rows count `PALETTE_ROLES.length`; the first and last role's two hex texts equal the engine's; two swatches' computed backgrounds equal their hex |
| 6 | Page 1 story `Pairs` (ORIVILO chosen) | The person opens the pairs | Every pair of `PALETTE_PAIRS`, grouped by floor, each group headed once by "Floor {floor} to 1" / "เกณฑ์ {floor} ต่อ 1", which is not repeated on its rows. Each pair shows its foreground and background paths as text, and for light and dark "{ratio} to 1" / "{ratio} ต่อ 1" with "Passes" / "ผ่าน" or "Fails" / "ไม่ผ่าน" in words. These quotes are the text a person reads, word for word | Ratios follow `palette-page-data-1`; a pass or fail is a word, never a colour alone. The two catalog strings are "Floor {floor} to {base}" / "เกณฑ์ {floor} ต่อ {base}" and "{ratio} to {base}" / "{ratio} ต่อ {base}"; the view fills `{base}` from the one constant `palette-page-data-1` allows, so the screen shows the quoted text and the catalog strings meet row 13 | `Pairs` play: the pair rows count `PALETTE_PAIRS.length`; the light ratio text of `text.secondary` on `surface.canvas` equals the engine's (W5) |
| 7 | Page 1 story `Checks` (ORIVILO chosen) | The person opens the checks | The checks in the order of `PALETTE_CHECK_IDS`, each with its id, its name and its count line from `check-copy-1`, its result in words: "Passes" / "ผ่าน", "Fails" / "ไม่ผ่าน" or "Not run" / "ไม่ได้ตรวจ", and "No failures" / "ไม่มีรายการที่ไม่ผ่าน". Page 1 renders a failure only through the E1 failure line of the demonstration (row 9); no palette of row 3 has a failure (row 11), so this row has no failure line. Above them the palette's status: "Shown: every check passed" / "แสดง: ผ่านการตรวจทุกข้อ" for `resolved` | Each check's result, `judged` and failures are the entry of `checks` with its id (ORV-125 `palette-checks-1`, tech.md section 7.1) | `Checks` play: seven rows in order, each result word and count equal the engine's (W4) |
| 8 | Page 1 story `Reasons` (ORIVILO chosen) | The person opens the reason of `action.primary` | "Decided by" / "มาจากการตัดสินใจ" with the decision words, "Rules" / "กฎ" with each rule id, and "Because" / "เหตุผล" with each knowledge id and its statement in the page's language, `color.action-is-functional` among them. The three decisions show their own rule and knowledge ids the same way | Ids are the role's `decisions`, `rules` and `because`; each statement is the `COLOR_KNOWLEDGE` entry with that id, `statement.th` or `statement.en` | `Reasons` play: one role, its ids and one statement equal the engine's |
| 9 | Page 1 story `FailedCheck` | Rendering | Apart from the palettes, under "Demonstration: a palette that fails a check" / "ตัวอย่างสาธิต: ชุดสีที่ไม่ผ่านการตรวจ" and the badge "Demonstration" / "ตัวอย่างสาธิต": "This input adds a test rule that forces the signature to {family} while {count} competitor colours are {family}. The node hides the palette and names the check that failed." / "ข้อมูลนี้เพิ่มกฎทดสอบที่บังคับสีประจำแบรนด์เป็น{family} ขณะที่สีคู่แข่ง {count} สีอยู่ในกลุ่ม{family} โหนดจึงซ่อนชุดสีและบอกการตรวจที่ไม่ผ่าน". Then the status "Not shown: a check failed" / "ไม่แสดง: มีการตรวจที่ไม่ผ่าน", the failed check's id and name from `check-copy-1`, and its failure: "{family}: {count} competitor colours in the signature family" / "{family}: สีคู่แข่ง {count} สีอยู่ในกลุ่มสีประจำแบรนด์". No role value, no swatch and no hex anywhere in the section | `palette-page-demo-1`. `{family}` and `{count}` are the failure's `family` (through `business.color.family.*`) and `entries` | `FailedCheck` play: zero swatches and no `#` followed by six hex digits in the section's text; the failed check id equals `failedChecks` |
| 10 | Page 1 stories `Dark`, `Narrow` (Thai, in a 328 px frame: the width a 360 px screen leaves inside the stage's 16 px padding on each side, W7) and every story above | Rendering, and Tab through the page | The page's own text, lines and grounds take the stage's mode and the toolbar's profile; the swatches keep the engine's values under either. On a 360 px screen in Thai (the `Narrow` frame) nothing clips and the page does not scroll sideways; a wide part (the roles or the pairs) may scroll inside its own box. Every control is reached by Tab in reading order | The a11y addon reports zero violations on each story | `Dark` play: one swatch's computed background is the same as on the light stage; `Narrow` play: `expectNoGlyphClip` on a Thai line and no horizontal page overflow |
| 11 | The view, rendered without a screen for each input of `palette-page-inputs-1` | `pnpm --filter @orivilo/design-system test` | Not a screen | For each input, the rendered text holds every role's light and dark value, every pair's two ratios and every check's result word and count exactly as the engine gives them (`palette-page-data-1`); the demonstration's text holds no hex. No input of `palette-page-inputs-1` other than the demonstration has a failure: for each input of `COLOR_PALETTE_INPUTS` and for ORIVILO's, every entry of `checks` has an empty failures list, so row 9's E1 line is the only failure line page 1 renders. For ORV-125 row 30's E7 input (built in this test only, which may pass `swatches`), the engine's `contrastRatio` on the failing pair equals that failure's `ratio`, so the page's ratios come from the function E7 and E8 use. The inline styles of each palette's rendered roles and pairs panels, and of the demonstration, meet `palette-page-data-1` clause 11, and the curated palettes meet its clause 12 | `knowledge-palettes.test.ts` › "the page shows what the engine builds for every palette" |
| 12 | The view, the data module and the `knowledgePalettes` locale keys | `pnpm --filter @orivilo/design-system test` | Not a screen | The guard of `palette-page-data-1` fails on each form of its clauses 1 to 9, and passes on the page as built once open question 8's change is in. The test holds that the guard's count list equals clause 9's members. Before handoff the builder runs the guard on one failing sample of each form and records one `verified` row per form with its red line (testing rules, L-0024, L-0029), and one mutation per clause, seen red and restored (L-0042). The forms new in v1.3 each get their own row: a number literal other than `0` and `1` (`2`, `0x23`), arithmetic on two literals (`17 * 2 + 1`, `9 / 2`, `"#" + "1A1A1A"`), a literal in a template substitution, `.length` of an array literal and of a string literal, a decimal inside a longer string and inside JSX text (`(4.5)`), a whole-text number that is not a listed count, a bare run of 3, 4, 6 and 8 hex digits (`"1A1A1A"`), a digit in JSX text and in a JSX child string, a literal, a template and a call as an inline style value, and each count clause 9 adds (the three `COLOR_DECISIONS` lengths, each check's `judged`, the demonstration's `judged` and `entries`). The ten mutants of review task ORV-317-review-1 that passed (M1 to M3, M5 to M12) are each seen red, by this guard or by row 11's clauses 11 and 12 | `knowledge-palettes.test.ts` › "no value is typed into the page (hex, rgb or hsl, decimal, engine count, digit in copy, swatches override, COLOR_SWATCHES import, number other than 0 and 1, arithmetic on literals, length of a literal, bare hex digits, digit in JSX, literal style value)" |
| 13 | The locale catalog | check-i18n, the copy check and the unit tests run | Not a screen | The keys of rows 1 to 10 sit under `knowledgePalettes` in `th.ts` and `en.ts` with the same keys and placeholders. Beside the copy those rows quote, these keys hold, word for word: the tabs "Roles" / "บทบาทของสี", "Pairs" / "คู่สี", "Checks" / "การตรวจ"; the column heads "Light" / "โหมดสว่าง" and "Dark" / "โหมดมืด"; the pairs table's first column "Pair" / "คู่สี"; the pair sample text "Aa" / "กข". Existing keys are reused where rows 2, 3, 4 and 9 name them, and `business.decision.rule` ("Rule: {rule}" / "กฎ: {rule}") labels each decision's rule trigger; no reused key is changed. No middot, no em dash, and no digit in any `knowledgePalettes` string | `tests/check-i18n.test.ts`; `tests/check-copy.test.ts`; row 12's guard |
| 14 | The PR head against `develop` | Reading the diff | Not a screen | No change under `packages/design-system/src/components/`, `src/tokens/`, `src/recipes/`, `src/profiles/`, `packages/design-system/catalog/` or `apps/web/`; `color-view.tsx` is unchanged (`palette-page-view-1`). Under `packages/intent-engine/` the only change is the one line of open question 1 in `src/index.ts`. `pnpm contrast` output is unchanged from `develop` | `git diff --stat origin/develop...HEAD -- packages/design-system/src/components packages/design-system/src/tokens packages/design-system/src/recipes packages/design-system/src/profiles packages/design-system/catalog apps/web packages/design-system/src/examples/color-view.tsx` prints nothing; `git diff origin/develop...HEAD -- packages/intent-engine` shows one added line |
| 15 | The PR head | Quality gate | Not a screen | `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm contrast` and `pnpm build` pass, and the stories pass on CI within `palette-page-timing-1` | Gate output; `gh pr checks` |
| 16 | Page 2 story (later PR) | A person opens the knowledge page | Each knowledge entry that exists in code (`knowledge-page-source-1`), in its array order: its id, kind, severity and status; its statement, do and avoid lines in the page's language; its confidence with its basis; its sources with kind, title, retrieval date, license and the https URL as a link. Label copy is written in that PR's spec version, Thai and English | None | Page 2 plays, named in that version |
| 17 | Page 2 story (later PR) | The person reads one entry | Where the entry is used: the ids of the colour rules whose `because` cites it, and the palette roles whose `because` holds it, each linking to page 1 | None; computed from `COLOR_RULES` and `buildColorPalette` at render | Page 2 play |
| 18 | A research entry (a K id markdown file under `docs/knowledge`) | Page 2 is built | Not a screen | The entry reaches page 2 only by `knowledge-page-source-1`; page 2 never reads a markdown file | Page 2 unit test, named in that version |
| 19 | Page 1 and page 2 both merged (later PR) | The person activates a knowledge id on page 1 in a Storybook that holds page 2 | Page 2 opens at that entry. In the public Storybook, which holds no page 2 (row 23), page 1 shows the knowledge ids as text with no link | None | Page 2 play; the check of row 23 |
| 20 | Page 3 story (later PR) | A person opens the node map | The nodes and their `requires` links that exist in code (`node-map-source-1`), each node with its id as text and its number where the code gives one; a node with a view in the product says so in words. No node the code does not hold is drawn | None | Page 3 plays, named in that version |
| 21 | Page 3 story (later PR) | The person moves to the colour node | Its rule ids and knowledge ids, and a link to page 1 | None; read from `COLOR_RULES` and `COLOR_KNOWLEDGE` | Page 3 play |
| 22 | Page 3 (later PR) | ORV-126's graph code lands | Not a screen | Page 3 reads the graph from that code in place of the lists of `node-map-source-1`, in a new version of this spec | Spec version bump |
| 23 | Page 2 or page 3 merged (later PR) | The public Storybook is built from `main` (`docs/context/previews.md`), and the local Storybook and the test run start | In the public Storybook: page 1's stories and no story of page 2 or page 3. In the local Storybook and the test run: all three pages, so their plays and unit tests still run | None | A check in each later PR, named in that PR's spec version, that reads the public build's story index and finds every story under page 1's title and none under page 2's or page 3's title. The mechanism is that PR's (open question 4) |

## Rows that render nothing

- Rows: 11-15, 18, 22

## Rows per PR

- PR 261: rows 1-15

## Rules and bounds

### Every value from the engine (`palette-page-data-1`)

What page 1 shows, and the one source of each:

- Role values in light and dark: `buildColorPalette(input).roles`, in the order of `PALETTE_ROLES`.
- Kept paths and their knowledge id: `contractRoles` of the same result.
- Decision values, their rule ids and knowledge ids: `evaluation.decisions` of the same result.
- Status and failed checks: `status` and `failedChecks`.
- Each check's id, result, `judged` count and failures: `checks`, in the order of `PALETTE_CHECK_IDS`.
- The pairs, with fg, bg and floor: `PALETTE_PAIRS`.
- Each pair's ratio in light and dark: the engine's `contrastRatio` on the two hexes of `roles` without the `#`, shown as it returns them, in thousandths, never rounded further (open question 1).
- Knowledge statements: the `COLOR_KNOWLEDGE` entry with the id.
- Value words and counts in copy: the values and lengths of `COLOR_DECISIONS` and of the lists above, through placeholders and the existing `business.color.*` words.

The inputs of `palette-page-inputs-1`, the two top-level constants `ORIVILO_INPUT` and `DEMO_INPUT` of the data module, are the page's only typed data, and the guard does not read inside them. The guard of row 12 reads the view (`knowledge-palettes.tsx`), the data module (`knowledge-palettes.data.ts`) outside those two constants, and the strings of the `knowledgePalettes` keys. It holds clauses 1 to 9 on that text; row 11's render check holds clauses 10 to 12. Each clause fails on its forms, and the page passes all twelve once open question 8's change is in.

1. Number literals. The only number literals are `0` and `1`, written in decimal. Any other fails, in any notation (`2`, `4.5`, `.5`, `1e3`, `0x23`, `1.0`, `2n`). The uses as built are named and nothing else is allowed: `RATIO_BASE` (`1`, view line 53), the one named constant the view types, which fills the `{base}` placeholder of row 6's two catalog strings so that no `knowledgePalettes` string holds a digit; and `0` or `1` as an index, a comparison or a step of one (view lines 80, 83, 96, 394, 554 and 592). The `2` on view line 83 is not allowed (open question 8).
2. Arithmetic on literals. No binary `+`, `-`, `*`, `/`, `%` or `**` whose two operands are both literals (a number or a string, through parentheses and a leading minus), and no template literal with a literal in a substitution. One named value and one literal may meet (`at + 1`, `parts.length - 1`).
3. Length of a literal. No `.length` read on an array literal, a string literal or a template literal.
4. Strings. A string literal, a template piece or a JSX text fails when it holds a colour literal (`#` with 3, 4, 6 or 8 hex digits, `rgb(`, `rgba(`, `hsl(`, `hsla(`), a decimal number (a digit, a dot and a digit) anywhere in it, or nothing but a number (blank space aside). A string literal or template piece whose whole text is a run of exactly 3, 4, 6 or 8 hex digits, in any case (`"1A1A1A"`, and also a word such as `"add"`), fails. Class strings, keys and variant names hold other digits (`gap-12`, `@[48rem]`) and meet this clause as built.
5. JSX text. No digit in JSX text, nor in a string literal that is a JSX child (`{" "}`, and each branch of a conditional child).
6. Inline styles in the source. Every value in a `style` object is a name or a property read (as built: `hex`, `bg`, `fg`, view lines 111, 441, 444 and 448), never a literal, a template or a call.
7. The swatch table. No `swatches` key reaches a `buildColorPalette` call (a key, a shorthand, a string key, a computed key, an assignment on an input), and `COLOR_SWATCHES` is not reached in any form (a single-line, multi-line or aliased import, a namespace member, a destructured dynamic `import()`, an `export ... from`, a string key). So neither the non-hex override route nor the mutable export of ORV-314 comment 10884 (F1, F2, F5) can reach the page.
8. Catalog strings. No digit, Arabic or Thai, in a `knowledgePalettes` string.
9. Counts. Every count the page shows comes from the sources listed above. The guard's count list is read from the engine when the test runs, and a test fails when it holds other members than these: (a) the lengths of `COLOR_DECISIONS.signature`, `COLOR_DECISIONS.neutral` and `COLOR_DECISIONS.canvas` (the signature length is row 2's `{count}`); (b) the lengths of `COLOR_PALETTE_INPUTS`, `PALETTE_ROLES`, `PALETTE_PAIRS` and `PALETTE_CHECK_IDS` (the last three are the tab counts); (c) the number of pairs at each floor of `PALETTE_PAIRS`; (d) the `judged` of each check of `PALETTE_CHECK_IDS` (E1, E2, E3, E4, E5, E7 and E8) on the ORIVILO build and on the build of each input of `COLOR_PALETTE_INPUTS` (row 7's count lines); (e) the demonstration's E1 `judged` and its failure's `entries` (row 9). For each listed count of 2 or more, the guard fails on it typed as a number literal (in decimal and in hex), as a whole-text string and in JSX text. A listed count of 0 or 1 cannot be told from the allowed `0` and `1` by its text, so clause 10 is its only hold. The floor values of `PALETTE_PAIRS` are the one other number the page shows besides the ratios and `RATIO_BASE`; clauses 1 and 4 refuse them typed.
10. Render: values. For each input of `palette-page-inputs-1`, the rendered text holds each role value, ratio, result word and count exactly as the engine gives it (row 11).
11. Render: inline styles. For ORIVILO and each input of `COLOR_PALETTE_INPUTS`, every inline style value (a `background` or a `color`) in the markup of the roles panel and of the pairs panel equals the light or the dark value of a role of that palette's result. The demonstration's markup holds no `style` attribute and draws no value.
12. Found by decision values. A curated palette is found only by comparing the decision values read from its own result with the picks (`picksOf`), never by its position in `COLOR_PALETTE_INPUTS` or by arithmetic on a position. A test loads the data module with `COLOR_PALETTE_INPUTS` in reversed order and finds, for each of its inputs, the result whose decision values equal that input's; a find by position goes red on it.

What the guard does not prove: that no value is typed at all. A value made by a call from parts no clause refuses, a number reached through a name bound outside the two files, a count of 0 or 1 typed where the engine also gives 0 or 1, and an inline style outside the roles panel, the pairs panel and the demonstration pass clauses 1 to 12 unless their text meets a form above; the reviewer covers them in code review, reading the view and the data module against this list on every PR that touches them.

### The inputs page 1 builds (`palette-page-inputs-1`)

- The 18 inputs of `COLOR_PALETTE_INPUTS` (engine, `color-fixtures.ts`; ORV-318 tech.md section 8.3), one per combination of the decision values. Each is told apart by the `signature`, `neutral` and `canvas` values read from its own result, never by its index.
- ORIVILO: the facts of ORV-20's worked example as the engine's tests hold them (`color-palette.test.ts` line 20: `playful` 65, `expressive` 70, `structured` 80, `warm` 70, `premium` 65; `industry` null, `audiences` and `avoid` empty) with `STAND_IN_LINEUP` imported from the engine. Held in the data module as one named constant (open question 2).
- The demonstration: the input of `palette-page-demo-1`, one named constant in the data module.

### The failed-check demonstration (`palette-page-demo-1`)

- The input is ORV-125 row 30's E1 input: the ORIVILO input above with `rules` set to `COLOR_RULES` plus the test rule `color.signature.fixture-lime` (topic `color`, priority 90, when `expressive` at least 55, then signature `lime`, because `color.audit-the-category`), and `STAND_IN_LINEUP` plus `stand-in-h` `#C6F432` and `stand-in-i` `#B5E61D`. Of row 30's four inputs it is the only one that passes no `swatches`, so it is the one the page may use.
- The engine really fails it: ORV-125 row 30 and its test "a failed check is named and hides the palette" prove the result is `invalid`, with E1 the only failed check and `roles` empty (`palette-status-1`). The page shows what that result holds and nothing it does not.
- The section is labelled as a demonstration and names the test rule as a test rule (row 9).

### Swatches are data (`palette-page-swatch-1`)

- A swatch is an element whose inline `style` background is the engine's hex, with `role="img"` and an accessible name from the locale, beside visible text that gives its role path and hex. This is how `packages/design-system/src/foundations/profiles.stories.tsx` (lines 126 to 136) and `packages/design-system/src/examples/orivilo-canvas.tsx` (lines 1976, 2293 and 2659) draw data colours today.
- The value never goes into a class string: the lint rule `orivilo/no-raw-style-classes` (`packages/design-system/eslint/no-raw-style-classes.mjs`) judges class strings and fails `bg-[...]`. A swatch is not a token pair, so `pnpm contrast` does not judge it and the page adds nothing to `src/recipes/pairs.ts`.
- The page's own text, lines and grounds use semantic tokens only. Page text never sits on a swatch. A pair sample (the foreground drawn on the background, hidden from assistive technology) may, because it is the pair itself and its ratio is printed beside it in page text.
- A swatch carries no meaning by colour alone; its role and hex are always text beside it. A near-white or near-black swatch is still seen as a shape against the page in both stage modes (the designer picks the edge token).

### Honest labels (`palette-page-honest-1`)

Page 1 says, in the copy of the rows named here: that the sets are curated and chosen by rules, not AI, and computed by code (row 2); the known limits of ORV-125 (row 2); that ORIVILO's lineup is a stand-in, and that the rules' signature for ORIVILO is shown beside the owner's chosen violet without replacing it (row 4, D1); that the failed case is a demonstration with a test rule (row 9). No palette carries a word such as recommended, best, or a score or rating, and ORIVILO's palette is not shown as chosen for a customer.

### The existing Colour view (`palette-page-view-1`)

`packages/design-system/src/examples/color-view.tsx` is left beside the new page, unchanged. It is the board's Colour node view (ORV-298): it renders a `FoundationNode` built from `decideColor`, holds the lineup editor, and shows the person's own names and hexes as text, never as a drawn colour. Page 1 is a reference page over `buildColorPalette` with fixed inputs. Extending the view would mix a person's project with curated demonstrations; replacing it would remove the board's node view. ORV-314 is where that view starts to read the palette.

### Story timing (`palette-page-timing-1`)

- Plays run about 4 to 5 times slower on CI than on the owner's Mac, and a story whose play takes over about 7.5 s alone is refused in review.
- No play walks all 18 palettes or makes more than one palette pick; row 11's unit test covers every input.
- A play asserts on a few named elements (one role, one pair, the check rows), never a loop over every role, pair and swatch of a palette.
- No story mounts more than one palette's detail at a time.

### Check copy (`check-copy-1`)

The name and the count line of each check, for rows 7 and 9. `{count}` is the check's `judged`.

<!-- prettier-ignore -->
| Id | Name | Count line |
| --- | --- | --- |
| E1 | "The signature family is not crowded" / "กลุ่มสีประจำแบรนด์ไม่แออัด" | "Competitor colours in the signature family: {count}" / "สีคู่แข่งในกลุ่มสีประจำแบรนด์: {count} สี" |
| E2 | "The same input in another order gives the same palette" / "ข้อมูลเดิมสลับลำดับแล้วได้ชุดสีเดิม" | "Rebuilds in reverse order: {count}" / "สร้างซ้ำแบบสลับลำดับ: {count} ครั้ง" |
| E3 | "Every decision and role has a rule and a reason" / "ทุกการตัดสินใจและทุกบทบาทมีกฎและเหตุผล" | "Decisions and roles checked: {count}" / "การตัดสินใจและบทบาทที่ตรวจ: {count} รายการ" |
| E4 | "An open decision fills no role" / "การตัดสินใจที่ยังเปิดอยู่ไม่เติมค่าให้บทบาทใด" | "Open decisions: {count}" / "การตัดสินใจที่ยังเปิดอยู่: {count} รายการ" |
| E5 | "The signature is in no feedback colour family" / "สีประจำแบรนด์ไม่อยู่ในกลุ่มสีแจ้งสถานะ" | "Modes checked: {count}" / "โหมดที่ตรวจ: {count} โหมด" |
| E7 | "Text pairs clear their floor in light and dark" / "คู่สีตัวอักษรผ่านเกณฑ์ทั้งโหมดสว่างและโหมดมืด" | "Pair checks across both modes: {count}" / "จำนวนครั้งที่ตรวจคู่สี รวมสองโหมด: {count} ครั้ง" |
| E8 | "Graphic and control pairs clear their floor in light and dark" / "คู่สีของกราฟิกและตัวควบคุมผ่านเกณฑ์ทั้งโหมดสว่างและโหมดมืด" | "Pair checks across both modes: {count}" / "จำนวนครั้งที่ตรวจคู่สี รวมสองโหมด: {count} ครั้ง" |

### Design-system rules that hold

Every string comes from the locale catalog in Thai and English (`tests/check-i18n.test.ts` fails the build on a Thai character outside the catalog, a key the locales do not share or placeholders that differ; `tests/check-copy.test.ts` fails it on a middot or an em dash). The page composes catalog components (choices, tabs or collapsibles, table, badge, section header); the designer picks them from `packages/design-system/catalog/`. If page 1 seems to need a new shared component, it is not added here (open question 3). Layout, sizes and visual treatment are the designer's; this spec fixes only what must be visible together (row 1).

## Page 2: the knowledge entries (later PR)

Rows 16 to 19, and row 23: page 2 is built and stays out of the public build (open question 4).

### Where page 2 reads (`knowledge-page-source-1`)

- **In code today:** the engine's product knowledge entries are `COLOR_KNOWLEDGE` in `packages/intent-engine/src/color-knowledge.ts`, in the shape of `knowledgeEntrySchema` (`packages/intent-engine/src/knowledge.ts`, ADR 0005), with `COLOR_KNOWLEDGE_IDS`. It is the only array of entries in the engine. `STARTER_KNOWLEDGE_IDS` (`directions.ts`) names one id whose entry is not in code; page 2 shows entries, not ids without an entry.
- **Research entries:** the K id files under `docs/knowledge/` are markdown for the team (its README: process knowledge, not the product corpus). A research finding reaches page 2 only when an engine module holds it as an entry in the ADR 0005 shape, with the K file among its sources. ORV-315 is researching the colour knowledge base now and is where such entries are written. Page 2 reads no markdown at build or render time.
- **Not shown:** `freshness` (it reads today's date, so the page would change by itself).

**Waits on:** ORV-315's entries in code, so the page shows more than the colour node's own entries. It can be built on `COLOR_KNOWLEDGE` alone at any time; the default is to build it after ORV-315 lands (open question 5).

## Page 3: the node map (later PR)

Rows 20 to 22, and row 23: page 3 is built and stays out of the public build (open question 4).

### Where page 3 reads (`node-map-source-1`)

- **In code today:** the business nodes and their links, `BUSINESS_NODES` and `BUSINESS_EDGES` (`packages/intent-engine/src/business/place.ts`); the roots and the foundation nodes, `ROOT_IDS`, `FOUNDATION_NODES`, `FOUNDATION_REQUIRES` and `FOUNDATION_EDGES`, with the method's node numbers in `MARK_NUMBERS` (`packages/intent-engine/src/business/foundation-marks.ts`). The design system's board layout is `boardGraphOf` and `BUSINESS_POSITIONS` (`packages/design-system/src/examples/business-graph.ts`).
- **Not in code:** the whole node graph of the method. `place.ts` says ORV-126 owns the ids and the `requires` links and that its graph code is not built, so the lists above are fixed until it is. Page 3 draws only what these exports hold.

**Waits on:** ORV-126's graph code (row 22). Default: page 3 is built after it lands (open question 5).

## Out of scope

- The board: `buildColorPalette` on the Colour node and the Colour view (ORV-314).
- ORV-314's follow-ups, F1, F2 and F5 among them; page 1 only stays clear of them (`palette-page-data-1`).
- Any change to the engine's behaviour, swatches, rules, thresholds, checks or knowledge text (the three candidates are ORV-318's); any change to the brand spec or brand book (D1, ORV-125 comment 10889: neither changes).
- A new shared component, token, recipe, profile or contrast pair; `apps/web`.
- Generating or editing a palette on the page; a palette for a customer's brand; drawing ORIVILO's violet as a palette.
- Reading `docs/knowledge` markdown into a page.
- How pages 2 and 3 are kept out of the public build (row 23 names the check; the mechanism is their PR's).

## Open questions with defaults

1. **The ratio of a passing pair.** The envelope asks for every value from a `buildColorPalette` call, but its result carries a ratio only inside a failure; the engine's `contrastRatio` is not exported from its index. Default: `packages/intent-engine/src/index.ts` adds one line, `export { contrastRatio } from "./measures/page";`, and the page applies it to the hexes `buildColorPalette` returns, the same function and inputs E7 and E8 use (row 11 proves it). Not chosen: putting every judged pair's ratio into the checks' output, which changes the shapes ORV-314 reads (tech.md section 7). The diff then touches `packages/intent-engine`, so security is dispatched on the PR (`.claude/rules/security.md`).
2. **Where ORIVILO's input lives.** The engine exports no ORIVILO input; its tests hold one each. Default: the page's data module holds it (`palette-page-inputs-1`). Moving it into `color-fixtures.ts` beside `STAND_IN_LINEUP` is a later engine change.
3. **A new shared component.** Default: compose from the catalog; a swatch is an element of the example (`palette-page-swatch-1`), not a shared component.
4. **Public pages, decided by the owner (ORV-317 comment 10890).** The Storybook is public and deploys from `main` (`docs/context/previews.md`). Decided: page 1 ships with the public Storybook; page 2 and page 3 are built and stay out of the public build (row 23, and row 19 for page 1's knowledge ids). This replaces v1's working default, which published all three.
5. **When pages 2 and 3 are built.** Default: page 2 after ORV-315's entries are in code, page 3 after ORV-126's graph code; each in its own PR with a new version of this spec that names its stories and tests.
6. **File names and story title.** Default: those under Acceptance criteria. A builder may rename them in the PR if the rows and tests keep their names.
7. **PR size.** The standard is about 400 changed lines; the owner approved page 1 as one PR. Default: one PR. If it runs well over, the builder reports it, and row 9 with its parts of rows 11 and 12 is the vertical split.
8. **The count line's `2`.** `CountLine` in the view (line 83) keeps the number after ": " on one line with `text.slice(at + 2)`, the one number literal of the page as built that `palette-page-data-1` clause 1 refuses; a typed `2` is the value of listed counts today (the length of `COLOR_DECISIONS.canvas`, E5's `judged` on the ORIVILO build, the demonstration's `entries`). Default: the rework writes `text.slice(at + 1).trimStart()` in its place, which shows the same text for every count line of `check-copy-1` in both languages and holds no literal but `1`. Not chosen: a named constant `2`, which clause 1 would have to allow and which a typed count could then hide behind.

## Depends on

- ORV-317 comment 10886 (the owner's approval, the public-pages question and the bounds); ORV-317 comment 10890 (the owner's decision on public pages, open question 4); ORV-317 comment 10892 (G2 Plan, and the main session's decisions on the designer's points: rows 6, 7, 11 and 13).
- ORV-125 comment 10889 (the owner: D1, ORIVILO's signature is violet and the rules' lime stays shown; teal leaves the signature candidates).
- ORV-318 spec v1, `signature-candidates-1` and `reserved-lean-1`, built as option A (ORV-318 comments 10895 and 10901), ADR 0022, and ORV-318 tech.md section 8.3 (the 18 inputs). Page 1 is built after ORV-318 merges into `develop`.
- ORV-125 spec v4 (carried by ORV-318): `palette-roles-1`, `palette-pairs-1`, `palette-checks-1`, `palette-status-1`, `swatch-sets-1`, `orivilo-table-1`, rows 29 and 30, D1 as decided; ORV-125 tech.md section 7 (output shapes as built).
- `docs/specs/ORV-317/design.md`, rows D1 to D17 (the design of page 1).
- ORV-314 comment 10884 (follow-ups F1, F2, F5).
- ADR 0003 (Storybook as the catalog's visual half), ADR 0005 (knowledge entry shape), ADR 0007 (curated values), ADR 0012 decision 4.
- `DESIGN.md` sections 5 to 11; `.claude/rules/design-system.md`; `docs/context/previews.md`.

## Worked examples

Not run, no shell in this role. Each runs from the repo root with `node -e`. The engine's TypeScript uses imports without extensions, so each line reads its numbers from the engine's source text with `fs` rather than importing the module; the counts it prints are the lengths of the exports the page reads. W1 depends on ORV-318: until ORV-318 is on the branch it prints the old value `4 3 2 24`, and after it the expected `3 3 2 18`. W2 to W6 do not depend on ORV-318, which changes no role, pair, check, neutral swatch or lime swatch (ORV-318 "What does not change"), so they print the same before and after it.

W1. The palettes (row 3, `palette-page-inputs-1`). Input: `COLOR_DECISIONS` in `packages/intent-engine/src/rules.ts`. Method: count the values of each decision and multiply. Expected `3 3 2 18`, exact, once ORV-318 is on the branch.

```bash
node -e 'const s=require("fs").readFileSync("packages/intent-engine/src/rules.ts","utf8");const a=s.indexOf("export const COLOR_DECISIONS");const b=s.slice(a,s.indexOf("} as const",a));const n=k=>b.split("\n").find(l=>l.trim().startsWith(k+":")).match(/"[^"]+"/g).length;console.log(n("signature"),n("neutral"),n("canvas"),n("signature")*n("neutral")*n("canvas"))'
```

W2. The roles (row 5). Input: `SIGNATURE_ROLES` and `NEUTRAL_ROLES`, which make `PALETTE_ROLES`, in `packages/intent-engine/src/color-palette.ts`. Expected `15 20 35`, exact.

```bash
node -e 'const s=require("fs").readFileSync("packages/intent-engine/src/color-palette.ts","utf8");const c=n=>{const a=s.indexOf("const "+n+" = [");return s.slice(a,s.indexOf("] as const;",a)).match(/"[^"]+"/g).length};console.log(c("SIGNATURE_ROLES"),c("NEUTRAL_ROLES"),c("SIGNATURE_ROLES")+c("NEUTRAL_ROLES"))'
```

W3. The pairs and the pair checks (rows 6 and 7). Input: `PALETTE_PAIRS` in the same file. Method: count the pairs, the pairs at floor 4.5 and at floor 3, and each times two modes (E7's and E8's `judged`). Expected `44 29 15 58 30`, exact; ORV-125 row 29 gives 58 and 30.

```bash
node -e 'const s=require("fs").readFileSync("packages/intent-engine/src/color-palette.ts","utf8");const a=s.indexOf("export const PALETTE_PAIRS");const f=s.slice(a,s.indexOf("];",a)).match(/floor: [0-9.]+/g).map(x=>x.slice(7));const t=f.filter(x=>x==="4.5").length,u=f.filter(x=>x==="3").length;console.log(f.length,t,u,t*2,u*2)'
```

W4. The checks (row 7). Input: `PALETTE_CHECK_IDS` in the same file. Expected `7 E1 E2 E3 E4 E5 E7 E8`, exact.

```bash
node -e 'const s=require("fs").readFileSync("packages/intent-engine/src/color-palette.ts","utf8");const l=s.split("\n").find(x=>x.startsWith("export const PALETTE_CHECK_IDS"));const ids=l.match(/E[0-9]/g);console.log(ids.length,ids.join(" "))'
```

W5. The ratio method (rows 6 and 11, `palette-page-data-1`). Input: ORIVILO's light `text.secondary` `#5B5A66` on light `surface.canvas` `#F4F4F0` (the `near` set and `soft` canvas, `NEUTRAL_CELLS` in `color-palette.ts`), without `#`; method: `contrastRatio` and `linearChannel`, copied from `measures/page.ts` and `measures/colour.ts` as in ORV-125's worked examples. Expected about `6.145`, hand computed (6.1453 before rounding), rounded to thousandths by the method; the exact thousandths are the run's. It clears floor 4.5.

```bash
node -e 'const lc=c=>{const x=c/255;return x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4};const L=h=>{const[r,g,b]=[0,2,4].map(i=>lc(parseInt(h.slice(i,i+2),16)));return 0.2126*r+0.7152*g+0.0722*b};const cr=(a,b)=>{const x=L(a),y=L(b);return Math.round((Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)*1000)/1000};console.log(cr("5B5A66","F4F4F0"))'
```

W6. The demonstration's family (row 9, `palette-page-demo-1`). Input: the lime signature `#D9F66F` and the two added lineup hexes `#C6F432` and `#B5E61D`; method: `classifyHex`'s hue, copied from `color-audit.ts` as in ORV-125's worked examples, rounded to six places. Expected `72.888889 74.226804 74.626866`: all three in `lime` (65 to 95), so the lineup holds 2 entries in the signature family and E1 fails.

```bash
node -e 'const f=h=>{const[r,g,b]=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));const mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;let u=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;u*=60;if(u<0)u+=360;return Math.round(u*1e6)/1e6};console.log(f("#D9F66F"),f("#C6F432"),f("#B5E61D"))'
```

W7. The `Narrow` frame (row 10). Input: the comment on the `Narrow` story, `packages/design-system/src/examples/knowledge-palettes.stories.tsx` line 308, "360 less the stage's 16 px on each side", and the class `w-[328px]` on line 313. Method: the screen width less the stage's padding on both sides, read from that comment. Expected `360 16 328 true`, integers in px, no rounding; `true` says the frame's class holds the same width.

```bash
node -e 'const s=require("fs").readFileSync("packages/design-system/src/examples/knowledge-palettes.stories.tsx","utf8");const c=s.match(/(\d+) less the stage.s (\d+) px on each side/);const w=+c[1]-2*+c[2];console.log(+c[1],+c[2],w,s.includes("w-["+w+"px]"))'
```

## Changelog

- v1 (2026-12-01): first version, task ORV-317-spec, from the owner's approval in ORV-317 comment 10886. Page 1, the palette page, in full (rows 1 to 15; rules `palette-page-data-1`, `palette-page-inputs-1`, `palette-page-demo-1`, `palette-page-swatch-1`, `palette-page-honest-1`, `palette-page-view-1`, `palette-page-timing-1`, and the check copy `check-copy-1`); pages 2 and 3 as later PRs (rows 16 to 22; `knowledge-page-source-1`, `node-map-source-1`); seven open questions with defaults; W1 to W6. To review downstream: the designer, builder, reviewer and qa envelopes of page 1's PR; the engine's `src/index.ts` (open question 1); ORV-314, which shares `color-view.tsx`'s future; ORV-315, whose entries page 2 waits on.
- v1.1 (2026-12-01): task ORV-317-spec-v1-1. Open question 4 decided by the owner (ORV-317 comment 10890): page 1 is public, pages 2 and 3 are built and stay out of the public build (Goal; row 19; new row 23). D1 decided by the owner (ORV-125 comment 10889): row 4's note, `palette-page-honest-1`, What is real and Out of scope say the rules' lime is shown beside his chosen violet and does not replace it. Teal leaves the signature candidates (ORV-318, option A, comment 10901): row 2's limits lose the teal sentence and its placeholder, row 3 loses Teal, 24 becomes 18 in `palette-page-inputs-1` and `palette-page-timing-1`, the retired ORV-125 limit is no longer cited, W1 expects `3 3 2 18`, and page 1 is built after ORV-318 merges. The designer's points as decided in ORV-317 comment 10892: row 6 heads each floor group once, row 7 and row 11 hold that only the demonstration's E1 line renders a failure, row 13 lists the tab, column head, pair column and pair sample copy and the reused `business.decision.rule`. Depends on now cites ORV-125 spec v4, ORV-318 and `design.md`. To review downstream: `docs/specs/ORV-317/design.md` (lines 3, 37, 64, 70, 156, 163, and the "needs decision" pointers of D5, D6, D7 and D11), the builder, reviewer and qa envelopes of page 1's PR, and the later PRs of pages 2 and 3 (row 23).
- v1.2 (2026-12-01): task ORV-317-spec-v1-2, from the builder's report of task ORV-317-build-page1 (its deviations and needs decision lines) and the main session's decisions in ORV-319 comment 10903; it states page 1 as built at fe19e88. Row 6 and row 13 agree: row 6 keeps the text a person reads word for word and says its two catalog strings hold a `{base}` placeholder; `palette-page-data-1` names `RATIO_BASE` as the one constant the view may type; row 13 is unchanged. Row 10's `Narrow` story is a 328 px frame standing for a 360 px screen (new W7). New section "Rows per PR": PR 261 holds rows 1 to 15. Built facts that differ from `design.md` and that no row states: the role group, floor group and contract headings are `h2` under the page's `h1` (D7, D10, D11), because the heading order must pass row 10's accessibility check; the spec, not the design rows, holds. Kept as they are: one PR (open question 7, the owner's approval), the Thai tab words unless CI shows them wrapping, and the Thai wording of the engine's knowledge statements (a follow-up on another card). Rows 16 to 23 are unchanged. To review downstream: `docs/specs/ORV-317/design.md` (lines 3, 42, 48, 75, 78, 79 and 85), the reviewer and qa envelopes of PR 261.
- v1.3 (2026-12-01): task ORV-317-spec-v1-3, from review task ORV-317-review-1 (findings R1-1 and R1-2) and the main session's decisions in ORV-317 comment 10906. R1-1: `palette-page-data-1` bounds the whole class of a typed value that reaches the page with no test going red, surveyed on the view and the data module as built, as twelve numbered clauses (number literals other than `0` and `1` with `RATIO_BASE` and the named index uses as the only exceptions, arithmetic on literals, length of a literal, string forms with the bare hex run and the decimal inside a string added to v1.2's, digits in JSX text, inline style values in the source, the swatch table, catalog digits, the count list named member by member, the rendered values, the rendered inline styles, the find by decision values), and closes with what the guard does not prove and that code review covers it; the Why's second paragraph now points to those forms. Row 11 gains clauses 11 and 12; row 12's Data effect and Check follow the new list, its test name keeps its start, and the builder records one `verified` row per new form with its red sample. New open question 8 (the `2` in `CountLine`, view line 83). R1-2: row 1's Check names the shots in the result recorder's form, a light and a dark shot of each story the walk photographs. No other row changes meaning; R1-3 and the security review's two Suggestions are follow-ups. Review downstream: the rework builder envelope, the re-check, the qa envelope; and `docs/specs/ORV-317/design.md` lines 91, 92, 98, 101, 143 and 144 (the old shot names).
