---
issue: ORV-374
spec: docs/specs/ORV-374/spec.md v6
extends: docs/specs/ORV-368/design.md, sections 5, 7 and 9
version: 1.0
date: 2026-12-25
author: designer
---

# ORV-374 design: when a press or an answer does not get through

For the decisions of spec v6 marked "drawn": D19, D21, D25, D28, D29, D33, D35. What is not said here stays as in `docs/specs/ORV-368/design.md`, the "base design". A key with no group is `business.run.*`; new and changed words stand in section 7. Nothing here settles the findings of ORV-373 and ORV-367 that wait for the owner.

## 1. In short

- **The main button is the act that did not get through:** a look at the server "ลองอีกครั้ง", a stop "หยุดก่อน", going on "ร่างต่อ".
- **In all that is drawn here, a press that pays names its price and a free one names none.** That tells the "ลองอีกครั้ง" that pays from the one that only looks.
- **The person's own answer stays in view** while AI works beside it, on its card too.
- No new component, token or colour: every part exists.

## 2. The server cannot be reached (D19), a stop that did not get through (D21)

One region for both. A lost look is said in every state of the run, also ended or never started; a lost stop only while the run is on (section 11). A look is the hook's `readRun`, a call its `runStep`.

| What did not get through                                               | Plane's eyebrow, alert's title | Main button, `lg`, full width | Line of the alert      |
| ---------------------------------------------------------------------- | ------------------------------ | ----------------------------- | ---------------------- |
| Three looks or calls in a row with no answer                           | `offline`                      | `retry`, `primary`            | `offlineLine`, changed |
| A look that is refused: signed out, not allowed, not found             | `refused`                      | `retry`, `primary`            | `refusedLine`          |
| "ร่างต่อ" with no answer; "ร่างต่อ" or a call of the run, refused (D1) | `offline`; `refused`           | `go`, `primary`, as today     | the same two lines     |
| "หยุดก่อน", refused or with no answer three times                      | `notStopped`                   | `stop`, `secondary`           | `notStoppedLine`       |

| Where                                                    | The server cannot be reached                                                                                                                                                                                                                                     | The stop did not get through                                                                                                                                                                             |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The list's column; over the board at 360 px              | In the place of today's next step, of "your turn", or of the run's own region: the plane with `count` and no sentence, the main button, "ไปที่{node}" where there is a next step, the `Alert` `danger`. An offer's card stays under it and draws no second alert | The plane of `on`, `count` and what is being made, with the new eyebrow; Stop with `StopIcon`; the `Alert` `danger` in the place of the note. With nothing being made the plane keeps its two lines free |
| A card that said it was being made, and its row          | `offline` in the note ink in the place of those words. No ring, no grey lines; a value it held stays. The row keeps today's glyph                                                                                                                                | As while the run is on: the step under way keeps its ring, no other gets one, no next step in list or card                                                                                               |
| The slot of that step, in the side panel or dialog       | `offline` in the danger ink in the place of those words, `offlineLine` under it, `retry` `secondary` `sm` at the end. Over a picked logo both lines stand under its check                                                                                        | Nothing new                                                                                                                                                                                              |
| The floating line, when another step is beside the board | `WarningIcon`, `offline`, `retry`. Left out while the slot says it                                                                                                                                                                                               | `WarningIcon`, `lineNotStopped`, Stop                                                                                                                                                                    |
| Another step in the dialog                               | Nothing. Closing it shows the region                                                                                                                                                                                                                             | Nothing                                                                                                                                                                                                  |

- **This `retry` only looks.** It loads until the answer comes. Then everything is as the answer says, and a run that is on goes on by itself; a page that was read again clears it too. With no answer it stops loading and nothing else changes.
- The stop being sent, all three times, reads `stopping` as today. Only then is the button Stop again, with the 600 ms guard.
- A lost stop has the say over a lost look: Stop asks the server too. Once the server took the stop, a lost look reads `offline` with `retry`, never `go`.
- **One moment earlier (D24),** while a step the person asked for is made and the run has ended or never began: the plane of `on`, and in Stop's place "ไปที่{the node being made}", `secondary`. No note, no next step in list or card.

## 3. An answer of the person's own that is out of date (D28, D29)

Personality and core idea, the two answers in the person's own words.

**The slot**

