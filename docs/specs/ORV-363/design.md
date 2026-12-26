---
issue: ORV-363
spec: docs/specs/ORV-363/spec.md v3
tech: docs/specs/ORV-363/tech.md v1
version: 1.0
date: 2026-12-24
author: designer
---

# ORV-363 design: three colours from your own words

For task U2. "Panel design" is `docs/specs/ORV-367/design.md`, "run design" is `docs/specs/ORV-368/design.md`. Pictures: section 12.

## 1. The decision in short

**A colour is shown as a colour, not as a setting.** In the panel each offer is a paint chip: a large field of the colour with its name on it, and under it the value, the press and the reason. On the board the Colour card is a palette sheet, as in the prototype: one large field with the name, and the other parts in strips with their values on them.

- **Nothing of ours competes with it.** The cautions are grey lines, the three presses are the same grey, and there is no star, score or "best". The first offer says only "ใช้ไปก่อน" / "Used for now".
- **One look for every colour,** drafted, picked, given, or worked out by rules. Only the first line of the card says who made it.
- **Nothing new to build with:** `Panel`, `RowList`, `Row`, `Button`, `Badge`, `Collapsible`, `Skeleton`, `Field`. No token, recipe or library component changes.
- **One emphasis plane.** With a step open the page has no violet plane; the list brings it back. The colour field is the customer's data and never a `Card` of ours.

## 2. An offer in the panel

| #   | Part             | Decision                                                                                                                                                                                                                                   |
| --- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| O1  | The group        | `Panel role="group"`, named by its first line (`offered`). Each offer is a `Row` of a `RowList`, as the drafted core ideas are, with no padding of its own (`p-0!`) and clipped to its corners                                             |
| O2  | The colour       | The hex over the whole width of the tile, 112 px high at the least. The name stands at its foot, `text-heading-md`, in the brand's own text colour, so the field also shows that text reads on it. A long name wraps and the field grows   |
| O3  | "ใช้ไปก่อน"      | `Badge` `sm` at the top start of the field, on offer 1, until the person has a colour                                                                                                                                                      |
| O4  | Value and press  | One row under the field: the hex with a copy glyph (one ghost `sm` button) at the start, "ใช้สีนี้" at the end, `secondary` on all three                                                                                                   |
| O5  | Who, from what   | `from`, small and grey: the AI label and the answer the words are from                                                                                                                                                                     |
| O6  | The reason       | One sentence in primary ink. The person's own words stand in quote marks and weight 500. When the reason already holds them they are marked where they are, else they come first                                                           |
| O7  | The cautions     | A grey line each with an info glyph, in this order: close to status colours, crowded, Thai culture. No amber and no box: six of the twelve colour families carry the first line, and an amber box would sit beside the colour being judged |
| O8  | Source of a line | `culture.source` stands once under the group, only when an offer has a culture line                                                                                                                                                        |

**Widths.** The layout follows the group's own width, not the window's.

| Panel                                | An offer                    | Layout                                                                                                                                  | In the first view, 1280 by 800  |
| ------------------------------------ | --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| 480, the side width                  | 402 wide, 238 to 317 high   | One under the other                                                                                                                     | Offer 1 whole, offer 2's colour |
| Half: 640, its widest today, or more | 179 wide at 640, 205 at 764 | Side by side from a group of 34rem: one height, field 160 px, the press as wide as the tile under the value. Two offers share the width | All colours, values and presses |
| 360, the dialog                      | 282 wide, 285 to 365 high   | One under the other                                                                                                                     | Offer 1 whole, offer 2's press  |

With two offers the line says 2. No empty place, no excuse.

## 3. The Colour card on the board

