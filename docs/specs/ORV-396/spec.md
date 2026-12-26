# ORV-396: the colour choice of ORV-389 on the full-screen canvas

Lane M. Card: ORV-396. The owner allowed this card on 2026-12-26 (ORV-110 comment 11600). G1 and G2
pass under the owner's delegation (ADR 0012 decision 4).

## Why

ORV-389 is approved on the board of round 1. The full-screen canvas (ORV-379) and the new nodes
(ORV-380) changed the same files, so the two are joined here, and joined code is new code: it gets its
own review, look check, qa and gate. Without it nobody can choose a colour on the canvas.

Base: `feature/ORV-394-canvas-polish` at 5ca41a8c, which holds ORV-363, 376, 379, 380 and 394. Joined
in: `feature/ORV-389-colour-offers` at bf8e791. ORV-363 and this card enter `develop` with no release
between them.

## Acceptance criteria

Rows 1 to 13 keep the numbers of ORV-389. All are seen on the canvas of ORV-379.

| #   | Given                                                                                                     | When                                                                       | User sees                                                                                                                                                                                                                    | Data effect                                                         |
| --- | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| 1   | A personality, given or drafted                                                                           | The person presses "ให้ AI เสนอสี" / "Suggest colours"                     | Three large swatches, each with a name, a hex value and one reason that quotes the person's words. Each offer meets `colour-offer-1`                                                                                         | One `color-draft` call, one stored draft                            |
| 2   | Three offers                                                                                              | The person presses "ใช้สีนี้" / "Use this colour"                          | In the panel the small palette: signature, text on it, greys and background, each with its hex value. The palette stands on the node (ORV-363) and in the panel                                                              | The picked hex is stored with its draft                             |
| 3   | No competitor colour was given                                                                            | The step opens and is finished                                             | Nothing blocks. "เทียบกับสีคู่แข่ง (ไม่บังคับ)" / "Compare with competitors' colours (optional)" opens the editor of today                                                                                                   | The crowding check reads "not run", as it does today with no lineup |
| 5   | A colour of a family that status colours use (red, orange, yellow, green, teal, blue) is offered or given | The person looks at it                                                     | "สีนี้ใกล้กับสีแจ้งสถานะในแอป ถ้าจะทำแอปควรแยกให้ต่างกัน" / "This is close to status colours in apps. Keep them apart if you build one."                                                                                     | A caution, not a refusal                                            |
| 6   | The call fails or meets a limit                                                                           | The person waits                                                           | "เสนอสีให้ไม่ได้ในตอนนี้ ใส่สีของคุณเองได้เลย" / "We could not suggest colours now. You can give your own." The own-colour field still works                                                                                 | No draft stored                                                     |
| 12  | A colour of the person's own, or a picked one                                                             | The person looks at the board and at the guidebook                         | Both name that colour. "คุณกำหนดเอง" / "Given by you" stands on what the person gave, and what rules worked out says so                                                                                                      | None                                                                |
| 13  | A new round of offers beside a colour that was picked                                                     | The person opens the step                                                  | The colour in use stays on the card, in the logo and in the book, and stands beside the new offers with a way to keep it. A brand saved before is told, before the press, that the first offer takes the place of its colour | None until the press                                                |
| 14  | J1. A colour that was picked or given                                                                     | The person looks at the canvas, zoomed in and with the whole brand in view | The Colour node shows that colour with its name or its hex, never an empty body                                                                                                                                              | None                                                                |
| 15  | J2. A failed colour step over a colour from the rules                                                     | The person looks at the node                                               | It says that the draft failed and why, and offers to try again. The colour from the rules stays (ORV-381 comment 11595, item 1)                                                                                              | None                                                                |
| 16  | J3. Everything ORV-363, 376, 379, 380 and 394 promised                                                    | Their own tests run                                                        | They pass unchanged                                                                                                                                                                                                          | None                                                                |
| 17  | J4. Thai and English, dark and light, 1280 x 800 and 1440 x 900                                           | The rows above are walked                                                  | The same, and it looks as good as the approved prototype                                                                                                                                                                     | A pair of pictures on the card                                      |

## Rows that render nothing

- Rows: 16

## Bounds

- No new rule and no new word beyond row 15, which uses the words a failed step has already.
- A failed try over a colour from the rules is said by the node alone, with no line over the board:
  a press from that line would not say first that the new colour takes the place of the one in use.
- A conflict that needs a choice between the two sides is written in the pull request with the choice.
- A fault that ORV-389 had already goes to a follow-up card, unless a row here names it.
- `chat-board.ts` (ORV-385) does not know the three offers: whoever joins the two adds them under keys
  that start with `aiDraft`.

## Out of scope

Picking on the node itself and the button "ใช้ตามเดิม" (ORV-381), and the repair of "keep" after a
changed form (ORV-367, row 5; ORV-367 comment 11594).
