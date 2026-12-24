---
issue: ORV-379
lane: L
version: 3
---

# ORV-379: the board fills the whole screen, and every panel floats over it

The owner decided on 2026-12-25 that the whole look and working experience of the canvas enters the MVP (ORV-110 comment 11527), and approved the screen frame and the node frame of the working prototype the same morning at 04:44. Its source stays in the project's shared folder (`canvas-prototype/`); its pictures and measures stand in `design.md` and `mock/`. Everything in it is made up and its AI is scripted.

Today the board sits inside a reading page: the site header, a large heading, a column of steps and a rounded box. With a step open it gets about 41% of a 1280 x 800 screen.

## Acceptance criteria

| #   | Given                                                     | When                              | User sees                                                                                                                                                                                           | Data effect                              |
| --- | --------------------------------------------------------- | --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| 1   | A window of 1280 x 800 with a node open                   | The person looks at it            | The canvas fills the window. The list of steps, the panel of the node, the place of the chat box, the zoom controls and the small map float over it, and none covers another                        | None                                     |
| 2   | A node is opened, from the board, the list or "next step" | The panel comes                   | The board moves so that the node stands clear of the panel. Closing the panel leaves the view where it is                                                                                           | None                                     |
| 3   | A narrow window, down to 360 px                           | A panel is opened                 | One panel at a time covers the board, as ORV-367 settled. No toolbar covers the line that says what the AI is, and that line reads over a node as well as over the empty board                      | None                                     |
| 4   | Anything a panel does today                               | The person does it                | The same: the panel of a node (ORV-367, ORV-373), the run with stop, progress and cost (ORV-374). Typed text, focus and failure lines keep their rules                                              | None                                     |
| 5   | The board                                                 | The person looks at its corner    | "React Flow", small, at the bottom right, covered by nothing (the owner's choice, 2026-12-25 04:44)                                                                                                 | None                                     |
| 6   | A keyboard or a screen reader                             | The person moves through the page | Every floating part is a named region. Focus goes canvas, panel, chat. Escape closes the top one                                                                                                    | None                                     |
| 7   | Thai or English, dark or light                            | The page opens                    | The same frame in all four, nothing cut, contrast as everywhere                                                                                                                                     | None                                     |
| 8   | A device that opened no brand before                      | The board opens                   | The dark theme (the owner's choice, 2026-12-25 04:44). A button at the top right changes to light and back, and the device remembers it. No flash of the other theme, also on the way from the form | One value on the device, no account data |
| 9   | The brand's name at the top left                          | The person presses it             | A menu: their other brands, the list of brands, the form's answers. The Brand Book opens from the top right                                                                                         | None                                     |
| 10  | The business form, before the canvas                      | It opens                          | The same theme as the canvas on this device, dark at first. Home, the list of brands and the member pages keep following the device                                                                 | None                                     |

## Rules

- **Only the board's route changes its frame.** Home, the list of brands, the form and the member pages keep their header; the form takes the canvas's theme (row 10, a team default the owner can change). The large heading and the words "ดูอย่างเดียว" / "View only" leave the board.
- **What the panels hold does not change;** where they stand does. The prototype is the design for place, size, distance, layers and feel. Where it differs from a card, the card holds (ORV-110 comment 11527): the words of a state are those of `docs/specs/ORV-368/design.md` section 6, and at 1280 x 800 nothing covers anything, also where the prototype's chat box touches the small map.
- **Small chrome, large work.** The frame of the prototype becomes a section of its own in `DESIGN.md`; the airy bento stays for reading pages. Colours, radii and shadows come from tokens; what the prototype has and our tokens lack is named, not typed into a view.
- **The chat's box has its place from this card on,** at the bottom centre. ORV-385 puts the chat into it; until then the place is empty and nothing announces it.
- **Reduced motion** is kept: the board jumps to a node instead of gliding.

## Not in this card

Acting on the node, dragging, notes, undo and search (ORV-381, ORV-382), the node's own frame (ORV-380), the share button, the tour and the round labels of the prototype, and the six things in it that have no MVP card.

## Rows per PR

One PR: rows 1 to 10.

## Rows that render nothing

None: every row is seen on screen.

## Depends on

ORV-374 (the board that fills itself), which this branch stands on. Beside it: ORV-380.

## Changelog

- v3 (2026-12-25): the design is in (`design.md`), its open points are settled there. No row changed.
- v2 (2026-12-25): row 10, the form opens in the canvas's theme (ORV-110 comment 11540).
- v1 (2026-12-25): first version, from the card and the approved prototype.