- Pill and two lines as today. Then **the buttons in a row of their own**, 12 px under the lines, 8 px apart, from the start edge, and they wrap. Beside the lines two buttons would leave the words 14 px at 360 px. Every other slot keeps its one button at the end.
- First `panel.keep`, "ใช้ตามเดิม"; on core idea then `panel.draftAgain` with its price. Both `secondary` `sm`. Personality has `keep` alone, and its card says `mark.look`.
- `keep` loads while it is saved. Then the slot says the settled line with its check, the row is gone, and focus goes to the step's scroll region. A refusal stands under the lines in the danger ink, and the button stays.
- No `keep` while the step's own editor is open: there, Save with the same words does it and closes the editor.
- On the board and in the list nothing is new until the press: the pill, then the settled line.

**While the new ideas are drafted**

- The pressed button stays and loads. The first line says `mark.making` without a spinner, since the button has one. The two lines and `keep` stay, and the first line is 24 px high in every state (`min-h-6`), so the body does not move.
- The card has its ring and `mark.making`, and **keeps the person's words** where the grey lines would be. A personality the person answered gets no ring: nothing is drafted for it.

**The new ideas,** shown only once the stored draft rests on what holds now

| Where        | What                                                                                                                                                                                                                                                                                                                                             |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Slot         | The paid button is gone, `keep` stands where it stood. `panel.newIdeas` takes the place of `panel.keeps`, because at 1280 by 800 the ideas start below the part of the body in view                                                                                                                                                              |
| Body         | The answer; **its "แก้ไข" right under it**; then the panel of three ideas that core idea has before an answer; 24 px between them. `coreIdea.newIdeas`, set as the slot's lines are (section 4), stands over the ideas in the place of `strategy.draftedOptions`. Each idea has one button, `positioning.pick`; no "แก้ไขข้อนี้", no "ใช้ไปก่อน" |
| Card and row | Pill "ต้องดูใหม่" and `mark.choose`, as D34 has it for the logo. The row as today                                                                                                                                                                                                                                                                |
| They land    | If the pressed button or nothing has the focus, it goes to the line over the ideas, and the body scrolls that line to its top (`revealSubject`). Who types or stands elsewhere keeps their place                                                                                                                                                 |
| Opened later | From card or list the step opens at its top, on the answer: no idea carries `data-next-action`                                                                                                                                                                                                                                                   |
| A pick       | Takes the place of the answer, with focus on its heading, as a pick does today. At 360 px all of it is the same, in the dialog                                                                                                                                                                                                                   |

The Thai of that button is "ใช้ข้อนี้", as on every other drafted idea. D28 writes "ใช้แบบนี้"; no second word for one thing.

## 4. One AI button for one act (D33)

| A step that failed                                                                                        | Slot                                                                                                             | Body                                                                                                           |
| --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| A new try can work                                                                                        | Pill, reason, and at the end `retryCost`: "ลองอีกครั้ง ราว US$0.02", for the logo US$0.22                        | No AI button, no estimate, no stop alert. The step's own ways stay, the first of them `primary`                |
| It cannot now: AI not set up, the month's budget, a limit before its time, or an earlier step to do first | Pill and reason, no button. For an earlier step `mark.before` is the reason: `failed` would say that a try works | The same                                                                                                       |
| Core idea with no personality                                                                             | As above                                                                                                         | The box of the core idea says `state.waiting` with the title of the personality, in the place of `state.empty` |

- **The price is on the button everywhere:** the slot, the alert in the list's column, the floating line (`priceOf`). Over a board 552 px wide the English line of a failed brand step takes two lines, 66 px, with `text-balance`; the others stay 50 px.
- A button pressed in the slot stays and loads until its step ends (D36), and the first line has no spinner beside it, as in section 3.
- The lines of the slot are set in `Phrases` with `text-pretty`: beside the wider button "ลองอีกครั้ง" broke in two at 360 px, and English left one word on a line. Where such words wrap, the spinner stands on their first line.
- **The next step names no act the step does not hold.** While no new try can work, plane and tile say `positioning.writeOwn` for Positioning and `mark.look` for the logo.
- Focus, opened from the next step: the first own way, else the button of the slot, else the scroll region.
- A step that is out of date, when no new try can work: no paid button in its slot either. `keep` stays.
- Board, list and 360 px as today. The card of a step that waits for an earlier one says `mark.before`.

## 5. Drawing again over a picked logo (D35)

| Where                       | While the four are drawn                                                                                                                 | The round gave nothing                                                                                             |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Slot, side panel and dialog | "เลือกแนวทางแล้ว" with its check stays. Under it `Spinner` `sm`, 4 px, `drawing` and `usual.logo`: both lines of words start on one edge | The check stays. Under it `notDrawn` in the danger ink, then the reason in the note ink                            |
| Foot of the body            | Estimate and button stay; the button loads and keeps its name                                                                            | The button is back, its estimate over it. Where no new try can work, both are gone until it can                    |
| Card and row                | As settled: the picked picture, no ring                                                                                                  | As settled                                                                                                         |
| With the step closed        | The region of D24                                                                                                                        | The alert of a failed step (`RunFailures`), under the region or the next step: `notDrawn`, the reason, `retryCost` |

