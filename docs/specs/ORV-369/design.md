---
issue: ORV-369
spec: docs/specs/ORV-369/spec.md v1
version: 1.0
date: 2026-12-24
author: designer
---

# ORV-369 design: the chat in the step panel, slice a

## 1. The decision in short

The chat is the second tab of the column the person already works in. Pressing it changes only what stands under the tabs: the step's name, the board and the column's width stay where they are. One conversation goes everywhere; the line above the field always says what the next question is about.

The look stays calm: the answer is plain text on the panel, the question is a grey bubble, and the only strong colour is the send button once there is something to send.

## 2. Where it stands

| #   | Where                                                           | What the person sees                                                                                                                                                                              |
| --- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1  | A step is open beside the board                                 | Tabs "ขั้นนี้" / "คุย" under the title and its gate line. The chat takes the body and the foot; no "next step" button in this tab                                                                 |
| P2  | No step is open, the list stands beside the board (page 56 rem) | Tabs "ทุกขั้นตอน" / "คุย" at the top of the 352 px column. "คุย" replaces the next step card and the list with one `Card`, 16 px padding, down to the board's foot                                |
| P3  | A step is open in the dialog (window under 1024 px)             | The same tabs under the dialog's title, size `md` (40 px high). No "back to the board" button in the chat tab: the X does it, and the answer needs the room                                       |
| P4  | No step is open and the list is not shown (page under 56 rem)   | No tabs, because there is no list to go back to. A `secondary`, `lg`, full width button "คุยเรื่องแบรนด์" under the next step region opens the same dialog, with that title and the chat, no tabs |

- `Tabs` from the library, `size="sm"` in P1 and P2. The row moves 8 px to the start (`-ms-2`), so its first word lines up with the title.
- No dot, count or badge on the tab.

**Which tab is shown**

| The person                                                    | Tab                                                                 |
| ------------------------------------------------------------- | ------------------------------------------------------------------- |
| Opens the page                                                | the first tab                                                       |
| Is in the chat and presses a card on the board                | stays in the chat; the line above the field names the new node      |
| Is in the chat and presses "ทุกขั้นตอน" or Escape in the step | stays in the chat, now about the whole brand                        |
| Presses a node button under an answer                         | that node's step tab. The conversation is there when they come back |
| Closes the dialog                                             | the page; a step opened from there next shows its step tab          |

## 3. The parts, top to bottom

| #   | Part          | Decision                                                                                                                                                                                                                                                               |
| --- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | Question      | Today's bubble. Its second line, in the bubble's small grey text, says what it was about: "เรื่องจุดยืน" or "ภาพรวมทั้งแบรนด์". Every question has it, and it never changes after the send                                                                             |
| C2  | Being written | The words as they come, and under them the spinner with "AI กำลังตอบ". Before the first word only that line. The send button is Stop                                                                                                                                   |
| C3  | Finished      | The spinner's place takes the word "AI" and Copy, so nothing jumps. Under them, "เรื่องที่พูดถึงในคำตอบ" and one `secondary`, `sm` button for each node, in the order named, wrapping. No node named: no row. The words claim no source, because code cannot prove one |
| C4  | Cut           | One small grey line between "AI" and the node buttons                                                                                                                                                                                                                  |
| C5  | Stopped       | The words that came stay, with "AI" and "หยุดแล้ว". No node buttons and no Copy                                                                                                                                                                                        |
| C6  | Failed        | Today's failure: mark, one line in danger ink, "ส่งอีกครั้ง". Words that had come are dropped, the question stays. Sending again keeps the question's own node, also when another one is open now                                                                      |
| C7  | Scope line    | Above the field, 14 px label type, primary ink. It also describes the field to a screen reader, and changes at once with the node. Text already typed stays                                                                                                            |
| C8  | Field         | One row at rest: the text and the round button side by side, 53 px in place of 89. It grows with the text, to five lines at most, and the button stays at the bottom end. As built, the conversation is 266 px high in Thai and 246 px in English at 1280 by 800       |
| C9  | Line under it | Always there, small, at the start edge (not centred), one or two lines                                                                                                                                                                                                 |
| C10 | Empty         | One line and three starters at the foot, just over the field. A starter fills the field and never sends. The three change with the scope                                                                                                                               |

