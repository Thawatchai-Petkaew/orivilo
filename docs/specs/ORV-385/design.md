---
issue: ORV-385
spec: docs/specs/ORV-385/spec.md v1
version: 1.0
date: 2026-12-25
author: designer
---

# ORV-385 design: the chat's box on the canvas

Lane L, on top of PR 322 (ORV-369) and of the screen of ORV-379. "Frame design" is `docs/specs/ORV-379/design.md`, "chat design" is `docs/specs/ORV-369/design.md`. The drawings are a mock: `CanvasChat` of this branch with the changes named here, in the frame's own mock, on our tokens, parts and words, filled with the answers of the recorded run (section 17). Everything this file says about a press, a place or a height was tried or measured there; what was not is in section 19.

## 1. The decision in short

**The box is the field.** One card at the foot of the canvas: what the question is about, the words, Send, and under them the line that says what the AI is. The conversation opens upward out of it as a card of its own and folds back into it. The look is the approved prototype's, on our parts.

- **Nothing that is read moves.** Not while words come, not when an answer ends, not while the next question is typed, not when the line at the top comes or goes.
- **The board keeps its place** when a question is sent. A node that an answer names comes to stand over the conversation, whole.
- **The button at the foot of a long answer has one rule:** it is there while words lie under the view, and only then.
- **Send and Stop are two buttons in one place.** The one that has just come takes no press for half a second.
- `CanvasChat` gets one new form, `box`. The form `panel` has no screen left and goes (D1).

Where the prototype gives way, and why:

| In the prototype                                                               | Here                                                                                                                      | Because                                                                                           |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| At 1280 x 800 with a node open the box has 299 px and runs under the small map | 596 px, clear of it, and the map rides on the conversation when it opens                                                  | Frame design section 2                                                                            |
| The conversation covers the node it speaks of                                  | It leaves 212 px under the top row, enough for a node's card                                                              | Row 4                                                                                             |
| It grows with its words and follows its end                                    | It opens at one height and stands still, the question at its top                                                          | Words stay where they are read (chat design section 5)                                            |
| "ถามหรือสั่งแก้", ask or give an order                                         | "ถาม AI"                                                                                                                  | This card only answers. A change from the chat is ORV-369, rows 11 to 13                          |
| The chip opens and folds the conversation, and nothing says that one is inside | The chip says what the question is about and can be taken off. A button "เปิดแชต 2" stands in the box while one is folded | Rows 2 and 6                                                                                      |
| Three example questions over the box in every conversation                     | Only until the first question                                                                                             | They would take 40 px from every answer and repeat themselves (D4)                                |
| One line to type in                                                            | Up to five                                                                                                                | Row 8: a question can be pasted from a sheet                                                      |
| The line about the AI in 11 px on the bare board                               | In the box, 13 px, with the model's name                                                                                  | Frame design section 11, and "Honest" in the spec                                                 |
| "ใช้ข้อมูลจาก" over the names, "AI เรื่อง ..." over each answer                | "เรื่องที่พูดถึงในคำตอบ", and "เรื่อง..." in the question's bubble                                                        | Chat design C1 and C3: code cannot prove a source                                                 |
| Stop puts the question back into the field                                     | The question and the words that came stay, with "หยุดแล้ว"                                                                | Chat design C5                                                                                    |
| Send 44 px, chip 40, words of 11 to 14.5 px                                    | 40, 32, and 13 or 14 px                                                                                                   | Our controls, and no word under 13 px in the frame. A finger gets 44 px all the same (section 12) |

| Row of the spec | 1       | 2   | 3       | 4   | 5   | 6   | 7   | 8          | 9   | 10     | 11      | 12      |
| --------------- | ------- | --- | ------- | --- | --- | --- | --- | ---------- | --- | ------ | ------- | ------- |
| Sections here   | 2, 3, 7 | 4   | 2, 6, 8 | 10  | 8   | 11  | 8   | 5, 21 (S1) | 9   | 12, 13 | 3, 7, 8 | 21 (S4) |

## 2. Where it stands

The box takes the place P10 of frame design section 2, with its widths and its three layouts: beside the map, under it, or raised over the zoom bar. This card adds two parts to that sum, in the same file (`examples/board-places.ts`):

| #   | Part             | Place                                     | Size                                                                                    |
| --- | ---------------- | ----------------------------------------- | --------------------------------------------------------------------------------------- |
| P10 | The box          | as it is                                  | 400 to 640 wide, 336 on a phone. 86 high at rest, up to 213 while one types. Measured   |
| P12 | The conversation | 8 over the box, same start and same width | the height below                                                                        |
| P13 | The starters     | 8 over the box, from its start edge       | as wide as their words, at most the box; they end 12 before the map or the name over it |

**How high the conversation is.** The first line gives the height, the others lower it.

1. 400 px. Under 1024 px, where an open node covers the board anyway, 480, the prototype's own most.
2. From 1024 px it leaves 212 px under the top row: 200 for a node's card and 12 between. This rule never takes it under 240.
3. It never meets the line at the top: it ends 12 under it, and so does what rides on it.
4. With less than 120 px it is not drawn; the box then shows it as folded (section 11).
5. The same sum says how many lines the field may grow to: five, and fewer only on a small phone with its keyboard. An open conversation keeps its 120 px, two lines at least; with none open the box stays 12 under what stands at the top.

The height is worked out from the box with one line typed, and rule 2 from the top row, never from the line under it. So neither a line that comes or goes nor the next question moves the words being read: while the conversation is open, a field that grows takes its room from the conversation's foot, and its top stays.

The box's layout and the size of the conversation, the panel at its first width:

