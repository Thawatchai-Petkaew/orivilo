---
issue: ORV-368
spec: docs/specs/ORV-368/spec.md v1
tech: docs/specs/ORV-368/tech.md v1
version: 1.0
date: 2026-12-24
author: designer
---

# ORV-368 design: the run after the form

For tasks T5 and T6. "Panel design" is `docs/specs/ORV-367/design.md`. Pictures: section 12.

## 1. The decision in short

**While the run is on, the board does the talking.** The person's own answers stand on the left and light runs from them into the card being made. The violet plane, which says "next step" today, speaks for the run instead, in the same place. When the run ends the same plane hands over: "your turn".

- **A pill is open, a check is settled.** What AI or a rule drafted wears a pill until the person settles it. What is settled has a check and no pill. Card, list of steps and panel use the same marks.
- **One voice.** There is one violet plane, and no "next step" anywhere while the run is on.
- **Nothing new to build with.** Ring and light exist (`status: "running"`, the owner's AI gradient of ORV-57) and come to this board for the first time. No new token or library component, one shared line of CSS (D1).

## 2. The first minute

| #   | Moment                                   | The board                                                                                                                                               | The plane                                                        |
| --- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| 1   | Send is pressed                          | The form stays. The button turns, and "กำลังบันทึก และให้ AI อ่านคำตอบ" takes the place of the cost line                                                |                                                                  |
| 2   | The board opens                          | The four answers are there. Positioning has the ring from the first paint: a step the run is about to start looks started, so "next step" never flashes | "AI กำลังร่างแบรนด์ของคุณ", "เติมแล้ว 0 จาก 9 ขั้น"              |
| 3   | Positioning is there, after about 10 s   | Its words fade in. The view holds 2 s and glides to personality and core idea, which already have their rings. Name fills as the view arrives           | "เติมแล้ว 4 จาก 9 ขั้น"                                          |
| 4   | The brand draft is there                 | Personality, then core idea. 2 s, a glide, then colour and typography fill. The logo card holds four grey tiles in its ring                             | "เติมแล้ว 8 จาก 9 ขั้น"                                          |
| 5   | The four pictures land, about 35 s later | The large one, then the three small ones. The view stays: this is the brand                                                                             | "ร่างแบรนด์ครบแล้ว", "ต่อไปเป็นตาคุณ เริ่มที่จุดยืน", the button |

## 3. Motion

| #   | What             | Value                                                                                                                                                                                                                                                   |
| --- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M1  | Being made       | The ring turns and light runs along the arrows into the card. In the card, grey lines keep the room of the words: 3 for Positioning, 2 for personality and core idea, the picture tiles for the logo. A node the person has settled never gets the ring |
| M2  | A card fills     | It takes its final size at once. What it holds fades in, `motion.overlay.duration` (200 ms). No slide, no scale                                                                                                                                         |
| M3  | The order        | What AI made first, left to right, 200 ms apart. What rules worked out waits until the view has arrived, then the same                                                                                                                                  |
| M4  | The view         | 2 s after a fill it glides to the next frame of section 4: 600 ms, straight, at nearly the same zoom. The work never waits for it: the next step runs from the moment of the fill                                                                       |
| M5  | No glide to come | The whole board is in view, a step is open, or the person moved the board: all cards of the fill go left to right, 200 ms apart, nothing waits                                                                                                          |
| M6  | Reduced motion   | The ring stands still in full colour and no light runs. Everything fills at once. 2 s later the view changes in one cut                                                                                                                                 |

The number on the plane and the words in the list change with the data, with no motion.

## 4. What the board frames

| Pane                                                        | Positioning                        | Brand                               | Logo, and the end                             |
| ----------------------------------------------------------- | ---------------------------------- | ----------------------------------- | --------------------------------------------- |
| All 13 cards fit at 0.6 or more (from about 2006 by 811 px) | the whole board, for the whole run | the same                            | the same                                      |
| 640 px and wider                                            | the four answers and Positioning   | Positioning, personality, core idea | the six brand nodes, as in today's done state |
| Narrower                                                    | Positioning                        | personality                         | the logo mark                                 |

- `wholeCardView` finds each frame, as today. Measured zoom: 0.57 to 0.62 at 1280 by 800, 0.85 at 1600, 0.96 at 1920, 0.64 with the whole board at 2560 by 1318, the owner's window.
- **Once per step, not on every change of a card's size**, or each fill would nudge the board.
- The first pan, zoom or fit, or an opened step, makes the view the person's until the page is loaded again.
- Loaded in the middle of a run: the frame of the step under way, no glide. Loaded after the run, with nothing agreed yet: the last frame.
- A step added later frames what it fills and what feeds it.
- **The last frame stays.** Once the run has had the say on this page, no other view takes its place when it ends, also when a step was already settled (an old board, or a run that went on after a reload). Only an opened step, the person's own hand or a reload changes it.
- **Words that can be read.** In a pane under 640 px no frame goes under 60 %. When the frame does not fit at that, its one card stands alone, at about 90 %.

## 5. The run line

**Where it stands**

| When                                                                              | What                                                                                                                                                                                        |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The list stands beside the board, or above it on a phone                          | The region of the next step: plane, button, note. It takes the place of the next step, it never stands beside it                                                                            |
| A step is open beside the board, or the chat stands in for the list (ORV-369, P2) | One floating line at the board's top, centred, 16 px in: `Card`, 8 px padding, `shadow-overlay`, 50 px high. Spinner, words, button `sm`. An opened card is kept clear of it as of the dock |
| A step is open in the dialog, under 1024 px                                       | Nothing. The run goes on, and closing the step shows the region                                                                                                                             |

**What it says** (words in section 9)

| State                                                        | Plane                                                                                                                                         | Under it                                                                                                                                                     |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| On                                                           | `title`, `count`, what is being made                                                                                                          | Stop, `secondary` `lg` full width. Then `note`                                                                                                               |
| Stop pressed, a step still under way                         | `stopping`, `count`, `stoppingLine`. The ring goes on turning                                                                                 | the same button is now `go`, `primary`. Under it "ไปที่{next step}", `secondary`                                                                             |
| Stopped                                                      | `stopped`, `count`, `kept`                                                                                                                    | the same two buttons                                                                                                                                         |
| No answer from the server three times, or the server refuses | as Stopped, but `stopped` gives way to the alert's own title and `kept` is not said. All rings stop: nothing on the page claims to be working | the same two, then the `Alert` `danger`                                                                                                                      |
| Ended, nothing agreed yet                                    | `doneTitle`, or `partTitle` when a step has no draft; `doneLine`                                                                              | the next step's button and rule line, as today                                                                                                               |
| Ended, the person has settled a step                         | today's next step                                                                                                                             | as today                                                                                                                                                     |
| Every step is settled, some are out of date                  | `changedTitle`, `changedLine`                                                                                                                 | "ไปที่{node}", the first of them on the path. The guidebook is the quiet button of the header, and the foot of a step that is out of date is not the primary |
| A step failed                                                | On, or as ended                                                                                                                               | plus an `Alert`: `danger` for a failure, `warning` for a limit, the budget or no AI set up. "ลองอีกครั้ง" in it, but not when AI is not set up               |

- Stopped with nothing left to make reads as ended.
- Stop and go are one button in one place, so focus stays. While the run has the say the plane keeps the room of two lines for its sentence, so the button never moves; and for 600 ms after its meaning changed it takes no press, so a double press does no harm. If the run ends while it has focus, focus goes to the next step's button; from the floating line, to the step's scroll region.
- **"ลองอีกครั้ง" only where it can work.** At a limit it comes once the time has passed; with the month's budget used up there is none. The same holds in the slot of the step.
- The plane is the page's one live status. Cards and list do not speak.
- In the alerts Thai breaks between words only (`Phrases`), as everywhere else.
- The floating line says the same in one line: On, Stopping, Stopped, no answer, failed. A failure has `WarningIcon` where the spinner stands. It leaves out a failure that the open step's own slot shows. It goes when the run ends well.
- "AI has read your answers" (ORV-373 row 7) is a note of the page's header, beside the saved date. It takes no height of its own, so it stands while the run is on too.

## 6. A node on the board and in the list

The card's first line says how the node stands and what it waits for from the person. It replaces today's state line, and the line ORV-373 puts under a chosen draft.

| The node                                         | First line                                                                                 | Under it               | In the list             |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------ | ---------------------- | ----------------------- |
| is being made                                    | "กำลังร่างจากคำตอบของคุณ"                                                                  | the grey lines         | spinner, "กำลังร่าง"    |
| is a draft                                       | pill `neutral` with `DraftStepIcon`: who made it. Then what it waits for                   | the draft that goes on | pencil, "ร่างแล้ว"      |
| is out of date                                   | pill `warning` with `StaleIcon`: "ต้องดูใหม่". Then "เปิดเพื่อร่างใหม่"                    | its old value stays    | the same glyph and word |
| could not be made                                | pill `danger` with `WarningIcon`: "ร่างไม่สำเร็จ". Then "เปิดเพื่อลองอีกครั้ง" or the time | nothing                | warning, "ไม่สำเร็จ"    |
| is settled                                       | `CheckIcon` and today's line, or "AI ร่าง คุณเป็นคนเลือก" for a chosen draft; primary ink  | as today               | as today                |
| waits for an earlier node, was skipped, is empty | today's line, no glyph                                                                     | as today               | as today                |

- **Who made it:** "AI ร่าง", "ร่างด้วยกฎ", or "จากแบบฟอร์ม" for the name.
- **What a draft waits for**, first match: a gate before it, "รอคุณเห็นชอบ{gates}"; Positioning, core idea and logo, "รอให้คุณเลือก"; personality, "รอให้คุณตรวจ"; name, "รอให้คุณยืนยัน"; a step whose question is open, "รอคำตอบของคุณ"; else "รอขั้นก่อนหน้า".
- **The draft that goes on:** option 1, the three words, idea 1, the name, as text in the size the settled value has. Colour: one swatch, 40 px high in a `Panel`, its family, and "ยังไม่ได้เทียบกับสีคู่แข่ง" where so; the strip of five is for a settled colour. Logo: the carried picture large and the others in a column beside it (214 and 66 of 288 px, 8 between). A picked logo fills the card alone, as today.
- In the list, a draft's and a waiting node's glyph take the secondary ink, what is settled, under way or failed the primary, its word too. The spinner is as wide as the glyphs (24 px), so a title never moves.
- **Heights.** Name stands 230 px under Core idea, so Core idea may be 176 px high. Its first line has to stay on one line in both languages (measured: 168 px with three lines of English). On Core idea, Colour and Typography, where a card stands below, the "next step" tile takes the draft's place. On the others it stands under the draft.

## 7. The slot in the panel

Between the title block and the body, in the side panel and in the dialog.

- The step's state line moves here out of the body, in every state, with its `role="status"` and `data-node-state`. So "ยังไม่มีข้อมูล" never stands under "AI ร่าง". The personality editor drops its own "AI ร่าง" line for the same reason.
- It is the card's first line again, with the spinner before it while the step is made. English has room for the whole sentence here (`waitsFull`).

| State       | Second line                                                                       | Button at the end, `secondary` `sm`                                                            |
| ----------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Out of date | "ขั้นก่อนหน้าเปลี่ยนไป"; for the person's own answer also "ที่คุณเลือกไว้ยังอยู่" | "ร่างใหม่ ราว US$0.02" or "วาดใหม่ ราว US$0.22", the price on the button. None without `again` |
| Not made    | the reason                                                                        | "ลองอีกครั้ง", none when AI is not set up                                                      |

- **One button for one act.** While the slot offers "draw again", the logo step's own estimate and draw button are not drawn. While a step is being made, its own AI button shows its loading state.
- **In the body:** option 1, idea 1 and picture 1 carry "ใช้ไปก่อน" beside their name until the person picks. A rule-made step shows its drafted value where the settled one stands, with `assumed` in place of the reason. Its question stays open and no answer is chosen for the person.
- **The gate line** is no longer true: drafts do build on an open gate. New words in section 9.
- **Out of date and drafted by AI:** the second line says who wrote it, `draftChanged`, in place of "ขั้นก่อนหน้าเปลี่ยนไป".
- **The drafts come first.** While drafts wait, Positioning and core idea open on them: no box for a statement until there is one, and "สิ่งเดียวที่อยากให้คนจำ" only when it has an answer.
- **The logo being drawn:** the body holds the card's four grey tiles, and the slot says `drawing` with `usual.logo`.
- **Colour has no question.** Its set-for-now line is `assumedColor`, once, under the first box; where the personality is the person's own already it is `assumedColorOwn` (ORV-374 D17).

## 8. The form and an old board

- **Form.** The button's name says what it now does, "บันทึกและให้ AI ร่างแบรนด์". The cost line stands at its end, 16 px away, in the note style, on one line from a 36 rem form; under it on a phone. While saving, the line changes its words in place and keeps the height it had. No price (`runEstimate` not ok): today's button, no line and no run.
- **Old board.** Under the next step's rule line, over the list, one white `Card`: title, one text with the cost, a `secondary` button. The next step keeps the one primary. The picture part of the text only when the logo is in the offer. After the press the region is the run's.

## 9. Words

`business.run.*`

| Key                 | Thai                                                             | English                                                                                |
| ------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `title`             | AI กำลังร่างแบรนด์ของคุณ                                         | AI is drafting your brand                                                              |
| `count`             | เติมแล้ว {filled} จาก {total} ขั้น                               | {filled} of {total} steps filled                                                       |
| `drafting`          | กำลังร่าง{nodes}                                                 | Drafting {nodes}.                                                                      |
| `drawing`           | กำลังวาดโลโก้สี่แบบ                                              | Drawing four logos.                                                                    |
| `usual.positioning` | ปกติราวสิบวินาที                                                 | Usually about ten seconds.                                                             |
| `usual.logo`        | ปกติราวครึ่งนาที                                                 | Usually about half a minute.                                                           |
| `note`              | เปิดการ์ดที่ร่างแล้วมาแก้ได้เลย ถ้าปิดหน้านี้ AI จะรอจนคุณกลับมา | You can open a drafted card now. If you close this page, AI waits until you come back. |
| `stop`              | หยุดก่อน                                                         | Stop                                                                                   |
| `stopping`          | กำลังจะหยุด                                                      | Stopping                                                                               |
| `stoppingLine`      | ขั้นที่ทำอยู่จะทำจนเสร็จก่อน                                     | The step under way finishes first.                                                     |
| `stopped`           | หยุดไว้ก่อน                                                      | Stopped for now                                                                        |
| `kept`              | ที่ร่างไว้ยังอยู่ครบ ให้ AI ร่างต่อเมื่อไรก็ได้                  | What is drafted stays. AI can go on any time.                                          |
| `go`                | ร่างต่อ                                                          | Go on drafting                                                                         |
| `doneTitle`         | ร่างแบรนด์ครบแล้ว                                                | Your brand is drafted                                                                  |
| `partTitle`         | ร่างได้ {filled} จาก {total} ขั้น                                | {filled} of {total} steps drafted                                                      |
| `doneLine`          | ต่อไปเป็นตาคุณ เริ่มที่{node}                                    | Your turn: start with {node}.                                                          |
| `lineOn`            | AI กำลังร่าง เติมแล้ว {filled} จาก {total}                       | AI is drafting, {filled} of {total} filled                                             |
| `lineStopped`       | หยุดไว้ที่ {filled} จาก {total}                                  | Stopped at {filled} of {total}                                                         |
| `offline`           | เชื่อมต่อไม่ได้                                                  | Could not connect                                                                      |
| `offlineLine`       | ที่ร่างไว้ยังอยู่ครบ ตรวจอินเทอร์เน็ตแล้วกดร่างต่อ               | What is drafted stays. Check your internet, then go on.                                |
| `notDrafted`        | ยังร่างไม่ได้: {nodes}                                           | Could not draft {nodes}                                                                |
| `notDrawn`          | ยังวาดโลโก้ไม่ได้                                                | Could not draw the logos                                                               |
| `failed`            | ที่ร่างไว้ยังอยู่ครบ ลองอีกครั้งได้เลย                           | What is drafted stays. You can try again.                                              |
| `limit`             | ใช้ AI ครบจำนวนแล้ว ลองได้หลังเวลา {time} น.                     | AI limit reached. Try again after {time}.                                              |
| `budget`            | งบ AI ของเดือนนี้หมดแล้ว ที่ร่างไว้ยังอยู่ครบ                    | This month's AI budget is used up. What is drafted stays.                              |
| `notSetUp`          | ที่นี่ยังไม่ได้ตั้งค่า AI                                        | AI is not set up here.                                                                 |
| `changedTitle`      | ต้องดูใหม่ {count} ขั้น                                          | {count} steps are out of date; for one: 1 step is out of date                          |
| `changedLine`       | ขั้นก่อนหน้าเปลี่ยนไป เริ่มที่{node}                             | An earlier step changed. Start with {node}.                                            |
| `retry`             | ลองอีกครั้ง                                                      | Try again                                                                              |
| `offerTitle`        | ให้ AI ร่างขั้นที่ยังว่าง                                        | Let AI draft the empty steps                                                           |
| `offerPictures`     | รวมภาพโลโก้สี่แบบ                                                | Four logo pictures included.                                                           |
| `offerCost`         | ใช้งบ AI ของเดือนนี้ราว {amount} ที่คุณบันทึกไว้ไม่เปลี่ยน       | It uses about {amount} of this month's AI budget. What you saved stays.                |
| `offer`             | ให้ AI ร่าง                                                      | Let AI draft                                                                           |

`{nodes}` lists the titles of the step's nodes that the person has not settled, so a step added later needs no new words. The two times rest on one walk of staging (`walk.md` W15: 10 s and 34 s). The brand draft was never timed, so it has none; the first ten runs on staging give it one.

`business.mark.*`. The pill "AI ร่าง" and "AI ร่าง คุณเป็นคนเลือก" are `business.draft.by` and `chosen` of ORV-373, "รอคำตอบของคุณ" is `business.state.needsAnswer`.

| Key               | Thai                                                       | English                                                                        |
| ----------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `making`          | กำลังร่างจากคำตอบของคุณ                                    | Drafting from your answers                                                     |
| `rules`           | ร่างด้วยกฎ                                                 | Drafted by rules                                                               |
| `form`            | จากแบบฟอร์ม                                                | From your form                                                                 |
| `changed`         | ต้องดูใหม่                                                 | Out of date                                                                    |
| `notDrafted`      | ร่างไม่สำเร็จ                                              | Not drafted                                                                    |
| `notDrawn`        | วาดไม่สำเร็จ                                               | Not drawn                                                                      |
| `waits`           | รอคุณเห็นชอบ{gates}                                        | Waits for {gates}                                                              |
| `waitsFull`       | รอคุณเห็นชอบ{gates}                                        | Waits for you to agree to {gates}                                              |
| `choose`          | รอให้คุณเลือก                                              | Waits for your pick                                                            |
| `check`           | รอให้คุณตรวจ                                               | Waits for your check                                                           |
| `confirm`         | รอให้คุณยืนยัน                                             | Waits for your yes                                                             |
| `before`          | รอขั้นก่อนหน้า                                             | Waits for an earlier step                                                      |
| `draftAgain`      | เปิดเพื่อร่างใหม่                                          | Open to draft again                                                            |
| `drawAgain`       | เปิดเพื่อวาดใหม่                                           | Open to draw again                                                             |
| `look`            | เปิดเพื่อตรวจ                                              | Open to check                                                                  |
| `tryAgain`        | เปิดเพื่อลองอีกครั้ง                                       | Open to try again                                                              |
| `tryAfter`        | ลองได้หลังเวลา {time} น.                                   | Try again after {time}                                                         |
| `notCompared`     | ยังไม่ได้เทียบกับสีคู่แข่ง                                 | Not compared with competitors yet                                              |
| `carried`         | ใช้ไปก่อน                                                  | Used for now                                                                   |
| `assumed`         | ตั้งต้นไว้ให้ก่อน ตอบคำถามเพื่อยืนยัน                      | Set for now. Answer the question to settle it.                                 |
| `assumedColor`    | ตั้งต้นไว้ให้ก่อน ตรวจบุคลิกและระบุสีของคู่แข่งเพื่อยืนยัน | Set for now. Check the personality and give competitors' colours to settle it. |
| `assumedColorOwn` | ตั้งต้นไว้ให้ก่อน ระบุสีของคู่แข่งเพื่อยืนยัน              | Set for now. Give competitors' colours to settle it.                           |

The logo card being made says `business.run.drawing`. `look` is for a node out of date that has nothing to draft again.

Other keys:

| Key                                | Thai                                                                                 | English                                                                                                         |
| ---------------------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| `business.intake.submitRun`        | บันทึกและให้ AI ร่างแบรนด์                                                           | Save and let AI draft the brand                                                                                 |
| `business.intake.runCost`          | จากนั้น AI จะร่างแบรนด์ให้ทั้งชุด รวมภาพโลโก้สี่แบบ ใช้งบ AI ของเดือนนี้ราว {amount} | AI then drafts your whole brand, four logo pictures included. It uses about {amount} of this month's AI budget. |
| `business.intake.pending`, changed | กำลังบันทึก และให้ AI อ่านคำตอบ                                                      | Saving, and AI is reading your answers                                                                          |
| `business.panel.sourceChanged`     | ขั้นก่อนหน้าเปลี่ยนไป                                                                | An earlier step changed                                                                                         |
| `business.panel.draftChanged`      | AI ร่างไว้ แต่ขั้นก่อนหน้าเปลี่ยนไปแล้ว                                              | Drafted by AI, but an earlier step has changed.                                                                 |
| `business.panel.keeps`             | ที่คุณเลือกไว้ยังอยู่                                                                | What you chose stays                                                                                            |
| `business.panel.draftAgain`        | ร่างใหม่ ราว {amount}                                                                | Draft again, about {amount}                                                                                     |
| `business.panel.drawAgain`         | วาดใหม่ ราว {amount}                                                                 | Draw again, about {amount}                                                                                      |
| `business.next.rail.drafted`       | ร่างแล้ว                                                                             | Drafted                                                                                                         |
| `business.next.rail.drafting`      | กำลังร่าง                                                                            | Drafting                                                                                                        |
| `business.next.rail.drawing`       | กำลังวาด                                                                             | Drawing                                                                                                         |
| `business.next.rail.notDrafted`    | ไม่สำเร็จ                                                                            | Not drafted                                                                                                     |
| `business.next.checkPersonality`   | ตรวจบุคลิกที่ร่างไว้                                                                 | Check the drafted personality                                                                                   |
| `business.next.confirmName`        | ใช้ชื่อจากแบบฟอร์ม หรือตั้งใหม่                                                      | Keep the name from your form, or give another                                                                   |
| `business.state.gate`, changed     | จุดตัดสินใจ: ขั้นหลังจากนี้ยังไม่นับว่าเสร็จจนกว่าคุณจะเห็นชอบ                       | A gate: nothing after this counts as done until you agree to it.                                                |

The last two actions name the next step when a draft is there; a core idea with a draft uses `business.next.pickOption`. Amounts come from `runEstimate` through `formatUsd`.

## 10. Files

`examples/` is `packages/design-system/src/examples/`. The stories and tests beside each file go with it.

| Task | File                                                                                                                 | What changes                                                                                                  |
| ---- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| T5   | `examples/run-line.tsx` (new)                                                                                        | the region, the block under it, the floating line                                                             |
| T5   | `examples/node-mark.tsx` (new)                                                                                       | the first line and the draft a card holds; read by the card, the list and the slot                            |
| T5   | `examples/business-board.tsx`, `business-graph.ts`, `board-follows.tsx`                                              | card, list, frames, order of a fill, hand over; `running` on the nodes being made; room for the floating line |
| T5   | `examples/step-panel.tsx`, `foundation-view.tsx`, `business-node-view.tsx`                                           | the slot, the state line out of the body, "used for now"                                                      |
| T5   | `examples/core-idea-view.tsx`, `logo-mark-view.tsx`, `identity-frame-view.tsx`                                       | "used for now"; the draw part gives way to the slot; the second "AI ร่าง" goes                                |
| T5   | `examples/architecture-view.tsx`, `logo-type-view.tsx`, `color-view.tsx`, `typography-view.tsx`                      | the drafted value and `assumed`                                                                               |
| T5   | `examples/next-step.ts`, `business-text.ts`; `src/i18n/messages/th.ts`, `en.ts`; `src/i18n/business-strings.test.ts` | the two actions, the words                                                                                    |
| T5   | `src/recipes/recipes.css`                                                                                            | D1 only                                                                                                       |
| T5   | `apps/web/app/business/[projectId]/useBrandRun.ts` (new), `ProjectBoard.tsx`                                         | stop, go, try again, "no answer"                                                                              |
| T6   | `examples/business-intake.tsx`, `apps/web/app/business/new/IntakeForm.tsx`; `business-board.tsx`; `th.ts`, `en.ts`   | the send row, the offer                                                                                       |

`name-view.tsx` of T5's list needs no change for this design.

## 11. Decisions for the main session

- **D1. One rule in the shared node recipe.** Beside a running node's title the word "กำลังทำงาน" pushes the title into a fade: at 1280 "บุคลิกของแบรนด์" reads "บุคลิกของแ". Recommended, and in the pictures: `.ds-board[data-variant="present"] .ds-node[data-status="running"] .ds-node__title { flex-basis: max-content }`. The word then leaves first and the spinner stays. The card's own first line says what is going on. The tech notes list no recipe change; the stories that show a running node on a present board are checked with it. Proof: no `data-cut` on any title during the run at 1280 in both languages.
- **D2. The other colour is not in the view.** Row 11 lets the others wait in the panel, but the view gives only the carried family. Recommended: show the one, and leave the choice to ORV-363, which brings three.
- **D3. Not this card:** the dock's "100%" breaks into two lines at 1024 px with a step open (`beside-1024-en-dark.png`). Recommended: one fix in `CanvasControls` with the follow-ups of ORV-367.

## 12. Pictures

In `docs/specs/ORV-368/mock/`. A mock: scratch copies of the board, the panel and the form with these changes, on the real components, tokens and strings. Every state comes out of the engine's own `toBusinessView`, as T1 stood on 2026-12-24. **No AI wrote or drew anything:** the drafts are typed samples about the fixture cafe and the logos are drawn by hand in SVG.

| Files                                                                            | Show                                                           |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `start-1280-`, `half-1280-`, `end-1280-` `th-light`, `th-dark`                   | the start, half way, the end                                   |
| `half-1280-en-light`, `end-1280-en-light`, `logo-1280-th-light`                  | English; the logo being drawn                                  |
| `half-360-th-light`, `half-360-en-dark`, `end-360-th-light`                      | on a phone                                                     |
| `half-2560-th-dark`, `end-2560-th-dark`                                          | the owner's window: the whole board, no glide                  |
| `film-1280-th-light.png`, `run-1280-th-light.mp4`, `run-2560-th-dark.mp4`        | the motion of section 3, waits for AI cut to 3 to 6 s          |
| `half-still-1280-th-light`                                                       | reduced motion                                                 |
| `beside-1280-th-light`, `beside-1024-en-dark`, `step-360-th-light`               | a step open while the run goes on, with slot and floating line |
| `stopped-1280-en-dark`, `offline-1280-th-light`, `failed-1280-th-light`          | the other states of the region                                 |
| `failed-step-1280-en-dark`, `changed-1280-th-light`, `changed-step-1280-en-dark` | a limit in the slot; out of date on the board and in the slot  |
| `offer-1280-th-light`, `offer-360-en-dark`                                       | an old board                                                   |
| `form-1280-th-light`, `form-360-en-light`, `form-sending-1280-th-dark`           | the send row                                                   |

Not in the pictures: the drafted bodies of the rule-made steps, `assumed`, the longer English of the slot, `partTitle`, and focus moving at the end. The bodies of personality and core idea are the ones from before ORV-373.

## 13. What the sign-off of 2026-12-25 changed

`ORV-374-signoff-1` judged the built board. Its tested fixes are now part of sections 4 to 9 above; the pictures, as built beside the fix, are in the record of that task: `f1-` to `f5-` and `s1-` to `s7-`. Left for the full screen canvas (ORV-379, ORV-380): the light on the lines starts again when the page is read in the middle of a step, and no first view under 80 %, which gives words of 11 px.

## 14. Visual QA

- [ ] The run at 1280, 1024, 1023, 360 and 2560, Thai and English, light and dark: start, half, logo, end.
- [ ] A refresh every 3 s restarts neither ring nor light, and never moves the view.
- [ ] No title cut and no card over another's label in any state of section 6; Core idea's first line on one line.
- [ ] One violet plane and one inverse tile on the page in every state; no "next step" while the run is on.
- [ ] Stop, stop again, go: one button, focus kept. The run ends with focus on Stop.
- [ ] The person pans in the middle of the run: the view stays theirs to the end.
- [ ] Reduced motion: nothing turns but the small spinners, nothing fades or glides.
- [ ] A step opened while its own draft arrives: typed text stays, the slot changes, the body does not jump.
- [ ] A form with only a name and an idea: Positioning asks, the rest fills, the plane says 8 of 9.
- [ ] An old board with a settled step, the offer pressed: the four pictures are whole in view when they land, at 360, 1024, 1280, 1440 and 2560.
- [ ] Every step settled and one out of date: no "ครบทุกขั้นแล้ว" anywhere, on a phone too.
- [ ] Stop pressed twice within half a second: the run stays stopped, and the button did not move.