**Focus.** Pressing the tab keeps focus on the tab. After a send, Stop and "ส่งอีกครั้ง" focus is in the field, as today. A card pressed while the chat is open puts focus in the field. A node button puts it on that step's scroll region. In the dialog nothing puts focus in the field by itself, or the phone's keyboard covers the answer. Tab order: tabs, conversation, field, button, handle, board.

## 4. Words

Keys the component reads (`chat.*`). The `ai` words are new keys; the words of the rule-based and mock chat stay.

| Key             | Thai                                                | English                                                                                   |
| --------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `scopeNode`     | ถามเรื่อง{title}                                    | Asking about {title}                                                                      |
| `scopeBrand`    | ถามภาพรวมทั้งแบรนด์                                 | Asking about the whole brand                                                              |
| `aboutNode`     | เรื่อง{title}                                       | About {title}                                                                             |
| `aboutBrand`    | ภาพรวมทั้งแบรนด์                                    | About the whole brand                                                                     |
| `inputAi`       | คำถามของคุณ                                         | Your question                                                                             |
| `placeholderAi` | พิมพ์คำถาม                                          | Type a question                                                                           |
| `emptyAi`       | ถามเรื่องบนกระดานได้เลย AI ตอบจากสิ่งที่บันทึกไว้   | Ask anything about your board. AI answers from what is saved.                             |
| `streamingAi`   | AI กำลังตอบ                                         | AI is answering                                                                           |
| `basisAi`       | AI                                                  | AI                                                                                        |
| `named`         | เรื่องที่พูดถึงในคำตอบ                              | Named in this answer                                                                      |
| `cut`           | คำตอบนี้ยาวเกินไป ตอนท้ายจึงถูกตัด ลองถามให้แคบลง   | This answer was too long, so its end was cut. Ask for something narrower.                 |
| `noticeAi`      | AI อาจผิดได้ ตรวจก่อนใช้ บทสนทนานี้อยู่แค่ในหน้านี้ | AI can be wrong, so check before you use it. This conversation is kept in this page only. |

A node button shows the node's title. Its name for a screen reader is the key that exists, `business.next.open`: "ไปที่จุดยืน" / "Open Positioning".

Keys of the board (`business.chat.*`):

| Key            | Thai                     | English                   |
| -------------- | ------------------------ | ------------------------- |
| `step`         | ขั้นนี้                  | This step                 |
| `tab`          | คุย                      | Chat                      |
| `brand`        | คุยเรื่องแบรนด์          | Chat about the brand      |
| `nodeExplain`  | อธิบายเรื่องนี้ให้หน่อย  | Explain this to me        |
| `nodeMissing`  | เรื่องนี้ยังขาดอะไร      | What is missing here?     |
| `nodeAffects`  | เรื่องนี้มีผลกับอะไรต่อ  | What does this affect?    |
| `brandSum`     | สรุปแบรนด์ตอนนี้ให้หน่อย | Sum up my brand so far    |
| `brandMissing` | แบรนด์นี้ยังขาดอะไร      | What is my brand missing? |
| `brandClash`   | มีอะไรขัดกันไหม          | Does anything clash?      |

"ทุกขั้นตอน" / "All steps" is `business.panel.allSteps`. No starter asks "what next": the next step card answers that by rule, and two answers could disagree.

**When it fails** (`business.chat.errors.*`), one line each:

| Cause                              | Thai                                                             | English                                                                             |
| ---------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Took over 60 s                     | คำตอบใช้เวลานานเกินไป ลองส่งอีกครั้ง                             | The answer took too long. Send it again.                                            |
| The model failed, the stream broke | AI ตอบไม่สำเร็จในครั้งนี้ ลองส่งอีกครั้ง                         | AI could not answer this time. Send it again.                                       |
| The browser could not reach us     | เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วส่งอีกครั้ง                  | Could not connect. Check your internet, then send it again.                         |
| Hour or day limit                  | คุณถามครบจำนวนที่กำหนดแล้ว ส่งอีกครั้งได้หลังเวลา {time} น.      | You have reached the limit for questions. Send it again after {time}.               |
| Spend cap                          | เวิร์กสเปซนี้ใช้งบ AI ของเดือนนี้ครบแล้ว ถามได้อีกครั้งเดือนหน้า | This workspace has used its AI budget for this month. You can ask again next month. |
| Limits cannot be checked           | ตอนนี้ยังถาม AI ไม่ได้ รอสักครู่แล้วส่งอีกครั้ง                  | AI cannot be asked right now. Wait a moment, then send it again.                    |
| No AI key                          | ที่นี่ยังไม่ได้ตั้งค่า AI จึงยังถามไม่ได้ แจ้งผู้ดูแลระบบ        | AI is not set up here, so you cannot ask yet. Tell the person who runs this site.   |
| Signed out                         | คุณออกจากระบบแล้ว เข้าสู่ระบบในแท็บใหม่ แล้วส่งอีกครั้ง          | You are signed out. Sign in in a new tab, then send it again.                       |
| Project gone, or no right to it    | เปิดโปรเจกต์นี้ไม่ได้แล้ว กลับไปที่ธุรกิจของคุณ                  | This project can no longer be opened. Go back to Your businesses.                   |
| Anything else                      | today's `chat.failed`                                            | today's `chat.failed`                                                               |