| Window      | Nothing open      | List              | Node              | Both              | Room for a card, a node open         |
| ----------- | ----------------- | ----------------- | ----------------- | ----------------- | ------------------------------------ |
| 360 x 780   | raised, 336 x 480 |                   |                   |                   | the node covers the board            |
| 768 x 1024  | beside, 460 x 480 |                   |                   |                   | the node covers the board            |
| 1024 x 768  | beside, 640 x 382 | beside, 564 x 382 | raised, 568 x 324 |                   | 568 x 200                            |
| 1180 x 800  | beside, 640 x 400 | beside, 600 x 400 | under, 496 x 400  |                   | 512 x 214                            |
| 1280 x 720  | beside, 640 x 334 | beside, 640 x 334 | under, 596 x 334  | under, 480 x 334  | 612 x 200, with the list 268 x 200   |
| 1280 x 800  | beside, 640 x 400 | beside, 640 x 400 | under, 596 x 400  | under, 480 x 400  | 612 x 214, with the list 268 x 214   |
| 1440 x 900  | beside, 640 x 400 | beside, 640 x 400 | beside, 544 x 400 | beside, 428 x 400 | 984 x 314, with the list 640 x 314   |
| 1920 x 1080 | beside, 640 x 400 | beside, 640 x 400 | beside, 640 x 400 | beside, 640 x 400 | 1464 x 494, with the list 1120 x 494 |

400 px was chosen by measuring the 22 recorded answers: in a box of 480 px or more, 20 of them stand there with every word in view, most with their names too; the other two are the summaries of 800 and 930 letters. On a phone it is 19 of 22 in 480 px.

**Where the box stands along the foot.** A box at its full width stands where it would beside the small map, also in a window too low for one (at 1280 x 665 it starts at 386, not 446). The end of a run then has room to pass it, and the box does not jump when the window crosses 720 px (ORV-394 design 1.8).

**What stands over the box rides on the conversation.** In the layout "under" the map and "React Flow" stand on the box. When the conversation opens they go up with it and come down when it folds, at the same end edge, so nothing ever lies over their place. If that would leave the conversation less than 240 px, the map gives way first, as in frame design section 3.

**The free part** ends 12 over the conversation. Where the map or the name rides on it, it is the larger of two: over the map, or beside it down to the conversation. Only moves that bring one card into view read it (V1, V2, V4, V5 of frame design section 5). A whole view, the first one, a part of the board or the whole board, reads the free part as if the conversation were folded, or it would shrink to a strip.

**What this changes in the frame design:** its section 2 gets P12, P13 and the two free parts. Section 3 gets the turned phone of section 12 here. Section 5 gets V9: a question is sent, the conversation opens or folds, the field grows: nothing moves. Section 6 gets D5. Section 12 gets the name of region 7 and what Escape does there. Nothing else.

**Proof.** The sums ran for every width from 360 to 1920 px at nine heights, with and without list, node and map, five heights of line, two of the box, the field empty, at two lines and at five: 4,592,160 frames, no two parts meet, none leaves the window. The drawn mock was then measured in 242 screens (13 windows from 360 to 1920 px, 12 states, 2 languages): the same, the box 86 px high in every one and 213 with five lines typed, no word of it cut.

## 3. The box

A solid card, `surface.card` with `rim.float` and `elevation.overlay`, as every side card of the frame. No second field is drawn inside it.

| Part                  | Where                                 | Size                                                                                  | Drawn with                                                     |
| --------------------- | ------------------------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Card                  | the whole place                       | round 28: half of Send and the 8 px round it. 8 inside, 12 at the foot, edge included | `chat.bg`, `chat.shadow`, `chat.composer-pad`, `chat.foot-pad` |
| Chip                  | start                                 | 32 high, at most 192 and half the box; the name is cut, whole in `title`              | the markup of `Tag` md, as the gone mention has it             |
| Field                 | between                               | a row of 40, 14 px words                                                              | `Textarea` sm, `chat.body-sm-type`                             |
| Opens a folded chat   | before Send, only while one is folded | 32 high                                                                               | `Button` secondary sm                                          |
| Send or Stop          | end                                   | 40 round                                                                              | `Button` intent or secondary, md                               |
| The line about the AI | 4 under the row, always there         | 13 px, one row at every width in both languages                                       | `type.body.xs`, `chat.muted-fg`                                |

- **One start edge.** The chip's picture, the line, typed words on their own row, and in the conversation the title, the answer and the names all stand 16 px from the card's side.
- **The line** reads "AI (Claude Sonnet 5.5) อาจผิดได้ ตรวจก่อนใช้". The name comes from the server with the board (S2). When none comes, the words in brackets are left out.
- **Send keeps the intent colour with nothing typed,** as approved. It is not a dead button: a press takes the person to the field. Over 2,000 letters it is disabled, and the counter says why (D3).
- **It is the one button in that colour on the canvas.** Today the four buttons of the panel that let AI draft or draw are lime too (`business-node-view`, `core-idea-view`, `identity-frame-view`, `logo-mark-view`). They become `primary`, ink, as in the prototype; so does each one a later card brings.
- **A press beside the words and buttons of the row** goes to the field, because the card is the field.
- A new page has an empty box and no conversation. The typed words, the chip and the conversation live as long as the page.

## 4. The chip: what the next question is about

| The person                                                           | The chip                                                              |
| -------------------------------------------------------------------- | --------------------------------------------------------------------- |
| has no node open                                                     | the sparkle and "ทั้งแบรนด์". No button on it                         |
| opens a node, from anywhere                                          | that node's picture and name, with an X. Words already typed stay     |
| presses the X                                                        | "ทั้งแบรนด์", and the X turns into an arrow back. The node stays open |
| presses the arrow, or opens this node or another one                 | the node's name again                                                 |
| closes the node                                                      | "ทั้งแบรนด์"                                                          |
| opens a node the chat cannot be asked about (not in `CHAT_NODE_IDS`) | "ทั้งแบรนด์", no button                                               |

- Taken off, it stays off for every question until a node is opened. The chip always says the truth about the next question, so nobody has to remember.
- X and arrow follow the rule of section 6: the one that has just come takes no press for half a second. The focus goes to the field.
- The picture is the one ORV-380 gives the kind of node (`NodeGlyph`), so a node has one sign on the board, on the chip and under an answer.
- What a sent question was about is fixed at the send and stands in its bubble, "เรื่องจุดยืน" or "ภาพรวมทั้งแบรนด์", as chat design C1 has it.

## 5. The field

