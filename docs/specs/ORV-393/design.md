# ORV-393 design: the logo step with four drafts in sight

Spec: `spec.md`. Only `LogoMarkView` (the step opened on the canvas) changes. The guidebook and the Brand Book keep their labels.

## What stands where

| Part             | Measure                                                                                                                                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The drafts       | Two columns, 8 px between, 31rem at most; one column under 18rem                                                                                                                                                    |
| A tile           | `Panel` with `space.inline.sm` (4 px) round the picture: picture, number and short mark, button. In the 420 px panel the picture is 175 px, on a 390 px phone 160 px                                                |
| Number and mark  | One line where the tile is 10.5rem or wider, else two lines in every tile, so the buttons stay level                                                                                                                |
| Short mark       | `business.logoMark.shortMark`: "ภาพร่างจาก AI" / "AI draft"                                                                                                                                                         |
| "Going on" badge | On the picture's start corner, so it adds no height to its tile                                                                                                                                                     |
| The notice       | 4 px under the drafts, once: the whole `draftLabel` and the model line, in the field note's type. Every picture, its enlarge button and its pick button point at it with `aria-describedby`                         |
| Row 8            | While a card's body waits for the glide, its state word and foot wait with it (`RunFrame`). The card shows its title alone until then; no new word is drawn, since that needs `business-board.tsx` or `FramedNode`. |

## Heights measured on the run board, run done, Thai and English

| Window      | Panel body ends | Fourth picture ends (th / en) | Notice starts (th / en) |
| ----------- | --------------- | ----------------------------- | ----------------------- |
| 1280 x 800  | 711             | 646 / 704                     | 725 / 784               |
| 1440 x 900  | 811             | 646 / 704                     | 725 / 784               |
| 1920 x 1080 | 991             | 646 / 704                     | 725 / 784               |

At 1280 x 800 the notice starts under the fold; spec row 3 asks for it in sight at 1440 x 900.

## Ours beside the prototype

The pair of pictures, dark and light, stands on the Jira card: ours at 1440 x 900 with fixture pictures, and the approved prototype.
