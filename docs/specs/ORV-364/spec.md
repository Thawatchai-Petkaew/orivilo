---
issue: ORV-364
lane: L
version: 3
---

# ORV-364: colour before logo, four different logo ideas in the brand's colour, and a black and white pick can be drawn again

Slice D of `docs/specs/ORV-360/spec.md` v2.1. Rows 1, 2, 4 and 5 are its rows D1, D2 and D4 and the plan note of ORV-364 comment 11501. Its row D3 (a draft opens large) is built in ORV-367.

## Acceptance criteria

| #   | Given                                                                              | When                                      | User sees                                                                                                                                    | Data effect                                                      |
| --- | ---------------------------------------------------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| 1   | Logo type is answered, colour is not                                               | The next-step bar moves on                | Colour, then typography, then the logo                                                                                                       | The path order changes; nothing is stored                        |
| 2   | A colour is picked, given or drafted                                               | The person, or the run, draws four drafts | Drafts in the brand's colour, and the line "ใช้สีเดียว คือดำบนขาว" / "one colour, black on white" does not appear                            | The round records the hex it was drawn with                      |
| 3   | No colour at all                                                                   | Four drafts are drawn                     | Black on white, as today, and the line that says why                                                                                         | As today                                                         |
| 4   | A black and white draft was picked before the colour                               | The board opens                           | The bar offers "วาดโลโก้ในสีของแบรนด์" / "Draw the logo in your colour". It can be dismissed, and the old pick stays until a new one is made | None until the person draws; the cost line shows first, as today |
| 5   | Four drafts come back                                                              | The person compares them                  | Drafts built on different ideas, not four finishes of one. Four ideas are asked for; two or three came back in the recorded run              | Each draft stores which idea line it was drawn from              |
| 6   | The core idea was skipped                                                          | Four drafts are drawn                     | Ideas from the name and the business, none of them empty                                                                                     | None                                                             |
| 7   | A Thai name that starts with a leading vowel (เ แ โ ใ ไ), or a name in two scripts | Four drafts are drawn                     | The name spelled as given in every draft; an idea built from a letter uses a letter the rule names, or another idea takes its place          | None                                                             |
| 8   | A round saved before this card                                                     | It opens                                  | What it held, with its label                                                                                                                 | No row is changed                                                |
| 9   | A brand value holds text that gives AI an order                                    | Drafts are drawn                          | Normal drafts; the words of the order never appear in a picture                                                                              | The evaluation set holds such a case                             |

## Why

The walk of 2026-12-23: the next step goes to the logo before the colour, so logos come out black and white, and nothing offers them in colour afterwards (finding W7). The recorded logo run shows a second weakness: no round of four drafts gave four different designs (ADR 0018, "Distinct drafts").

## Rules

- **Four idea lines, fixed text in code** (ADR 0018 decision 3 holds: only code writes an image prompt). For a symbol with a name, for example: a simple picture of the core idea, an abstract shape, a mark built from a letter of the name, a mark made with negative space. For a wordmark the four ideas sit in the letters. Our own words; the idea comes from Higgsfield's open brand kit (MIT), as ORV-364 comment 11501 says.
- **A free colour.** The prompt takes a hex and its plain name, not only the three families, so it is prompt version `logo-image-2`.
- **Texts from other nodes** (ORV-364 comment 11499): one optional part in the data block that holds the name and the core idea, with a length cap, left out when there is none, and an optional key in the stored frame, so that older rounds still open. Nothing in the app fills it yet; ORV-370 and ORV-372 will. Two or three cases of the evaluation set hold such a text, one of them an order.

## Bounds

- One round is four pictures at today's price; nothing is drawn again by itself. No paid call is added per brand.
- The evaluation run counts different designs, spelling and colour. Aim: four different designs in every round that returns four. A miss is recorded as a finding and does not hold the card. As run on 2026-12-25: 3, 3, 3 and 2 of four (ADR 0018, addition of that day), so no screen says that four different ideas come back.
- Its cost is inside the US$3 of ORV-360 comment 11489 for ORV-362 to ORV-364 together. About 16 pictures, about US$0.85; the count and the cost are stated before the run.
- The person's pick is never replaced by itself. A picture stays labelled as an AI draft with its model id.
- Text in Thai and English together, from the string files. No middle dot and no long dash.

## Rows per PR

- PR 327: rows 2, 3, 5-9

PR 327 is the prompt, its recorded run and the frame. Rows 1 and 4, the order of the path and the offer to draw in colour, come with the screens.

## Rows that render nothing

- Rows: 3, 5, 7-9

They are held by tests, by the recorded run and by its scores. Rows 2 and 6 are seen in the list "วาดจาก" / "Drawn from", on the logo's step and in the guidebook: the hex under "สีของแบรนด์" / "Brand colour", and the line with what the business sells.

## Out of scope

A vector file, the download (ORV-361), better drawing craft (ORV-343), and filling the texts from other nodes.

## Changelog

- v3 (2026-12-25): rows 2 and 6 are seen in "Drawn from" (review R1-6).
- v2 (2026-12-25): row 5 says what the recorded run gave, the rows of the first PR.
- v1 (2026-12-24): first version, from slice D of ORV-360 and ORV-364 comments 11499 and 11501.