- **At rest one row:** chip, words, Send. "ถาม AI" stands in the empty field; the chip says about what.
- **When one line beside the chip does not hold the words,** or they hold a line break, the words take the whole width on a row of their own. Chip and Send stay where they were. This is decided from the width of the words themselves, so the box never goes back and forth at the edge.
- It grows to five lines, 213 px of box (230 with a finger, section 12), then scrolls inside. From 1,800 letters the counter stands in the lower row, before Send.
- Folded or never opened, a growing box pushes up what stands on it, as the frame's measured height does today. With the conversation open nothing over it moves (section 2).
- A tab from a sheet stays a tab in the bubble, four letters wide, so the columns can be read; the model gets a space (S1).
- Enter sends, Shift and Enter makes a line, an input method that is composing keeps its Enter, as today. A key held down sends once. While an answer is written Enter does nothing, and the words stay for the next question.

## 6. Send and Stop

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

## 7. Nothing asked yet: the starters

As soon as the field has the focus, three questions stand over the box, each on a ground of its own: about the open node, or about the brand. They go when a letter is typed, on Escape, and when the focus leaves the chat, and come back with an empty field. A press fills the field, caret at the end, and sends nothing.

- They replace the empty form of the chat design. Its line "ถามเรื่องบนกระดานได้เลย ..." is not shown here.
- They never push the map up: they end before it and wrap. Where there is no room for them over the box, under the line at the top, they are not seen.
- Build trap: a press on a starter must not take the focus from the field (`mousedown` prevented, as the picker of mentions does), or the blur takes the button away before the click. Safari gives a pressed button no focus at all.
- After the first question they do not come back in this page (D4).

## 8. The conversation

A card like the box, 24 round. Its head is 40 px: "แชตกับ AI", then in the quiet ink "อยู่แค่ในหน้านี้", and at the end the button that folds it. Under it the log of the chat design: bubble, answer, "AI" and Copy, the names, in 14 px where the panel had 16. The head does not scroll.

**Where the log stands** (chat design section 5, kept): a send puts the question 8 px under the top, the answer runs down under it, and nothing moves after that. What changes:

| Point                                    | Settled                                                                                                                                                                                                                                                                                                                                                             |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **V1**, row 7, and **F13**               | "ไปที่ข้อความล่าสุด" shows while words of the newest answer lie more than 2 px under the view, and only then. Words are its text, its cut line or its failure line. The row with "AI" and Copy and the names do not count. No memory of how the reader came there is kept, so `follow`, `unseen` and `wentToEnd` go from this form. A press goes to the end at once |
| **Only the names lie below**             | No button, because names are no words. The foot of the view fades over 24 px into the card's ground and says that more follows                                                                                                                                                                                                                                      |
| Its place                                | On a strip of the card's own ground, 24 px of fade over it, so it lies on no half word and says that more follows. In a conversation under 240 px it is its picture alone, in the 32 px that an answer leaves free at its end                                                                                                                                       |
| **V2**, a question taller than the view  | The log stands lower by whole lines: the first line in view is whole, with 2 px over it. Under it stay two whole lines of the reply and the strip of the button, 115 px; in a low conversation two lines and the reply's own row                                                                                                                                    |
| **V3**, Thai that breaks inside a phrase | The lines that are ours (failure, cut, the line about the AI) keep each phrase between two spaces whole, as an inline block of at most the line's width. `text-wrap: balance` stays. Tried with the nine failure lines at 336 to 480 px: each wrapped line breaks at a space                                                                                        |
| **F17**, a chat drawn at a scale         | Places are read in the chat's own px: `offsetTop`, `offsetHeight`, `clientHeight`, `scrollTop`, with the viewport as `position: relative`; never `getBoundingClientRect` (tried at 0.75 and 0.5: the same places as at 1). The box never lies in the layer that zooms, but two screens draw the whole board scaled down                                             |
| The window or the box changes size       | A question that stood at the top stays there; a reader who was at the end stays at the end                                                                                                                                                                                                                                                                          |
| **The names inside an answer**           | In medium weight (500). In 4 of the 22 recorded answers the model sets names between two phrases ("... ปั้นมือ แก่นธุรกิจ สำหรับ ..."), and in one weight that reads as a slip. They are not buttons; the row under the answer is. The host therefore gives the text in pieces, `ChatReply.parts`; Copy writes the words as they are shown (D2)                     |

An answer's lines end 32 px before the card's end, as a question starts 32 px after its start, so they are never longer than about 90 letters.

**Motion.** The card comes with an opacity of 200 ms (`motion.overlay.duration`), and map and name move in the same time. It folds at once, and map and name ride back in the same 200 ms. With reduced motion everything is at once, and the spinner stands still, as today.

## 9. The states of an answer

| State         | What is seen                                                                                                                                            | Changed here                     |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| Sent          | The question at the top, under it the spinner and "AI กำลังตอบ". Stop in the box                                                                        | nothing                          |
| Being written | The words as they come, the spinner under them                                                                                                          | the names in medium              |
| Finished      | "AI" and Copy where the spinner stood, then "เรื่องที่พูดถึงในคำตอบ" and one button for each node                                                       | the node's picture on its button |
| Long          | The same, with the button at the foot until the end is in view                                                                                          | section 8                        |
| Cut           | The cut line between "AI" and the names                                                                                                                 | phrases whole                    |
| Stopped       | The words that came, "AI", "หยุดแล้ว". No Copy, no names                                                                                                | nothing                          |
| Failed        | Triangle, one line in danger ink that says why and what to do, "ส่งอีกครั้ง". The question stays with what it was about. No name, no word that had come | phrases whole                    |

**No "ส่งอีกครั้ง" where a new try cannot mend it:** the month's budget is used up, AI is not set up here, or the project cannot be opened (`canRetry`). The line stands alone. The budget's line breaks between its two sentences, never after "AI".

The nine lines of failure are those of chat design section 4, word for word (section 15). An answer changes nothing on the board, and no state offers that it does.

## 10. A name is pressed

