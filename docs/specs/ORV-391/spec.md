---
issue: ORV-391
lane: S
version: 2
---

# ORV-391: the full test run is green on a busy machine too

Whole test runs of the design system go red on time limits alone, while every such file passes by itself. Four of five whole runs were red for ORV-387 (its qa, Q1-2) and both for ORV-369 (its qa, Q6). A red gate stops a merge, so each one costs a walk or a round.

Version 1 blamed the lock that takes the pictures. That was wrong: each story file runs in a browser context of its own, and the lock is not shared between contexts, so no story waits for another file (ORV-391-review-1, R1-1). The lock orders the pictures inside one file only. What is left is the load of the machine, which this card measures before it changes anything.

## Acceptance criteria

| #   | Given                                                                          | User sees                                                                                                                             | Tests                           |
| --- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| 1   | A whole story run beside a load that turns today's run red                     | The run is green three times in a row beside the same load, and its time on a quiet machine grows by a quarter at most                | The report quotes the runs      |
| 2   | A picture or a wait inside the lock that never ends                            | Its own story fails at its limit. Each later story of the file that needs the lock fails at once and names that story, not after 60 s | A scratch file with a held turn |
| 3   | Select, "Label Centre"                                                         | It judges the same promise with 12 pictures, and is red when a label in either column is moved off its centre                         | The play, seen red in both      |
| 4   | The words about the lock in `vite.config.ts`, `visual-asserts.ts`, `window.ts` | They say what the lock does: one picture at a time inside one file                                                                    | Read                            |

## Rows that render nothing

- Rows: 1, 2, 4

## Out of scope

CI's machines, a story's own limit of 60 seconds, and the plays of other cards.

## Changelog

- v2: the cause was wrong; rows 1, 2 and 4 are new.
- v1: first version.
