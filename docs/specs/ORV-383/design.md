---
issue: ORV-383 (https://tpetkaew.atlassian.net/browse/ORV-383)
spec: docs/specs/ORV-383/spec.md
version: 1.1
date: 2026-12-25
---

# ORV-383 design: a person's own reference pictures

The picture on the board and the dialog that adds one, measured from the prototype the owner approved on 2026-12-25 (ORV-110 comment 11540) and tried with our components. How a card of the person's own moves, is picked and is deleted, the menus, the rail, and where an answer stands: `docs/specs/ORV-382/design.md`. Its note on reading the pictures holds here too: no text under 12 px, controls of 32 px, and the designs of ORV-379 and ORV-380 come first where they define a frame or a bar.

- `mock/picture-dark.webp`, `mock/picture-light-en.webp`: the eight states of a picture on the board
- `mock/upload-dark.webp`, `mock/upload-light-en.webp`: the dialog, composed of our real `Dialog`, `FileUpload`, `Alert` and `Button`, with no change to any of them

## 1. The picture on the board

`CanvasNode`, `own: true`, with one picture as its body (`NodeImages`).

| Part    | Measure                                                                                                                                                                                                                    | From                                             |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Card    | 240 px wide, `surface.card`, padding 8, gap 6, radius 24, a 1 px line. No tint: a picture brings its own colours                                                                                                           | `size.node.sm`, the frame of ORV-380             |
| Header  | The picture icon, "ภาพอ้างอิงที่ 3" / "Reference picture 3", the menu button. No state badge while all is well                                                                                                             | ORV-380                                          |
| Picture | 222 px wide, its own shape from side to side, radius 12. Never cropped, never larger than it is stored. The box is at least 64 and at most 444 px high; a picture of another shape stands whole in its middle, on the tray | `shape.tile.radius`                              |
| Foot    | 12 px, `text.secondary`: "ไม่ส่งให้ AI และไม่อยู่ใน Brand Book" / "Not sent to AI and not in the Brand Book". It may take two lines                                                                                        | The small step ORV-379 adds                      |
| Large   | A 32 px button at the top right of the picture, 8 px in, on `surface.card` with a line: "ดูภาพใหญ่" / "View large". On hover, focus and while picked                                                                       | `node.view-large` of ORV-381, the panel's viewer |

A double click on the card and Enter do the same as the button. A drag that starts on the picture moves the card (`draggable="false"` on the image, or the browser starts its own drag).

| State              | What stands in the place of the picture                                                                                                                        | Below it                                                                                                                                                                     |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sending            | The picture from the browser's memory at once, under a veil of `surface.card` at 55 %, and on it a strip with a spinner: "กำลังส่งภาพ" / "Sending the picture" | The foot                                                                                                                                                                     |
| Waiting its turn   | The same, with "รอส่ง" / "Waiting" and a clock in place of the spinner                                                                                         | The foot                                                                                                                                                                     |
| Not sent           | The same veil, no strip. The card's line in `feedback.danger.fg`                                                                                               | A callout, `feedback.danger.surface`: "ส่งภาพไม่สำเร็จ" / "The picture was not sent", the reason, "ลองอีกครั้ง" / "Try again" and "เอาออก" / "Remove"                        |
| Refused by content | A dashed box, 92 px high, with the picture icon and the file's own name                                                                                        | The same callout with the reason, "อ่านไฟล์นี้เป็นภาพ PNG, JPEG หรือ WebP ไม่ได้" / "This file cannot be read as a PNG, JPEG or WebP picture.", and only "เอาออก" / "Remove" |
| Cannot be opened   | A dashed box, 148 px high: "เปิดภาพนี้ไม่ได้ในตอนนี้" / "This picture cannot be opened right now"                                                              | The foot. The card can still be moved and deleted                                                                                                                            |

- **"Try again" stands only where another try can end differently.** For two reasons it cannot, `unreadable` and `too-large`, because they are about the file itself: there only "เอาออก" / "Remove" stands. A file that is too large keeps its picture under the veil, as in "Not sent", because the browser can show it. After "This board already holds 20 pictures" the button stays: a person can remove one first.
- **Why the file's name stands there and nowhere else.** Somebody who chose five files has to know which one was refused. It comes from the browser's own memory, goes with the card, and is never sent (tech notes, section 7).
- The strip has its own solid ground, so its words never stand on the picture.
- The card takes the shape of the picture before it is read: the page knows its width and height from the browser when it is new, and from the row when it is stored. So nothing on the board jumps.

## 2. The dialog

`Dialog`, size md (512 px), over the board. From top to bottom:

1. The title "เพิ่มภาพอ้างอิง" / "Add a reference picture".
2. As its description, two lines, each a sentence of its own: "คนที่เปิดโปรเจกต์นี้ได้เท่านั้นที่เห็นภาพ" / "Only people who can open this project see the picture." and "ภาพไม่ถูกส่งให้ AI และไม่อยู่ใน Brand Book" / "It is not sent to AI and is not in the Brand Book."
3. `FileUpload` with the label "ภาพของคุณ" / "Your pictures", `items` empty, and `IMAGE_UPLOAD_LIMITS` with `maxFiles` as the smaller of 5 and the pictures that still fit. It writes the line with the kinds, the size and the number by itself.
4. The foot: at the left the room that is left, "เพิ่มได้อีก 17 ภาพ รวมไม่เกิน 31 MB" / "Room for 17 more, 31 MB in all"; at the right "ปิด" / "Close".

- **It closes by itself when every chosen file was taken.** The pictures stand on the board at that moment, each with its own state, so a list in the dialog would say everything twice.
- **A file the browser reports as another kind, or one over 4 MB, keeps it open.** `FileUpload` names each one with its reason in red under the field. The others are on the board already, and the room at the foot has gone down.
- **With no room** an `Alert` (warning) stands in place of the field: "กระดานนี้มีภาพครบ 20 ภาพหรือ 40 MB แล้ว ลบภาพหนึ่งก่อน" / "This board already holds 20 pictures or 40 MB. Delete one first." Then the foot has no line on room.
- **Where the pictures stand.** From the right-click menu at the pointer, else in the middle of what is on screen. Several from one choice stand side by side, 24 px apart, at most three in a row, moved down until they cover nothing. They are one step of undo.
- The focus goes to the first new picture when the dialog closes, and the live region says how many were added.

## 3. What the components gain

| Component    | Change                                                                                                                                                                                                                                                           |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NodeImages` | One picture alone at its own shape (it may draw a tile that fits every picture into one shape today: check). The states of section 1 as `state` with its reason and presses, so that a drawn logo and a picture of the mood board can use "cannot be opened" too |
| `FileUpload` | None                                                                                                                                                                                                                                                             |
| `Dialog`     | None                                                                                                                                                                                                                                                             |

`FileUpload` has words for dropping a file that nothing uses. They stay unused: dropping is ORV-256, out of this card's scope.

## 4. Where this leaves the prototype, and why

| In the prototype                                                      | Here                    | Why                                                                                                           |
| --------------------------------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------- |
| Its dialog takes a sample picture or a file that stays in the browser | The dialog of section 2 | The prototype has no server; the limits and the two promises are the card's rows 1 and 6                      |
| A picture has no state                                                | Section 1               | Rows 2 and 7                                                                                                  |
| The picture fills a fixed box and is cropped                          | The whole picture       | The specification has said so from the start: a menu or a sign with its edge cut off is no use as a reference |

## 5. The visual check

Beside the prototype, dark first: a landscape, a portrait and a very wide picture; a picture on its way; each refusal; the dialog before a choice, with two refused files, and with no room; the picture open large. The pairs go on the card (spec, row 10).