| #   | Part                         | Decision                                                                                                                                                                                                                                                 |
| --- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| N1  | First line                   | As on every card (run design, section 6), with the words of section 7                                                                                                                                                                                    |
| N2  | Field                        | The main colour, 84 px at the least. The name in `text-heading-md` on one line that ends in an ellipsis; under it its hex at the start, "ตัวอักษร" with the text colour's hex at the end. A typed colour has no name: its hex stands large in that place |
| N3  | Strip for light              | Text, grey, lines, background: a label over the hex, each on its own colour                                                                                                                                                                              |
| N4  | Band                         | "บนพื้นเข้ม", the main colour for dark grounds with its hex and its text colour's hex                                                                                                                                                                    |
| N5  | Strip for dark               | The same four, hex alone                                                                                                                                                                                                                                 |
| N6  | The mat                      | A `Panel` with 2 px round the parts and between them, as the prototype's strip has. The card takes `pad: "media"`, so the sheet is 304 of the card's 320 px; the first line keeps its place with 8 px of its own                                         |
| N7  | Small text on a brand colour | Black or white, whichever reads better: never under 4.58 to 1 on any colour, measured over a grid. The name takes the brand's own text colour: 4.25 at the least, and at 24 px it needs 3                                                                |
| N8  | Thai marks                   | The one-line name keeps 4 px over and 2 px under it inside its cut box, so "ปี๊บฎุญฐู" stays whole                                                                                                                                                       |
| N9  | "Next step" on this card     | The field stays with the name and both values, the strips leave, the tile stands under it. So on Colour the tile no longer takes the draft's place                                                                                                       |

A full card is 253 px high, 251 with the tile. Today it is 201 at the most, so **four cards move down**, and Colour stays where it is:

| Card (`BUSINESS_POSITIONS`, y) | Today | New |
| ------------------------------ | ----- | --- |
| Core idea                      | 220   | 250 |
| Name                           | 450   | 480 |
| Logo type                      | 400   | 470 |
| Logo mark                      | 200   | 270 |

Measured on the sample brand in ten states and both languages: with today's places the line from Core idea to Logo mark runs behind the taller card, and the one from Competitive frame through Core idea's title. With the new ones every line stays 12 px or more clear of the cards and titles of stage 03, Core idea and Name; only the line behind Name is still there, as today. The price: at 1280 px the six brand cards stand at 0.57 in place of 0.59. The whole board on a window of 2560 by 1318 keeps its 0.64.

**The two lines into Colour become solid** (`input`), as the logo's are, because a model drafts the colour now. For a colour of the rules they stay dotted.

## 4. Every state

The body's order never changes: the offers or the colour's values, then the own colour, then the comparison.

| State                                 | First line of the card                            | The card holds                                  | Slot and body of the panel                                                                                |
| ------------------------------------- | ------------------------------------------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Being made, nothing there yet         | `mark.making`                                     | One grey block in the ring, the size of a sheet | Spinner in the slot; three grey fields where the offers will stand                                        |
| Being made again                      | The same                                          | **The colour it has,** in the ring              | The body stays as it was                                                                                  |
| A draft                               | Pill, then the gate, or "รอให้คุณเลือก"           | The sheet of offer 1                            | The offers                                                                                                |
| Picked                                | Check, "AI ร่าง คุณเป็นคนเลือก"                   | Its sheet                                       | Its values (section 5). The other offers fold under `others`, with their colours on the closed face       |
| Given by the person                   | Check, "คุณกำหนดเอง"                              | Its sheet, the hex in the name's place          | The same, with the cautions of a typed colour                                                             |
| Worked out by rules                   | Check, "ได้จากกฎที่กำหนดไว้"                      | Its sheet, the family word in the name's place  | Its values; the cost line, "ให้ AI เสนอสี" and the own colour; today's parts under `all`                  |
| Out of date                           | Pill, `openAgain`                                 | **Unchanged, at full strength**                 | The slot has `again` with the price. `keep` stands under the reason                                       |
| Out of date, new offers wait          | Pill, `openNew`                                   | Unchanged                                       | The new offers first, led by the colour in use (section 5)                                                |
| Could not be made, nothing there      | Pill, "เปิดเพื่อลองอีกครั้ง", or the time to wait | Nothing                                         | `failed` and "ลองอีกครั้ง" in the slot. The own colour is the one primary, and the next step names it too |
| Could not be made again               | As before the try                                 | Unchanged                                       | `failed` under the slot's lines                                                                           |
| No colour, AI can be asked            | `none`                                            | The two grey strips, when the brand has them    | The cost line, "ให้ AI เสนอสี" (`intent`), the own colour; then the values of the greys                   |
| No colour and no personality at all   | Today's "รอ บุคลิกของแบรนด์ ก่อน"                 | Nothing                                         | `needsPersonality`; the own colour, primary                                                               |
| A colour, and the personality skipped | As for a draft or a pick                          | Field and band alone                            | Two rows of values, and `restWaits`                                                                       |

## 5. Details

