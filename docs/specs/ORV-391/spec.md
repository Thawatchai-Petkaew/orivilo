---
issue: ORV-391
lane: S
version: 1
---

# ORV-391: the full test run is green on a busy machine too

Whole test runs of the design system go red on time limits alone, while every such file passes by itself. Four of five whole runs were red for ORV-387 (its qa, Q1-2) and both for ORV-369 (its qa, Q6). A red gate stops a merge, so each one costs a walk or a round.

One lock takes the pictures of all story files, one at a time, and a story's 60 seconds run on while it waits for its turn. The stories with many pictures fall first: Select, "Label Centre", takes at least 34.

## Acceptance criteria

| #   | Given                                                                 | User sees                                                                                           | Tests                               |
| --- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ----------------------------------- |
| 1   | A story that takes pictures while other story files hold the lock     | The time spent waiting for the lock does not count against the story's limit                        | A test of the lock with a held turn |
| 2   | A story that hangs by itself, or a lock whose holder never lets it go | It still fails, in a bounded time, and the message says which of the two it was                     | The same test                       |
| 3   | Select, "Label Centre"                                                | It judges the same promise with far fewer pictures, and is red when a label is moved off its centre | The play, seen red once             |
| 4   | Three whole runs of the story project in a row beside another load    | All green                                                                                           | The report quotes the runs          |

## Rows that render nothing

- Rows: 1, 2, 4

## Out of scope

The number of story files that run at once, CI's machines, and the plays of other cards.
