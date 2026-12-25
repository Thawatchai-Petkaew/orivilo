---
issue: ORV-391
lane: S
version: 3
---

# ORV-391: the full test run is green on a busy machine too

Whole test runs of the design system go red on time limits alone, while every such file passes by itself. Four of five whole runs were red for ORV-387 (its qa, Q1-2) and both for ORV-369 (its qa, Q6). A red gate stops a merge, so each one costs a walk or a round.

Version 1 blamed the lock that takes the pictures. That was wrong: each story file runs in a browser context of its own, and the lock is not shared between contexts, so no story waits for another file (ORV-391-review-1, R1-1). The lock orders the pictures inside one file only. What is left is the load of the machine. Measured on 2026-12-25 on a Mac with 10 cores: with 9 files at once one picture took 1 to 3 seconds, and the stories with many pictures came close to their 60 seconds. With 5 files the whole run took 329 seconds instead of 383. Beside ten busy processes 5 files did better and still went red in two of six runs, so a gate runs when nothing else works.

## Acceptance criteria

| #   | Given                                                                          | User sees                                                                                                                                                                 | Tests                                                          |
| --- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| 1   | A whole story run on a machine with nobody else at work                        | It is green, no slower than before, and at most half the cores run a story file at once (never fewer than 3 files), so other work on the machine leaves the pictures room | The report quotes the runs and the number read from the config |
| 2   | A picture or a wait inside the lock that never ends                            | Its own story fails at its limit. Each later story of the file that needs the lock fails at once and names that story, not after 60 s                                     | A scratch file with a held turn                                |
| 3   | Select, "Label Centre"                                                         | It judges the same promise with 12 pictures, and is red when a label in either column is moved off its centre                                                             | The play, seen red in both                                     |
| 4   | The words about the lock in `vite.config.ts`, `visual-asserts.ts`, `window.ts` | They say what the lock does: one picture at a time inside one file                                                                                                        | Read                                                           |

## Rows that render nothing

- Rows: 1, 2, 4

## Out of scope

A story's own limit of 60 seconds, and four plays that fell under load: account "Signed Out In English", which nears 60 seconds by itself, Toast "At 360", ConfirmDialog "Long Content At 360" and Inspector "Studio Layout". They are a follow-up. A runner with 4 cores, as CI has, keeps its 3 files.

## Changelog

- v3: row 1 says what was measured. Three green runs beside a heavy load were not reached (ORV-391-build-2).
- v2: the cause was wrong; rows 1, 2 and 4 are new.
- v1: first version.
