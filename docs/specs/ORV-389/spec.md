---
issue: ORV-389
lane: M
version: 1
---

# ORV-389: choose one of three colours in the panel

The screen half of ORV-363, whose server proposes three colours and stores them. It is a card of its own because ORV-363 already carries a verdict. Rows 1, 2, 3, 5 and 6 are those of `docs/specs/ORV-363/spec.md` with their numbers; no rule is added here.

## Acceptance criteria

| #   | Given                                                                                                     | When                                                   | User sees                                                                                                                                                                                                                    | Data effect                                                         |
| --- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| 1   | A personality, given or drafted                                                                           | The person presses "ให้ AI เสนอสี" / "Suggest colours" | Three large swatches, each with a name, a hex value and one reason that quotes the person's words. Each offer meets `colour-offer-1`                                                                                         | One `color-draft` call, one stored draft                            |
| 2   | Three offers                                                                                              | The person presses "ใช้สีนี้" / "Use this colour"      | In the panel the small palette: signature, text on it, greys and background, each with its hex value. On today's board the colour as one field on the card; the palette sheet follows with the new node (ORV-380)            | The picked hex is stored with its draft                             |
| 3   | No competitor colour was given                                                                            | The step opens and is finished                         | Nothing blocks. "เทียบกับสีคู่แข่ง (ไม่บังคับ)" / "Compare with competitors' colours (optional)" opens the editor of today                                                                                                   | The crowding check reads "not run", as it does today with no lineup |
| 5   | A colour of a family that status colours use (red, orange, yellow, green, teal, blue) is offered or given | The person looks at it                                 | "สีนี้ใกล้กับสีแจ้งสถานะในแอป ถ้าจะทำแอปควรแยกให้ต่างกัน" / "This is close to status colours in apps. Keep them apart if you build one."                                                                                     | A caution, not a refusal                                            |
| 6   | The call fails or meets a limit                                                                           | The person waits                                       | "เสนอสีให้ไม่ได้ในตอนนี้ ใส่สีของคุณเองได้เลย" / "We could not suggest colours now. You can give your own." The own-colour field still works                                                                                 | No draft stored                                                     |
| 12  | A colour of the person's own, or a picked one                                                             | The person looks at the board and at the guidebook     | Both name that colour. "คุณกำหนดเอง" / "Given by you" stands on what the person gave, and what rules worked out says so                                                                                                      | None                                                                |
| 13  | A new round of offers beside a colour that was picked                                                     | The person opens the step                              | The colour in use stays on the card, in the logo and in the book, and stands beside the new offers with a way to keep it. A brand saved before is told, before the press, that the first offer takes the place of its colour | None until the press                                                |

## Why

Three stored offers with no screen to choose from read "Waiting for your choice" with nothing to choose. Row 12 is what the first visual sign-off of the server half found (`ORV-363-signoff-1`, F1 and F2); row 13 is row 11 of ORV-363 as it is seen, with point 4 of ORV-363 comment 11566.

## Bounds

- Design: `docs/specs/ORV-363/design.md`, settled. The Colour card of its section 3 waits for ORV-380: until then the card shows the colour as one field.
- The seven points of ORV-363 comment 11566 and the three leftovers of S1 (ORV-363 comment 11578) are part of this card.
- From the review of the server half (`ORV-363-review-1`): **R1**, the reason and the time of a press that failed go once the person has saved an answer on that node after it, in the engine (`run.ts`, `view.ts`), for every step; **R2**, with rivals' colours given, a drafted personality and no offer yet, the field of the main colour is never a heading over nothing.
- Every press that asks for colours goes through `runStep` with `by: "person"`, as every AI button on the board does (ORV-374, D8). The slot, "try again" and the lines of a failed step are ORV-374's.
- Text in Thai and English together, from the string files. No middle dot and no long dash.
- To `develop` in one row with ORV-363 and ORV-364, after round 1 is released (ORV-363 comment 11565).

## Rows that render nothing

None: every row is seen on screen.

## Out of scope

The palette sheet on the node (after ORV-380), picking on the node itself (ORV-381), and any rule, table or prompt of ORV-363.

## Changelog

- v1 (2026-12-25): the screen half split off from ORV-363.