- The node opens as from the list: its card to the middle of the free part, zoom between 0.8 and 1, less only when it would not fit (V2). At 1280 x 800 with the list open that part is 268 x 214, and a card stands in it whole at 0.76.
- Tried at 1280 x 800 with and without the list, 1440 x 900, 1024 x 768 and 1920 x 1080: each time the card stood whole in the free part and nothing lay on it.
- The conversation stays as it is. The box takes its new width at the same time, the chip names the node, the focus goes to the panel, as from the list.
- Closing the node puts the focus back on the name that was pressed, if the conversation is still open; else on the node's card, as the frame design says.
- Under 1024 px the node covers the board and the chat waits behind it. Closing it comes back to the conversation as it was left.

## 11. Folded

| Folded and ...                         | The button in the box                                       |
| -------------------------------------- | ----------------------------------------------------------- |
| nothing new                            | the bubble, "เปิดแชต", and how many questions it holds      |
| AI is answering                        | the spinner, "AI กำลังตอบ"                                  |
| an answer came that was not seen       | the bubble with a bead in `feedback.info.fg`, "มีคำตอบใหม่" |
| the call failed and nobody has seen it | the triangle in danger ink, "ยังไม่ได้คำตอบ"                |

- In a box under 560 px the words are for a screen reader only: picture and number, or picture alone.
- Folding never stops an answer. Stop does, and it stays in the box.
- One press opens the conversation where it was left. The builder keeps the scroll place in a ref, because a browser may drop it for a hidden element.
- The focus goes to what undoes the press: folding puts it on this button, opening on the conversation. Escape in the field folds and leaves the focus in the field.
- A question sent while it is folded opens it.
- With no conversation the button is not there.

## 12. A phone

- At 360 px the box is 336 px wide, 8 over the zoom bar, one row and one line high in both languages.
- **The keyboard.** The box stands 8 over it, the conversation takes what is left under the top row. Nothing else moves: the zoom bar and the name lie behind the keyboard. Its height is the window's less `visualViewport.height` and `offsetTop`, counted only while the chat's field has the focus and when it is over 120 px, so the browser's own bars do not count. The conversation never starts above what the phone shows.
- 360 x 780 with a keyboard of 336 px: 274 px of conversation, the question and five lines of the answer. With the run's line: 182 px.
- **Under 1024 px, while the conversation is open or the keyboard stands under the box, the line at the top speaks for the run only,** as it does with a node open: the next step would take 92 px of the 274 (D5).
- A phone turned on its side leaves about 160 px over its keyboard. There the conversation is not drawn, and the top row and the line step aside until the keyboard goes.
- The field is 16 px there (`pointer: coarse`), or iOS zooms the page in on the first tap. `enterkeyhint="send"`.
- Each control reaches 44 px by the rule of frame design section 3; the X on the chip too.
- The phone's keyboard comes up by a tap on the box and stays after a send (row 10). No other press brings it up by itself: after Stop, "ส่งอีกครั้ง", the button at the foot, folding and opening the focus stays where it is.
- The button that opens a folded conversation takes the room of the chip's picture.

## 13. Keyboard and screen reader

- **Region 7** of frame design section 12: a `section` named "แชตกับ AI" / "Chat with AI", last on the page.
- **Tab,** in the order of the page: fold, the conversation, the buttons in it, the button at the foot; then the chip's button, the field, the button that opens, Send or Stop. The starters stand before the chip, so Shift and Tab reaches them from the field.
- **Escape inside the chat concerns the chat alone:** it folds the conversation, else it puts the starters away, else nothing. The chat always takes the key (`preventDefault`), so the board never closes a node over somebody who is typing. An input method that is composing keeps its Escape. This words "the chat's answers from inside the chat" of frame design section 12.
- The conversation is a named region that takes the focus, so arrows scroll it. Its line and halo are drawn on its card's edge. The field's are drawn on the box's edge.
- The field is described by what it asks about ("ถามเรื่องจุดยืน", spoken only) and by the line under it.
- **What is said:** "AI กำลังตอบ" at every send, nothing when an answer ends in view, the cut line, the failure line, "คัดลอกคำตอบแล้ว", as chat design section 5 has it. New: an answer that ends while the conversation is folded says "มีคำตอบใหม่", because its own live text is hidden then.
- Buttons with a picture only have their name in a `Tooltip`. The button that opens a folded conversation has one only while its words are not in sight.

## 14. `CanvasChat`: what stays, what `box` changes, what the board gives

`box` is built from the rules of `panel`: no mentions, `scope` in place of the selected node, the question at the top of the log.

| Part                         | Stays                                                                          | `box` changes                                                     | From the board                                                              |
| ---------------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Asking and answering         | `onAsk`, snapshots, the signal, one question at a time, state in the component | nothing                                                           | `onAsk` of `ask-chat.ts`                                                    |
| Question                     | the bubble, what it was about, fixed at the send                               | 14 px, round 16, 8 and 12 inside                                  | `nodeTitle`                                                                 |
| Answer                       | plain text, the live region                                                    | 14 px, names in medium                                            | `ChatReply.parts`, new and optional                                         |
| "AI", Copy, stopped, spinner | all                                                                            | nothing                                                           |                                                                             |
| Cut, failure, Send again     | all                                                                            | phrases whole                                                     | `failureLine`                                                               |
| Names under an answer        | order, once each, `business.next.open` as their name                           | the node's picture before the name                                | `onOpenNode`; `nodeIcon`, new                                               |
| Where the log stands         | the question at the top, no following                                          | own px, whole lines, no memory                                    | its height                                                                  |
| "ไปที่ข้อความล่าสุด"         | the button and its words                                                       | one rule, its strip, its low form                                 |                                                                             |
| Head                         |                                                                                | new: title, where it is kept, fold                                | `open`, `onOpenChange`, new: the board holds it, because its places need it |
| Folded                       |                                                                                | new: the button and its four forms                                |                                                                             |
| What it is about             | `scope`, sent with the question                                                | the chip in place of the line over the field                      | `scope`; `openNode` and `onScopeChange`, new                                |
| Field                        | five lines, counter, input methods, fits itself when its width changes         | beside the chip, then a row of its own; 14 px                     | `maxRows`, new                                                              |
| Send, Stop                   | their pictures, words and variants                                             | 40 px, section 6; Send in its colour with nothing typed           |                                                                             |
| Line about the AI            | always there, describes the field                                              | the model's name; where the conversation is kept went to the head | `model`, new, from the server                                               |
| Starters                     | fill, never send                                                               | over the box, while the field has the focus and nothing was asked | `starters`; `startersWidth`, new                                            |
| Status region                | all                                                                            | speaks for a folded conversation too                              |                                                                             |

