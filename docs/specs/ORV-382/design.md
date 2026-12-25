---
issue: ORV-382 (https://tpetkaew.atlassian.net/browse/ORV-382)
spec: docs/specs/ORV-382/spec.md
version: 1.1
date: 2026-12-25
---

# ORV-382 design: arranging the board, notes, and undo

The owner approved the clickable prototype on 2026-12-25 (ORV-110 comment 11540) and asked for its look with the components we have (comment 11542). This record measures the parts of it that this card builds, names the component that carries each, and says what that component still lacks. ORV-383 and ORV-372 build on it.

- `mock/note-dark.webp`, `mock/note-light.webp`: the first five states of a note, Thai and English. `mock/note-long.webp`: 500 letters
- `mock/tools-dark.webp`, `mock/tools-light-en.webp`: the rail, the bar at the bottom left, three menus, the answers
- `mock/moving-dark.webp`, `mock/moving-light.webp`: one card while it is dragged, and several picked with a box
- `mock/toast.webp`: our `Toast` as it is, and with the change of section 5

**How to read it.** The names of the prototype's colours and radii are mapped to tokens in `docs/context/canvas-prototype-build-map.md` (on branch `claude/project-thread-ihr4pl`, not in `develop` yet) section 8.1. Two of its rows hold here too: no text under 12 px and controls of 32 px (8.2, row 4), and reading text on a line height of 1.7 (row 6). The pictures were drawn before the designs of ORV-379 and ORV-380 were pushed. **Check:** where those two define a bar, a header, a tray or a picked card, theirs holds and only the differences below are this card's.

## 1. The note

`CanvasNode` of kind `note`, `own: true`, with a `Textarea` as its body.

| Part     | Measure                                                                                             | From                                                                           |
| -------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Card     | 240 px wide, radius 24, padding 8, gap 6, a 1 px line                                               | `size.node.sm` and the frame of ORV-380                                        |
| Ground   | `port.profile` at 14 % over `surface.card`: `#3D342A` dark, `#F6E4DD` light. Solid                  | Two component tokens of its own (section 6)                                    |
| Header   | The icon tile, "โน้ตของคุณ" / "Your note", the menu button                                          | ORV-380. No state badge, no run time                                           |
| Text     | On a tile in the tray's colour, radius 12, padding 10 by 12. At least 3 lines (84 px), at most 24   | `type.body-sm`, 14 px on 1.7. The tile is ORV-380's tray, not the card         |
| Foot     | 12 px, `text.secondary`. Left "ไม่ส่งให้ AI" / "Not sent to AI", right the counter, never two lines | The small step ORV-379 adds. Tabular figures                                   |
| Too long | A line of its own above the foot, 12 px in `feedback.danger.fg`                                     | "ยังไม่บันทึก ข้อความยาวเกินไป" / "Not saved. The text is too long."           |
| Deleted  | A callout above the text, `feedback.warning.surface`, radius 12, padding 10 by 12, two small pills  | "โน้ตนี้ถูกลบจากอีกหน้าหนึ่งแล้ว" / "This note was deleted in another window." |

| State                    | Card               | Tile                                                            | Foot                                                                                                                                                                                                            |
| ------------------------ | ------------------ | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| New                      | Picked             | The field's focus shape. "พิมพ์โน้ตของคุณ" / "Write your note"  | Left only                                                                                                                                                                                                       |
| Writing                  | Picked             | The focus shape                                                 | With the counter, "36 / 500"                                                                                                                                                                                    |
| At rest                  | No other mark      | No line                                                         | Left only                                                                                                                                                                                                       |
| Too long                 | Picked while typed | A line in `feedback.danger.fg`, which stays when the focus goes | The line above, and the counter in the same colour, which stays until the text fits                                                                                                                             |
| Deleted, words unsaved   | No other mark      | The words, which can still be read and copied                   | "ใส่กลับ" / "Put it back" and "ลบ" / "Delete" in the callout                                                                                                                                                    |
| No room, words unsaved   | No other mark      | The words, which can still be read and copied                   | The same callout: "ยังไม่บันทึก กระดานนี้มีโน้ตครบ 50 ใบแล้ว ลบใบอื่นก่อน" / "Not saved. This board already holds 50 notes. Delete another one first." with "บันทึกอีกครั้ง" / "Save again" and "ลบ" / "Delete" |
| Refused, a fault of ours | No other mark      | The words, which can still be read and copied                   | The line above the foot, as for a text too long: "ยังไม่บันทึก คัดลอกข้อความไว้ก่อนโหลดหน้าใหม่" / "Not saved. Copy the text before you reload the page."                                                       |

- **It grows with its text** up to 24 lines and scrolls inside after that (`nowheel` on the field only then, so the wheel still moves the board over a short note). 500 letters are 21 lines and 580 px in Thai, 19 lines and 532 px in English, so a note inside the bound never scrolls.
- **Keys in the field.** Escape leaves the field and keeps the note picked; from there Delete deletes it and the arrow keys move it. A second Escape lets go.
- **A drag starts anywhere but on the field,** which is `nodrag`. On a finger the header is the handle.
- **Contrast on its ground,** measured: text 10.8 dark and 14.7 light, the foot 5.1 and 5.5, danger 5.1 and 5.3. `feedback.warning.fg` is only 4.4 in light, so no text on the ground takes it; the callout brings its own.

**Not the glass note.** On an `edit` board a note is glass (`cmp.node.note-*`), which the owner chose on 2026-10-22 for that board (ORV-56), and it stays so there. On `arrange` a note has the look of the approved prototype: a solid tint with the text on a tile, so the words never stand over a line or a picture that shows through.

## 2. A card that is moved

| Part            | Look                                                                                                                                                              |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One card        | After 4 px of travel it follows the hand pixel for pixel: `elevation.overlay`, 92 % opacity, above every other card, the closed hand. Its lines follow at once    |
| At the drop     | It stays where it was let go. No snap: with steps of 24 px a card jumps under the hand, and it could never line up with one that the layout put between two steps |
| Several         | Each picked card has the violet line and a 1 px ring of the same colour outside it, as one picked card has. All move together, all with the look above            |
| The box         | Shift and a drag on the empty board. 1 px `canvas.selection`, filled with 10 % of it, radius 6. A card is picked when the box touches it                          |
| The empty board | A plain drag on it moves the board. With the hand from the rail a drag moves the board also when it starts on a card                                              |
| The toolbar     | Gone while something moves, and with more than one card picked                                                                                                    |
| By key          | The same card, picked, with no shadow: 24 px a press, 240 px with Shift. The board follows when the card would leave the screen                                   |
| Tidy up         | Every card stands at its place at once, with its lines, and the board zooms to fit over `motion.page.duration` (at most 80 %)                                     |

The colour of a picked card stays `canvas.selection`; a card under the pointer only gets the stronger line it has today.

## 3. The bars

- **The rail** comes with ORV-381 PR A (its tech notes, section 11), which puts search and shortcuts on it. This card adds select and hand above them, then note; ORV-383 adds the picture after the note. In order: select, hand; note, picture; the step list, search, shortcuts. A press on the note button puts the note in the middle of the screen; it is a button and not a mode, so it never stays pressed.
- **The bar at the bottom left** stands before the zoom bar: undo, redo, a divider, tidy up. Undo and redo with nothing to do are at 40 % and take no press; so is tidy up when every card stands in its place.
- **The tooltip of undo and redo** says which change it is and its key, "ย้อนกลับการย้ายโนด ⌘Z" / "Undo moving a node", and on a second line, 12 px, "ย้อนได้จนกว่าจะปิดหน้านี้" / "Until you close this page". Our `Tooltip` has both (`content`, `description`).

## 4. The menus

The form is that of ORV-381 (its tech notes, section 10). What this card adds:

| Menu                | Items, in this order                                                                                                                                                                                                          |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The empty board     | เพิ่มโน้ต / Add a note (N), เพิ่มภาพอ้างอิง / Add a reference picture (ORV-383); จัดให้เป็นระเบียบ / Tidy up, ซูมให้เห็นทั้งกระดาน / Zoom to fit (Shift+1); ค้นหา / Search (Mod+K), เปิด Brand Book / Open the Brand Book (B) |
| A node of the brand | The items of ORV-381 in the order of the toolbar, then the arrows                                                                                                                                                             |
| A note or a picture | The arrows, then ลบ / Delete (Delete)                                                                                                                                                                                         |

- **The arrows:** one row, "ย้าย" / "Move" at the left and four outlined buttons of 32 px, left, up, down, right, 4 px apart. A press moves the picked cards one grid step and the menu stays open, so that a card can be taken a long way without a drag and without a key. Their names say the way: "ย้ายไปทางซ้าย" / "Move left" and so on. The arrow keys go through them as through any other item.
- The menu opened on the empty board remembers where: a note or a picture added from it stands there.

## 5. The answer to a press

One line at the top centre of the board, from our `Toast`, at most 540 px wide. It stands where ORV-379 puts the run's line, 68 px from the top and in the middle between the side cards. While the run's line is there (44 px high in one row), it stands 8 px under it (operations, 2026-12-25).

| When                                                                                                                           | Words                                                                                                                                                                                        | Button, time                                       |
| ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| A note was deleted                                                                                                             | "ลบโน้ตแล้ว" / "Note deleted"; several: "ลบ {n} อย่างแล้ว" / "{n} things deleted"                                                                                                            | "ย้อนกลับ" / "Undo", 5 s                           |
| Delete on something of the brand (row 6)                                                                                       | "ลบโนดของแบรนด์ไม่ได้ ลบได้เฉพาะโน้ตและภาพที่คุณเพิ่มเอง" / "The brand's own nodes cannot be deleted. Only notes and pictures you added can."                                                | 5 s                                                |
| The 51st note                                                                                                                  | "กระดานนี้มีโน้ตครบ 50 ใบแล้ว ลบใบหนึ่งก่อน" / "This board already holds 50 notes. Delete one first."                                                                                        | 5 s                                                |
| Something was refused by a fault of ours (tech notes, section 6: the state `reload`, or a card or a note refused as `invalid`) | "การเปลี่ยนล่าสุดบันทึกไม่ได้ ถ้าเพิ่งเขียนโน้ต ให้คัดลอกไว้ก่อน แล้วโหลดหน้านี้ใหม่" / "The last change could not be saved. If you just wrote a note, copy it first, then reload the page." | "โหลดหน้าใหม่" / "Reload". Stays                   |
| A save failed, or had no answer for 20 seconds (tech notes, section 6)                                                         | "ยังบันทึกไม่ได้ สิ่งที่คุณจัดไว้ยังอยู่ในหน้านี้" / "Not saved yet. What you arranged is still on this page."                                                                               | "บันทึกอีกครั้ง" / "Save again". Stays until saved |

- **Why there and not in the status line.** The status line at the bottom says how the run stands. A person who presses Delete looks at the middle of the screen, and the prototype answers there.
- The state is told once: the toast of a failed save is one for the whole board, not one for each change.
- Without the picture part (ORV-383 not in `develop` yet) the words of row 6 leave the pictures out.

**What `Toast` lacks:** a place. It gains `placement`, `"bottom-end"` (today) or `"top-center"`, on the `Toaster`. In the second form an entry is as wide as its words, the button stands beside them and not under them, padding 8 with 16 before the words. `mock/toast.webp` shows it built from the component as it is, with these values laid over it.

## 6. What the components gain

Each goes into the catalog entry and a story in the same PR. Nothing a caller passes today changes, and `edit` and `present` keep their look; only the Thai word for undo is another one everywhere.

| Component                   | Change                                                                                                                                                                                                              | Who uses it now                          |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `Textarea`                  | `rows` 3, `maxRows` 24 and the soft `maxLength` it has. New: the counter can wait until the field has the focus or the text is over the bound (today it always stands there), and a plain form with no line at rest | The form, the panel, the chat            |
| Tokens                      | Two for the note on `arrange`: its tint (`port.profile`) and the share of it, 14 %, over `surface.card`. The pairs for text, second text and danger on it enter the contrast check                                  | Nobody. The glass values stay for `edit` |
| `Toaster`                   | `placement` (section 5)                                                                                                                                                                                             | No page yet, only its stories            |
| `ContextMenu`               | A row of items under one name, for the arrows: each is an item that keeps the menu open                                                                                                                             | `CanvasContextMenu`                      |
| `CanvasControls`            | The bar with undo, redo and tidy up in the look of ORV-379                                                                                                                                                          | The board                                |
| The registry, `canvas.yaml` | `board.undo` reads "ย้อนกลับ" / "Undo" in place of "เลิกทำ", as in the prototype; `board.redo` stays "ทำซ้ำ" / "Redo". `board.command-menu` reads "ค้นหา" / "Search" where ORV-381 has made it the one list         | The menus, the bar, the sheet            |

**Delete or remove, in English.** A thing the person saved is deleted (a note, a picture; the command's own word and key). A link is removed, and so is an upload that was never saved. Thai says ลบ for the first and เอาออก for the second.

## 7. Where this leaves the prototype, and why

| In the prototype                         | Here                                  | Why                                                                           |
| ---------------------------------------- | ------------------------------------- | ----------------------------------------------------------------------------- |
| Text at 11 to 11.5 px, line height 1.6   | 12 px and more, 1.7 for reading       | Build map 8.2, rows 4 and 6                                                   |
| No counter, no state for a text too long | Section 1                             | The card has the bound                                                        |
| A copy of a note from its menu           | Not there                             | Out of scope of the card                                                      |
| Tidy up has no button on the board       | Beside undo and redo, and in the menu | The card asks for it, and what it does is taken back by the button next to it |

## 8. The visual check

Beside the prototype, dark first, at the same zoom: a note in each state; one card and three cards while dragged; the rail and the bar with a tooltip open; the three menus; each answer of section 5; the board before and after tidy up. The pairs go on the card (spec, row 11).
