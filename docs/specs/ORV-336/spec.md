---
issue: ORV-336 (https://tpetkaew.atlassian.net/browse/ORV-336)
lane: M
mode: POC mode short spec (`.claude/skills/ovl/SKILL.md`, section "POC mode")
version: 1.1
---

# ORV-336: two acceptance fixes, the focus mark of a plain scroll region and the canvas chapter titles

## Why

The acceptance of 2026-12-06 did not accept ORV-329 and ORV-278 because of two defects on staging: the focus mark of a plain scroll region lies on the first glyph or is not seen (ORV-329 comment 11077), and the canvas chapter titles mount inside the nested In use board instead of over the cards (ORV-278 qa F1). The owner asked to fix these two first, in one PR, as `docs/specs/ORV-336/design.md` gives them: Fix A (rule R1, rows A1 and A2) and Fix B (section 4). The fix changes no contract: no token, token value, prop or public API.

## Acceptance criteria

Rows 1 to 3 hold Fix A, rows 4 and 5 hold Fix B. The helper `expectScrollMarkClear` and the plays are the ones of the design's section 5, "For the builder"; the screens are its section 6.

<!-- prettier-ignore -->
| # | Given | When | User sees | Data effect | Check |
| --- | --- | --- | --- | --- | --- |
| 1 | The node views: `examples-application-brand-expression--color-decided` and `--typography-decided` (Thai) and their `-english` twins, light and dark, at 1440 and 360 (design row A1) | Open the story; press Tab until the scroll region holds focus | The thin focus line and its halo sit inside the region's frame and touch nothing: the first line of text (the Thai "ได้จากกฎที่กำหนดไว้" with its upper marks whole) and the first panel start clear of the mark. At 360 the English panel title "Checks run before any colour is shown" wraps after "before" as it does today; no Thai word is cut | none | Plays `ColorDecided`, `ColorDecidedEnglish`, `TypographyDecided`, `TypographyDecidedEnglish`: `userEvent.tab()` until the region holds focus (at most 20 presses), then `expectScrollMarkClear(region)` in the inside form: outline 1px solid ring at offset -1px with the inset 4 px halo; every visible text rect at least 12 px and every painted box at least 4 px from the start edge; while `scrollTop` is 0, every text rect at least 11 px (option `textTop`, default `text` minus 1: a glyph box starts about 1 px above the ink, and the Scroll area `Default` rows of row 3 read 11.0 today) and every painted box at least 4 px from the top edge; 0.5 px tolerance. The four plays fail before row A1's change and pass after. Visual QA screen 1 |
| 2 | The preview stage pages: `examples-prototype-orivilo-canvas--preview-product-pages-page-focus` (English) and `--preview-product-pages-thai`, light and dark, at 1440 and 360 (design row A2) | Open the preview and move focus to the page region (Shift+Tab inside the preview dialog) | One focus ring with its halo frames the page outside its edge, on all four sides, in the stage's padding, not clipped; it reads as focus, not as selection; the viewer's border is not lit; the page and its text are unchanged. The guidebook page shows the same | none | `PreviewProductPagesPageFocus` play: `expectScrollMarkClear(region)` in the outside form (the region's `outline-style` and `box-shadow` are `none`; its `.ds-scroll` root draws `outline` 1px solid in the resolved `--ds-focus-ring` at offset 0px and a `box-shadow` with a 4 px spread; the root's box lies at least 5 px inside every ancestor that clips), and the viewer's border not lit. `recipes.test.ts`: the P9 base rule test kept, and a test that the two `[data-stage]` rules of row A2 exist with exactly those declarations. Visual QA screen 2, the guidebook page opened by QA |
| 3 | The three surfaces that pass today: `base-scroll-area--default`, `application-task-bar--overflow`, `application-canvas-chat--conversation` | Open the story; press Tab until the scroll region holds focus | The focus mark as today: line and halo inside the frame, clear of the text and of the task bar's tiles; nothing moves | none | Plays Scroll area `Default`, Task bar `Overflow`, Canvas chat `Conversation`: Tab, then `expectScrollMarkClear(region)` with the default bounds; they pass before and after the fix and now guard the class. Visual QA screen 3, unchanged from today |
| 4 | `examples-prototype-orivilo-canvas--default` at 1440 (ORV-278 row 20), and for measure 4 `examples-prototype-orivilo-canvas--chapter-titles-at-1440` | Open the story; the board rests at the fit view, far level | Eight readable chapter titles, "00 Brief" to "07 Product" (`orvCanvas.chapter.*`), each at the top start corner of its chapter's first card, its number in `text.tertiary` and its name in `text.primary` at `label-md` on the `surface.canvas` backing; none inside the In use board; no node labels | none | `Default` play through `expectChapterTitles(root, EN)`, design section 4 measures 1 to 3, read in the 1200 test window with no window change: (1) exactly 8 `[data-chapter-title]` whose closest `.react-flow` is the main board, 0 inside any `[data-live-frame]` or `[data-art-frame]`; (2) each title's screen box at least 40 px wide (the Thai stories of row 5 use 28) and between 20 and 30 px high; (3) for every title whose anchor node shows in the pane, its start edge within 2 px of the node's start edge and its bottom edge above the node's top by no more than 24 px. `ChapterTitlesAt1440` play through `expectChapterTitlesAt1440(canvasElement, EN)`, in the 1440 window: measures 1 to 3 for all 8 and (4) every anchor node shows and all 8 titles lie inside the pane and above the dock. Measure 4 has its own story because the test window is 1200 wide and a window change inside the `Default` play took it to 6.2 s, over the play time limit of row 7. Visual QA screen 4 |
| 5 | `examples-prototype-orivilo-canvas--in-thai` and `--dark` at 1440, and `--at-360`; for measure 4 `examples-prototype-orivilo-canvas--chapter-titles-at-1440-thai` and `--chapter-titles-at-1440-dark` | Open the story; the board rests at the fit view, far level | As row 4; in Thai the titles read "00 โจทย์" to "07 ผลิตภัณฑ์". At 360 the overview stops at its zoom floor and pans, so some cards lie outside the pane; each title still sits on the main board | none | The plays of `In thai`, `Dark` and `At 360` through `expectChapterTitles`: measures 1 to 3 of row 4, with no window change in `In thai` and `Dark`; for `At 360`, measure 4's 360 form: measures 1 and 2 for all 8 titles, measure 3 for every title whose anchor node is inside the pane. Plays `ChapterTitlesAt1440Thai` and `ChapterTitlesAt1440Dark` through `expectChapterTitlesAt1440`: measures 1 to 4 of row 4 at 1440. In the two Thai plays (`In thai` with `{ minWidth: 28 }`, `ChapterTitlesAt1440Thai` with 28) measure 2's width floor is 28 px, because the Thai title "03 สี" is 29.8 px wide at `label-md`; the 20 to 30 px height bound is unchanged and still tells a screen-fixed title from a scaled one. Visual QA screen 4 |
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
- v1.1 (2026-12-06): task ORV-336-spec-v11, from three deviations of the builder task ORV-336-b1-two-fixes; rows 1, 4 and 5 state the checks as built: (1) row 1, the top bound for glyph boxes is 11 px (`textTop`, default `text` minus 1), the start bound stays 12 and the painted box bounds stay 4; (2) rows 4 and 5, measure 2's width floor is 28 px in the Thai stories, 40 px elsewhere, the height bound unchanged; (3) rows 4 and 5, measure 4 is read in the three new stories `ChapterTitlesAt1440`, `ChapterTitlesAt1440Thai` and `ChapterTitlesAt1440Dark` at 1440, and the plays of `Default`, `In thai`, `Dark` and `At 360` read measures 1 to 3. No requirement changed; no row added, removed or renumbered. Review downstream: `design.md` section 8, the qa walk of rows 1, 4 and 5, and the G3 packet.
