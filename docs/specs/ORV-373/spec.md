---
issue: ORV-373
lane: M
version: 5
---

# ORV-373: pick, edit and change the drafts on their nodes

The screens of ORV-362 (tasks U1 and U2 of `docs/specs/ORV-362/tech.md`), and row 11 of ORV-367 (task B4 of its design, the Edit button; the engine half is in PR 321). A card of its own, because ORV-362 already holds a review that asked for changes.

## Acceptance criteria

Rows 1 to 7 and 9 are rows of `docs/specs/ORV-362/spec.md` with their numbers. Row 8 of that spec was the server's. Row 10 is row 11 of `docs/specs/ORV-367/spec.md`.

| #   | Given                                       | When                                                                    | User sees                                                                                                                                                                                                                                  | Data effect                                            |
| --- | ------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------ |
| 1   | Positioning is agreed                       | The person presses "ให้ AI ช่วยร่าง" / "Draft it for me" on personality | Three words, one feeling to avoid, and the five scales already set, all editable                                                                                                                                                           | One `brand-draft` call, one stored draft               |
| 2   | The scales are set, by AI or by hand        | The person looks at them                                                | Plain words by `axis-words-1`, not "ระดับ 3 จาก 5"                                                                                                                                                                                         | The stored values stay 0 to 100, as today              |
| 3   | A stored draft                              | The core idea step opens                                                | Three core ideas to pick or edit, each with the person's words it rests on, and "เขียนเอง" / "Write my own"                                                                                                                                | The pick is copied on the server from the stored draft |
| 4   | No name yet                                 | The name step opens                                                     | The field already holds a name by `name-start-1`, with "ใช้ชื่อนี้" ready to press                                                                                                                                                         | Nothing is stored until the press                      |
| 5   | A core idea from a draft was picked         | The board and guidebook show it                                         | "AI ร่าง คุณเป็นคนเลือก" / "Drafted by AI, chosen by you"                                                                                                                                                                                  | The entry records that it came from the draft          |
| 6   | The call fails, times out, or meets a limit | The person waits for a draft                                            | "ร่างให้ไม่ได้ในตอนนี้ เขียนเองได้เลย" / "We could not draft this now. You can write your own." The fields still work                                                                                                                      | No draft stored, no second model tried                 |
| 7   | The AI read of the form worked              | The board opens                                                         | "AI อ่านคำตอบของคุณแล้ว ดูสิ่งที่อ่านได้ในแต่ละการ์ด" / "AI read your answers. Open a card to see what it read."                                                                                                                           | None; read from the saved record                       |
| 9   | No draft is stored for the core idea        | The core idea step opens                                                | The row 1 button and "Write my own"; the step is never empty or blocked                                                                                                                                                                    | None until the press; then as row 1                    |
| 10  | A saved name, personality or core idea      | The person opens its node and presses "แก้ไข" / "Edit"                  | The same fields, filled with the saved answer. After the save the node shows the new answer; an earlier answer is kept in history. A colour or typeface worked out by rules follows the new answer; a picked logo stays and is not redrawn | A new entry for that step                              |

## Bounds

- **The pattern exists:** the drafted positioning options (ORV-292) are picked, edited or passed over for one's own words. The core idea takes the same shape and the same words where they fit; no second way to pick a draft.
- **Labels** follow `plain-label-1` of `docs/specs/ORV-360/spec.md`: "AI ร่าง" before a choice, "AI ร่าง คุณเป็นคนเลือก" after one (three labels since the first review, below). "Your words" never stands under words that AI drafted; the view's `by` says which line to show.
- **A pick always sends the draft key** (id, and the option for a core idea), so the right draft and option are recorded (ORV-362 comment 11502).
- The Edit button follows design section 9.1 of ORV-367. It fills the button row that is empty today once an answer is saved.
- A tab in pasted text becomes a space (ORV-362 comment 11502).
- Text in Thai and English together, from the string files. No middle dot and no long dash.
- **`axis-words-1`:** point 3 reads "อยู่ตรงกลาง" / "In the middle", because the question above it names both ends already. An end's word starts with a small letter inside a sentence. The name of a scale's point starts with the digit that shows on it, so a person who works by voice can say it.
- No token, recipe or shared component change.
- **From the first sign-off** (`ORV-373-signoff-1`, 2026-12-24): the line of row 7 is a quiet note in the page's header, beside the saved date, and takes no height of its own. Opened from the next step, a drafted personality puts focus on the scroll region and not on its save button, so no key press agrees to a draft nobody has read. On a card, who made it stands in the state line's place and adds no line. After Cancel the button that brings the draft back says "ดูที่ AI ร่างไว้" / "See the AI draft".

- **From the first review** (`ORV-373-review-1`, 2026-12-25):
  - **A draft that lands never takes the caret from a person who is typing,** nor the focus from a card they are on. It moves focus only when no editor of their own is open and the focus was on the pressed Draft button or nowhere. With an own editor open, the draft waits behind "ดูที่ AI ร่างไว้" / "See the AI draft".
  - **A key that is held never presses a second button.** On the whole board screen, panel and dialog, an Enter that repeats is ignored on buttons, once for every step: a pick, a save, a skip and the logo's paid draw. A text box still takes it as new lines. The second click of a double click that lands on another control than the first is ignored too.
  - **A draft that stops is kept by its step,** as a failed save is. Who closes the step and comes back reads the line of row 6, and an editor of the person's own shows it too.
  - **Three labels, not two.** "AI ร่าง" before a choice, "AI ร่าง คุณเป็นคนเลือก" / "Drafted by AI, chosen by you" for a draft taken as it was, "AI ร่าง คุณเป็นคนแก้ไข" / "Drafted by AI, edited by you" once a word or a scale of it was changed. The card, the step and the guidebook read `by`, never the words.

- **From the second review and sign-off** (`ORV-373-review-2`, `ORV-373-signoff-2`, 2026-12-25):
  - **The person's own form opens at its first question** with the focused field in view; the press that opens it ends what the step said before, the stop line too.
  - **A stored draft ends the stop of every step,** because Personality and Core idea share it.
  - **No "Next step" while an editor is open in a step,** so Save is not passed by.

## Rows per PR

- PR 324: rows 1-7, 9, 10

## Rows that render nothing

None: every row is seen on screen.

## Out of scope

The run after the form and its marks (ORV-368), chat (ORV-369), answering a question from the board (ORV-367 row 5), AI ideas for the name, and drafting again.

## Depends on

PR 320 (the panel, ORV-367) and PR 321 (the server side, ORV-362). This branch is stacked on both.

## Changelog

- v6 (2026-12-25): what the second review and sign-off settled (R13, R14, F11). No row changed.
- v5 (2026-12-25): the English line of row 7 is one word shorter, so it takes no height at 1024 px (first review R5). The double click and the stop line in an own editor are written down.
- v4 (2026-12-25): what the first review settled. A third label for a draft the person changed.
- v3 (2026-12-25): what the first sign-off settled. No row changed.
- v2 (2026-12-24): the English words of a middle point, from the report of the second build task.
- v1 (2026-12-24): first version, from ORV-362 and ORV-367.
