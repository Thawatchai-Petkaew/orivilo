---
issue: ORV-388
spec: docs/specs/ORV-388/spec.md v1
version: 1
date: 2026-12-25
---

# ORV-388: the proposal card in the chat

The reference is the approved prototype (`/mnt/project-files/canvas-prototype-approved-0444/`): `propCard` in `js/chat.js`, `.pc` in `css/app.css`. Choose a node, open the chat and press "ขอแบบที่สั้นลง". Where the prototype and this page differ, this page holds; section 6 names each difference and why.

## 1. Where it stands

Under the answer it belongs to, over the row with "AI", so that this word covers the card too. As wide as the answer. The chat's log scrolls; the card never does. A chat holds many cards, and each node has at most one that can still be used.

## 2. The parts of a card for words or colours

| #   | Part           | Decision                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1  | Title          | "ข้อเสนอสำหรับ {node}". Names the group for a screen reader                                                                                                                                                                                                                                                                                                                                                                            |
| P2  | What was asked | One quiet line in the chat's own words for the request: "AI เข้าใจว่า: {wish}". It says "AI" because the chat worded it. At most 300 characters, whole                                                                                                                                                                                                                                                                                 |
| P3  | Now            | Label "ตอนนี้", then what the node says now, quiet ink, reading size. Never cut                                                                                                                                                                                                                                                                                                                                                        |
| P4  | Proposal       | Label "ข้อเสนอ", then the new text in primary ink, one step larger and heavier (600, 16 px in the prototype). Never cut                                                                                                                                                                                                                                                                                                                |
| P5  | Facts          | Three rows, quiet label at the start, value at the end: "โนดที่จะเปลี่ยน", "โนดที่จะต้องดูใหม่", "ค่าใช้จ่าย". The first names this node and any that follows it by a rule at once (a new personality can bring other typefaces). The second names the nodes by their titles, or says "ไม่มี". The third says that using it costs nothing, and under it what drafting the nodes of the second row again would cost, when AI makes them |
| P6  | Buttons        | At the end edge: "ไม่ใช้" (ghost, sm), then "ใช้ข้อเสนอนี้" (primary ink, sm, with a check). 32 px high. Lime stays on Send alone                                                                                                                                                                                                                                                                                                      |
| P7  | One line       | In place of P5 and P6 once the card is done with, or over P6 when a save failed                                                                                                                                                                                                                                                                                                                                                        |

**P3 and P4 by node.** One sentence (positioning, core idea): under each other. Personality: the three words as tags, "never" in words, and only the scales that move, each as "{scale} 2 → 4" with the scale's own words. Colour: two strips of swatches side by side with an arrow between them, each strip with the result of its own reading check, from the parts of ORV-363. Brand words: only the items that change, each with its own "now" and "proposal". Side by side needs 420 px; under that, under each other.

## 3. The card for pictures

| Part    | Decision                                                                                                         |
| ------- | ---------------------------------------------------------------------------------------------------------------- |
| Title   | "ชุดภาพใหม่สำหรับ {node}"                                                                                        |
| Words   | Label "คำขอของคุณ", then the person's own words, as they will be sent                                            |
| Note    | "AI วาดใหม่จากข้อมูลของแบรนด์และคำขอนี้ โดยไม่เห็นภาพเดิม"                                                       |
| Facts   | "โนดที่จะวาดใหม่"; "สิ่งที่ยังอยู่": the picked logo, or that the old set is replaced. The cost is in the button |
| Buttons | "ไม่วาด", then "วาดชุดใหม่ ราว {cost}", the amount as the node's own button words it                             |

## 4. States and words

Keys in a group of their own, `chat.proposal.*` for the component and `business.change.*` for the page. A node's name keeps a space on both sides in Thai.