**The values in the panel.** The field with the name, 112 px; the reason; the cautions; then one `Row` for each part: its name, its value on light, its value on dark, each a 24 px sample with a copy button. Under a group of 30rem the name stands over its two values. In a column too narrow for the sample, the value and its copy button side by side, the sample stands above them. The last line says who made the rest: `rest`, or `business.label.byRule` for a colour of the rules. A copy button is a control of ours, so it stands on our ground: on the brand's colour its focus line could get lost.

**A new round beside a pick (row 11).** The card, the logo and the book do not change. In the panel the group opens with `round`, then one `Row`: a 40 px sample, the name, `inUse`, and `keep` at its end. So the old colour and the new ones are compared in one place. An offer with the hex in use is not shown twice. `keep` saves the same pick again and clears the mark.

**Your own colour (row 4).** "ใส่สีของคุณเอง" opens the field in its place, with "บันทึกสีของฉัน" and "ยกเลิก". A missing # is added and small letters are fine. A 96 by 40 px sample stands at the field's end once the value is whole, never before. After the save the colour takes the sheet and the values as a pick does. A typed colour is never refused; two more cautions can stand under it, `hardToRead` and `faint`.

**Compare with competitors (row 3).** With no list it is one closed line with "ยังไม่ได้เทียบกับสีคู่แข่ง" under it, and pressing it opens today's editor in place of the body; cancel comes back to the line. With a list it is a closed `Panel` whose face says the result: `fail.crowded`, or `own.check.crowd` when nothing is crowded. In it: today's list, the crowded groups, the rule, `compareThin`, and "แก้ไขสีของคู่แข่ง". In the editor `compareNote` takes the place of today's note, for a first list too.

**When it fails (row 6).** `failed` is the only failure line of this step, whatever the cause, and it stands in the slot. A failed press of "ใช้สีนี้" shows in that offer's own tile, under the press (panel design, 5.1).

**After the try (ORV-374).** Once the Colour node holds a colour, a colour claim older than the person's newest answer on the personality, the core idea or the colour itself gives no `failed` line and no time to wait; an empty node keeps the `failed` line. While the person tries the colour again, "หยุด" stands when the run has a step to take after it. It is not there for a colour of the rules with nothing else left.

**A brand saved before this card (row 7).** With competitors' colours: its colour as a sheet and as values. `all` holds today's checks, reasons, rule ids, second colour, 35 roles and labels, unchanged and closed; the lead samples of the main colour leave it, because the field shows them. With no competitors' colours: `none`, its greys and background as values, and the two ways on. With an own colour: that colour alone.

## 6. Focus, copy, motion

- Opened from the list or from "next step", with a draft and no colour yet: focus on the first "ใช้สีนี้" (`data-next-action`), with the group at the top of the body (`data-next-subject` is on the group). In every other state focus goes to the scroll region.
- **While a press is saved** it loads with `business.positioning.saving` and every other press is inert, as on the drafted ideas. "ให้ AI เสนอสี" loads with `asking` until the step reads as being made. After a pick, `keep` or an own colour, focus goes to the scroll region at its top; the check in the slot and the sheet on the card say that it is done.
- The mark lines under the slot ("ยังไม่ได้ตรวจทานกับ", "ชั่วคราว") stay as they are.
- **Copy:** focus stays, the glyph is a tick for 2 s, and `copied` is said once. A field, a strip and a band are hidden from a screen reader but for the name and the main hex; the values are read in the panel.
- **The run.** The step `color` takes the logo's frame from its start (run design, section 4), so there is one glide after the brand draft and none between the colour and the logo. A sheet fades in as every card does.

## 7. Words

`business.color.*`, new:

