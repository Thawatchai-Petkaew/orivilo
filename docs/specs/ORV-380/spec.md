---
issue: ORV-380
lane: L
version: 2
---

# ORV-380: one frame for every node, links coloured by what flows through them, and the first three typed bodies

The owner decided on 2026-12-25 that the whole look and working experience of the canvas enters the MVP (ORV-110 comment 11527), and approved the node frame of the working prototype the same morning at 04:44.

On the board today a node is a summary of the work and not the work: 11 of 13 hold only text, the colour node is a strip 40 px high with no codes, the type node only names two typefaces, and every link is grey. The headed card, its states and the coloured ports have been in Storybook since October (ORV-41, ORV-42, ORV-57); the app never used them.

## Acceptance criteria

| #   | Given                                                                 | When                                          | User sees                                                                                                                                                                                                       | Data effect |
| --- | --------------------------------------------------------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| 1   | Any of today's 13 nodes, and each one the MVP adds                    | The person looks at it                        | One frame: a header with the kind, the name, the state and a menu; a body that shows the thing itself; a footer with where it came from (their answers, a rule or AI) and one main action                       | None        |
| 2   | A node in any state                                                   | The person looks at it                        | One of seven states, the same words and mark everywhere: empty, being drafted, waiting for your pick, done, needs another look, failed, locked. The words are those of `docs/specs/ORV-368/design.md` section 6 | None        |
| 3   | The whole brand on screen                                             | The person looks at the board                 | The kind and the state of each node still read from its shape and its mark, never from colour alone                                                                                                             | None        |
| 4   | A port on the edge of a card                                          | The person points at it, or reaches it by key | A small dot with no word; its name on hover, on focus and for a screen reader, from the word list                                                                                                               | None        |
| 5   | A link between two nodes                                              | The person looks at it                        | The colour of what flows through it: text, colour, type or picture. While the node it goes into is being drafted, it moves, and stands still where motion is reduced                                            | None        |
| 6   | Starting situation, market and competitors, business core, audience   | The person looks at the node                  | Their own answers as quotes, field by field, and what is still missing                                                                                                                                          | None        |
| 7   | Positioning, core idea, brand name                                    | The person looks at the node                  | One large sentence, with the words that came from their answers marked                                                                                                                                          | None        |
| 8   | Personality                                                           | The person looks at the node                  | The three words as large tags, the feeling to avoid, and the five scales                                                                                                                                        | None        |
| 9   | Brand architecture, logo type                                         | The person looks at the node                  | A small node: a picture of the kind and one word                                                                                                                                                                | None        |
| 10  | Colour, typography, logo mark                                         | The person looks at the node                  | Today's content inside the new frame, until their own cards bring their bodies                                                                                                                                  | None        |
| 11  | Thai or English, dark or light, a long Thai name, 36 lines of answers | The board opens                               | Nothing cut without a sign, nothing over another thing, contrast as everywhere                                                                                                                                  | None        |

## The component benchmark (ORV-137 comment 10247)

The comparison table for each new catalog component comes with `design.md`, before it is built: Untitled UI, shadcn/ui, Ours, Add, Do not copy.

## Rules

- **Reuse what is built:** `CanvasNode`, `NodePort`, `CanvasEdge`, `Tag`, `DropdownMenu` and the four data colours of ORV-41. The rich bodies of the Storybook prototype are local parts of one example file: a reference for the look, not a source to import.
- **Three bodies as catalog components** (names settled in the design): the quotes of row 6, the sentence of row 7, the scales of row 8. Each with stories in Thai and English for every state, its catalog entry and its place in the matrix.
- **Room for what comes:** the other five bodies are built where their nodes are (swatches ORV-363, pictures ORV-364, type and pages ORV-361, a list ORV-376), and picking a draft on the node itself comes with ORV-381. The frame has the places for both from the start, so no second shape is added later.
- **The state words and the words that say who made it stay those of today,** the third label of ORV-373 included ("AI ร่าง คุณเป็นคนแก้ไข").
- **A node's main action opens its step in the panel,** as a press on the card does today. Acting on the node itself is ORV-381.
- **The board's layout is worked out again** for the new sizes, by one rule in code and not by hand for each node, so that a node of the next card finds its place.
- Tokens only; what the approved prototype has and our tokens lack is proposed in the design with its contrast.

## Not in this card

Acting on the node, its toolbar and its right-click menu (ORV-381), dragging (ORV-382), the frame of the screen (ORV-379), locking a node, and any change to what a node knows.

## Rows per PR

One PR: rows 1 to 11.

## Rows that render nothing

None: every row is seen on screen.

## Depends on

ORV-374 (the board that fills itself), which this branch stands on. Beside it: ORV-379.

## Changelog

- v2 (2026-12-25): the design is in (`design.md`), its open points are settled there. The rule that lays the board out is built as ORV-387. No row changed.
- v1 (2026-12-25): first version, from the card and the approved prototype.