| State                     | Thai                                                           | English                                                                                           |
| ------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Title                     | ข้อเสนอสำหรับ {node}                                           | Proposal for {node}                                                                               |
| Title, pictures           | ชุดภาพใหม่สำหรับ {node}                                        | New pictures for {node}                                                                           |
| What was asked            | AI เข้าใจว่า: {wish}                                           | As AI understood it: {wish}                                                                       |
| Own words, pictures       | คำขอของคุณ                                                     | Your request                                                                                      |
| Note, pictures            | AI วาดใหม่จากข้อมูลของแบรนด์และคำขอนี้ โดยไม่เห็นภาพเดิม       | AI draws again from your brand's details and this request. It does not see the pictures you have. |
| Drafting (spinner)        | AI กำลังร่างข้อเสนอ                                            | AI is drafting a proposal                                                                         |
| Now, proposal             | ตอนนี้, ข้อเสนอ                                                | Now, Proposal                                                                                     |
| Fact 1                    | โนดที่จะเปลี่ยน                                                | Node that will change                                                                             |
| Fact 1, pictures          | โนดที่จะวาดใหม่                                                | Node to draw again                                                                                |
| Fact 2                    | โนดที่จะต้องดูใหม่                                             | Nodes that will be out of date                                                                    |
| Fact 2, none              | ไม่มี                                                          | None                                                                                              |
| Fact 2, the board moved   | กระดานเปลี่ยนไปแล้ว จะนับอีกครั้งเมื่อใช้                      | The board has changed since. Counted again when you use it.                                       |
| Fact 2, pictures          | สิ่งที่ยังอยู่: โลโก้ที่คุณเลือกไว้ / ไม่มี ชุดเดิมจะถูกแทนที่ | What stays: the logo you picked / Nothing. The new set replaces the old one.                      |
| Fact 3                    | ค่าใช้จ่าย: ใช้ข้อเสนอนี้ไม่มีค่าใช้จ่าย                       | Cost: using this costs nothing                                                                    |
| Fact 3, second line       | ถ้าร่างโนดที่ต้องดูใหม่อีกครั้ง ราว {cost}                     | Drafting the out-of-date nodes again: about {cost}                                                |
| Buttons                   | ไม่ใช้, ใช้ข้อเสนอนี้                                          | Not this one, Use this proposal                                                                   |
| Buttons, pictures         | ไม่วาด, วาดชุดใหม่ ราว {cost}                                  | Not now, Draw a new set, about {cost}                                                             |
| Saving (in the button)    | กำลังบันทึก                                                    | Saving                                                                                            |
| Save failed               | บันทึกไม่สำเร็จ ค่าเดิมยังอยู่ กดอีกครั้งได้                   | Not saved. The old value is still there. You can press again.                                     |
| Used, labels of the texts | เดิม, ข้อเสนอที่ใช้                                            | Before, The proposal you used                                                                     |
| Used                      | เปลี่ยนแล้ว {k} โนด และมี {n} โนดที่ต้องดูใหม่                 | {k} nodes changed, and {n} are out of date                                                        |
| Used, no other            | เปลี่ยนแล้ว {k} โนด ไม่มีโนดอื่นที่ต้องดูใหม่                  | {k} nodes changed. No other node is out of date.                                                  |
| Button after it           | ดูบนกระดาน                                                     | Show on the board                                                                                 |
| Not used                  | ไม่ได้ใช้ข้อเสนอนี้ ไม่มีอะไรเปลี่ยน                           | Not used. Nothing changed.                                                                        |
| Closed, a newer one       | มีข้อเสนอที่ใหม่กว่าแล้ว                                       | There is a newer proposal                                                                         |
| Closed, the node changed  | {node} เปลี่ยนไปแล้วตั้งแต่ร่างข้อเสนอนี้ ขอใหม่ในแชตได้       | {node} has changed since this was drafted. You can ask again in the chat.                         |
| Pictures, started         | เริ่มวาดแล้ว ดูความคืบหน้าได้ที่โนด                            | Drawing has started. The node shows how far it is.                                                |
| Pictures, too long        | คำขอนี้ยาวเกิน {max} ตัวอักษร ย่อแล้วส่งใหม่ได้เลย             | This request is longer than {max} characters. Shorten it and send it again.                       |
| Pictures, a name less     | ตัดชื่อแบรนด์อื่นออกแล้ว                                       | Other brands' names were taken out.                                                               |
| Pictures, nothing left    | คำขอนี้เหลือแต่ชื่อแบรนด์ ลองบอกลักษณะที่อยากได้               | Only a brand's name was left. Say what it should look like instead.                               |

**When the draft fails.** One line, and "ลองอีกครั้ง" / "Try again" where the last column says so. The lines for no connection, no AI key, signed out and "this project can no longer be opened" are the chat's own (`business.chat.errors.*`), with "try again" in place of "send it again".

| Cause                                         | Thai                                                               | English                                                                             | Again |
| --------------------------------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------------- | ----- |
| The call failed, took too long, broke a check | AI ร่างข้อเสนอไม่สำเร็จในครั้งนี้                                  | AI could not draft a proposal this time.                                            | Yes   |
| The draft says what the node says already     | AI ได้ข้อความเหมือนเดิม ลองบอกให้ชัดขึ้นว่าอยากเปลี่ยนอะไร         | AI came back with the same words. Say more about what should change.                | No    |
| Hour or day limit                             | คุณขอแก้ครบจำนวนที่กำหนดแล้ว ขอได้อีกหลังเวลา {time} น.            | You have reached the limit for changes. You can ask again after {time}.             | Yes   |
| Spend cap                                     | เวิร์กสเปซนี้ใช้งบ AI ของเดือนนี้ครบแล้ว ขอแก้ได้อีกครั้งเดือนหน้า | This workspace has used its AI budget for this month. You can ask again next month. | No    |
| Limits cannot be checked                      | ตอนนี้ยังร่างให้ไม่ได้ รอสักครู่แล้วลองอีกครั้ง                    | A draft cannot be made right now. Wait a moment, then try again.                    | Yes   |