What is new in the public API, all optional:

```ts
// CanvasChatProps, read by `box`
open?: boolean;
onOpenChange?: (open: boolean) => void;
/** The node that is open, or null. With `scope` null it is what the arrow on the chip goes back to. */
openNode?: string | null;
/** The chip was taken off (null) or put back (the open node). */
onScopeChange?: (scope: string | null) => void;
nodeIcon?: (id: string) => ReactNode;
model?: string;
/** In px; the starters end here. */
startersWidth?: number;
/** How many lines the field grows to, five without it. */
maxRows?: number;
/** False where no new try can mend what `onAsk` threw: that failure has no "Send again". */
canRetry?: (cause: unknown) => boolean;

// ChatReply: the text in pieces, a node where its name stands. A host without nodes gives `text` alone.
parts?: readonly (string | { node: string })[];
```

The box fills the width it is given. With the conversation open it also fills the height, and shares it out itself: the box as high as it is, the conversation the rest.

`sidebar` changes in section 6 only; its pictures stay the same.

**For later cards:** "ถาม AI" on a node (ORV-381) opens the node or puts its chip back, and needs a way to put the focus in the field; it brings that prop itself. A proposal inside an answer (ORV-369, slice b) has the answer's whole width, 304 px at least.

## 15. Words

No middle dot, no long dash, no letter-spacing. โนด, กระดาน and แชต for node, board and chat (`one-word-1` of ORV-366).

**New, `chat.*`:**

| Key           | Thai                               | English                              | Where                                   |
| ------------- | ---------------------------------- | ------------------------------------ | --------------------------------------- |
| `title`       | แชตกับ AI                          | Chat with AI                         | head, name of the region                |
| `kept`        | อยู่แค่ในหน้านี้                   | Kept in this page only               | head                                    |
| `fold`        | พับแชต                             | Fold the chat                        | name and tooltip                        |
| `unfold`      | เปิดแชต                            | Open the chat                        | button, tooltip                         |
| `unfoldLabel` | เปิดแชต ถามไว้ {count} ข้อ         | Open the chat, {count} asked         | its name, nothing new                   |
| `unfoldState` | {state} เปิดแชต                    | {state}. Open the chat               | its name, with one of the three below   |
| `news`        | มีคำตอบใหม่                        | New answer                           | folded; also said                       |
| `noAnswer`    | ยังไม่ได้คำตอบ                     | No answer yet                        | folded                                  |
| `ask`         | ถาม AI                             | Ask AI                               | in the empty field                      |
| `brand`       | ทั้งแบรนด์                         | The whole brand                      | chip                                    |
| `scopeOff`    | เปลี่ยนเป็นถามทั้งแบรนด์           | Ask about the whole brand instead    | the X on the chip, name and tooltip     |
| `scopeBack`   | กลับมาถามเรื่อง{title}             | Ask about {title} again              | the arrow on the chip, name and tooltip |
| `noticeModel` | AI ({model}) อาจผิดได้ ตรวจก่อนใช้ | AI ({model}) can be wrong, so check. | the line about the AI                   |
| `noticeShort` | AI อาจผิดได้ ตรวจก่อนใช้           | AI can be wrong, so check.           | the same with no name                   |

**There today, used by the box as they are.** `scopeNode` and `scopeBrand` are spoken only from now on. `placeholderAi`, `emptyAi` and `noticeAi` stay for `sidebar`. The counter's words are the ones `Textarea` has. The words of chat design section 4 for the tabs (`business.chat.step`, `.tab`, `.brand`) are never made.

| Key                  | Thai                                                    | English                                                                   |
| -------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------- |
| `you`                | คุณ                                                     | You                                                                       |
| `transcript`         | บทสนทนา                                                 | Conversation                                                              |
| `inputAi`            | คำถามของคุณ                                             | Your question                                                             |
| `send`               | ส่ง                                                     | Send                                                                      |
| `stop`               | หยุด                                                    | Stop                                                                      |
| `streamingAi`        | AI กำลังตอบ                                             | AI is answering                                                           |
| `stopped`            | หยุดแล้ว                                                | Stopped                                                                   |
| `basisAi`            | AI                                                      | AI                                                                        |
| `named`              | เรื่องที่พูดถึงในคำตอบ                                  | Named in this answer                                                      |
| `cut`                | คำตอบนี้ยาวเกินไป ตอนท้ายจึงถูกตัด ลองถามให้แคบลง       | This answer was too long, so its end was cut. Ask for something narrower. |
| `toLatest`           | ไปที่ข้อความล่าสุด                                      | Go to latest                                                              |
| `retry`              | ส่งอีกครั้ง                                             | Send again                                                                |
| `failed`             | ยังไม่ได้คำตอบ ข้อความของคุณยังอยู่ กดส่งอีกครั้งได้เลย | No reply came back. Your message is kept, so you can send it again        |
| `copy`               | คัดลอก                                                  | Copy                                                                      |
| `copyLabel`          | คัดลอก คำตอบเรื่อง {topic}                              | Copy reply on {topic}                                                     |
| `copied`             | คัดลอกคำตอบแล้ว                                         | Reply copied                                                              |
| `copyFailed`         | คัดลอกไม่ได้ ลองเลือกข้อความแล้วคัดลอกเอง               | Could not copy. Select the text and copy it yourself                      |
| `starters`           | เริ่มจากคำถามเหล่านี้                                   | Ways to start                                                             |
| `aboutNode`          | เรื่อง{title}                                           | About {title}                                                             |
| `aboutBrand`         | ภาพรวมทั้งแบรนด์                                        | About the whole brand                                                     |
| `scopeNode`          | ถามเรื่อง{title}                                        | Asking about {title}                                                      |
| `scopeBrand`         | ถามภาพรวมทั้งแบรนด์                                     | Asking about the whole brand                                              |
| `business.next.open` | ไปที่{node}                                             | Open {node}                                                               |

