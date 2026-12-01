---
issue: ORV-320 (https://tpetkaew.atlassian.net/browse/ORV-320)
parent: ORV-314 (https://tpetkaew.atlassian.net/browse/ORV-314), docs/specs/ORV-314/spec.md v1.9
lane: L (the parent's lane and risk flags: resolver logic, the rule input of `decideColor` and the palette gate; auth and data access, a new foundation entry kind with its migration; `packages/intent-engine`, a path in `.claude/rules/security.md`; an image the person picks, untrusted input. This slice touches `packages/intent-engine` and the palette gate as the board reads it; the foundation entry and the image belong to slices 3 and 4)
mode: POC mode short spec (`.claude/skills/ovl/SKILL.md`, section "POC mode"), a slice spec
version: 1.2
---

# ORV-320: the board's Colour view shows the gated palette, its checks and its reasons (slice 2 of ORV-314)

## Why

This is a slice. ORV-314 closes the colour node's loop in four PRs (parent spec, "Slices, in build order"). Slice 1, the eleven review follow-ups and the review of PR 258 (rows 1 to 11 and 32 to 36), is PR 258, merged into `develop`. This card, ORV-320, is slice 2: the board's Colour view reads the gated palette, with the values of each role in light and dark, the seven checks, the gate, the thin-lineup warning and the personality guard (parent rows 12 to 18).

The parent holds a rejecting verdict from the review of its slice 1 (PR 258, fixed and merged), so this later PR of new work runs on a card of its own, ORV-320, rather than on ORV-314.

What a person gets: the first slice of ORV-314 the owner can see working. The Colour node on the board shows the palette with its reasons and its checks, in Thai and in English, where today it shows colour families only.

Rows 12 to 18 below are copied from `docs/specs/ORV-314/spec.md` v1.9 with their numbers and every cell, unchanged, under the parent's table header, and the parent stays their source. This slice adds no requirement, no row, no rule and no copy.

Gates. G1 and G2 are the parent's. The owner approved running on the defaults of the know-how document's open decisions in ORV-314 comment 10887, which sets lane L with G1 and G2 passing under the owner's POC delegation (ADR 0012 decision 4). The main session's decisions on the design's first pass are ORV-314 comment 10904. G2 Design passed under the owner's POC delegation in ORV-314 comment 10905. The design of this slice is part A of the parent's design, `docs/specs/ORV-314/design.md` at `647cadd`: the rows A1 to A19, the Part A states and the Part A plays, with "Common" (strings, widths, tokens and components).

This spec is not a guard on a tool call, so the guard frame does not apply.

### What is real

- **Real once built:** the Colour view over `buildColorPalette` as merged with ORV-125 and slice 1: the values of each role in light and dark with their rules and reasons, the seven checks and the gate, the thin-lineup line and the personality guard. Deterministic TypeScript with tests and Storybook plays.
- **Rule-based, not AI:** no model is called anywhere in this slice. The board says so with `business.label.byRule` (parent `honest-colour-1`).
- **Curated, not generated:** every value shown comes from `COLOR_SWATCHES` (ORV-125 `swatch-sets-1`); the rules choose a set and make up no colour.
- **Hypotheses, labelled as such:** the lineup size of the parent's `lineup-thin-1` (D6) and the ORV-20 thresholds behind `business.color.hypothesis`.
- **Simulated:** nothing in the product. Stories run on labelled fixture projects; the gated state of row 15 is a fixture, and the parent's `palette-board-1` says why the board reaches it only through one.

## Story

As a founder on the business board, I want the Colour node to show the colours of every role in light and dark with the rule and the reason behind each and the checks it passed, and to be told plainly when my lineup is thin, so that I can trust each colour shown and see what was not checked.

## Acceptance criteria

Every row has a check a test or a walk can run. Engine tests sit beside the module they test; view checks are Storybook plays in `expression.stories.tsx` unless the row names another file. A row names a copy key; the parent's "Copy" table gives its Thai and English ("Copy keys" below). The rule a row names is defined once, in the parent section its name points to ("How to read the copied rows").

<!-- prettier-ignore -->
| # | Given | When | User sees | Data effect | Check | Slice |
| --- | --- | --- | --- | --- | --- | --- |
| 12 | A project with a given personality at points expressive 4, warm 4, premium 4 and the ORV-20 stand-in lineup | The board view is built (`colorOf`, `colorNodeOf`) | Nothing (the engine half of row 13) | None: computed when the view is built, never stored | The `color` node carries 35 roles equal to `buildColorPalette`'s for the same facts and lineup, the seven checks E1, E2, E3, E4, E5, E7, E8 and `failedChecks` `[]`; `colorOf` calls `buildColorPalette` and no longer calls `decideColor` itself. `expression.test.ts` › "the colour node carries the gated palette" | 2 |
| 13 | The project of row 12 | The person opens the Colour node, in Thai and in English, then opens `checks.title` and `palette.title`, one press each | At first look, together: `checks.title` with the verdict `checks.pass`; under the signature decision's value word, the signature colour first and largest, light and dark, each with `palette.light` or `palette.dark` and its hex (`colour-swatch-1`), then the decision's reason and rule, then `palette.secondColour` and the rest of the signature set in six labelled groups (`palette-board-1`); the greys and background decisions with their light and dark colours; `business.label.byRule`; `palette.curated`; `business.color.hypothesis`. Under `checks.title`: each of the seven check names with `checks.pass`. Under `palette.title`: for each of the 35 roles its path, its light and its dark value (`colour-swatch-1`), and its rules and reasons through `palette.trace`. `business.color.familyOnly` is not shown in the view (it stays in the guidebook) | None | Play "Colour palette" reads every line in both locales, opens both panels and counts 35 roles and 7 checks; story "Colour palette, cyan signature" (points expressive 4, warm 2, premium 4, the stand-in lineup, design A18) shows the first `action` group colour equal to the palette's light `action.primary` | 2 |
| 14 | A given personality and no lineup | The person opens the Colour node | Under the signature decision, `business.color.waitsForLineup` then `palette.signatureRolesOpen`, with no signature colour, no signature-set role and no hex for one; the greys and background decisions with their light and dark colours, and under `palette.title` the neutral and canvas roles with their values and trace; `checks.title` open at first look: E1 and E5 show `checks.notRun` with `checks.notRunNoSignature`; E7 and E8 show `checks.pass` with their own `judged` | None | Play "Colour palette waits for the lineup" | 2 |
| 15 | A Colour node fixture whose palette is `buildColorPalette`'s result for ORV-125 row 30's E7 input (near light `text.secondary` `#9A99A3`) | The person opens the Colour node | `checks.gate` in place of `business.color.notDecided`; `checks.title` open at first look with E7 with `checks.fail` and six `fail.pair` lines, one per pair ORV-125 row 30 names, each with both roles, the mode, both hexes, the ratio and the floor; every other check `checks.pass`; the three decisions as words with their reasons and rules, with no colour; no `palette.title` panel, no `palette.curated` and no role value anywhere (`palette-status-1`, `palette-board-1`) | None | Play "Colour palette gated"; the view draws no swatch and no strip, lists no role with its light and dark value, and the only hexes on screen are inside the `fail.pair` lines and the lineup, where the competitors' colours the person gave show as text | 2 |
| 16 | A lineup of two entries; then one of three | The Colour node is opened | Two: `lineupThin` with `{count}` 2 under the state line, and the decisions and palette still shown. Three: no `lineupThin` | None | Play "Colour with a thin lineup" (`lineup-thin-1`) | 2 |
| 17 | A project with the ORV-20 stand-in lineup whose personality node holds a skip; then one with no personality entry | The board view is built | Nothing (the engine half of ORV-298's `business.color.needsPersonality` line) | None | `buildColorPalette` gets `personality: {}`; `questions` holds `personality.expressive`, `personality.premium`, `personality.warm`; `roles` is `{}`; `status` is `needs-input`. `grep -rn "buildColorPalette(" packages/intent-engine/src/business apps/web --include=*.ts --include=*.tsx` shows one call outside tests, in `colorOf` (`personality-given-1`). `expression.test.ts` › "only a chosen scale point reaches the colour rules" | 2 |
| 18 | The views of rows 13 to 16, both locales | Reading all visible text of the Colour view | `business.label.byRule` is present, and it is the only sentence that mentions AI; `business.color.hypothesis` is present; `palette.curated` is present only while a role value shows; every value shown sits under its decision's reason and rule, and each role under `palette.title` sits under its run's `palette.trace` line (`honest-colour-1`) | None | The plays of rows 13 to 16 assert them. The No AI plays (`examples-application-brand-expression--expression-no-ai`, `examples-application-brand-expression--expression-no-ai-english`, `examples-application-brand-personality--foundation-no-ai`, `examples-application-brand-personality--foundation-no-ai-english`) read every visible text of the Colour view for AI wording, and read the blocks that carry numbers and hexes by design (the checks, the roles, the signature lead, the roles-open line, the lineup) separately for it | 2 |

### How to read the copied rows

- The rules the rows name are the parent's, each defined once in a section of the parent's "Rules and bounds": `palette-board-1` in "The palette on the board", `colour-swatch-1` in "How a colour is drawn", `personality-given-1` in "Personality reaches the rules only as an answer", `lineup-thin-1` in "Thin lineup" and `honest-colour-1` in "Honesty". `palette-status-1` (row 15) is ORV-125's rule, defined in `docs/specs/ORV-125/spec.md`.
- "The ORV-20 stand-in lineup" (rows 12 and 17) is the one `docs/specs/ORV-20/spec.md` defines. "ORV-125 row 30" (row 15) is a row of `docs/specs/ORV-125/spec.md`. "ORV-298's `business.color.needsPersonality` line" (row 17) is the line `docs/specs/ORV-298/spec.md` defines.
- "Design A18" (row 13) is a row of part A of `docs/specs/ORV-314/design.md`. The six groups of row 13 are worked out in the parent's worked example W8 (not run, no shell in the parent's spec task); this slice does not restate it.
- The parent's rows 30 and 31 hold for every slice, this one included (parent, "Slices, in build order"); they stay in the parent and are not copied here.
- The column "Slice" is the parent's; every copied row is slice 2.

### Copy keys

The rows name these keys; the Thai and the English of each are in the parent spec's "Copy" table, with its note on `{mode}`, `{family}` and the number format. None is restated here.

- From the parent's "Copy" table, rows 13 to 16 and 18: `palette.title`, `palette.light`, `palette.dark`, `palette.trace`, `palette.curated`, `palette.signatureRolesOpen`, `palette.secondColour`, `checks.title`, `checks.pass`, `checks.fail`, `checks.notRun`, `checks.notRunNoSignature`, `checks.gate`, `fail.pair`, `lineupThin`.
- The six group labels of row 13 (`palette-board-1`): `palette.group.brand`, `palette.group.text`, `palette.group.action`, `palette.group.selection`, `palette.group.surface`, `palette.group.focus`.
- The seven check names of row 13, one per check of row 12: `checks.E1`, `checks.E2`, `checks.E3`, `checks.E4`, `checks.E5`, `checks.E7`, `checks.E8`.
- Keys that exist already and are read as they are: `business.label.byRule`, `business.color.hypothesis`, `business.color.waitsForLineup` (shown); `business.color.notDecided` and `business.color.familyOnly` (named as not shown, rows 13 and 15).

## Rows that render nothing

- Rows: 12, 17

## Rows per PR

- PR 262: rows 12-18

## Modules

The parent's slice 2 cell, copied: `packages/intent-engine/src/business/expression.ts` (`colorOf`, `colorOutcome`, `ColorOutcome`), `business/view.ts` (`colorNodeOf` and the `color` node type); `packages/design-system/src/examples/color-view.tsx`, `expression-parts.tsx` (`DecisionLine` gains the optional `sample` and `after`, design A3), `business-text.ts`, `expression-fixtures.ts`, `expression.stories.tsx`; `src/i18n/messages/en.ts`, `th.ts`, `business-strings.test.ts`.

Reviews, from the parent's slice table: security, code review, design (DESIGN.md §11), qa.

## Out of scope

- Slice 1, rows 1 to 11 and 32 to 36: PR 258, merged into `develop`.
- Slice 3, rows 19 to 23 (the owner's colour, the Thai culture caution, both candidates crowded), and slice 4, rows 24 to 29 (a competitor's colour from an image): later PRs.
- Any new row, rule, copy key or engine bound: the parent stays the source of all of them.
- Everything the parent's "Out of scope" lists.

## Depends on

- `docs/specs/ORV-314/spec.md` v1.9: rows 12 to 18 and the slice table; the rules `palette-board-1`, `colour-swatch-1`, `personality-given-1`, `lineup-thin-1` and `honest-colour-1`; the "Copy" table; worked example W8.
- `docs/specs/ORV-314/design.md` at `647cadd`: part A (A1 to A19, the Part A states and plays) and "Common".
- `docs/specs/ORV-125/spec.md`: `palette-status-1`, `palette-checks-1`, `swatch-sets-1` and row 30; `buildColorPalette` in `develop`.
- `docs/specs/ORV-20/spec.md` (the stand-in lineup, the thresholds), `docs/specs/ORV-298/spec.md` (the Colour view, `colorOf`, `business.color.needsPersonality`), ORV-291 `identity-frame-1`.
- PR 258 (slice 1) merged into `develop`.
- ORV-314 comment 10887 (the owner's defaults, lane L, G1 and G2 under the POC delegation), comment 10904 (the main session's decisions on the design) and comment 10905 (G2 Design passed).
- ADR 0012 decision 4 (the owner's POC delegation of G1 and G2).

## Changelog

- v1.0 (2026-12-01): first version, task ORV-320-spec. The slice spec of ORV-314 slice 2: rows 12 to 18 copied from the parent spec v1.6 with their numbers and every cell, under the parent's table header; no requirement, row, rule or copy added, and no row renumbered; rows 12 and 17 under "Rows that render nothing", as in the parent. No Jira tool call and no shell in this role, so the gate comments and the state of `develop` were taken from the envelope's facts. To review downstream: the slice 2 builder envelope, and the `security`, reviewer, designer sign-off and qa envelopes of this slice's PR.
- v1.1 (2026-12-01): task ORV-320-spec-v1-1. Row 13 is copied word for word from the parent spec v1.8, whose only change to it is the cyan story's points in the Check: "points expressive 4, warm 2, premium 4, the stand-in lineup", as design A18 states them after the designer's check (task ORV-320-design-notes-1, commit `1151024`). The parent line names v1.8. Rows 12 and 14 to 18 are unchanged from v1.6, which v1.7 and v1.8 did not touch; the Why paragraph and "Depends on" still name v1.6 as the copy's source, left as they are under this task's write bounds. No other row, rule, copy key or section changes. Review downstream: the slice 2 builder envelope and the qa envelope of this slice's PR.
- v1.2 (2026-12-01): task ORV-320-spec-v1-2, from the reports of the builder tasks ORV-320-s2-view and ORV-320-s2-noai on the Colour view as built at `f000700` (PR 262), accepted by the main session in ORV-320 comment 10911. Rows 15 and 18 are copied word for word from the parent spec v1.9, which changes only their Check: row 15 lets the lineup show the competitors' colours the person gave as text beside the `fail.pair` hexes; row 18 names the four No AI plays by story id, which read every visible text of the Colour view for AI wording and read the blocks that carry numbers and hexes by design separately for it. Rows 12, 13, 14, 16 and 17 are unchanged: the build meets them as written, including the thin-lineup line under the state line outside the head (row 16), the failing ratio cut to two places (row 15) and the roles-open line shown only while some role is present (row 14); the parent's v1.9 changelog line lists every deviation that needed no row change. "Rows per PR" is new, with the line for PR 262, rows 12 to 18. The Why paragraph, the parent line and "Depends on" name v1.9 as the copy's source. No rule, copy key or other section changes. Review downstream: the designer sign-off, the review and qa envelopes of PR 262.