| Key               | Thai                                                                     | English                                                                                                 |
| ----------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `ask`             | ให้ AI เสนอสี                                                            | Suggest colours                                                                                         |
| `asking`          | กำลังเสนอสี                                                              | Suggesting colours                                                                                      |
| `askNote`         | AI จะเสนอสองถึงสามสีจากคำที่คุณเขียนไว้ ใช้งบ AI ของเดือนนี้ราว {amount} | AI suggests two or three colours from your own words. It uses about {amount} of this month's AI budget. |
| `offered`         | AI เสนอ {count} สีจากคำของคุณ เลือกหนึ่งสี หรือใส่สีของคุณเอง            | AI suggested {count} colours from your words. Pick one, or give your own.                               |
| `from`            | AI ร่างจากคำตอบ: {field}                                                 | Drafted by AI from: {field}                                                                             |
| `use`             | ใช้สีนี้                                                                 | Use this colour                                                                                         |
| `usedForNow`      | ใช้ไปก่อน                                                                | Used for now                                                                                            |
| `takesPlace`      | สีแรกที่ AI เสนอจะใช้แทนสีที่มีอยู่ไปก่อน จนกว่าคุณจะเลือก               | The first colour AI suggests takes the place of the one you have, until you pick one.                   |
| `status`          | สีนี้ใกล้กับสีแจ้งสถานะในแอป ถ้าจะทำแอปควรแยกให้ต่างกัน                  | This is close to status colours in apps. Keep them apart if you build one.                              |
| `hardToRead`      | ตัวอักษรเล็กบนสีนี้อ่านยาก ใช้ตัวใหญ่ หรือเลือกสีที่เข้มกว่านี้          | Small text is hard to read on this colour. Use large text, or pick a deeper colour.                     |
| `faint`           | สีนี้จางเมื่ออยู่บนพื้นสว่าง อย่าใช้กับตัวอักษรหรือเส้นบาง               | This colour is faint on a light background. Do not use it for text or thin lines.                       |
| `failed`          | เสนอสีให้ไม่ได้ในตอนนี้ ใส่สีของคุณเองได้เลย                             | We could not suggest colours now. You can give your own.                                                |
| `others`          | สีอื่นที่ AI เสนอไว้                                                     | Other colours AI suggested                                                                              |
| `round`           | AI เสนอสีใหม่ให้แล้ว สีที่คุณเลือกไว้ไม่เปลี่ยน จนกว่าคุณจะเลือกสีอื่น   | AI suggested new colours. Yours stays until you pick another one.                                       |
| `inUse`           | สีที่ใช้อยู่                                                             | The colour in use                                                                                       |
| `keep`            | ใช้สีเดิมต่อ                                                             | Keep this colour                                                                                        |
| `again`           | เสนอสีใหม่ ราว {amount}                                                  | Suggest again, about {amount}                                                                           |
| `openAgain`       | เปิดเพื่อเสนอสีใหม่                                                      | Open for new colours                                                                                    |
| `openNew`         | มีสีใหม่ให้เลือก                                                         | New colours to pick from                                                                                |
| `none`            | ยังไม่มีสีหลัก                                                           | No main colour yet                                                                                      |
| `compare`         | เทียบกับสีคู่แข่ง (ไม่บังคับ)                                            | Compare with competitors' colours (optional)                                                            |
| `compared`        | เทียบกับสีคู่แข่ง                                                        | Compared with competitors' colours                                                                      |
| `compareNote`     | เทียบสีของคุณกับแบรนด์ที่บันทึกตรงนี้ สีที่เลือกไว้ไม่เปลี่ยน            | Your colour is compared with the brands you save here. The colour itself stays.                         |
| `compareThin`     | คุณระบุคู่แข่ง {count} ราย ถ้าน้อยกว่า 3 ราย ผลเทียบบอกได้ไม่มาก         | Competitors you gave: {count}. With fewer than 3, the comparison says little.                           |
| `rest`            | สีตัวอักษร เส้น และพื้นหลัง คำนวณด้วยกฎจากบุคลิกของแบรนด์ ไม่ได้ใช้ AI   | The text, line and background colours are worked out by rules from your brand's personality, not by AI. |
| `restWaits`       | บอกบุคลิกของแบรนด์ก่อน แล้วจะได้สีตัวอักษร เส้น และพื้นหลัง              | Describe your brand's personality to get the text, line and background colours.                         |
| `all`             | สีครบชุดและที่มา                                                         | All the colours and where they came from                                                                |
| `copy`            | คัดลอก {hex}                                                             | Copy {hex}                                                                                              |
| `copied`          | คัดลอก {hex} แล้ว                                                        | Copied {hex}                                                                                            |
| `copyFailed`      | คัดลอกไม่ได้ เลือกข้อความแล้วคัดลอกเอง                                   | Could not copy. Select the text and copy it yourself.                                                   |
| `on.light`        | บนพื้นสว่าง                                                              | On light                                                                                                |
| `on.dark`         | บนพื้นเข้ม                                                               | On dark                                                                                                 |
| `part.main`       | สีหลัก                                                                   | Main colour                                                                                             |
| `part.onMain`     | ตัวอักษรบนสีหลัก                                                         | Text on it                                                                                              |
| `part.text`       | ตัวอักษร                                                                 | Text                                                                                                    |
| `part.grey`       | ตัวอักษรสีเทา                                                            | Grey text                                                                                               |
| `part.greyShort`  | สีเทา (on the card)                                                      | Grey (on the card)                                                                                      |
| `part.lines`      | เส้น                                                                     | Lines                                                                                                   |
| `part.background` | พื้นหลัง                                                                 | Background                                                                                              |

