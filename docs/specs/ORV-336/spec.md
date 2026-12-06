---
issue: ORV-336 (https://tpetkaew.atlassian.net/browse/ORV-336)
lane: M
mode: POC mode short spec (`.claude/skills/ovl/SKILL.md`, section "POC mode")
version: 1.0
---

# ORV-336: two acceptance fixes, the focus mark of a plain scroll region and the canvas chapter titles

## Why

The acceptance of 2026-12-06 did not accept ORV-329 and ORV-278 because of two defects on staging: the focus mark of a plain scroll region lies on the first glyph or is not seen (ORV-329 comment 11077), and the canvas chapter titles mount inside the nested In use board instead of over the cards (ORV-278 qa F1). The owner asked to fix these two first, in one PR, as `docs/specs/ORV-336/design.md` gives them: Fix A (rule R1, rows A1 and A2) and Fix B (section 4). The fix changes no contract: no token, token value, prop or public API.

## Acceptance criteria

Rows 1 to 3 hold Fix A, rows 4 and 5 hold Fix B. The helper `expectScrollMarkClear` and the plays are the ones of the design's section 5, "For the builder"; the screens are its section 6.

<!-- prettier-ignore -->
| # | Given | When | User sees | Data effect | Check |
| --- | --- | --- | --- | --- | --- |
| 1 | The node views: `examples-application-brand-expression--color-decided` and `--typography-decided` (Thai) and their `-english` twins, light and dark, at 1440 and 360 (design row A1) | Open the story; press Tab until the scroll region holds focus | The thin focus line and its halo sit inside the region's frame and touch nothing: the first line of text (the Thai "ได้จากกฎที่กำหนดไว้" with its upper marks whole) and the first panel start clear of the mark. At 360 the English panel title "Checks run before any colour is shown" wraps after "before" as it does today; no Thai word is cut | none | Plays `ColorDecided`, `ColorDecidedEnglish`, `TypographyDecided`, `TypographyDecidedEnglish`: `userEvent.tab()` until the region holds focus (at most 20 presses), then `expectScrollMarkClear(region)` in the inside form: outline 1px solid ring at offset -1px with the inset 4 px halo; every visible text rect at least 12 px and every painted box at least 4 px from the start edge, 0.5 px tolerance, the top checked only when `scrollTop` is 0. The four plays fail before row A1's change and pass after. Visual QA screen 1 |
| 2 | The preview stage pages: `examples-prototype-orivilo-canvas--preview-product-pages-page-focus` (English) and `--preview-product-pages-thai`, light and dark, at 1440 and 360 (design row A2) | Open the preview and move focus to the page region (Shift+Tab inside the preview dialog) | One focus ring with its halo frames the page outside its edge, on all four sides, in the stage's padding, not clipped; it reads as focus, not as selection; the viewer's border is not lit; the page and its text are unchanged. The guidebook page shows the same | none | `PreviewProductPagesPageFocus` play: `expectScrollMarkClear(region)` in the outside form (the region's `outline-style` and `box-shadow` are `none`; its `.ds-scroll` root draws `outline` 1px solid in the resolved `--ds-focus-ring` at offset 0px and a `box-shadow` with a 4 px spread; the root's box lies at least 5 px inside every ancestor that clips), and the viewer's border not lit. `recipes.test.ts`: the P9 base rule test kept, and a test that the two `[data-stage]` rules of row A2 exist with exactly those declarations. Visual QA screen 2, the guidebook page opened by QA |
| 3 | The three surfaces that pass today: `base-scroll-area--default`, `application-task-bar--overflow`, `application-canvas-chat--conversation` | Open the story; press Tab until the scroll region holds focus | The focus mark as today: line and halo inside the frame, clear of the text and of the task bar's tiles; nothing moves | none | Plays Scroll area `Default`, Task bar `Overflow`, Canvas chat `Conversation`: Tab, then `expectScrollMarkClear(region)` with the default bounds; they pass before and after the fix and now guard the class. Visual QA screen 3, unchanged from today |
| 4 | `examples-prototype-orivilo-canvas--default` at 1440 (ORV-278 row 20) | Open the story; the board rests at the fit view, far level | Eight readable chapter titles, "00 Brief" to "07 Product" (`orvCanvas.chapter.*`), each at the top start corner of its chapter's first card, its number in `text.tertiary` and its name in `text.primary` at `label-md` on the `surface.canvas` backing; none inside the In use board; no node labels | none | `Default` play through `expectChapterTitles(root)`, design section 4 measures: (1) exactly 8 `[data-chapter-title]` whose closest `.react-flow` is the main board, 0 inside any `[data-live-frame]` or `[data-art-frame]`; (2) each title's screen box at least 40 px wide and between 20 and 30 px high; (3) each title's start edge within 2 px of its anchor node's start edge, its bottom edge above the node's top by no more than 24 px; (4) all 8 inside the pane and above the dock. Visual QA screen 4 |
| 5 | `examples-prototype-orivilo-canvas--in-thai` and `--dark` at 1440, and `--at-360` | Open the story; the board rests at the fit view, far level | As row 4; in Thai the titles read "00 โจทย์" to "07 ผลิตภัณฑ์". At 360 the overview stops at its zoom floor and pans, so some cards lie outside the pane; each title still sits on the main board | none | The plays of `In thai`, `Dark` and `At 360` through `expectChapterTitles(root)`: measures 1 to 4 of row 4 for `In thai` and `Dark`; for `At 360`, measure 4's 360 form: measures 1 and 2 for all 8 titles, measure 3 for every title whose anchor node is inside the pane. Visual QA screen 4 |
| 6 | The PR's diff against `origin/develop` | A person runs the commands in Check on the PR head | Not a screen | none | `git diff --stat origin/develop...HEAD -- packages/design-system/src/tokens packages/design-system/src/profiles packages/design-system/src/components/index.ts` prints nothing; `git diff --stat origin/develop...HEAD -- '*package.json' pnpm-lock.yaml` prints nothing; in `git diff -U0 origin/develop...HEAD -- packages/design-system/src/recipes/recipes.css` the only added selectors are the two `[data-stage]` rules of design row A2, neither names `data-size="viewer"`, and the other added lines are their declarations and the rewritten comment above `.ds-dialog[data-size="viewer"] .ds-scroll__viewport` |
| 7 | The PR head | `pnpm quality-gate` runs on it, and CI runs | Not a screen | none | The gate record of the PR head passes; `gh pr checks` shows every check green; every new or changed play stays under 5.5 s locally (design section 5) |

## Rows that render nothing

- Rows: 6-7

## Decisions

The main session passed G2 under the owner's POC delegation (ADR 0012 decision 4) in ORV-336 comment 11091, on the design committed in d119a8e. The owner may change any of these:

1. Rule R1 stands with its two forms: the inside form in each caller (row A1), the outside form in the recipe for the preview stage (row A2). The owner can pick another inset or form; rows 1 to 3 then change.
2. The preview stage's unseen focus mark, a second member of the class the acceptance did not list (design survey row 6), is fixed in this PR as row 2. The owner can move it to its own card; row 2 then leaves this PR.
3. The business board viewer under forced colours (design survey row 5, section 7 item 1) is out of this card and went to ORV-334. The owner can pull it back in as a new row.

## Out of scope

- Every other item of ORV-334, and the business board viewer under forced colours, which ORV-334 holds.
- Test and docs follow-ups, ORV-330.
- ORV-278's and ORV-329's own specs are not edited; ORV-278 row 20 keeps its text and this PR restores it.
- G5 of ORV-329 and of ORV-278 stays the owner's.

## After staging

- Repeat the live look for ORV-329's focus point (comment 11077) on staging.
- Re-walk ORV-278 row 20 on staging.

## Changelog

- v1.0 (2026-12-06): first version, task ORV-336-spec, from the design committed in d119a8e.