- The reason stands until the next press that draws or the next pick.
- **A picked logo that is out of date** has its paid button in the slot. It stays and loads there, so the first line has no spinner. The card has its ring and keeps the picked picture; the grey tiles stand in card and body only where nothing is picked.

## 6. The form whose answer was lost (D25)

- **An `Alert` `warning` right over the send row,** in a `role="alert"` box that is always on the page: `intake.lostTitle`, `intake.lostLine`, and one `secondary` `sm` button, `intake.lostList`, a link to the list in a new tab. In the same tab the eight answers would be gone.
- **The send button** now says `intake.sendAgain` and is `secondary`. The cost line stays beside it: this press pays again.
- It takes the place of "ทำไม่สำเร็จ ลองอีกครั้ง" under the form, only for a send with no answer. What the server answers keeps its line and its place.
- Focus goes to the link, so a second Enter opens the list and sends nothing. The alert leaves at the next press of send.
- At 360 px the same order: alert, button, cost line.

## 7. Words

| Key                                 | Thai                                                                                | English                                                                                                              |
| ----------------------------------- | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `business.run.offlineLine`, changed | ที่ร่างไว้ยังอยู่ครบ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง                                | What is drafted stays. Check your internet, then try again.                                                          |
| `business.run.refusedLine`, changed | as today                                                                            | What is drafted stays. Load this page again, then try again.                                                         |
| `business.run.notStopped`           | ยังหยุดไม่ได้                                                                       | Could not stop                                                                                                       |
| `business.run.notStoppedLine`       | AI ยังร่างอยู่ แต่หน้านี้จะไม่เริ่มขั้นใหม่ ลองกดหยุดอีกครั้ง                       | AI is still drafting, but this page starts no new step. Press Stop again.                                            |
| `business.run.lineNotStopped`       | ยังหยุดไม่ได้ AI ยังร่างอยู่                                                        | Could not stop, AI is still drafting                                                                                 |
| `business.run.retryCost`            | ลองอีกครั้ง ราว {amount}                                                            | Try again, about {amount}                                                                                            |
| `business.panel.keep`               | ใช้ตามเดิม                                                                          | Keep it as it is                                                                                                     |
| `business.panel.newIdeas`           | AI ร่างแนวคิดใหม่ไว้ใต้คำตอบของคุณแล้ว                                              | New ideas from AI are under your answer                                                                              |
| `business.coreIdea.newIdeas`        | AI ร่างใหม่ตามขั้นก่อนหน้าที่เปลี่ยนไป ข้อที่เลือกจะแทนของเดิม                      | Drafted again by AI to fit the step that changed. The one you pick replaces yours.                                   |
| `business.intake.lostTitle`         | อาจบันทึกไปแล้ว                                                                     | This may already be saved                                                                                            |
| `business.intake.lostLine`          | การเชื่อมต่อหลุดไปก่อนได้คำตอบ ดูที่หน้าธุรกิจของคุณก่อน ถ้ายังไม่มีค่อยส่งอีกครั้ง | The connection dropped before an answer came. Look in your businesses first, and send again only if it is not there. |
| `business.intake.lostList`          | เปิดธุรกิจของคุณในแท็บใหม่                                                          | Open the list in a new tab                                                                                           |
| `business.intake.sendAgain`         | ส่งอีกครั้ง                                                                         | Send again                                                                                                           |

`refusedLine` reads "ที่ร่างไว้ยังอยู่ครบ โหลดหน้านี้ใหม่แล้วลองอีกครั้ง" already; only its English said "go on". The changed `offlineLine` is also right under the offer, whose button is not "ร่างต่อ" (D36).

## 8. Pictures

In `docs/specs/ORV-374/mock/`, one sheet for each decision, cut at full size from the real board, panel and form of this branch, with what is new drawn in with their own components, tokens and strings. Each has Thai and English, light and dark, 1280 and 360 px. **No AI wrote or drew anything:** typed sample data, and the logos are the stories' black fixtures.

