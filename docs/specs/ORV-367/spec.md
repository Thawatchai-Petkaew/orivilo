---
issue: ORV-367
lane: M
version: 1.2
---

# ORV-367: work on a node in a panel beside the board

## Acceptance criteria

| #   | Given                                                                                                                    | When                                                        | User sees                                                                                                                                                                                                                                  | Data effect                               |
| --- | ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| 1   | A business board on a wide window                                                                                        | The person opens a node (click, Enter, or the step list)    | A panel at the side with that step's content of today. The board stays in view beside it, and the node shows as selected                                                                                                                   | None                                      |
| 2   | The panel is open                                                                                                        | The person pans or zooms the board, or presses another node | The board moves. The panel changes to the pressed node. Text typed and not saved in the first node is not lost without a warning                                                                                                           | None                                      |
| 3   | A step is saved in the panel                                                                                             | The save returns                                            | The node on the board shows the new result while the panel stays open                                                                                                                                                                      | The same action and row as today          |
| 4   | A step is finished                                                                                                       | The person presses "ขั้นต่อไป" in the panel                 | The board moves so the next node is in view, selected, and the panel shows it                                                                                                                                                              | None                                      |
| 5   | A business node with a question under "ยังต้องถาม" / "Still to ask"                                                      | The person opens it                                         | A field for that question in the panel, and a save button. After the save the answer shows on the node and the question is gone                                                                                                            | The answer joins the form's saved answers |
| 6   | A logo draft or the picked logo                                                                                          | The person presses the picture                              | It opens large in the viewer, for looking only. Escape closes it and focus returns to the picture                                                                                                                                          | None                                      |
| 7   | A window too narrow for a readable board and the panel side by side (360 px included)                                    | The person opens a node                                     | The panel covers the board, as the dialog does today, with a clear way back to the board. The width where this changes is in `design.md`                                                                                                   | None                                      |
| 8   | The panel is open                                                                                                        | Keyboard only                                               | Focus goes into the panel on open and back to the node on close. Escape closes it. The board and the panel are both reachable by Tab when they sit side by side                                                                            | None                                      |
| 9   | Any of the nine steps: positioning, personality, architecture, name, core idea, logo type, logo mark, colour, typography | The person does it in the panel                             | Everything the dialog offers today, with nothing cut and no empty two thirds of a screen                                                                                                                                                   | The same actions as today                 |
| 10  | A failed save or a failed draft                                                                                          | The message shows                                           | The same words as today, in the panel, beside what failed. The board stays usable                                                                                                                                                          | None                                      |
| 11  | A saved name, personality or core idea                                                                                   | The person opens its node and presses "แก้ไข" / "Edit"      | The same fields, filled with the saved answer. After the save the node shows the new answer; an earlier answer is kept in history. A colour or typeface worked out by rules follows the new answer; a picked logo stays and is not redrawn | A new entry for that step                 |

## Why

The owner's direction of 2026-12-24 (ORV-360 comment 11487): after the form, the whole run happens on the canvas, up to the Brand Book. Today each step opens a full-screen dialog that hides the board (`docs/specs/ORV-360/walk.md` on PR 318, finding W17), so a person can finish nine steps without seeing it. The cards ORV-362, 363, 364, 368 and 369 put their work in this panel, so it comes first.

## Bounds

- The steps keep their content, their words and their server actions, except row 5, which adds a field.
- Reuse before adding: `Inspector`, `Sheet`, `Resizable` and the board components. No new shared component unless `design.md` says why none fits.
- The panel leaves room for chat (ORV-369): one panel, and the design says where chat goes. Chat is not built here.
- The panel leaves room for a draft state on a step (ORV-368). That state is not built here.
- Words in Thai and English from the string files. No middle dot and no long dash.

## Decisions on the design (main session, 2026-12-24)

The design is `design.md`; these answer its section 14.

- **D1.** A new answer reopens an agreed positioning, with the warning line above the save button.
- **D2.** "Why did you start this" becomes an optional stored answer, asked on the board only, in a new nullable column.
- **D3.** Saving answers reads them with AI again, inside the limits and the spend cap of today's form save.
- **D4.** Row 11 is allowed by the engine. Rule-made steps follow the new answer. A picked logo stays; marking it out of date belongs to ORV-368. The reason: ORV-368 comment 11488.

Two PRs, in this order: first the panel, the personality scales and the large picture (rows 1 to 4 and 6 to 10; `design.md` tasks B1 and B2), then answers from the board and changing a saved answer (rows 5 and 11; tasks B3 and B4), which touch the data and the engine and are lane L.

## Rows per PR

- PR 320: rows 1-4, 6-10

## Rows that render nothing

None: every row is seen on screen.

## Out of scope

The automatic run, chat, new nodes, the look of the nodes themselves, plain words for internal text (ORV-366), and the guidebook page (ORV-361).

## Changelog

- v1.2 (2026-12-24): row 11 in the table, the design's four decisions, and the two PRs.
- v1.1 (2026-12-24): row 11, a saved name, personality or core idea can be changed (ORV-368 comment 11488).
- v1 (2026-12-24): first version, from the card and the owner's direction.
