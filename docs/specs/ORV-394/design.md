---
issue: ORV-394
spec: docs/specs/ORV-394/spec.md v1
version: 1.0
date: 2026-12-26
author: designer
---

# ORV-394 design: the end of a run shows the whole brand, named

Tried on the app's own board at 1280 x 800 and 1440 x 900, Thai and English, dark and light, beside the approved prototype. No new token, no new word. Files are in `packages/design-system/src/`.

**In short.** At the end the board shows all fourteen nodes, each name whole, on two lines where one is too short. The three parts stand side by side, their names in one row under the line at the top.

## Row 1: the names of the nodes

| #   | Decision                                                                                                                                                                                                                                                                                                                       | Token or place                                                                                                                                     | Seen when                                        |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| 1.1 | A name that does not fit on one line takes two, broken evenly. Never an ellipsis. The state's mark stands beside the first line                                                                                                                                                                                                | `.ds-node__far`: `white-space: normal`, `align-items: flex-start`. `.ds-node__far-name`: `text-wrap: balance`, `overflow: visible`                 | From far, zoom under 0.65                        |
| 1.2 | The name keeps its 13 px on the screen down to a zoom of 0.286 and is 11.4 px at 0.25. Today it shrinks from 0.333 and would be 9.8 there                                                                                                                                                                                      | `--_shown: min(3.5, ...)` in place of `min(3, ...)`                                                                                                | From far                                         |
| 1.3 | The mark stands 4 px from the name in place of 8. The name may reach to 4 px from the next column in place of 8, with no padding at its end                                                                                                                                                                                    | `space.inline.sm` for the gap and in `max-inline-size`                                                                                             | From far                                         |
| 1.4 | The board's ground stands behind the letters only, 4 px past them on each side, not behind the whole box. Else a name on two lines cuts the links and the frame beside it                                                                                                                                                      | `--cmp-board-bg` on an inline `span` round the title inside `.ds-node__far-name`, `box-decoration-break: clone`; the box itself has no ground      | From far                                         |
| 1.5 | **The end shows all fourteen nodes** where they fit at 0.25 or more, in place of 0.6. The width counts the frames (40 board px on each side). A zoom fits when no card stands under the small map (4 px over it, 12 beside it) or nearer than 24 px to the window's foot. In the middle where there is room, else from the top | `firstView` with `end` in `examples/board-view.ts` (`ALL_AT_END`), which needs the map's box from `placesOf`. With the chat, its place is the foot | The run is over, or no step is next, from 640 px |
| 1.6 | Where all fourteen do not fit, the ten of today at 0.3 or more. A phone still shows one card                                                                                                                                                                                                                                   | `brandFrameIds`, unchanged                                                                                                                         | A narrower window with the list open             |
| 1.7 | A press on "whole board" gives the same view as the end                                                                                                                                                                                                                                                                        | the same function behind the button                                                                                                                | At any time                                      |

This changes one number of ORV-379 section 5: the whole brand may stand at 0.25, not 0.3. The view is an overview, its names read and its cards do not, at 0.3 as at 0.25. The prototype stands at 0.21 and 0.25. A view that asks the person to read keeps its 0.7.

**Tried and left.**

- One line in a smaller size: about 10 px would be needed.
- More room between the columns: the zoom falls by as much as is won.
- Names of 13 px at 0.25: "Business core" takes two lines and covers the foot of the card above.
- Ten nodes at 0.3 moved to the right: at 1280 the list hides Situation and the map covers Typography.

**A known limit.** With the longest text a card can hold, the card above ends 18 px over the next one at 0.25. A name on two lines then covers its foot. The name stays whole and readable.

## Row 2: the three parts