"สีหลัก", "ตัวอักษรบนสีหลัก", "พื้นหลัง", "บนพื้นสว่าง" and "บนพื้นเข้ม" are the Brand Book's own words (ORV-361); whichever merges second reads the first one's keys. No-break spaces hold "ใช้งบ AI ของเดือนนี้ราว {amount}" and "ไม่ได้ใช้ AI" together.

Other keys:

| Key                               | Thai                                          | English                                                               |
| --------------------------------- | --------------------------------------------- | --------------------------------------------------------------------- |
| `business.next.pickColour`, new   | เลือกหนึ่งสีจากที่เสนอไว้                     | Pick one of the colours                                               |
| `color.own.give`, Thai changed    | ใส่สีของคุณเอง                                | Give your own colour                                                  |
| `color.needsPersonality`, changed | บอกบุคลิกของแบรนด์ก่อน แล้ว AI จะเสนอสีให้ได้ | Describe your brand's personality first, then AI can suggest colours. |

The next step on Colour is `business.next.pickColour` with a draft, `ask` with none, and `own.give` when a try has failed or AI cannot be asked.

## 8. Sentences that stop being true

Keys are under `business.color` unless they say more.

| Key                                                                              | Says today                                                        | From this card                                                                                              |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `own.label`                                                                      | "...ไม่ได้มาจากกฎ และไม่ได้แทนที่ผลของกฎ"                         | Goes. It is the brand's colour now, and the first line says "คุณกำหนดเอง"                                   |
| `own.noPalette`                                                                  | "...ยังสร้างชุดสีครบจากสีของคุณไม่ได้"                            | Goes. The small palette is there                                                                            |
| `own.family`, `own.check.feedback`, `.text`, `.page`, `own.ink.*`, `own.notRun*` | Four checks with ratios                                           | Go. A caution says it, only when there is one. `own.check.crowd` stays as the good result of the comparison |
| `waitsForLineup`                                                                 | "สีประจำแบรนด์รอสีของคู่แข่งจากคุณ"                               | Goes                                                                                                        |
| `palette.signatureRolesOpen`                                                     | "สี {count} รายการ... ยังรอสีประจำแบรนด์"                         | Goes. Those roles are not built from this colour, and nothing says they are                                 |
| `bothCrowded`, `bothCrowdedNext`                                                 | "...จึงยังไม่เลือกสีประจำแบรนด์"                                  | Go. The step says `none` and offers the two ways on                                                         |
| `needsPersonality`                                                               | "...เพราะกฎสีอ่านค่าจากบุคลิก"                                    | New words, and no longer the next step's reason (N12 goes)                                                  |
| `notDecided`, with `business.next.stopped`                                       | "เวอร์ชันนี้ไปต่อจากสีไม่ได้"                                     | X2 goes. A colour can always be given                                                                       |
| `give`                                                                           | "ระบุสีของคู่แข่ง" as the next step (N13) and the primary button  | Goes. `compare` opens the editor                                                                            |
| `lineupChange.note`                                                              | "กฎสีจะคำนวณใหม่..."                                              | True for a colour of the rules only; else `compareNote`                                                     |
| `lineupThin`                                                                     | "...ควรอ่านสีประจำแบรนด์อย่างระวัง..."                            | The same; else `compareThin`                                                                                |
| `hypothesis`, `because.*`, `palette.*`, `checks.*`, `fail.*` but `fail.crowded`  | The rules' set of 35 colours and its checks                       | Only under `all`, for a colour of the rules                                                                 |
| `business.label.byRule` on Colour                                                | "คำนวณด้วยกฎ... ไม่ได้ตัดสินโดย AI"                               | For a colour of the rules only; else `rest`                                                                 |
| `business.mark.rules`, `mark.assumed`, `mark.notCompared` on Colour              | "ร่างด้วยกฎ", "ตอบคำถามเพื่อยืนยัน", "ยังไม่ได้เทียบกับสีคู่แข่ง" | Leave the card and the fields. AI drafts it and nothing is asked. `notCompared` stands only under `compare` |
| `business.state.partly` on Colour                                                | "ได้จากกฎที่กำหนดไว้บางส่วน"                                      | `none`                                                                                                      |
| `familyOnly`, in the guidebook                                                   | "เป็นกลุ่มสี ยังไม่ใช่ค่าสีสุดท้าย"                               | Goes. The guidebook shows the values                                                                        |
| `business.question.lineup`, as the guidebook's open question                     | Asks for competitors                                              | Goes there. It stays the title of the editor                                                                |