| File                  | Shows                                                                                         |
| --------------------- | --------------------------------------------------------------------------------------------- |
| `d19-no-answer.png`   | The region after a run has ended, a card and its row, the slot, the floating line             |
| `d21-not-stopped.png` | The region with a step under way, the floating line                                           |
| `d25-form.png`        | The foot of the form                                                                          |
| `d28-new-ideas.png`   | The new ideas under the answer, their button                                                  |
| `d29-keep.png`        | Core idea and personality; core idea while the new ideas are drafted                          |
| `d33-one-button.png`  | A try that can work, one that cannot, the logo, the alert, the floating line at its narrowest |
| `d35-draw-again.png`  | The four being drawn, and a round that gave nothing                                           |

Not in the pictures: `keep` loading or refused, the region of D24, plane and tile when no new try can work, the alert of D35 with the step closed.

## 9. Visual QA

Every line in Thai and English, light and dark.

- [ ] A run that has ended, then a board that never had one: a draw is pressed and the connection cut for ten seconds. Region, card, row, slot and floating line as in section 2, one alert on the page. `retry` starts no step; the answer brings all of it back and the focus is not lost.
- [ ] Stop with no connection, once with a step under way and once with none: after the third try the button is Stop, never "ร่างต่อ", and it did not take a double press.
- [ ] `keep` on personality and on core idea, 1280 and 360 px: the mark goes, the focus stays in the step.
- [ ] Draft again over an own core idea: the body stands still from the press to the landing, the card keeps the words, the ideas come into view. With the caret in another box nothing moves.
- [ ] Each failed step with each reason, 1280 and 360 px: at most one AI button in the step, always with its price; none when no try can work; core idea with no personality is not empty.
- [ ] Draw again over a picked logo: the button loads for the whole round, the slot says so with the body at its top and at its foot, then each reason in turn.
- [ ] The form with the answer lost and Enter pressed twice: the list opens in a new tab, nothing is sent, the text is still there. 360 px too.

## 10. Settled by the main session (2026-12-25)

- **One round, one price.** The logo's body reads `runEstimate` too, rounded up like the slot, the alert and the offer (D39). Until now it rounded to the nearest cent (row 20 of ORV-339) and said US$0.21 beside US$0.22. The pictures still show the old amount.
- **A picked logo has no `keep` on this card.** D29 stores the same words again, and a picture has none: it is out of date because it was drawn from other values. ORV-372, which asks what to do when something a node rests on has changed, takes it up.
- **Two paid buttons outside these decisions still name no price,** "ให้ AI ช่วยร่าง" on personality and core idea and "ร่างตัวเลือกจากคำตอบของฉัน" on Positioning, on a board where AI has not drafted yet. A follow-up.

## 11. Every moment against every surface (build round 13)

Each surface says only what is so. The rows of `run-table.test.ts` are kept by hand beside this table and checked on the run fixtures; the test does not read this file, so a cell changed here is changed there too. A `-` cell says nothing of the run. "Region" is the list's column, with the next step where the run has no say; "line" the floating line beside an open step; "row" the list row; "alert" the alerts beside the list. Node names leave out a personality the person answered, also when it is out of date.