| #   | Decision                                                                                                                                                              | Token or place                                                                                | Seen when              |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ---------------------- |
| 2.1 | The dashed line is 1 px on the screen at every zoom. Today it is 1 board px, so 0.3 at the end: that is why nobody sees it                                            | `borderWidth: calc(1px * var(--_zi, 1))`                                                      | Always                 |
| 2.2 | Its colour is the light hairline: as strong as the prototype's in light, clearer in the dark, weaker than the links                                                   | `var(--ds-border-control-hover)` in place of `--cmp-board-grid`                               | Always                 |
| 2.3 | **All three frames start at one height**, that of the highest card of the board. The names stand in one row, and no link runs through one                             | `top` in `StageLayer`: the least `y` of all cards, not of the part's own                      | Always                 |
| 2.4 | A frame ends 40 board px after its last card at every zoom, so two frames never lie over each other                                                                   | `ROUND`; `FAR_END` goes                                                                       | Always                 |
| 2.5 | From far a part's name takes 32 px over the names of the cards: 4 under the frame, 22 of its own, 6 to the next name. Size and colour as today, 13 px                 | `OVER_SCREEN` 32 in place of 48; from far the name's inset from the top is 4 px on the screen | From far               |
| 2.6 | The view of the whole counts the parts' names in its height: 24 px for a card's name and the larger of 32 px and 84 board px. The end view does so with ten nodes too | `name` in `findView` when `end`                                                               | The end, "whole board" |

A name under a floating part stays hidden, as today. At both sizes all three are now clear of the list, the line at the top, the links and the cards. A node's name wider than its part may cross the dashed line and cut it for its own height. At 1280 the last 4 px of the third frame lie behind the map.

**Tried and left.** The frame in `text.tertiary` is as strong as the links and asks to be read first.

**Measured at the end, list open**

| Window     | Zoom | Nodes whole and clear | Names on two lines, English | Names on two lines, Thai | Parts' names seen |
| ---------- | ---- | --------------------- | --------------------------- | ------------------------ | ----------------- |
| 1280 x 800 | 0.25 | 14, before 10         | 3                           | 4                        | 3, before 0 or 1  |
| 1440 x 900 | 0.30 | 14, before 13         | 3                           | 1                        | 3, before 0 or 1  |

## Row 3: one place for the button on a phone

| #   | Decision                                                                                                                                                     | Token or place                                                                                         | Seen when                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| 3.1 | **One button stands beside the state, at the end of the row. The sentences stand under both, over the whole width.** The rule of Brand words, for every node | `NodeSlot` in `examples/node-mark.tsx`: the status is always `contents`. `below` and `BELOW_STATUS` go | Failed, failed again, out of date, and while the button loads |
| 3.2 | Two buttons keep a row of their own under the sentences                                                                                                      | `data-slot-row`, unchanged                                                                             | Core idea with a pick that is the person's                    |
| 3.3 | The button goes under the state only where the two do not fit                                                                                                | `flex-wrap`, unchanged                                                                                 | Longer words than today's                                     |

`SlotPress.under` goes too if nothing else reads it. The slot is 36 px lower (60 for 96, failed again 115 for 151). At 390 and 360, in both languages, at least 42 px stay free between state and button. State and button share one middle line.

## Rows 4 and 5: what a person sees

- **Row 4.** The cards grow and the board settles once so that all stand whole. No jump while a card is in hand. A board the person moved stays where it is.
- **Row 5.** The map opens and closes at each press. The board glides on under it and stops where it would have.

## To check in the look check

1. The end at 1280 x 800 and 1440 x 900 in all four looks: fourteen names whole, three parts named in one row, nothing under the list or the map. Beside the prototype.
2. The same with the list closed, and after a press on "whole board".
3. 1024 and 1180 wide: the ten nodes, no name cut. A wide window (2560), where the zoom is about 0.6.
4. A zoom of 0.4 and 0.5: no link through a part's name.
5. Cards with the longest answers, and focus on a card from far: the ring keeps its shape.
6. A phone at 390 x 844 and 360 x 640: Positioning, Core idea, Colour, Brand words and Logo mark failed, Colour failed again, the button while it loads, and the two buttons of Core idea.

Plays that prove it: no `.ds-node__far-name` is wider than its box at the end; three `[data-stage-name]` are visible and share one top; in the slot on a phone, state and button share one middle line for each failed step.
