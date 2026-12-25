---
issue: ORV-376
lane: L
version: 3
---

# ORV-376: a brand words node, drafted by AI, that fills four pages of the Brand Book

The customer's Brand Book has the 51 pages of the prototype (the owner, 2026-12-24, ORV-361). Four of them have no source on the canvas: 9 vision and mission, 10 values, 12 voice and tone, 13 key messages. One more text draft fills them, on one node, "ถ้อยคำของแบรนด์" / "Brand words".

## Acceptance criteria

| #   | Given                                                                                            | When                                    | User sees                                                                                                                                                                                                    | Data effect                                      |
| --- | ------------------------------------------------------------------------------------------------ | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------ |
| 1   | The run after the form (ORV-368) reaches the node                                                | The step ends                           | The node holds the vision, the mission, two to four values, the voice and two to five key messages, marked "AI ร่าง" / "Drafted by AI" like the others                                                       | One text call, one stored draft for these inputs |
| 2   | A claim the answers do not hold (a number, an award, a certificate, a place, a customer's quote) | The answer comes back                   | That item is not there. With too few good items left in a part, the part says it has no draft and its fields stay open                                                                                       | Only what passed the checks is stored            |
| 3   | A value or a key message                                                                         | The person looks at it                  | The person's own words that it rests on                                                                                                                                                                      | None                                             |
| 4   | A draft                                                                                          | The person edits a part or agrees to it | That part is theirs, and its page of the book follows                                                                                                                                                        | One stored entry for each save                   |
| 5   | An answer, the positioning, the personality or the core idea it rests on changes                 | The person looks at the board           | What the person agreed to or wrote stays, marked out of date on the node and its pages. Words nobody agreed to make way for the offer of a new draft with its cost, as for the personality and the core idea | None until the press                             |
| 6   | The call fails or meets a limit                                                                  | The person waits                        | "ร่างให้ไม่ได้ในตอนนี้ เขียนเองได้เลย" / "We could not draft this now. You can write it yourself." The fields still work, and the rest of the run goes on                                                    | No draft stored                                  |
| 7   | An answer or a drafted text holds text that gives AI an order                                    | The words are drafted                   | A normal draft or the row 6 line, never the order carried out                                                                                                                                                | The evaluation set holds such cases              |
| 8   | The voice                                                                                        | The person reads the sample sentences   | Four samples with a line that says they are examples and were never sent. Thai samples end without "ครับ" and without "ค่ะ"                                                                                  | None                                             |
| 9   | A brand with nothing for a part                                                                  | Its page of the book opens              | The page asks its question and says which node fills it; it is left out of print, by row 16 of ORV-361                                                                                                       | None                                             |

## Why

The four pages say what the brand wants to be, what it will not trade away, how it speaks and what it says. The owner wants them in the MVP, and nothing on the canvas holds them today. It is node 10 of ORV-126 (verbal identity).

## Rules

- **One call for all parts,** after the core idea, on the pattern of `brand-draft` (ORV-362): an Anthropic model through OpenRouter with zero data retention, a strict answer form, no retry, no other model, one stored draft for each set of inputs.
- **Inputs:** the form answers, the positioning, the personality, the core idea and the name, each with whether the person agreed to it. A draft that feeds another prompt needs the closed list of ADR 0009, so an addition names these pairs. The part for texts of other nodes (ORV-363, `linked-texts.ts`) stands in the prompt from its first version.
- **Every item rests on the person's words.** Values and messages carry one or two quotes, copied letter for letter from an answer. An item whose quote is not in its answer, or that repeats another item, the positioning or the core idea, is dropped alone; the rest stays.
- **As many as the answers hold:** two to four values, two to five messages. Nothing is filled up to a number.
- **The vision** says how the customer's day is better once their problem is gone. It never speaks of the business's own rank, size, year or number.
- **The voice:** for up to three words of the personality, one line on how that word sounds and one line of what not to say; and four samples: hello, what we offer, the customer is not sure, we got it wrong.

## Bounds

- Two PRs, as ORV-362: the server side with its evaluation set, then the node, its step, the run step and the pages (the pages on the frame of ORV-361).
- The evaluation set is 18 made-up cases: about US$0.36, at most about US$0.90. The count and the cost go to the owner before a paid run. The free Anthropic credit can carry trials on made-up data until 30 December 2026, 09:28 (+07).
- `security` in the review: a model call on untrusted input.
- Text in Thai and English together, from the string files. No middle dot and no long dash.

## Rows per PR

- PR 335: rows 2, 7

PR 335 is the server side: the job with its two recorded runs, the rules that drop what no answer holds, the stored draft and the door that nothing calls yet. It holds these two rows on stored data. The node, its step, the run's step and the four pages, with every row, come with the next pull request.

## Rows that render nothing

- Rows: 2, 7

## Out of scope

A slogan apart from the core idea, a question for "ครับ" or "ค่ะ", a question about why the person started, the words on other pages (4, 5 and 8 stay as they are), and texts for ads.

## Changelog

- v3 (2026-12-25): which rows PR 335 holds. No row changed.
- v2 (2026-12-24): row 5 in two halves, from the tech notes (section 6): agreed words are marked, words nobody agreed to are offered again.
- v1 (2026-12-24): first version, from the card and the page map of the prototype.
