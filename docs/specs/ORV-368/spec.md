---
issue: ORV-368
lane: L
version: 1
---

# ORV-368: after the form, the nodes fill themselves with drafts

## Acceptance criteria

| #   | Given                                                    | When                                          | User sees                                                                                                                  | Data effect                                           |
| --- | -------------------------------------------------------- | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| 1   | The business form is ready to send                       | The person looks at the send button           | One line beside it: that AI drafts the whole brand after this, and about how much it costs, pictures included              | None                                                  |
| 2   | The form is sent                                         | The board opens                               | The nodes fill from left to right, one after another. The node being worked on says so, and a line says how far the run is | One stored draft per node, one server action per step |
| 3   | A node holds a draft                                     | The person looks at the board                 | On the node: drafted by AI, worked out by rules, or confirmed by the person. A draft never looks like a decision           | None; worked out on each read                         |
| 4   | The run is going                                         | The person presses "หยุดก่อน" / "Stop"        | The step under way finishes, the run stops, and one button goes on from there                                              | Nothing done is lost                                  |
| 5   | The page was closed or loaded again before the run ended | The board opens                               | The run goes on from the first node with no draft, unless the person had stopped it                                        | No step runs twice                                    |
| 6   | The run is going                                         | The person opens a node and works on it       | The panel works as always; the run goes on for the other nodes and never writes over what the person saved                 | A saved answer wins over a draft that comes later     |
| 7   | A step fails, or meets a limit or the spend cap          | The run reaches it                            | The node says why and offers to try again. Nodes that do not rest on it still fill                                         | No second model tried                                 |
| 8   | The run reached positioning or the core idea             | The run goes on                               | These gates do not stop it. The nodes after them stay drafts, and say what they wait for the person to agree               | None                                                  |
| 9   | A draft on a node                                        | The person agrees, picks another, or edits it | The node becomes the person's. No other node changes its words by itself                                                   | One entry, as in ORV-362                              |
| 10  | A value that other nodes rest on has changed             | The person looks at the board                 | Those nodes are marked out of date, and each offers to be drafted or drawn again. Nothing is drawn again by itself         | None until the press                                  |
| 11  | The colour and the logo in the run                       | The run reaches them                          | One colour and one logo draft carried forward by a fixed rule, both marked as drafts; the others wait in the panel         | The rule is code, never the model                     |
| 12  | A business saved before this card                        | The board opens                               | What it held. No run starts by itself; one button offers it, with its cost                                                 | None until the press                                  |
| 13  | Two tabs with the same board                             | Both are open during a run                    | The same drafts in both                                                                                                    | Each step is stored once                              |

## Why

The owner's direction of 2026-12-24: every result after the form comes out as a node, and the AI runs on to the Brand Book without a stop (ORV-360 comments 11487 and 11489; ORV-368 comments 11488, 11490 and 11491). Today most nodes are empty after the form and each waits for a press.

## Bounds

- The run takes in the steps that exist: positioning, personality and core idea (ORV-362), name, architecture, logo type, typography, and the logo pictures. The three colours (ORV-363), the logo in the brand's colour (ORV-364), the Brand Book (ORV-361), the mood board and in use join when they land, each by adding itself to one list.
- The open page drives the run, one node per server action. No queue and no background worker.
- A stop can be set per node, so a later choice by the owner needs no rebuild.
- Every paid step checks the spend cap and its rate limit first. The limits of today must let one person run one brand to the end.
- Thai and English together, from the string files. No middle dot and no long dash.

## Rows that render nothing

None: every row is seen on screen.

## Out of scope

Chat, new nodes, drawing again by itself, and a run that goes on with the page closed.

## Changelog

- v1 (2026-12-24): first version, from the card and its comments.
