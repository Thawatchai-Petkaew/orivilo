---
issue: ORV-372 (https://tpetkaew.atlassian.net/browse/ORV-372)
spec: docs/specs/ORV-372/spec.md
version: 1
date: 2026-12-25
---

# ORV-372 design: links a person draws

How a link looks while it is dragged, how the person's own link stands beside the brand's, and the part of the panel that does the same without a drag. Measured from the prototype the owner approved on 2026-12-25 (ORV-110 comment 11540). Bars, menus, answers and moving a card: `docs/specs/ORV-382/design.md`, and its note on reading the pictures holds here too.

- `mock/ok-dark.webp`, `mock/ok-light.webp`: a link from Brand words over the mood board, which takes it
- `mock/no-dark.webp`, `mock/no-light.webp`: the same link over Colour, which does not
- `mock/two-dark.webp`: a link from Positioning, which two nodes can take
- `mock/rest-dark.webp`, `mock/rest-light.webp`: two links the person drew, at rest, and both targets out of date
- `mock/states-dark.webp`, `mock/states-light-en.webp`: the person's link in each state, beside the brand's
- `mock/panel-dark.webp`, `mock/panel-light-en.webp`: the part of the panel

## 1. While a link is dragged

| Part                     | Look                                                                                                                                                                                                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A card that can take it  | A 1 px line and a 1 px ring in `feedback.success.fg` (a 2 px ring under the pointer) and a soft glow of it, 28 px at 35 %. Its free slot takes the colour and stands 1.5 times as large                                                                                  |
| Its words                | A pill on its top edge that grows upwards: the link icon and "รับเส้นนี้ได้" / "Can take this link", 26 px high, `type.label-sm`, `feedback.success.surface` with line and words in `feedback.success.fg`. Never smaller than at zoom 1                                  |
| Every other card         | What stands on it goes to 60 %. **Its ground and its line stay solid,** so that no link shows through it                                                                                                                                                                 |
| The card it comes from   | As it was                                                                                                                                                                                                                                                                |
| The brand's lines        | At `opacity.disabled`, as on a board with a picked card today                                                                                                                                                                                                            |
| The line being drawn     | Above the cards, so that its end is never hidden. Dashes of 14 and 6, `edge.width-present-selected`, `text.primary`; over a card that refuses it `feedback.danger.fg`. No AI gradient: on this board the gradient says that AI is working                                |
| The words at the pointer | A box at most 280 px wide, 16 px to the right and 18 px under the pointer and inside the board: `surface.card`, padding 8 by 12, radius 12, `elevation.overlay`, 13 px on 1.5. Line and icon say which it is: a tick in the success colour, a cross in the danger colour |

- **It can still be read.** At 60 % the title and the main text of a stepped-back card keep 6.0:1 and 6.2:1 in dark, 4.8:1 and 4.6:1 in light, on the card and on its tray. `text.secondary` falls below 4.5 as long as the drag lasts; nothing that a person needs for the drop stands in it.
- **Colour is never alone:** the pill says it in words, and the hint has an icon and a sentence.
- Brand words light up only the mood board. Into the logo mark they are `no-use` (tech notes, section 2).

## 2. The person's own link

| State                      | Look                                                                                                                                                                                                                                                          |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| At rest                    | Dashes of 14 and 6 (`reference` has 6 and 5, `derived` dots), `edge.width`, `edge.stroke-hover`, in full strength. The brand's lines are thinner, plain, and in their kind's colour. With a card picked that it does not touch, it steps back with the others |
| Pointer on it, or picked   | `edge.width-present-selected`; the pill's line gets stronger and the cross takes `feedback.danger.fg` on `surface.hover`                                                                                                                                      |
| Keyboard focus             | The focus shape every link has today, under the line; on the button the button's own                                                                                                                                                                          |
| Not used by the next draft | Line at `opacity.disabled`, the words in `text.secondary`: "คุณเชื่อมเอง ตอนนี้ยังไม่ใช้" / "Linked by you, not used now"                                                                                                                                     |
| Its two ends               | The port it goes into has a dashed ring, 2 px, 3 px out. The free slot under it is an empty ring in the line's colour                                                                                                                                         |
| The node it goes into      | Out of date in the way of ORV-368. The brand's lines into it take the stale look; the person's own keeps its own                                                                                                                                              |

**The words on it (`own-pill-1`).** "คุณเชื่อมเอง" / "Linked by you" and a round button of 24 px with a cross, in a pill of 28 px: `surface.card`, a strong 1 px line, `type.label-sm`. It keeps its size when the board is zoomed out, as every label does.

1. Its middle stands on the line, at the half. When the pill comes closer than 4 px to a card, it tries 40, 60, 30, 70, 20, 80, 10 and 90 % of the line, in this order.
2. With no clear place for the whole pill, a round one of 28 px with the link icon stands there, found by the same search.
3. Pointer, focus or a pick on the link brings the whole pill at that place, above the cards, with `elevation.overlay`.
4. A press on the pill picks the link. Only a press on the cross removes it. So on a touch screen the first press opens the round one and the second removes.
5. At the far zoom (`data-lod="far"`) it goes, as every label does. The dashes still tell the link apart, and a picked link shows it.

Tried on the prototype's layout with all seven pairs that are allowed: the whole pill finds a place for six at zoom 1 and at 72 %, and for five at 50 %. It never does between two neighbouring columns, which stand 100 px apart. The round one found a place in all 21 cases.

The button's name says which link, "เอาเส้นจาก ถ้อยคำของแบรนด์ ไป Mood board ออก" / "Remove the link from Brand words to Mood board". Delete on a picked link and the cross in the panel do the same.

## 3. What is said afterwards

At the top centre, by the `Toast` of ORV-382 (its design, section 5):

| When                                     | Words                                                                                                                                                                                           | Button              |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| The link stands                          | "เชื่อมแล้ว {target} จะใช้ {source} ด้วยในการร่างครั้งถัดไป" / "Linked. {target} will use {source} too in its next draft."                                                                      | "ย้อนกลับ" / "Undo" |
| It was removed                           | "เอาเส้นออกแล้ว" / "Link removed"                                                                                                                                                               | "ย้อนกลับ" / "Undo" |
| Dropped on the empty board               | "เส้นนี้ลากเข้าได้ที่ {targets}" / "This link can go into {targets}." When no node takes one from there: "ยังไม่มีโนดที่รับเส้นจาก {source} ได้" / "No node can take a link from {source} yet." |                     |
| Dropped on a card that refuses it        | Nothing more. The words at the pointer have just said it, and the live region has read them                                                                                                     |                     |
| The server refuses what the page allowed | The words of its reason (tech notes, section 2). The link goes from the board                                                                                                                   |                     |

## 4. With the keyboard

Key C on a picked node. The board looks as in section 1, and the nearest card that can take the link has the focus. The line stands from the port to that card's free slot. The words that a drag has at the pointer stand under the card, 8 px down, from its left edge. The arrow keys go to the next card and the board follows it, Enter links, Escape stops and gives the focus back to the node it came from.

## 5. The part of the panel

On the panel of the mood board and of the logo mark only: in the tab "ที่มา" under "ร่างจาก" once ORV-366 has brought it, until then after the details.

- The title "ใช้ข้อมูลจากโนดอื่นด้วย" / "Also use another node", `type.label-md`, weight 600.
- A row for each link, 1 px lines between them, padding 12: the node's icon on its 28 px tile; its name, and under it the text as it will be sent, whole, in `type.body-sm`; a button of 32 px with a cross. One more line of 12 px where there is something to say: "ตัดชื่อแบรนด์อื่นออกแล้ว" / "Other brands' names were taken out."
- A link the next draft will not use has no text but the reason, in `feedback.warning.fg`: "ร่างครั้งถัดไปจะไม่ใช้เส้นนี้ เพราะ จุดยืน ยังไม่มีข้อมูลให้ใช้" / "The next draft will not use this link: Positioning has nothing to use yet."
- Below, a menu button as wide as the part, outlined, "เลือกโนดที่จะใช้ด้วย" / "Choose a node to use too". It lists the nodes that would change something, each with its icon, and goes when none is left. With three links the words of `full` stand in its place.
- Last, 12 px in `text.secondary`: "ข้อความของโนดที่คุณเชื่อมจะส่งให้ AI ที่ร่างโนดนี้ด้วย" / "The text of a node you link is also sent to the AI that drafts this node."

## 6. What the components gain

Each goes into the catalog entry and a story in the same PR. `edit` and `present` keep their look: every rule here hangs on the attribute that `arrange` brings (`docs/specs/ORV-382/tech.md` section 8).

| Component              | Change                                                                                                                                                                                                                                                     |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CanvasEdge`           | `own` in its data: the dash, the pill with a real button (labels take no pointer today) and its three forms. In front of the cards while it is open: the label layer of React Flow stands behind them, so that one form goes through `ViewportPortal`      |
| `pill-layout.ts`       | The search of section 2, beside `hiddenPills`, which hides what is not clear. Pure, with the seven pairs as a test                                                                                                                                         |
| `CanvasConnectionLine` | In `arrange` the dashes of section 1, and red over a card that refuses                                                                                                                                                                                     |
| `CanvasNode`           | Two looks in place of the violet one that a candidate has today (`data-connect-candidate`, the same as a picked card): can take it, with its pill, and stepped back                                                                                        |
| Tokens                 | `edge.dash-own-on` 14 and `edge.dash-own-off` 6; `opacity.step-back` 0.6; component tokens for the ring, the glow and the pill of a card that can take a link. The pairs of section 1 enter the contrast check, the stepped-back title and text among them |

## 7. Where this leaves the prototype, and why

The live version (since 2026-12-25 08:42) follows version 2 of the spec: colour takes no link, a card that can take one says so, and the person's link carries its words and the cross in one pill. This still differs:

| In the prototype                                                                         | Here                                                        | Why                                                                          |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------- |
| A card that cannot take the link is at 32 %, whole                                       | Its content at 60 %, its ground solid                       | At 32 % nobody can read it, and the lines behind show through                |
| The line being drawn goes under the cards                                                | Above them                                                  | Its end is where the person looks                                            |
| The pill always stands at the middle of the line                                         | At the first place that is clear (section 2)                | At the middle it often lies behind a card, where nobody can read or reach it |
| The person's link has dashes of 7 and 5, in its kind's colour                            | Dashes of 14 and 6, in the colour of a line that stands out | `reference` has 6 and 5 in our catalog, with a meaning of its own            |
| Dropped on the empty board where no node takes the link: the reason of the nearer target | "No node can take a link from {source} yet."                | The person aimed at no node, so a reason that names one would puzzle         |

## 8. The visual check

Beside the prototype, dark first: the six pictures of the board above at the same zoom, the link's states, the panel with two and with three links, and one walk with the keys only. The pairs go on the card (spec, row 13).
