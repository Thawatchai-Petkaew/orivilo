---
issue: ORV-382
lane: L
version: 2.3
---

# ORV-382: arrange the board by hand and add notes, with undo and redo

## Acceptance criteria

The numbers and the words of the rows are the card's. The look and every word: `design.md`.

| #   | Given                                                     | When                                                                                      | User sees                                                                                                                                                                                                                                | Data effect                                                                             |
| --- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| 1   | A brand's board is open                                   | The person drags a node, or several at once, and lets go                                  | The nodes where they left them, also after closing the page and on another device. If the save fails, the board says so and the nodes stay put until they are saved or undone                                                            | The place of each moved node is saved                                                   |
| 2   | The person has arranged the board                         | A node joins the brand later (mood board, in use, brand words)                            | The new node in its own place in the brand's layout, or in the nearest free place below it. Nothing the person placed has moved, and nothing is covered                                                                                  | None until the next save                                                                |
| 3   | The person has arranged the board                         | They press "จัดให้เป็นระเบียบ" / "Tidy up"                                                | Every node back in the brand's own layout. One undo brings the person's layout back                                                                                                                                                      | The places are saved                                                                    |
| 4   | The board is open                                         | They add a note from the tool rail, the right-click menu or the keyboard, and write in it | The note, with their text as text: an address in it is not a link, and nothing is fetched. A counter from the length bound; a text past it stays on the note, marked as not saved. The reason in words when the brand has its most notes | The note is saved: at most 500 letters each and 50 on a brand                           |
| 5   | They moved, tidied, added, wrote in or removed something  | They undo or redo, by button or by keyboard                                               | The change taken back or made again, and the control's words say which change it is. An AI draft, a pick and an edited text are never touched                                                                                            | The same saves as the change itself. The history is kept in the page only               |
| 6   | One of the brand's own nodes or links is selected         | They press Delete                                                                         | It stays, and one line says that the brand's own nodes cannot be deleted                                                                                                                                                                 | None                                                                                    |
| 7   | A keyboard, or a pointer that cannot drag                 | They arrange the board                                                                    | The arrow keys move the selected node, and every action has a button (WCAG 2.2, 2.5.7)                                                                                                                                                   | As rows 1, 3 and 4                                                                      |
| 8   | The same board is open in two tabs, or for two people     | Both change it                                                                            | The last save of a node's place wins. A removed note does not come back by itself: a tab that still showed it says that it was removed, and offers to put it back when it holds words that were not saved                                | A change that cannot be applied is refused alone, and the rest of the same save is kept |
| 9   | A project the person cannot open                          | Anything is sent for it                                                                   | The one `not-found` answer                                                                                                                                                                                                               | Nothing is stored                                                                       |
| 10  | Thai or English, light or dark                            | They do any of the above                                                                  | Every word from the string files, both modes complete                                                                                                                                                                                    | None                                                                                    |
| 11  | The approved prototype beside the built board, dark first | A note, a node while it is dragged, the tool rail, undo and redo, the tidied board        | As good as the prototype, from the components we have. A node follows the hand without lag with the whole brand on the board                                                                                                             | The pairs of pictures go on the card                                                    |

## Why

The owner chose on 2026-12-25 that all of the canvas look and working experience enters the MVP (ORV-110 comment 11527): dragging, one's own nodes and undo. Today the board opens as view only, the places of its nodes are fixed in code, and nothing on it belongs to the person.

## Bounds

- **Default the owner has not decided:** a note is for people. No draft and no chat answer reads it. It stands in section 09 of the Master Plan until the owner answers, together with the two numbers of row 4.
- The mode between `edit` and `present` is designed once, here, for ORV-372 and ORV-383 too. Contract: `tech.md` section 8.
- The look rule of ORV-110 comment 11542: use the components we have (`CanvasBoard`, `CanvasNode` with its note, `CanvasControls`, `Textarea`); where the look falls short, the component changes and not the look.
- Note text is untrusted. It is a text child only, and it goes to no model.
- Security review in round 0. What it checks: `tech.md` section 10.
- Thai and English together. No middle dot and no long dash.

## Rows per PR

Two PRs. The builder writes each PR's number here before the qa walk.

1. PR of the server: rows 8, 9, and the data effect of rows 1 to 5
2. PR of the board: rows 1-7, 10, 11

## Rows that render nothing

In the PR of the server: every row it holds. They are proven at the door and in the database tests. That the same board comes back after a reload is proven there and in the component test; qa walks it signed in on staging (`tech.md` section 0).

## Out of scope

Reference pictures (ORV-383), a website link as its own node, frames around a group of nodes, copying a note, and editing by several people at the same time: another person's change shows after a reload.

## Changelog

- v2.3 (2026-12-26): tech notes only, after the review of the server (21b713f): a reason the page does not know is read as `invalid` (section 3); no time limit on the row lock yet (section 11, ORV-392).
- v2.2 (2026-12-25): what the first two parts found while they were built (`tech.md` sections 3, 4, 6, 7 and 8, `design.md` sections 1 and 5). A save has 20 seconds, then the board says that it is not saved. After a reload a note that was too long holds the last text that fitted. No row changed.
- v2.1 (2026-12-25): the look, `design.md`, measured from the approved prototype and tried with our components. The answer to a press stands at the top centre and not in the status line. In English a saved thing is deleted, not removed.
- v2 (2026-12-25): after the review of operations against the code of rounds 1, 3 and 4: rows 4 and 8, and the tech notes throughout.
- v1 (2026-12-25): first version, from the card.