**New in the string files, settled in chat design section 4, `business.chat.*`:**

| Key                | Thai                                                             | English                                                                             |
| ------------------ | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `nodeExplain`      | อธิบายเรื่องนี้ให้หน่อย                                          | Explain this to me                                                                  |
| `nodeMissing`      | เรื่องนี้ยังขาดอะไร                                              | What is missing here?                                                               |
| `nodeAffects`      | เรื่องนี้มีผลกับอะไรต่อ                                          | What does this affect?                                                              |
| `brandSum`         | สรุปแบรนด์ตอนนี้ให้หน่อย                                         | Sum up my brand so far                                                              |
| `brandMissing`     | แบรนด์นี้ยังขาดอะไร                                              | What is my brand missing?                                                           |
| `brandClash`       | มีอะไรขัดกันไหม                                                  | Does anything clash?                                                                |
| `errors.timeout`   | คำตอบใช้เวลานานเกินไป ลองส่งอีกครั้ง                             | The answer took too long. Send it again.                                            |
| `errors.failed`    | AI ตอบไม่สำเร็จในครั้งนี้ ลองส่งอีกครั้ง                         | AI could not answer this time. Send it again.                                       |
| `errors.offline`   | เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วส่งอีกครั้ง                  | Could not connect. Check your internet, then send it again.                         |
| `errors.limit`     | คุณถามครบจำนวนที่กำหนดแล้ว ส่งอีกครั้งได้หลังเวลา {time} น.      | You have reached the limit for questions. Send it again after {time}.               |
| `errors.cap`       | เวิร์กสเปซนี้ใช้งบ AI ของเดือนนี้ครบแล้ว ถามได้อีกครั้งเดือนหน้า | This workspace has used its AI budget for this month. You can ask again next month. |
| `errors.down`      | ตอนนี้ยังถาม AI ไม่ได้ รอสักครู่แล้วส่งอีกครั้ง                  | AI cannot be asked right now. Wait a moment, then send it again.                    |
| `errors.notSetUp`  | ที่นี่ยังไม่ได้ตั้งค่า AI จึงยังถามไม่ได้ แจ้งผู้ดูแลระบบ        | AI is not set up here, so you cannot ask yet. Tell the person who runs this site.   |
| `errors.signedOut` | คุณออกจากระบบแล้ว เข้าสู่ระบบในแท็บใหม่ แล้วส่งอีกครั้ง          | You are signed out. Sign in in a new tab, then send it again.                       |
| `errors.gone`      | เปิดโปรเจกต์นี้ไม่ได้แล้ว กลับไปที่ธุรกิจของคุณ                  | This project can no longer be opened. Go back to Your businesses.                   |

## 16. States, tokens, contrast

| State    | How it shows                                                                                                                                                     |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Default  | Section 3                                                                                                                                                        |
| Hover    | Each button as its own recipe has it. The card itself does not change                                                                                            |
| Focus    | The field: `focus.ring` on the card's edge with its halo, over the card's shadow. The conversation: the same on its own card. A button: line and halo of its own |
| Selected | None. The chip is a statement, not a choice of a set                                                                                                             |
| Disabled | Send over 2,000 letters only                                                                                                                                     |
| Loading  | Stop in the place of Send, the spinner in the log or on the folded button. A second question cannot be sent; it can be typed                                     |
| Empty    | Box and starters; no conversation, no folded button                                                                                                              |
| Error    | The failure in the log; the folded button with the triangle; the counter and the card's edge in `border.error` over 2,000 letters                                |
| Success  | None. "คัดลอกคำตอบแล้ว" after Copy, as today                                                                                                                     |

**No new token.** The card is `Card variant="float"` of ORV-379 in its values: `surface.card`, `rim.float`, `elevation.overlay`. The starters take `elevation.float`, labels take `font.chrome`, the place `layer.float`; all three come with ORV-379. Radius 28 is a sum in the recipe of `button.height.md` and `chat.composer-pad`, as the bars' 22 is one of `size.touch`. The fade over the button at the foot runs from `chat.bg` to transparent.

| Pair, on `surface.card` unless named                        | Light      | Dark       | Floor    |
| ----------------------------------------------------------- | ---------- | ---------- | -------- |
| Words, titles, starters: `text.primary`                     | 18.10      | 14.76      | 4.5      |
| Line about the AI, "ถาม AI", names' label: `text.secondary` | 6.79       | 7.01       | 4.5      |
| Chip and bubble: `text.primary` on `surface.sunken`         | 15.04      | 13.57      | 4.5      |
| Their quiet words and pictures: `text.secondary` on it      | 5.64       | 6.45       | 4.5      |
| Arrow on Send: `text.on-intent` on `action.intent`          | 14.96      | 14.96      | 3        |
| "AI กำลังตอบ": `status.running`                             | 7.23       | 7.68       | 4.5      |
| Failure: `feedback.danger.fg`                               | 6.57       | 7.01       | 4.5      |
| Focus line: `focus.ring`; on `surface.board`                | 7.29; 6.45 | 5.65; 6.87 | 3        |
| Send's disc: `action.intent`                                | 1.21       | 13.78      | reported |

New for `recipes/pairs.ts`: the placeholder and the chip's picture on their grounds here, the bead (`feedback.info.fg`) and the triangle on `button.secondary.bg`.

## 17. Pictures

In `mock/`. Ours are the mock of the frame design with the box in it: our components, tokens and words, `CanvasChat` changed as this file says. The board behind them is one of the two made-up brands of the evaluation set, built by the engine from that set, so that board and answers speak of one brand; its cards are the frame design's stand-ins with the pictures of ORV-380. **Every answer is one of the recorded run** (chat-prompt-2, 2026-12-25), cut short where a state asks for it. The questions are the set's own, but for one long one typed for the tall states. The prototype's pictures are of the approved prototype, untouched, with its own prepared answers. The phone's keyboard is drawn.

