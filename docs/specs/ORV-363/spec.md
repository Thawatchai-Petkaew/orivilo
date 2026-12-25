---
issue: ORV-363
lane: L
version: 5
---

# ORV-363: three colours that fit the brand to choose from, and competitor colours become optional

Slice C of `docs/specs/ORV-360/spec.md` v2.1. Rows 1 to 7 are its rows C1 to C7. A step opens in the panel of ORV-367; the results show on the Colour node.

## Acceptance criteria

| #   | Given                                                                                                     | When                                                   | User sees                                                                                                                                                                                                                                                                                        | Data effect                                                          |
| --- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| 1   | A personality, given or drafted                                                                           | The person presses "ให้ AI เสนอสี" / "Suggest colours" | Three large swatches, each with a name, a hex value and one reason that quotes the person's words. Each offer meets `colour-offer-1`                                                                                                                                                             | One `color-draft` call, one stored draft                             |
| 2   | Three offers                                                                                              | The person presses "ใช้สีนี้" / "Use this colour"      | The small palette: signature, text on it, greys and background, each with its hex value, on the node and in the panel                                                                                                                                                                            | The picked hex is stored with its draft                              |
| 3   | No competitor colour was given                                                                            | The step opens and is finished                         | Nothing blocks. "เทียบกับสีคู่แข่ง (ไม่บังคับ)" / "Compare with competitors' colours (optional)" opens the editor of today                                                                                                                                                                       | The crowding check reads "not run", as it does today with no lineup  |
| 4   | The person has a colour already                                                                           | They give their own                                    | It takes the same place as a picked offer                                                                                                                                                                                                                                                        | Stored as the brand's signature                                      |
| 5   | A colour of a family that status colours use (red, orange, yellow, green, teal, blue) is offered or given | The person looks at it                                 | "สีนี้ใกล้กับสีแจ้งสถานะในแอป ถ้าจะทำแอปควรแยกให้ต่างกัน" / "This is close to status colours in apps. Keep them apart if you build one."                                                                                                                                                         | A caution, not a refusal                                             |
| 6   | The call fails or meets a limit                                                                           | The person waits                                       | "เสนอสีให้ไม่ได้ในตอนนี้ ใส่สีของคุณเองได้เลย" / "We could not suggest colours now. You can give your own." The own-colour field still works                                                                                                                                                     | No draft stored                                                      |
| 7   | A brand saved before this card                                                                            | It opens                                               | The colour it had                                                                                                                                                                                                                                                                                | No row is changed                                                    |
| 8   | The run after the form (ORV-368) reaches colour                                                           | The run goes on                                        | The first offer that passes its checks stands on the node as a draft; the other two wait in the panel                                                                                                                                                                                            | One paid step joins the run's list, with its cost in the form's line |
| 9   | A picked or drafted colour whose personality, core idea or positioning changed after it                   | The person looks at the board                          | The node is marked out of date and offers new colours, once the personality it rests on has been drafted again where AI had drafted it. The colour stays until another is chosen (a drafted colour that nobody picked, with several stored drafts, is the exception of the tech notes section 5) | None until the press                                                 |
| 10  | An answer holds text that gives AI an order                                                               | Colours are suggested                                  | Normal offers or the row 6 line, never the order carried out                                                                                                                                                                                                                                     | The evaluation set holds such cases                                  |
| 11  | A colour the person picked, and a new round of offers                                                     | The new offers arrive                                  | The picked colour stays on the node, in the logo and in the book, until the person picks another one. The new offers wait beside it                                                                                                                                                              | None until the press                                                 |

## Why

The walk of 2026-12-23: a calm tea brand from the hills got one colour, magenta, because three families exist and boldness 1 to 3 always gives it, and the step blocks until a competitor's colour is given (findings W5 and W6). The owner chose on 2026-12-24 that AI proposes three colours from the person's own words and code checks them (ORV-360 comment 11489).

## Rules

### colour-offer-1

AI proposes; code decides what may be shown. An offer shows only when it passes the `text` check and the light `page` check of `own-colour-checks-1` (ORV-314), on the darkest light background the rules can choose, and no two offers are in the same colour family. A failed offer is dropped, not repaired. With fewer than two left, the person sees the row 6 line. The `feedback` check becomes a caution here, because this palette is for a brand and not for the status colours of an app. Greys and background still come from the rules of today. The full set of 35 product roles is not built from the picked colour, and the screen does not claim it is.

### Texts from other nodes

The prompt has one optional part for texts from other nodes, from its first version (ORV-363 comment 11498): a JSON value beside the other data, with a length cap, left out when there is none, data and never an order. Nothing in the app fills it yet; ORV-370 and ORV-372 will. Two or three cases of the evaluation set hold such a text, one of them an order to the model.

## Bounds

- One text call per brand and basis, on an Anthropic model through OpenRouter with zero data retention, inside the `ai-read` limit and the one spend cap. No retry, no other model.
- The stored draft, its key per basis, `on`, picked or edited, and the out-of-date mark follow `docs/specs/ORV-362/tech.md` and `docs/specs/ORV-368/tech.md`; no second way of doing the same thing.
- The evaluation run is inside the US$3 of ORV-360 comment 11489 for ORV-362 to ORV-364 together (about US$0.57 is used). Each run states its calls and cost first.
- Text in Thai and English together, from the string files. No middle dot and no long dash.
- An AI offer stays labelled as an AI draft (`plain-label-1` of `docs/specs/ORV-360/spec.md`).

## Rows per PR

- PR 329: rows 4, 7-11

PR 329 is the server side and the rules of which colour stands: the job with its recorded runs, the stored draft, the pick, and the step in the run. Rows 4 and 7 are seen on today's Colour step. Rows 8, 9 and 11 hold on stored data; the offers in the panel and on the node, with rows 1 to 3, 5 and 6, come with the next pull request. Until then two screens are not right for a colour of the person's own: its card on the board is empty, and the guidebook's line for who made the colour stands over the greys too. So PR 329 goes into `develop` only together with the next one (`tech.md`, P9).

## Rows that render nothing

- Rows: 8-11

## Out of scope

The full palette for product screens (ORV-316), the logo drawn in the colour (ORV-364), typefaces, and filling the texts from other nodes.

## Changelog

- v5 (2026-12-25): PR 329 and the pull request with the panel go out together, after the first visual sign-off. No row changed.
- v4 (2026-12-25): which rows PR 329 holds. No row changed.
- v3 (2026-12-24): row 11, from the canvas study (ORV-363 comment 11519): a new round never replaces the pick. The four named values that the Brand Book takes (signature, its value for dark grounds, text colour, background) are those of `brand-palette-1` in `tech.md`.
- v2 (2026-12-24): from the tech notes. Row 5 names every family of the status colours; `colour-offer-1` names the background its light check runs on. No row changes what the person gets.
- v1 (2026-12-24): first version, from slice C of ORV-360 and ORV-363 comment 11498.