## 9. Files

`examples/` is `packages/design-system/src/examples/`. The stories and tests beside each file go with it.

| File                                                                    | What changes                                                                                                                                                                            |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `examples/color-sheet.tsx` (new)                                        | The field, the card's sheet, the rows of values, the copy button, the quiet cautions. One file for the card and the step: `node-mark.tsx` reads `color-view.tsx`, so it cannot go there |
| `examples/color-view.tsx`                                               | The body of sections 2, 4 and 5. `OwnBlock` and `SignatureLead` go                                                                                                                      |
| `examples/node-mark.tsx`                                                | Colour's words in the first line, the slot and `chosenDraft`; the sheet in place of `ColorDraft`; the grey block; a colour stays while it is made again                                 |
| `examples/business-board.tsx`                                           | The sheet for every colour in place of the strip of five, the field over the "next step" tile, the frame of the step `color`                                                            |
| `examples/business-graph.ts`                                            | Four places, `pad: "media"` while there is a sheet, the meaning of the two lines                                                                                                        |
| `examples/foundation-view.tsx`                                          | Colour's line `data-ask` leaves the head                                                                                                                                                |
| `examples/next-step.ts`, `business-text.ts`                             | The three actions; N12, the old N13 and X2 go, with the helpers nothing reads any more                                                                                                  |
| `examples/guidebook.tsx`, `guidebook-text.ts`                           | The colour's name, its six values and who made it, if ORV-361 has not replaced the page by then                                                                                         |
| `src/i18n/messages/th.ts`, `en.ts`, `src/i18n/business-strings.test.ts` | Sections 7 and 8                                                                                                                                                                        |
| `examples/expression-fixtures.ts`                                       | One view for each row of section 4                                                                                                                                                      |
| `apps/web/app/business/[projectId]/ProjectBoard.tsx`                    | Pick, keep and own through `onEnter`; ask through `runStep` with `by: "person"`                                                                                                         |

**Left alone:** the editor of competitors' colours with `LineupImage`; `Phrases`, `Strip`, `ChecksPanel`, `RolesPanel` and `DecisionLine`; `step-panel.tsx`, `run-line.tsx`, `logo-mark-view.tsx` (ORV-364 has its words), `typography-view.tsx`; `knowledge-palettes.tsx`, the team's page about the rules' sets; the prototype; every component, recipe and token.

## 10. What U2 needs from U1

1. **The pick's own draft and option** on `carried`, or null when the server would refuse them (a draft of an earlier intake). Without it `keep` can only send the hex, and the colour would lose its name and its AI label.
2. **`hardToRead` and `faint`** beside `status`, from the `text` check and the light `page` check of a typed colour. Tech section 3 promises these two cautions, and `carried` does not hold them yet. Both are false for every offer.
3. **`swatchInkOf(hex)`**, black or white, for N7, with a grid test at 4.5. A screen then holds no colour value of its own.

`brandPaletteOf` is exported already and gives the ink of an offer's name.

## 11. Decisions for the main session