| File                                                      | Shows                                                                                                                                      |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `pair-empty.jpg`                                          | the empty box beside the prototype's, dark, then light, 1280 x 800                                                                         |
| `pair-node.jpg`                                           | an answer about one node, 1440 x 900                                                                                                       |
| `pair-brand.jpg`                                          | an answer about the whole brand, 1280 x 800                                                                                                |
| `pair-narrow.jpg`                                         | 360 x 780, at rest and with an answer                                                                                                      |
| `places.jpg`                                              | the sums of section 2 at nine windows                                                                                                      |
| `box-states.jpg`                                          | the box: at rest, a node, the chip off, focus, one line, four, five with the counter, Stop, four ways folded, 400 and 336 px               |
| `conversation-1.jpg`, `conversation-2.jpg`                | sent, being written, finished, stopped, long and its end; failed, the budget used, cut, a question taller than the view, several questions |
| `focus-and-starters.jpg`                                  | the starters for a node and for the brand; focus on six parts                                                                              |
| `phone-360.jpg`                                           | seven moments on a phone, three of them over a keyboard                                                                                    |
| `windows.jpg`                                             | 1280, 1440, 1920, 1024, 768 and 640 px                                                                                                     |
| `box-1280-node-th-dark.jpg`, `box-1280-both-en-light.jpg` | two of them at full size                                                                                                                   |

## 18. Plays

The stories of `panel` move to `box` with their plays; those of its place in a dialog and of its sizes go. `sidebar` keeps its own. Each new play is its own story, Thai and English where words are read; one over 10 s here times out on CI.

| Story of `CanvasChat`                                                                                    | Proves                                                                                                                  |
| -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Box at rest; about a node; the chip taken off and put back                                               | rows 1 and 2; one row and 86 px at 640, 400 and 336 px; a double press on the X takes it off once                       |
| Typed: one line, three, five, the counter, too long                                                      | chip and Send do not move; the box is 213 px at most; no jump at the width where the words change rows                  |
| Starters, with the brand and with a node                                                                 | fill and never send; Escape; a press by mouse works though the field would lose the focus                               |
| Stop with words in the field; double press on Stop; on Send; a press as the answer ends; Enter held down | section 6, with real presses, for `box` and `sidebar`                                                                   |
| Waiting, being written, finished with none, one and five names, stopped, failed, cut                     | section 9; no Thai mark cut (`expectNoGlyphClip`); each failure line breaks at a space at 336 px                        |
| Words keep their place                                                                                   | question, first line and the card's top at one place in every frame from the send to the end, and with five lines typed |
| The end under the view; names alone under it; the end by one turn of the wheel                           | V1 and F13                                                                                                              |
| A question taller than the view                                                                          | V2: the first line in view is whole                                                                                     |
| At a scale of 0.75                                                                                       | F17                                                                                                                     |
| Folded: with questions, while AI answers, a new answer, a failure                                        | row 6: Escape, its button, one press opens it at the same scroll place; what is said                                    |
| Recipes and modes                                                                                        | three profiles, two modes                                                                                               |

| Play of the board (`business-board.stories.tsx`)     | Proves                                                                                                                                                                                            |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No two parts meet                                    | the frame design's own play with four more states: the conversation open about the brand, about a node, with list and node, five lines typed                                                      |
| A question leaves the board where it was             | the view is the same before and after                                                                                                                                                             |
| A name opens its node                                | row 4 at 1280, with and without the list, and 1024: the card whole in the free part, the conversation still there, the focus back on the name; under 1024 the node covers and the chat comes back |
| One conversation about two nodes and the brand       | row 5                                                                                                                                                                                             |
| Escape in the box, in the conversation, in the panel | one thing each; the node stays open                                                                                                                                                               |
| Under a phone's keyboard                             | a stand-in for `visualViewport`: the box 8 px over it, the conversation under the top row, the zoom bar where it was                                                                              |
| Without the prop `chat` there is no box              | the two screens that draw the board scaled down                                                                                                                                                   |

## 19. Visual QA

- [ ] 1280 x 800, 1240, 1180, 1024, 1023, 768 and 360, Thai and English, dark and light: at rest, a node open, list and node, the conversation open, folded. No part covers another; the map and "React Flow" ride and come back.
- [ ] One start edge: chip picture, the line, typed words, title, answer, names, all 16 px in.
- [ ] The box at 400 and 336 px with the longest name on the chip in both languages, and with the folded button beside it.
- [ ] While an answer is written, look at one word of its first line: it does not move, also when the answer ends and when the run's line comes or goes.
- [ ] A long answer that ends its view on a full stop: the button at the foot says that more follows.
- [ ] Focus on the field, the X, Send, Stop, the folded button, the fold button, the conversation, a name, the button at the foot, a starter.
- [ ] The light theme: Send's disc on white, the bubble, the chip.
- [ ] Reduced motion: the card and the map are at their place at once.
- [ ] **On a real phone, not done here:** Safari and Chrome with their keyboards, the first tap, a send, a dismissed keyboard, a turn to landscape; a screen reader; Safari and Firefox on a desktop. The keyboard in the pictures is a grey field of 336 px.
- [ ] **In the words here and not in the mock:** the 44 px a finger gets, the 200 ms in which the map rides, the turned phone, what a screen reader says.

## 20. Decisions for the main session

**Settled on 2026-12-25 as recommended, under the owner's delegation (ORV-360 comment 11541).** D5 changes a sentence of ORV-379's design: its builder takes it from here. D7: PR 322 is mended first, with rules 1 to 3 of section 6 as they stand, once the owner has given that card its round; C1 to C3 start after it. D8: with the next wording of the prompt, together with the points of ORV-369's tech notes, section 8. S4 also takes the seven points of ORV-385 comment 11580. Each can be turned back by itself.

