---
issue: ORV-362
lane: L
version: 1.1
---

# ORV-362: AI drafts the core idea and the personality, and the name starts filled in

## Acceptance criteria

Rows 1 to 9 are rows B1 to B9 of `docs/specs/ORV-360/spec.md` v2.1 (PR 318). A step opens in the panel of ORV-367.

| #   | Given                                       | When                                                                    | User sees                                                                                                             | Data effect                                            |
| --- | ------------------------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| 1   | Positioning is agreed                       | The person presses "ให้ AI ช่วยร่าง" / "Draft it for me" on personality | Three words, one feeling to avoid, and the five scales already set, all editable                                      | One `brand-draft` call, one stored draft               |
| 2   | The scales are set, by AI or by hand        | The person looks at them                                                | Plain words by `axis-words-1`, not "ระดับ 3 จาก 5"                                                                    | The stored values stay 0 to 100, as today              |
| 3   | A stored draft                              | The core idea step opens                                                | Three core ideas to pick or edit, each with the person's words it rests on, and "เขียนเอง" / "Write my own"           | The pick is copied on the server from the stored draft |
| 4   | No name yet                                 | The name step opens                                                     | The field already holds a name by `name-start-1`, with "ใช้ชื่อนี้" ready to press                                    | Nothing is stored until the press                      |
| 5   | A core idea from a draft was picked         | The board and guidebook show it                                         | "AI ร่าง คุณเป็นคนเลือก" / "Drafted by AI, chosen by you"                                                             | The entry records that it came from the draft          |
| 6   | The call fails, times out, or meets a limit | The person waits for a draft                                            | "ร่างให้ไม่ได้ในตอนนี้ เขียนเองได้เลย" / "We could not draft this now. You can write your own." The fields still work | No draft stored, no second model tried                 |
| 7   | The AI read of the form worked              | The board opens                                                         | "AI อ่านคำตอบของคุณแล้ว ดูสิ่งที่อ่านได้ในแต่ละการ์ด" / "AI has read your answers. Open a card to see what it read."  | None; read from the saved record                       |
| 8   | An answer holds text that gives AI an order | A draft is made                                                         | A normal draft or the row 6 line, never the order carried out                                                         | The evaluation set holds such cases                    |
| 9   | No draft is stored for the core idea        | The core idea step opens                                                | The row 1 button and "Write my own"; the step is never empty or blocked                                               | None until the press; then as row 1                    |

## Why

The walk of 2026-12-23 found that the person writes the creative parts alone (findings W1 to W4 and W23). The owner's direction (ORV-360 comments 11487 and 11489): after the form the AI drafts every node on the canvas, and each draft can be edited.

## Rules

### axis-words-1

A personality point reads as words from the scale's two ends. Points 1 and 5 give the end's own word. Points 2 and 4 put "ค่อนไปทาง" / "Leans towards" before it. Point 3 reads "อยู่กลางระหว่าง {low} กับ {high}" / "Between {low} and {high}".

### name-start-1

The name field opens with the project name from the form when it fits the working name's bound (`WORKING_NAME_MAX`), and empty when it does not. It is the person's own text, so it carries no AI label.

### brand-draft-1

One text call makes the personality, and the three core ideas, from the form answers and the agreed positioning, and stores them once for that set of answers. When slice H starts it before the person has agreed, it would rest on a positioning that is still an AI draft; the ADR 0009 addition of 2026-12-24 allows that one pair. It follows `positioning-draft`: an Anthropic model through OpenRouter with zero data retention, a strict answer form, quotes checked against the person's words, no retry and no other model. A draft is a proposal and never a value until the person picks or edits it.

## The run after the form (ORV-368)

The run starts this draft before the person has agreed the positioning. This card builds the draft so that ORV-368 can call it with a positioning that is still a draft; the ADR addition that allows it is written here, once, for both cards.

## Bounds

- Paid AI calls per brand: one text call. It counts in the spend cap and the `ai-read` limit of today.
- The evaluation set: 20 made-up cases, Thai and English, with cases whose answers hold text that gives the AI an order. Its run is approved within US$3 for ORV-362 to ORV-364 together (ORV-360 comment 11489); each run states its calls and cost first.
- Text in Thai and English together, from the string files. No middle dot and no long dash.
- An AI draft stays labelled as an AI draft.

## Rows per PR

- PR 321: rows 8

PR 321 is the server side: the job, the stored draft, the rules and the action, with no screen. The screen PR covers every row.

## Rows that render nothing

- Rows: 8

## Out of scope

AI ideas for the name, the run itself, chat, colours, and changing an answer that is already saved (ORV-367 row 11).

## Changelog

- v1.1 (2026-12-24): 20 cases, and the rows of the server PR.
- v1 (2026-12-24): first version, from slice B of ORV-360.
