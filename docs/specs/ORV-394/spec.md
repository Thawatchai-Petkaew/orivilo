---
issue: ORV-394
lane: M
version: 1
---

# ORV-394: five small things from the look checks, so the canvas reads like the prototype

The look checks of ORV-379, ORV-363 and ORV-376 passed on 2026-12-26 and left five small things. None is a fault. Together they keep the canvas behind the prototype that the owner approved (ORV-110 comments 11540 and 11542). The end view, with the whole brand on the screen, is the first thing a person sees when the run ends, so rows 1 and 2 count most.

## Acceptance criteria

| #   | Given                                                       | When                                      | User sees                                                                                                                                                  |
| --- | ----------------------------------------------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | A finished run, English and Thai, 1280 x 800 and 1440 x 900 | The board shows the whole brand           | The name of every node whole and readable, none cut                                                                                                        |
| 2   | The same                                                    | They look at the three parts of the board | The name and the dashed frame of each part are seen at a glance, as in the prototype. They stay quieter than the nodes                                     |
| 3   | A phone, 390 x 844, a step that failed                      | They look at the node                     | One place for the button that tries again, the same for every failed step: beside the state, the sentences under both. Two buttons keep a row of their own |
| 4   | A Thai font that arrives after the first view               | The cards grow with it                    | The view is framed again, so no card is cut. Not when the person has moved the board themselves                                                            |
| 5   | The board is moving                                         | They press the map's button twice quickly | The map opens and closes; the movement goes on to its end                                                                                                  |
| 6   | Thai and English, dark and light                            | They walk rows 1 to 5                     | The same. Real screen and prototype side by side                                                                                                           |

## Bounds

- One builder round. Tokens and components that exist; no new word, no change to what the run or a node does.
- Rows 1 and 2 are needed before round 2 reaches staging. A row 3 to 5 that turns out larger than small moves to a later card and does not hold the release.

## Out of scope

The line at the top of the board on a phone in English (ORV-381), the four logo drafts (ORV-393), and the last polish after the MVP (ORV-384).

## Changelog

- v1: the rows of the Jira card of 2026-12-26.