- **D1. `panel` goes, `box` takes its rules.** No screen uses `panel` once this card is built, and its 42 stories would be kept for nothing. Public API, so it stands in the impact list.
- **D2. Names inside an answer in medium weight,** with the optional `ChatReply.parts`. The wire already says where each name stands. Without it, 4 of the 22 recorded answers read as if a word had slipped in.
- **D3. Send keeps its colour with nothing typed.** `DESIGN.md` section 7 wants a disabled button quieter; this one is not disabled, it leads to the field. It is the look the owner approved.
- **D4. The starters leave after the first question.** The prototype keeps three over every conversation.
- **D5. Under 1024 px the next step leaves the line while the conversation is open or a phone's keyboard is up.** Changes one sentence of frame design section 6.
- **D6. The map and the name ride on the conversation** instead of hiding, where they stand on the box (1180 to 1295 px with a node open, 1240 to 1411 with list and node).
- **D7. Who builds section 6.** It settles Q1, which also holds back PR 322. If that PR is mended first, its builder takes rules 1 to 3 as they stand, and this card finds them done.
- **D8. A node that AI is drafting at this moment.** The chat's board has no word for it: until the draft lands the model reads the node as empty or waiting, and may ask the person to fill it. A word needs a line in the prompt, and that a new recorded run. Recommended: S4 as it stands now, and the word with the next wording of the prompt, for which a finding of the second run waits already (tech notes section 8).

## 21. Builder's list

Three pieces. S needs nothing. C needs PR 322. B needs C and ORV-379's screen (its T2 and T3).

**The server lines.** One commit each, `security` reads S1 and S4.

| #   | Task                                                                                                                                                                                                                                                                                                                     | Files                                                                                                                                       | Tests                                                                                                                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| S1  | A tab goes to the model as a space: `cleanText` turns it into one before it drops the other control characters (row 8, F12)                                                                                                                                                                                              | `packages/intent-engine/src/business/chat-board.ts`                                                                                         | `chat-board.test.ts`, `chat.test.ts`: a tab between two words and two numbers, in the question, an earlier exchange and an answer of the form  |
| S2  | The model's name for the line: one name for each pinned id beside `AI_MODELS`, typed so that a new pin without a name does not compile; the page hands the chat's to `ProjectBoard` with the view                                                                                                                        | `packages/intent-engine/src/openrouter.ts`, `index.ts`; `apps/web/app/business/[projectId]/page.tsx`                                        | the closed list; `page.test.tsx`: "Claude Sonnet 5.5" is in the page, the id is not                                                            |
| S3  | 2,500 output tokens in place of 1,500                                                                                                                                                                                                                                                                                    | `packages/intent-engine/src/business/chat.ts`; the line in ADR 0009 and C7 of the chat's tech notes                                         | `chat.test.ts`, `route.test.ts`                                                                                                                |
| S4  | The board that goes to the chat is the one the page shows: `chatBoardFor` reads the page's own `viewOfOpened`, with the run and, once ORV-363 is in, the colour draft; the colour node then sends its offers under keys that start with `aiDraft`, which the prompt already explains. No new word in the prompt (row 12) | `apps/web/server/chat.ts`, `chat-board.ts`; `viewOfOpened` moves out of `apps/web/app/business/data.ts` if the server file cannot import it | `chat-board.test.ts`: an open draft of each kind is `ai-draft` and never `person`; `chat.test.ts`: page and chat build one view of one project |

**The component.**

| #   | Task                                                                                                                      | Files                                                                                                                         | Tests                                             |
| --- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| C1  | Send and Stop (section 6), in both forms                                                                                  | `components/canvas-chat/CanvasChat.tsx`                                                                                       | the five plays of section 18, red on today's code |
| C2  | The form `box`: sections 3 to 5, 7 to 9, 11, 13; `panel` out                                                              | the same; its block in `recipes/recipes.css`, `recipes/pairs.ts`; `chat.*` of section 15 in `i18n/messages/th.ts` and `en.ts` | the stories of section 18; `pnpm contrast`        |
| C3  | Catalog entry, its impact list (`CanvasChatProps`, `ChatReply`), the CanvasChat row of `DESIGN.md` section 12, change log | `catalog/application/canvas-chat.yaml`, `DESIGN.md`                                                                           | the catalog tests                                 |

**The board.**

| #   | Task                                                                                                                                                                                                                                                                                                                         | Files                                                                                                                    | Tests                                                                                                                                                    |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B1  | The sums of section 2: the conversation, the starters, the two free parts, the lines of the field, the keyboard                                                                                                                                                                                                              | `examples/board-places.ts`                                                                                               | its unit test over every width with the conversation open                                                                                                |
| B2  | The board takes one optional prop `chat` (`model`, `onAsk`, `failureLine`), holds whether the conversation is open and whether the chip is off, gives `box` its place, opens names by V2 and gives the focus back, leaves Escape inside the chat alone, D5, the height of the keyboard; the starters and lines of section 15 | `examples/business-board.tsx`, `board-parts.tsx`, `board-view.ts`, `run-line.tsx`; `business.chat.*` in `th.ts`, `en.ts` | the plays of section 18                                                                                                                                  |
| B2a | The intent colour is Send's alone: the four buttons of section 3 become `primary`                                                                                                                                                                                                                                            | `examples/business-node-view.tsx`, `core-idea-view.tsx`, `identity-frame-view.tsx`, `logo-mark-view.tsx`                 | the two plays that name `intent` on them (`business-board.stories.tsx`, `foundation.stories.tsx`); on the board one button in that colour in every state |
| B3  | The page's end of the wire, as chat tech notes section 9 has it: sends ids and words, reads the events, writes each name at its place as a part, keeps the finished exchanges for `earlier`, throws the closed codes                                                                                                         | `apps/web/client/ask-chat.ts`, `apps/web/app/business/[projectId]/ProjectBoard.tsx`                                      | `ask-chat.test.ts`: an event split over two reads, a name between two texts, what goes back in `earlier`, each code; `ProjectBoard.test.tsx`             |
| B4  | `DESIGN.md` section 13, after the frame's text: "The chat's box is the field. It never leaves its place; what opens out of it opens upward, over the board only, and leaves a card its room. What is being read does not move."                                                                                              | `DESIGN.md`                                                                                                              |                                                                                                                                                          |

For the staging walk: the first words come before the last, a tab from a real sheet, a reload, the two browsers of a phone.
