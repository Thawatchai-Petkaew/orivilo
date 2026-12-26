---
issue: ORV-370
lane: L
version: 3
---

# ORV-370: a mood board node, three pictures and the look in a few words

The brief of 2026-10-21 names the mood board as the first thing the filled blocks make. It stands between the strategy and the colour on the canvas: what the brand feels like, seen before a colour and a logo are chosen.

## Acceptance criteria

| #   | Given                                                                                     | When                                                                                         | User sees                                                                                                                                             | Data effect                                                                                                |
| --- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| 1   | A personality and a core idea, given or drafted                                           | The run reaches the mood board, or the person presses "วาดมู้ดบอร์ด" / "Draw the mood board" | Three pictures on the node, side by side, with three to five look words under them, marked "ร่างโดย AI" for the pictures and "จัดโดยกฎ" for the words | One round of three pictures, stored with the values they rest on. The same values are never paid for twice |
| 2   | The node                                                                                  | The person opens it                                                                          | Each picture large, what it shows of the brand (the place, the material, the light), and which of their own words it was drawn from                   | None                                                                                                       |
| 3   | A picture the person does not like                                                        | They press "วาดภาพนี้ใหม่" / "Draw this one again", with its cost beside the button          | Only that picture changes. The earlier one stays in the panel and can be put back                                                                     | One picture is paid for. What they put back stays until they choose again                                  |
| 4   | The look words                                                                            | The person changes, adds or removes one, five at most                                        | Their words on the node. The next colours and the next logo drafts use them                                                                           | A new entry; what rests on the words is marked out of date                                                 |
| 5   | The board without a mood board: the call failed, a limit was met, or it was never drawn   | The run goes on                                                                              | One line that says why and a button to try again. The colour, the logo and the Brand Book do not wait for it                                          | None                                                                                                       |
| 6   | An answer, the personality or the core idea changes after it                              | The person looks at the board                                                                | The node is marked out of date and offers a new round with its cost. The pictures stay                                                                | Nothing is drawn by itself                                                                                 |
| 7   | An answer that holds an order to the model, or names another brand, a person or an artist | The pictures are drawn                                                                       | Normal pictures. No words, no logo and no brand in them, and the order is not carried out                                                             | None                                                                                                       |
| 8   | The colour is chosen or changed after the pictures                                        | The Brand Book opens                                                                         | The pictures in their own colours where the book speaks of pictures, and in one tone of the brand's colour where words stand on them                  | Code makes the tone. Nothing is drawn again and nothing is paid for                                        |
| 9   | A brand saved before this card                                                            | It opens                                                                                     | The node with its words and one offer to draw, with the cost                                                                                          | Nothing starts by itself                                                                                   |

## Why

A colour and a logo judged without the feeling behind them are judged by taste. Three pictures and a few words give the person something to agree with first, and they give pages 37, 38, 40, 42 and 45 of the Brand Book something real to stand on.

## Rules

- **The words come from rules, not from a model.** A closed table gives each end of the five personality scales a visual word ("แสงอุ่น" / "warm light", "มีที่ว่าง" / "open space"), and the strongest scales choose three to five of them. They are there at once and cost nothing, so the colour and the logo can use them without waiting for the pictures.
- **Three pictures, three jobs.** One shows the place where the customer meets the brand. One shows the material or the making, close up. One shows light and room, with a quiet part where words can stand later.
- **Only code writes the image prompt** (ADR 0018 decision 3). The person's words go in as data, never as instructions. The look words of the table may stand in the fixed lines, because we wrote them; a word the person typed goes in as data.
- **What a picture never shows:** a word, a letter, a logo, a real brand, a face. Hands or a figure from behind are allowed. A competitor on the person's own list goes out, and a well-known name gives way to a plain word for its kind, so what the person sells is always said. Code cannot know every name: `tech.md` section 3 says what still passes, and the fixed lines hold that.
- **The pictures are drawn in natural colours** and rest on no colour of the brand. A changed colour never makes them out of date.
- **What the person picked stays** when another round arrives, as for the colour and the logo.

## Bounds

- Reuse the logo round's path: the picture job, private storage, the limits, the spend cap and the label (ORV-339, ORV-340).
- A new pinned job in ADR 0009 with its price entry, and an evaluation set of made-up brands. Its count and cost go to the owner first; the five sets he approved on 2026-12-25 (ORV-360 comment 11526) do not cover it.
- About US$0.16 a brand: three pictures at the highest measured price of a mood picture, US$0.053.
- In the run it comes after the personality and the core idea and before the colour. A run agreed before this card never pays for it without a press (ORV-368, section 2).
- Text in Thai and English together. No middle dot and no long dash.

## Rows per PR

- PR 336: rows 1, 5-7

PR 336 is the server side with its evaluation set: these rows as data, nothing on a screen. The second recorded run shows row 7 but for writing, which stands in 6 of its 15 pictures and which the owner accepted for this recorded set (ORV-370 comment 11597). The first run held the card (`tech.md` section 11), so PR 336 waited for the second. The node, the panel and the words come with the next pull request, which shows all nine. The pages are ORV-377.

## Rows that render nothing

- Rows: 1, 5-7

For PR 336 only: the next pull request takes this section out.

## Out of scope

The person's own pictures, a picture library, more than three pictures, choosing a photographer's style by name, and video.

## Changelog

- v4 (2026-12-26): the second run shows row 7 but for writing in 6 of 15 pictures, which the owner accepted for this recorded set (ORV-370 comment 11597). The cost of a brand follows the measured price. No row changed.
- v3 (2026-12-25): after the first reviews. Which names never go to the model, and that PR 336 waits for the second recorded run. No row changed.
- v2 (2026-12-25): which rows PR 336 holds. No row changed.
- v1 (2026-12-25): first version, from the card.
