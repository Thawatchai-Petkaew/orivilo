---
issue: ORV-385
lane: L
version: 1
---

# ORV-385: the chat's box on the canvas

The second part of ORV-369 slice a. PR 322 holds the route, the prompt and the chat component in Storybook. With this card a person can use it.

## Acceptance criteria

| #   | Given                                                              | When                                           | User sees                                                                                                                                                                                                                                                              | Data effect                                                            |
| --- | ------------------------------------------------------------------ | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| 1   | The board is open and no node is                                   | The person looks at the foot of the canvas     | One box: a field, a chip "ทั้งแบรนด์" / "The whole brand", the send button, and under the field, on the same card, the line that says what the AI is. It covers nothing and nothing covers it                                                                          | None                                                                   |
| 2   | A node is open                                                     | The person looks at the box                    | The chip names that node. Taking it off makes the next question one about the whole brand, and the node stays open                                                                                                                                                     | None                                                                   |
| 3   | The person has typed a question                                    | They send it                                   | The conversation opens upward out of the box. Their words stand there at once, then the answer as it is written, with a way to stop it. The board stays where it was                                                                                                   | One `chat` call about the board as it is; its charge counts in the cap |
| 4   | An answer names nodes                                              | The person presses a name                      | That node opens in the panel and stands in view, as when its card is pressed. The conversation is still there                                                                                                                                                          | None                                                                   |
| 5   | The person asks about one node, then another, then the whole brand | They read back                                 | One conversation that goes on. Each question says what it was about                                                                                                                                                                                                    | None                                                                   |
| 6   | The conversation is open                                           | The person presses Escape in it, or its button | It folds into the box. The box says that a conversation is there, and one press opens it where it was left                                                                                                                                                             | None                                                                   |
| 7   | A long answer has come, and its end lies under the view            | The person has not scrolled                    | A button at the foot that leads to the end. Not when only the buttons of the nodes lie below                                                                                                                                                                           | None                                                                   |
| 8   | The question was pasted from a sheet, with tabs between its cells  | It is sent                                     | An answer that reads each cell by itself ("Latte 65 70")                                                                                                                                                                                                               | A tab goes to the model as a space                                     |
| 9   | The call fails, times out, or meets a limit or the cap             | The person waits                               | One line that says why and what to do. The question stays and can be sent again, except where a new try cannot mend the failure (the month's budget is used up, AI is not set up here, the project cannot be opened): then the line stands alone, with no "Send again" | No second model tried                                                  |
| 10  | A window of 360 px, a phone's keyboard, or a keyboard only         | The person uses the box                        | The box stands clear of the zoom bar, and the conversation opens over the board. Every control can be reached, the field stays in view over the phone's keyboard, and focus is in the field after a send                                                               | None                                                                   |
| 11  | The page is loaded again                                           | The person looks at the box                    | An empty box. The conversation says it is kept in this page only                                                                                                                                                                                                       | Nothing about the conversation is stored                               |
| 12  | AI is drafting, or a draft waits for the person's word             | The person asks about that node                | An answer that says it is a draft, and never that it is settled                                                                                                                                                                                                        | The board goes to the chat with its drafts and their states            |

## Why

The owner's words of 2026-12-24 (ORV-360 comment 11487): "มันยังไม่มีส่วนที่เป็น แชตในการคุยในแต่ละโนด หรือคุยแบบภาพรวมเลย". The owner approved the prototype's chat box, always in one place at the foot of the canvas, on 2026-12-25 (04:44, ORV-360 comment 11541).

## Rules

- **One box, one place.** This takes the place of the tabs and the dialog of `docs/specs/ORV-369/design.md` section 2, and of the bound on a floating box in its spec. What that design settles about the conversation itself holds: the question's bubble, the answer in plain text, "AI", Copy, the node buttons, stopped, failed, cut and empty.
- **The place** is the slot `chat` of the canvas frame (`docs/specs/ORV-379/design.md` sections 2 and 11): 400 to 640 px wide, 336 on a phone. The box and the line about the AI stand on one solid card. The box never lies in the layer that zooms.
- **The look** comes out as good as the prototype's chat (ORV-110 comment 11542), built from `CanvasChat`. Dark first, then light. Send is the one button in the intent colour on the canvas.
- **Honest.** The name of the model under the field comes from the server with the board, not from a word in the component. No answer changes anything on the board.
- **Room for a long answer:** 2,500 output tokens in place of 1,500 (an answer about a whole brand used 1,497, its thinking counted).
- **The board that goes to the chat** is the board the page shows, with the colour draft of ORV-363.
- The Suggestions of ORV-369's two reviews that stand on this card (ORV-385 comments 11545 and 11552) are built here.

## Bounds

- The route, the prompt and the limits of ORV-369 stay as they are but for the lines above. A new wording of the prompt needs a new recorded run.
- The conversation is never stored, on the server or in the browser.
- Thai and English together, from the string files. No middle dot and no long dash.

## Rows that render nothing

None: every row is seen on screen.

## Out of scope

Asking for a change from the chat (ORV-369 rows 11 to 13), "ถาม AI" on a node (ORV-381), keeping the conversation after the page closes, voice, and the form at the cursor with `/`.

## Changelog

- v1 (2026-12-25): first version, from the card, the approved prototype and rows 1, 2, 4 and 6 of ORV-369.
