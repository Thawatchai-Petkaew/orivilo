---
issue: ORV-374
lane: M
version: 1
---

# ORV-374: the run on the board, with stop, progress and cost

The screens of ORV-368. Its server side (rules, storage, doors) is ORV-368's own PR; this card shows it. The rows are those of `docs/specs/ORV-368/spec.md` with their numbers; no rule is added here.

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

The owner's direction of 2026-12-24: every result after the form comes out as a node, and the AI runs on without a stop (ORV-360 comments 11487 and 11489). ORV-368 was one card with two PRs; this card is the second, so the server and the screens are built side by side.

## Bounds

- Design: `docs/specs/ORV-368/design.md`. Tech: `docs/specs/ORV-368/tech.md` sections 3, 8 and 12 (tasks T5 and T6), and the rows of section 13 that name a screen or a hook.
- The page keeps no list of its own: it reads `view.run` and calls the two actions of ORV-368.
- The run is turned on by the last task only, when the form sends that the cost was shown.
- Text in Thai and English together, from the string files. No middle dot and no long dash.

## Rows that render nothing

None: every row is seen on screen.

## Out of scope

Any rule, table, action or prompt; the three colours, the logo in the brand's colour and the Brand Book.

## Changelog

- v1 (2026-12-24): the screens split off from ORV-368, rows unchanged.