**Settled on 2026-12-24 (G2 under the owner's POC delegation):** D1 as recommended, the four cards move. D2 as read. D3 waits for ORV-372. D4 goes to whichever merges second. The dark values in the pictures follow the rule before the change of tech section 4: `#2F6B4F` now gives `#59B68B` on dark.

- **D1. Four cards move.** Recommended, for the reasons in section 3. The other way is a card of 200 px at today's places: it holds the field and the light strip, and the dark values stay in the panel.
- **D2. "Half".** The panel stops at 640 px today (panel design, L3), so I read "half" as 640 and as half of a larger window. Nothing here depends on it: the offers go side by side by the width they get.
- **D3. No line runs from Core idea to Colour,** although a colour rests on it and goes out of date with it. Lines come from the engine (`FOUNDATION_REQUIRES`), which also decides what waits, so it is not a drawing change. Recommended: leave it here and settle it with ORV-372.
- **D4. The chat (ORV-369)** lists competitors' colours as missing on Colour and reads `own`, which leaves the view. One change in `chat-board.ts`, by whichever merges second.

## 12. Pictures

In `docs/specs/ORV-363/mock/`. A mock: scratch copies of the ORV-374 board with these changes, on the real components, tokens and strings. The states come out of the engine's own `toBusinessView` on this branch, with the switches of task U1 set by hand in a scratch copy. **No AI wrote or drew anything:** the tea shop, its colours, names and reasons are typed samples, and the logos are drawn by hand in SVG. The steps stand in the order of ORV-364.

| Files                                                                                     | Show                                                                      |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `offers-1280-` `th` or `en`, `light` or `dark`                                            | three offers in the panel, the card with a draft and the "next step" tile |
| `picked-1280-` `th` or `en`, `light` or `dark`                                            | a picked colour in the panel and on its card                              |
| `board-drafted-1280-th-light`, `board-drafted-1280-th-dark`, `board-picked-1280-en-light` | the board after the run, and with a picked colour                         |
| `offers-360-th-light`, `offers-360-en-dark`, `picked-360-th-light`                        | on a phone                                                                |
| `half-1280-en-light`, `half-1600-th-dark`, `half-picked-1280-th-light`                    | the panel at 640 and at half of a 1600 px window                          |
| `nodes-th-light`, `nodes-en-dark`                                                         | the card in twelve states                                                 |
| `two-1280-th-light`, `long-1280-en-dark`                                                  | two offers; a name, reason and quote near their longest                   |
| `round-1280-th-light`, `changed-1280-en-light`                                            | new offers beside a pick; out of date                                     |
| `own-1280-en-light`, `own-field-1280-th-light`                                            | a typed red with its cautions; the field with its sample                  |
| `failed-1280-th-light`, `making-1280-en-dark`                                             | could not be made; being made                                             |
| `rules-1280-th-light`, `before-1280-en-light`                                             | saved before this card, with and without competitors' colours             |
| `end-1280-th-light`                                                                       | the foot of the step: other offers, own colour, comparison with a list    |

Not in the pictures: the copy tick, `culture.source` under a group, `all` opened, the editor of competitors' colours, a failed pick, and the ring around a colour made again.

## 13. Visual QA

- [ ] The panel at 480, 640 and 360, Thai and English, light and dark: one start edge for name, value, reason and caution; side by side, one height and the presses on one line.
- [ ] The card at 0.57 and at 1: no value cut, no name's mark cut, the first line on one line in both languages.
- [ ] No line behind the Colour card in any state of section 4, a short logo card included.
- [ ] A pick: the values at the top, the check in the slot, the sheet on the card, the logo's colour as it was.
- [ ] A new round beside a pick: the card has not changed; `keep` clears the mark, a new pick changes the card.
- [ ] A very pale, a very dark and a mid red own colour: every text on it reads, and nothing is refused.
- [ ] One lime button, one inverse tile and at most one primary on the page in every state; no violet plane while a step is open.
- [ ] No middle dot, no long dash, no word such as "best" or "right for you" near a colour.

## 14. As built (ORV-389)

- The card holds the colour as one field (N1, N2, N7 and N8). The sheet, the four moved cards, the strips of greys, the solid lines and the tile under the field (N3 to N6, N9) follow with the new nodes; until then the "next step" tile takes the field's place, as it took the draft's.
- `takesPlace` is the line a brand saved before is told before the press (ORV-389 row 13).
- The guidebook's colour entry names the colour, its six values and who made each part, so colour values show there (the "no colour value shows" rule of ORV-302 no longer holds for that entry). The guidebook is a document with no control, so its values have no copy button.
- The line about the personality (`needsPersonality`) stands only while the personality is what the step waits for, not while it waits for Positioning.
- A gated palette of the rules shows no value in the step (`palette-status-1`).
- The caution lines break between Thai phrases (`Phrases`), as the alerts they replace did.
- "Drawn from" has the 40 by 24 px swatch in front of the hex, and a black and white picture takes the label "Brand colour" (ORV-364 sign-off S3 and S4). The ellipsis of a cut answer (S1 of the same record) is not built.