**The chat around it.** The approved prototype's words, now that they are true:

| Place                                     | Thai                                                                                                      | English                                                                                                              |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Empty, first line                         | ถามหรือสั่งแก้ได้ทั้งรายโนดและทั้งแบรนด์                                                                  | Ask, or ask for a change, about one node or the whole brand                                                          |
| Empty, second line                        | เลือกโนดก่อนเพื่อคุยเรื่องโนดนั้น ถ้าไม่เลือก จะเป็นการคุยเรื่องทั้งแบรนด์ ทุกการแก้จะเป็นข้อเสนอก่อนเสมอ | Pick a node to talk about it. With none picked, the talk is about the whole brand. Every change is a proposal first. |
| Field, on a node AI can change now        | ถามหรือสั่งแก้ {node}                                                                                     | Ask about {node}, or ask for a change                                                                                |
| Field, the whole brand                    | ถามหรือสั่งแก้ทั้งแบรนด์                                                                                  | Ask about the whole brand, or ask for a change                                                                       |
| Field, any other node                     | the words of ORV-369: they promise no change                                                              | the same                                                                                                             |
| Third starter, on a text node             | ขอแบบที่สั้นลง                                                                                            | Make it shorter                                                                                                      |
| Third starter, on personality             | ขอบุคลิกที่อบอุ่นขึ้น                                                                                     | Make it warmer                                                                                                       |
| Third starter, on colour                  | ขอสีหลักที่อุ่นขึ้น                                                                                       | A warmer main colour                                                                                                 |
| Third starter, on the logo and mood board | ขอแบบที่เรียบกว่านี้                                                                                      | Make it simpler                                                                                                      |

## 5. Look, keys and speech

- **Ground and line:** the tray of a node, the component token that section 8.2 row 1 of the build map asks for, with its hairline. Radius `shape.media.radius` (16). Padding 12, 8 between the parts, 12 over the facts. Facts at 12 px or more. No shadow: the chat box has one.
- **A card that is done with** keeps its title and its texts in quiet ink. Facts and buttons go, one line comes. It never disappears, so the conversation still reads.
- **Motion:** none of its own. The spinner is the chat's, and stands still under reduced motion.
- **Keys:** Tab goes through "ไม่ใช้" and "ใช้ข้อเสนอนี้" in this order. After "use" the focus stays on the button while it saves, then goes to "ดูบนกระดาน"; after "not this one", to the chat's field. A card that opens by itself never takes the focus.
- **Speech:** the card is a `group` named by its title and holds one polite status region, there from the start. It says "ข้อเสนอสำหรับ {node} พร้อมแล้ว" / "The proposal for {node} is ready", then the line of the state it enters. The arrow between two values is hidden from it, and each value has its label.
- **Narrow:** at 360 px the two buttons share the row, each half; a cost that does not fit wraps inside its button.

## 6. What differs from the prototype, and why

| In the prototype                                 | Here                                              | Why                                                           |
| ------------------------------------------------ | ------------------------------------------------- | ------------------------------------------------------------- |
| A text proposal shows the new text only          | The text the node has now stands over it          | ORV-369 comment 11517: old and new value before the press     |
| "โนดที่จะล้าสมัย"                                | "โนดที่จะต้องดูใหม่"                              | One word for one thing, ORV-366                               |
| "ไม่มี การแก้นี้ไม่เรียกโมเดล"                   | "ใช้ข้อเสนอนี้ไม่มีค่าใช้จ่าย"                    | The draft itself did call a model; only using it is free      |
| The title names the change ("สีหลักที่อุ่นขึ้น") | The title names the node, P2 says what was asked  | Such a title would be one more text from AI that can be wrong |
| Facts at 12.5 px, buttons 30 px                  | 12 px at least, 32 px                             | `DESIGN.md`                                                   |
| After the press: "ดูโนดที่เปลี่ยน", one node     | "ดูบนกระดาน", with the nodes that are out of date | ORV-369 comment 11517 (C10)                                   |

## Changelog

- v1 (2026-12-25): first version.
