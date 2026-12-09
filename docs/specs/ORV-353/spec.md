---
issue: ORV-353 (https://tpetkaew.atlassian.net/browse/ORV-353)
lane: S (a test fix in one story file; no risk flag)
mode: POC mode short spec (`.claude/skills/ovl/SKILL.md`, section "POC mode")
version: 1.0
---

# ORV-353: the chain highlight play waits for its edge labels

## Goal

The plays of the stories `ChainHighlight` and `ChainHighlightInEnglish` in `packages/design-system/src/components/canvas-edge/CanvasEdge.stories.tsx` pass on CI under load, and still go red on the defect they guard.

Why: `playChain` reads the `.ds-edge__label` elements once, with no wait, right after the click on node `b`. Under CI load one label is not mounted yet, so the length check of 4 fails. It failed on 3 of 4 CI runs after ORV-352 merged (ORV-330 comment 11280). The fix is a wait for a condition, never a fixed time (`.claude/rules/testing.md`). This spec is not a guard on a tool call, so the guard frame does not apply. Nothing here is simulated: the change is to a test only.

## Acceptance criteria

"The two plays" means the plays of `ChainHighlight` (Thai) and `ChainHighlightInEnglish` (English, dark mode), both run through `playChain`.

<!-- prettier-ignore -->
| # | Given | When | User sees | Data effect | Check |
| --- | --- | --- | --- | --- | --- |
| 1 | The chain board, node `b` clicked, a label not yet mounted when the click settles | The two plays read the edge labels | Nothing new: the same board as today | None | In `playChain`, the read of `.ds-edge__label` after the click sits inside a `waitFor` (no fixed time, no `setTimeout`, no raised timeout), and the checks on it (4 labels, opacity `1` on a label with `data-chain` and `0.4` on every other, 2 labels with `data-chain`) run on the labels that wait returns. `pnpm --filter @orivilo/design-system exec vitest run --repeats 4` on the stories file passes both plays every repeat. Red: a single unwaited read of the labels, or a fixed delay |
| 2 | The fix of row 1 | A label of the chain is broken (one mutant: an unchained label kept at opacity `1`; a second: one of the four labels not rendered) | Nothing | None | Each mutant, applied by hand and restored, turns the two plays red; no assertion of `playChain` is removed or loosened (same count 4, same opacities, same count 2 of `data-chain`). Red: a mutant that stays green, or an assertion removed or loosened |
| 3 | The PR head | The checks run | Nothing | None | `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass locally, and `gh pr checks` on the PR shows CI green. Red: any check fails |

## Rows that render nothing

- Rows: 1, 2, 3

## Out of scope

- Any change to `CanvasEdge`, its recipe, its tokens or any other story's play.
- Other flaky plays found on the same CI runs; each gets its own card.
- Raising Storybook or Vitest timeouts.