| Moment                                                                         | Region                                                                                                                         | Line                                                      | Row and card of the node                                                                                              | Slot                                                                                                                                  | Alert                                                                    |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Making by the run                                                              | what is being made, Stop                                                                                                       | count, Stop                                               | drafting, ring                                                                                                        | making                                                                                                                                | -                                                                        |
| Asked by the person, run ended or none                                         | what is being made, "open {node}"                                                                                              | -                                                         | drafting, ring; a picked logo as settled                                                                              | making; over a pick the drawing line                                                                                                  | -                                                                        |
| Asked by the person, run stopped                                               | "the other steps are stopped", what is being made, "draft the rest too", "open {node}"                                         | what is being made, "draft the rest too"                  | as above                                                                                                              | as above                                                                                                                              | -                                                                        |
| Asked by the person, run on with steps left                                    | what is being made, Stop: the run takes an agreed step once the person's own step lands, also after "go on" beside their retry | count, Stop                                               | drafting, ring                                                                                                        | making                                                                                                                                | -                                                                        |
| Stop being sent                                                                | stopping; with nothing under way no sentence                                                                                   | stopping, go on                                           | the step under way keeps its ring                                                                                     | making                                                                                                                                | -                                                                        |
| Stopped                                                                        | stopped, go on                                                                                                                 | stopped at n, go on                                       | today's words                                                                                                         | -                                                                                                                                     | failed steps                                                             |
| Stop lost, run on, a step under way                                            | could not stop, what is made, Stop                                                                                             | could not stop, AI still drafting                         | drafting, ring; no next step                                                                                          | making                                                                                                                                | could not stop                                                           |
| Stop lost, run on, nothing under way                                           | could not stop, no sentence, Stop                                                                                              | could not stop, no new step                               | today's words; no next step                                                                                           | -                                                                                                                                     | could not stop, this page started nothing more and the stop is not saved |
| Stop lost, run ended since                                                     | as ended; if the run is on again, the two rows above                                                                           | as ended                                                  | as ended                                                                                                              | -                                                                                                                                     | -                                                                        |
| Connection lost                                                                | could not connect, try again                                                                                                   | could not connect, try again; none while the slot says it | "could not connect" for what was being made; the out of date glyph where it was out of date; a picked logo as settled | could not connect, try again, for the step being made; no paid button for it, none in the body over a pick                            | could not connect                                                        |
| Go lost                                                                        | could not connect, go on; a newer view that reads on ends it, also one that came before the loss                               | could not connect, go on                                  | on a stopped run, today's words; as connection lost only while the view reads on with a next step, for that step      | on a stopped run no slot line; the same as connection lost in that other case                                                         | could not connect                                                        |
| Refused                                                                        | could not go on                                                                                                                | could not go on                                           | today's words, nothing drafting                                                                                       | no working line, also over a pick                                                                                                     | could not go on                                                          |
| Failed                                                                         | the next step or the run's region                                                                                              | could not draft, priced try again                         | not drafted                                                                                                           | reason, priced try again                                                                                                              | could not draft                                                          |
| Failed over an out of date answer or a draft                                   | the next step or the run's region                                                                                              | could not draft, priced try again                         | out of date or drafted                                                                                                | could not draft, in the danger ink, then the reason, and no "what you chose stays"; not on the own personality, which keeps that line | could not draft, priced try again                                        |
| A failure the person has answered since, out of date after another positioning | the next step or the run's region                                                                                              | -                                                         | out of date                                                                                                           | why it is out of date, and no word of the old try                                                                                     | -                                                                        |
| Over a picked logo, drawing                                                    | asked                                                                                                                          | -                                                         | as settled                                                                                                            | the check, the drawing line                                                                                                           | -                                                                        |
| Over a picked logo, round gave nothing                                         | the next step or the run's region, also with no run                                                                            | could not draw                                            | as settled                                                                                                            | could not draw, the reason                                                                                                            | could not draw, priced try again                                         |
| Picked after a round that gave nothing                                         | -                                                                                                                              | -                                                         | settled, or out of date                                                                                               | no word of the old round                                                                                                              | -                                                                        |
| Ended                                                                          | drafted, "open {node}", or the next step                                                                                       | -                                                         | drafted or settled                                                                                                    | -                                                                                                                                     | -                                                                        |
| Never had a run                                                                | the next step and the offer                                                                                                    | -                                                         | today's words                                                                                                         | -                                                                                                                                     | the offer's lost press                                                   |

- **Spoken.** The region's plane is `role="status"`. The alerts of failed steps and the offer's alert arrive in a `role="alert"` box that is always on the page, under the next step and under the run's region alike.
- **The open step's foot.** With no next step and steps out of date, it leads to the first other one out of date, "{next}: {node}", and to the guidebook only when there is none. A body scrolled to its end stays there when the foot comes back.
- **The camera.** A glide has ended when the board says so, not the clock; a hidden tab sets the frame with no glide.
- **A try the person has answered since** says no reason: a claim older than their newest answer on a node the step would draft, whatever the standing. A try after that answer still says it.
- **On a phone,** under 640 px, a slot that says a try gave nothing puts its button under the words, which keep the full width.
- **The camera is the person's** after a double click or a press of a dock button, also one that cuts a glide off.
- **New and changed words.**

| Key                               | Thai                                                                     | English                                                                         |
| --------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| `business.run.notStoppedIdleLine` | หน้านี้จะไม่เริ่มขั้นใหม่ แต่คำสั่งหยุดยังไม่ถูกบันทึก ลองกดหยุดอีกครั้ง | This page starts no new step, but your stop is not saved yet. Press Stop again. |
| `business.run.lineNotStoppedIdle` | ยังหยุดไม่ได้ แต่หน้านี้จะไม่เริ่มขั้นใหม่                               | Could not stop, but this page starts no new step                                |
| `business.run.goRest`             | ร่างขั้นที่เหลือด้วย                                                     | Draft the rest too                                                              |
| `business.run.restStopped`        | ขั้นอื่นยังหยุดอยู่                                                      | The other steps are stopped                                                     |
| `business.next.rail.notDrawn`     | ไม่สำเร็จ                                                                | Not drawn                                                                       |
