---
issue: ORV-353 (https://tpetkaew.atlassian.net/browse/ORV-353)
lane: S (a test fix in story plays and the shared window helper; no risk flag)
mode: POC mode short spec (`.claude/skills/ovl/SKILL.md`, section "POC mode")
version: 1.2
---

# ORV-353: the chain highlight play waits for its edge labels

## Goal

The plays of the stories `ChainHighlight` and `ChainHighlightInEnglish` in `packages/design-system/src/components/canvas-edge/CanvasEdge.stories.tsx` pass on CI under load and after any other play file in the same browser page, and still go red on the defect they guard.

Why: `playChain` reads the `.ds-edge__label` elements once, with no wait, right after the click on node `b`. Under CI load one label is not mounted yet, so the length check of 4 fails. It failed on 3 of 4 CI runs after ORV-352 merged (ORV-330 comment 11280). The fix is a wait for a condition, never a fixed time (`.claude/rules/testing.md`). This spec is not a guard on a tool call, so the guard frame does not apply. Nothing here is simulated: the change is to tests only.

Why, v1.1: the wait of PR 306 is merged into `develop` and the failure stayed (ORV-353 comment 11282). Since ORV-352 merged, the two plays fail on every CI run whose job took 17 to 24 minutes and pass on runs of 27 to 28 minutes (ORV-353 comment 11283), so the cause is which files share a page, not load alone. On 2026-12-10 the plays failed locally whenever they ran after `src/examples/account.stories.tsx` in one browser page (`expected [...] to have a length of 4 but got 3`, Tests 2 failed, 32 passed), and passed with the CanvasEdge file alone. In `@vitest/browser-playwright` 5.0.5, `page.viewport` resizes the whole test page of the session, and Vitest runs several files one after another in that one page, so a file that moves the window can leave the page in a state the next file never expected.

Why, v1.2: v1.1 guessed that a window size leaks. The builder of task ORV-353-b2-window-restore measured it, and the guess was wrong: the test frame and the top window read 1200 by 900 before and after the account file, in both file orders. What leaks is the place of the browser's real pointer. In `account.stories.tsx`, `expectClickChangesNothing` ends with `pointer.unhover(document.body)` inside `atWindow(360, 800, ...)`, which leaves the real pointer in the middle of a 360 px window. The resize back to 1200 by 900 does not move the pointer, so it rests over node `d` of the chain board when the CanvasEdge file runs: node `d` matches `:hover`, one edge label (`สร้างจาก` in the Thai story) stays hidden (`visibility: hidden`) at `CanvasEdge.stories.tsx` line 843, and the play's count of 4 labels gets 3. The fix at commit 1fb03b5 adds `parkPointer()` to `testing/window.ts` (a CDP `mouseMoved` to -1, -1, then a wait until no element matches `:hover`), called after the restore resize of `atWindow` and of the other window routes. The window state that rule `orv353-window-1` (row 4) holds is defined there.

## Acceptance criteria

"The two plays" means the plays of `ChainHighlight` (Thai) and `ChainHighlightInEnglish` (English, dark mode), both run through `playChain`. "The repro command" is `pnpm --filter @orivilo/design-system exec vitest run --project storybook --maxWorkers=1 --no-file-parallelism src/examples/account.stories.tsx src/components/canvas-edge/CanvasEdge.stories.tsx`. "The window routes" are the 10 places under `packages/design-system/src` that call `page.viewport(`, as `grep -rn "page.viewport(" packages/design-system/src` lists them on 2026-12-10: `testing/window.ts` (`atWindow`), `examples/business-story-helpers.tsx` (`atWindow`), `examples/account.stories.tsx` (`resizeTo`), `components/calendar/Calendar.stories.tsx`, `components/canvas-controls/CanvasControls.stories.tsx`, `components/combobox/Combobox.stories.tsx`, `components/dialog/Dialog.stories.tsx`, `components/evidence-span/EvidenceSpan.stories.tsx`, `components/select/Select.stories.tsx`, `foundations/typography.stories.tsx`.

<!-- prettier-ignore -->
| # | Given | When | User sees | Data effect | Check |
| --- | --- | --- | --- | --- | --- |
| 1 | The chain board, node `b` clicked, a label not yet mounted when the click settles | The two plays read the edge labels | Nothing new: the same board as today | None | In `playChain`, the read of `.ds-edge__label` after the click sits inside a `waitFor` (no fixed time, no `setTimeout`, no raised timeout), and the checks on it (4 labels, opacity `1` on a label with `data-chain` and `0.4` on every other, 2 labels with `data-chain`) run on the labels that wait returns. `pnpm --filter @orivilo/design-system exec vitest run --repeats 4` on the stories file passes both plays every repeat. Red: a single unwaited read of the labels, or a fixed delay |
| 2 | The fix of row 1 | A label of the chain is broken (one mutant: an unchained label kept at opacity `1`; a second: one of the four labels not rendered) | Nothing | None | Each mutant, applied by hand and restored, turns the two plays red; no assertion of `playChain` is removed or loosened (same count 4, same opacities, same count 2 of `data-chain`). Red: a mutant that stays green, or an assertion removed or loosened |
| 3 | The PR head | The checks run | Nothing | None | `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass locally, and `gh pr checks` on the PR shows CI green. Red: any check fails |
| 4 | One browser page that runs `account.stories.tsx` and then `CanvasEdge.stories.tsx` | A play file moves the test window and its plays end | Nothing | None | Rule `orv353-window-1`: when the last play of a file that moved the test window ends, the test page (and the test frame in it) is back in the window state it had before that file's first move. The window state is two things: the window size (the width and height of the test page and of the test frame in it) and the place of the browser's real pointer, which is out of the page, so no element of the test frame matches `:hover`. The repro command passes both plays at the PR head, and the same command at the PR's base commit fails them (`to have a length of 4 but got 3`). The builder shows both logs, with the order the two files ran in. Red: the repro command fails at the head, or passes at the base (no red proof) |
| 5 | The window routes | Any play moves the window through one of them | Nothing | None | Each of the 10 window routes meets `orv353-window-1`, through the shared `atWindow` of `testing/window.ts` or through its own restore of the same state. The PR body lists the 10 routes, one line each, with how that route meets the rule, and `grep -rn "page.viewport(" packages/design-system/src` at the PR head shows no call outside the routes the PR body names. Red: a route missing from the PR body, a new `page.viewport(` call the body does not name, or a route that still restores to a state other than the one it found |
| 6 | The fix of rows 4 and 5 | The diff is read | Nothing | None | The change sits in `testing/window.ts` or in the code that moves the window in the files of the window routes. No timeout is raised, no retry is added (`retry`, `--retry`, a loop around a play), no fixed delay is added (`setTimeout`, a sleep, a wait on time), and no assertion of `playChain` or of any play of the window routes is removed or loosened; the window sizes those plays test at stay the same. Red: any of those in the diff |
| 7 | The PR of rows 4 to 6 | The PR is opened | Nothing | None | The PR body names the window state that leaked (what the page and the test frame were before the first move, and what they were after the account file), with the evidence that shows it: a log line or a read of the sizes before and after, and the run it came from. Red: the body names no leaked state, or names one with no evidence |
| 8 | The fix of rows 4 and 5 | The two files run in one page, in each order | Nothing | None | The repro command with `--repeats 4` passes every repeat with `account.stories.tsx` first, and again with `CanvasEdge.stories.tsx` first. Vitest's sequencer, not the argument order, decides which file runs first, so the builder states how it got each order (for example `--sequence.shuffle.files` with a seed that gives it) and shows the order in each log. Red: a failed repeat in either order, or a run whose order the log does not show |
| 9 | The PR of rows 4 to 8 merged into `develop` | CI runs on it and then on release PR 305 (`develop` into `main`) | Nothing | None | Row 3 holds for this PR, and then `gh pr checks 305` shows CI green on the release PR's head that holds this fix. Red: any red check on either PR |
| 10 | Only if the builder finds that the chain board draws fewer than 4 edge labels at a real window size (a size a person can have), with the window state restored | The builder reads the labels at that size | Nothing in this PR | None | This PR does not change `CanvasEdge`, its recipe or its tokens. The PR body names the window size, the label count seen there and the run it came from, and names the separate Jira card that takes the component change. Rows 4 to 9 still hold. Red: a change to `CanvasEdge`, its recipe or its tokens in this PR, or such a finding with no named card |

## Rows per PR

- PR 306: rows 1-3
- PR 307: rows 3-10

## Rows that render nothing

- Rows: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10

## Out of scope

- Any change to `CanvasEdge`, its recipe or its tokens (row 10 sends one to its own card).
- Any change to a play's assertions or to the window sizes a play tests at. The shared window helper (`packages/design-system/src/testing/window.ts`) and the code that moves the window in the files of the window routes may change, only to meet `orv353-window-1`.
- Other flaky plays found on the same CI runs; each gets its own card.
- Raising Storybook or Vitest timeouts, adding retries, and changing the Vitest or Storybook config (`packages/design-system/vite.config.ts`, `.storybook/*`).

## Changelog

- v1.0: rows 1 to 3, the wait on the edge labels (PR 306).
- v1.1 (2026-12-10): the root cause found after PR 306 (ORV-353 comments 11282 and 11283): a play file that moves the window leaves the test page in another window state. Rows 1 to 3 keep their meaning; rows 4 to 10 added; Goal, Why and Out of scope widened so the shared window helper and the window routes may change. Downstream to review: none in the docs set (this spec is the only ORV-353 document); the qa envelope for the next PR walks rows 4 to 10.
- v1.2 (2026-12-10): builder deviation 1 of task ORV-353-b2-window-restore showed the v1.1 Why wrong: no window size leaks (1200 by 900 before and after, both orders); the real pointer's place leaks and keeps node `d` in `:hover`. The Why v1.1 paragraph is corrected and a Why v1.2 paragraph added; rule `orv353-window-1` (row 4) now defines the window state as the window size and the real pointer out of the page. Row 10 drops its example "the size that leaked", since none leaked. Every row number and every other check is unchanged. Downstream to review: none in the docs set (this spec is the only ORV-353 document); the PR body of row 7 names the pointer's place as the leaked state, and the qa envelope walks rows 4 to 10 against v1.2.