The limit names a clock time, not a wait: the line stays on screen and a wait would go out of date. "In a new tab" matters: leaving this page loses the conversation.

## 5. `CanvasChat`: what changes and what does not

**`variant="panel"`, all of it in the chat's block of `recipes.css`:**

- No card: no ground, radius, border, rim or shadow. No header row; its name stays for a screen reader. It fills its container.
- Side padding 0. The conversation keeps 12 px (`space.inline.lg`) free at the end for the scroll bar. At the start it is pulled out 4 px and padded 4 px (`chat.line-gap`), so its focus halo clears the text.
- The composer: 16 px over the scope line (`chat.padding-x`), 8 px over it when there is none (`chat.padding-y`), 0 at the sides and foot.
- The box is two columns, text and button, aligned to the bottom; the counter, from 1,800 letters, takes a row under them.
- The line under the field at the start edge.
- New parts for `ai` replies: the scope line (`chat.title-type`), the node row (label in `chat.body-sm-type`, `chat.muted-fg`; gap `chat.inline-gap`), the cut line (same type and ink). No new token.
- **Where the conversation stands** (changed 2026-12-24 by the first visual sign-off, F1; panel only, the sidebar keeps today's way). A send puts the new question at the top of the log, 8 px under its edge (`chat.padding-y`), and the answer runs down under it. After that the log does not move by itself: not while words come, not when the answer ends, not when the field grows or the panel is resized. The last exchange is at least as tall as the log less its 8 and 16 px of padding, so a short answer does the same and shows no scroll bar. The reader goes on by scrolling, or with "ไปที่ข้อความล่าสุด" after scrolling up, as today. Reason: a log of 230 to 274 px cannot both stay at its end and leave the words where the person is reading them.
- **Small distances** (F4): 16 px over the scope line (`chat.padding-x`), 12 px over the label of the node row (`chat.turn-gap`), the send button centred on the field's last line, and `text-wrap: balance` on the cut line, the failure line and the empty line, as the line under the field has.
- **The field grows to five lines** in the panel (F3), then scrolls inside. At eight, 40 to 83 px of the conversation were left.
- **The field fits itself again when its own width changes** (F2), so typed words are never cut by a narrower panel. That is the shared `Textarea`, with a play of its own.
- **The word on a node** of basis `ai` is "โดย AI" / "By AI" (F6), the form "By rules" has. The word on a reply stays "AI".

**Not to be re-laid:** the bubble, the answer's text, the row with "AI" and Copy, the failure block, "ไปที่ข้อความล่าสุด", the starters' buttons, and the send and Stop buttons. The variant `sidebar` and its stories stay pixel for pixel. The step panel's head, body and foot of ORV-367 stay; this adds one row between head and body.

**From the first review of PR 322 (2026-12-25):**

- **A long question never hides its own reply.** After a send the log stands with the question at its top, as above, unless the question is so tall that the status line and the first two lines of the reply would lie under the view. Then the log stands lower, with the end of the question over that room. It is set once at the send and stays still, for every length the field takes, in the panel's smallest size too. The failure line and "Send again" have the same room.
- **"Go to latest" comes back** after a press, when new words lie under the view again. The log still never follows by itself.
- **What a screen reader hears:** the status region says that AI is answering at every send, is emptied when the answer ends, and says the cut line when an answer was cut. It never holds the words of an earlier question.

## Send and Stop (ORV-385 design, section 6)

Taken over for Q1 and Q2 of ORV-369-qa-1, for the panel and the sidebar; `box` in the text below is ORV-385's and is not built here. So is the exception for a finger in its last line, which belongs to section 12 of that design. This replaces "the send and Stop buttons" under "Not to be re-laid" in section 5 as to behaviour; their look is unchanged.

One place, two buttons. Q1 and Q2 of ORV-369-qa-1 have one cause: the button changes under a press that has not ended. Three rules settle it, for `sidebar` as for `box`.

1. **Two elements.** Send is `type="submit"`, Stop is `type="button"`, each with a `key` of its own, so React never turns the one into the other while the browser is still busy with the press.
2. **The one that has just come takes no press for 500 ms,** the time of a double click. Each press held back starts the time again. It is held back in the capture phase of `click`, with `preventDefault`. It looks no different meanwhile.
3. **A press there takes no focus** (`mousedown` prevented), so the field keeps it and a phone keeps its keyboard. Enter in the field is no press on this place: it sends at once, also right after Stop, but its repeats (`event.repeat`) send nothing.

| The person                                                                                            | What happens                                      |
| ----------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| double clicks or double taps Send                                                                     | the question goes; the answer is not stopped      |
| presses Stop with words in the field, once or twice, by mouse, finger, Enter or Space, also held down | the answer stops, the words stay, nothing is sent |
| presses Stop just as the answer ends                                                                  | nothing is sent                                   |
| presses Send half a second later                                                                      | the words go                                      |

Each row was tried in the mock with real presses in Chromium. Synthetic clicks do not show the fault, so the plays use `userEvent` of `vitest/browser` (QA's note on Q1).

After a send the focus is in the field; after Stop too, but for a finger (section 12).

## 6. States to have as stories

Empty (node, brand); being written, before and after the first word; finished with 1 and 5 nodes and with none; stopped with and without words; cut; each failure line; send disabled, ready, Stop; field focused, 3 lines, 1,800 letters; a conversation whose questions are about two nodes and the brand. Reduced motion: the spinner stands still, as today.

## 7. One thing the spec words differently

Row 2 says "the tab" for the whole brand. On a phone (P4) it is a button, because no list is shown there and a tab with nothing beside it is not a tab. Rows 6, 8 and 10 hold unchanged.

## 8. Pictures

In `docs/specs/ORV-369/mock/`, 800 px high. A mock: scratch copies of the ORV-367 board, panel and `CanvasChat` with these changes, on the real components, tokens and fixtures. **No AI wrote the answers;** they are typed samples about the fixture cafe.

| Files                                                      | Show                                                     |
| ---------------------------------------------------------- | -------------------------------------------------------- |
| `chat-node-1280-` `th-light`, `en-dark`                    | about Positioning, finished                              |
| `chat-node-1280-` `th-dark`, `en-light`                    | the same, the second answer being written, field focused |
| `chat-brand-1280-` `th` or `en`, `light` or `dark`         | about the whole brand                                    |
| `chat-node-360-th-light`, `chat-node-360-en-dark`          | the dialog, finished and being written                   |
| `chat-brand-360-th-dark`, `chat-brand-360-en-light`        | the whole brand on a phone, finished and empty           |
| `chat-empty-1280-th-light`, `chat-empty-node-1280-en-dark` | starters for the brand and for a node                    |
| `chat-failed-1280-th-light`, `chat-failed-360-en-light`    | the spend cap                                            |
| `chat-stopped-1024-en-light`                               | the narrowest panel, a cut answer, a question of 3 lines |
| `list-1280-th-light`, `list-360-th-light`                  | the tabs on the list, and the phone's button             |

Not in the pictures: the counter, the stopped words, focus on a tab or a node button, a resized panel, the other failure lines.

## 9. Visual QA

- [ ] 1280, 1024, 1023 and 360, Thai and English, light and dark: one start edge for title, tabs, answer, scope line, field and the line under it.
- [ ] Changing tab moves nothing above the tabs and nothing on the board.
- [ ] When an answer ends, its text does not move and the "AI" word stands where the spinner stood.
- [ ] In a chat of 446 by 394 px and of 366 by 370 px, the first line of an answer is in view when it ends, for the first question and the next ones, and the log has not moved since the send.
- [ ] Three typed lines stay whole when the panel goes from 480 to 352 px and from 640 to 400 px.
- [ ] Names of five nodes wrap with no clipped word at 400 px and 360 px.
- [ ] At 360 with the phone's keyboard open, the field and its button are in view over the keyboard, and the conversation has not moved.
- [ ] Stop is easy to see on the field in dark: it has no ground of its own there (today's look, kept).
