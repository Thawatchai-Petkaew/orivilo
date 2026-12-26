---
issue: ORV-387
lane: M
version: 2
---

# ORV-387: the board lays itself out by one rule in code

A slice of ORV-380 (its task A4), built from `develop` because it is new code that no screen uses yet. G1 and G2 passed with ORV-380's design under the owner's delegation (ORV-360 comment 11541).

## Acceptance criteria

| #   | Given                                                        | When          | User sees | Data effect                                                                                                                      |
| --- | ------------------------------------------------------------ | ------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Today's 13 nodes with their links and the rooms of `tech.md` | The rule runs | Nothing   | A place for each node, the order of its ports, the way of each link: no link behind a card, no crossing, cards at least 72 apart |
| 2   | 20 nodes, with the seven that rounds 3 and 4 bring           | The rule runs | Nothing   | No link behind a card, 5 crossings at most, cards at least 72 apart                                                              |
| 3   | The same board twice, in a browser or on a server            | The rule runs | Nothing   | The same places: no clock, no random source, no measuring, every place on the grid of 8                                          |
| 4   | Any board of 5 to 25 nodes                                   | The rule runs | Nothing   | None of the faults above, in a time that stays bounded                                                                           |
| 5   | A node with no link, a stage with one node, an empty board   | The rule runs | Nothing   | A place in the rows under its stage; an empty answer for an empty board. It never throws on a board that fits its types          |

## Bounds

- `placeBoard({ stages, nodes, links })` in `packages/design-system/src/components/canvas-board/place.ts`, pure TypeScript, no React and no dependency. It stands beside the board and nothing calls it yet: ORV-380's task B1 does.
- What it takes of a node: its id, its stage, its width and its room (the most its body ever takes). Never a height that was measured.
<<<<<<< 2c983807
- The rule, the distances and the rooms: `tech.md`, taken from ORV-380's design, section 11, and brought to what is built.
=======
- The rule, the distances and the rooms: `tech.md`, taken word for word from ORV-380's design, section 11.
>>>>>>> feature/ORV-369-canvas-chat
- "In a time that stays bounded" (row 4): the search for the order counts its comparisons and stops at a ceiling, whatever the links are (`tech.md`, step 3).
- When the built rule gives other places than the ones named there, what decides is no crossing, no link behind a card and 72 between two cards; the test then holds the new places.

## Rows that render nothing

- Rows: 1-5

## Out of scope

Drawing the links and the lines round the stages, moving a node by hand (ORV-382), and today's `BUSINESS_POSITIONS`, which ORV-380 replaces.

## Changelog

- v1 (2026-12-25): first version, from ORV-380's design.
- v2 (2026-12-25): after review 1, the ceiling on the search is named in Bounds. No row changes.
