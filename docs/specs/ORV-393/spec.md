---
issue: ORV-393
lane: M
version: 4
---

# ORV-393: the four logo drafts side by side in the open logo step, with their notice said once

The look check of ORV-379 beside the approved prototype (ORV-379-signoff-3, S2) found one place clearly behind it: the open logo step stacks the four drafts one under the other, each with the same six-line notice, so about one and a half are in sight and nobody can compare them. The prototype shows the four two by two with one notice under them.

## The owner's answer

Rows 2, 3 and 7 change a written rule that came from the owner's own decisions: "one label on every image" (`logo-label-1`; ADR 0018 decision 5; ORV-126 D8). On 2026-12-26 the owner saw both ways in pictures and chose "ครั้งเดียวใต้สี่ภาพ", once under the four pictures (ORV-393 comment 11599). ADR 0018 has an addition of that date, and the specs of ORV-339 and ORV-341 and the design of ORV-367 say how they read now. No word of the notice goes away or changes.

## Acceptance criteria

| #   | Given                                                                          | When                                  | User sees                                                                                                                                                                           |
| --- | ------------------------------------------------------------------------------ | ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | A round of logo drafts, none picked, 1280 x 800, 1440 x 900 and 1920 x 1080    | They open the logo step on the canvas | The four drafts two by two, all four pictures in sight without scrolling, each with its number and its button                                                                       |
| 2   | The same                                                                       | They look at one picture              | On each picture's card, in words: "ภาพร่างจาก AI" / "AI draft"                                                                                                                      |
| 3   | The same                                                                       | They look under the four              | The whole notice, word for word as today (`business.logoMark.draftLabel`), and the line that names the model, once for the round. Its start is in sight with the four at 1440 x 900 |
| 4   | A picked draft, or a picture opened large                                      | They look at it                       | The whole notice and the model's line beside that picture. The large picture names the model too (new with this card): of the round for a tile, of the pick for the picked picture  |
| 5   | A round where some drafts did not come back, or a picture that cannot be shown | They open the logo step               | The line about it as today; the rest keep their places                                                                                                                              |
| 6   | A phone, 390 x 844                                                             | They open the logo step               | Two by two if the number and the button stay readable and easy to press, else one column, with the notice once under the round                                                      |
| 7   | A screen reader                                                                | They reach a picture or its button    | The picture's description carries the whole notice (`aria-describedby`), so it is heard before the pick                                                                             |
| 8   | Nodes that a rule fills, while the run is on                                   | They look at the board                | A node that is still empty does not say "Drafted". It says what is true until its value is there                                                                                    |
| 9   | Thai and English, dark and light                                               | They walk rows 1 to 8                 | The same, and it looks as good as the prototype                                                                                                                                     |

## Known limit at 1280 x 800

Row 1 holds for the four pictures. The number and the button of drafts 3 and 4 may need a scroll: in English they are below the panel's end (the status above takes three lines, Thai needs one), and in Thai the buttons lose their last 5 px. The height is in the step's head, which this card does not change.

## Bounds

- Only the canvas branch of `logo-mark-view.tsx`. The guidebook and the Brand Book keep what they have.
- The play "logo honesty" checks the new rule: no picture without its mark, and no round without the whole notice.
- Row 8 becomes a second small pull request of this card if it would hold the rest up.

## Out of scope

Colour in the drafts (ORV-364), a pick on the node itself (ORV-381), the row that shows one picture at a time.

## Changelog

- v4: the owner's answer (comment 11599); the documents that waited are changed.
- v3: the large picture names the model; what needs a scroll at 1280 x 800; the ORV-367 design joins the documents that wait.
- v2: what is built when the owner says no; row 8 does not wait.
- v1: the rows of the Jira card of 2026-12-26.
