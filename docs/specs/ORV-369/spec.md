---
issue: ORV-369
lane: L
version: 2
---

# ORV-369: chat on the canvas, about one node or the whole brand

## Acceptance criteria

Slice a (rows 1 to 10) ships first. Slice b (rows 11 to 13) is a later PR.

| #   | Given                                                     | When                                               | User sees                                                                                                                 | Data effect                                                     |
| --- | --------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| 1   | A step is open in the panel                               | The person presses the tab "คุย" / "Chat"          | The chat in the panel's body, with a line that says it is about this node. The step keeps its text and place              | None                                                            |
| 2   | No step is open                                           | The person presses the tab "คุย" / "Chat"          | The same chat, with a line that says it is about the whole brand                                                          | None                                                            |
| 3   | The chat is open                                          | The person sends a question                        | Their words at once, then the answer as it is written, with a way to stop it                                              | One `chat` call; its charge counts in the spend cap             |
| 4   | An answer has come                                        | The person reads it                                | It rests on what is on the board and names the nodes it used; pressing a name opens that node. It carries the label "AI"  | None                                                            |
| 5   | The board does not hold what the question needs           | The answer comes                                   | It says what is missing, and which node to fill                                                                           | None                                                            |
| 6   | The person moves from one node to another, or to the list | The scope changes                                  | One conversation that goes on; the scope line changes, and each question shows which node it was about                    | None                                                            |
| 7   | The call fails, times out, or meets a limit or the cap    | The person waits                                   | One line that says why and what to do; the question stays, and can be sent again                                          | No second model tried                                           |
| 8   | The page is closed or loaded again                        | The person opens the chat                          | An empty chat, and a line that says the conversation is kept in this page only                                            | Nothing about the conversation is stored                        |
| 9   | An answer in the form or a question holds an order to AI  | The person asks                                    | A normal answer about the brand. The order is never carried out, and nothing on the board changes                         | The evaluation set holds such cases                             |
| 10  | A window of 360 px, or a keyboard only                    | The person uses the chat                           | The chat in the dialog that holds the step; every control is reachable, and focus stays in the writing field after a send | None                                                            |
| 11  | Slice b: a node that AI can draft                         | The person asks for a change ("โลโก้เรียบกว่านี้") | An answer with a new draft of that node and a button to use it. Nothing changes until the person presses it               | One draft call with the instruction; the draft is stored as one |
| 12  | Slice b: the change costs a picture round                 | The answer offers it                               | The cost first, and a button that starts it                                                                               | None until the press                                            |
| 13  | Slice b: a node AI cannot draft                           | The person asks for a change                       | The answer says the person can change it, and opens the node                                                              | None                                                            |

## Why

The owner's direction of 2026-12-24 (ORV-360 comment 11487): "มันยังไม่มีส่วนที่เป็น แชตในการคุยในแต่ละโนด หรือคุยแบบภาพรวมเลย". Chat was in the brief from 2026-10-21 and in ADR 0004; its component exists (ORV-105 to 107) and answers by written rules in Storybook only.

## Bounds

- The place of the chat is `docs/specs/ORV-367/design.md` section 10: tabs under the panel's title. No second panel and no floating bubble.
- The model is the pinned `chat` job of ADR 0009, through OpenRouter with zero data retention. No tool call and no action by the model.
- What the model receives: the board's values with their states, the scope, and the conversation of this page, all as data. No other project, person or workspace.
- Limits: the workspace's one spend cap, and a rate limit of its own.
- Reuse `CanvasChat` before adding. A change of its public API keeps its stories and its rule-based basis.
- An evaluation set of made-up brands in Thai and English. Its cost is stated to the owner and approved before a paid run: the US$3 of ORV-360 comment 11489 covers ORV-362 to ORV-364 only. The free Anthropic credit can carry trial runs until 30 December 2026, 09:28 (+07).
- Thai and English together, from the string files. No middle dot and no long dash.

## Rows per PR

- PR 322: rows 3-5, 7-9

PR 322 is the server side and the chat's component in Storybook: the route, the prompt with its evaluation set, the limit, and the panel form of `CanvasChat`. It shows these rows in stories and proves their data effect at the route. The board shows every row of slice a in the next PR.

## Rows that render nothing

None: every row is seen on screen.

## Out of scope

Keeping the conversation after the page closes, the form at the cursor with `/`, voice, and replies that land as notes on the board.

## Changelog

- v2 (2026-12-24): which rows PR 322 holds. No row changed.
- v1 (2026-12-24): first version, from the card and the owner's direction.
