---
issue: ORV-383
lane: L
version: 2.5
---

# ORV-383: a person adds their own reference pictures to the board

## Acceptance criteria

The numbers of the rows are the card's. The look and every word: `design.md`.

| #   | Given                                                     | When                                                                                                         | User sees                                                                                                                                                                                                                                                                                           | Data effect                                                                                                                                                                 |
| --- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | A brand's board is open                                   | The person presses "เพิ่มภาพอ้างอิง" / "Add a reference picture" on the tool rail or in the right-click menu | The limits before any choice: PNG, JPEG or WebP, up to 5 files of 4 MB at a time, and how many more this brand can take. Two sentences: only people who can open this project see the picture; it is not sent to AI and is not in the Brand Book                                                    | None until a file is chosen                                                                                                                                                 |
| 2   | They chose a file                                         | The server reads it                                                                                          | The server judges by content: a picture of the three kinds comes onto the board, whatever its name says. An SVG, an HTML file, a damaged one or one that only carries a picture's name is refused, with the reason in words. The page refuses first what the browser itself reports as another kind | A refused file leaves nothing behind                                                                                                                                        |
| 3   | A picture was taken in                                    | It is stored                                                                                                 | The picture, upright and in its colours, at most 2,048 pixels on its long side                                                                                                                                                                                                                      | A new WebP made by the server, in the private bucket, under a random key. The file they sent is not kept: no name, place, camera, or anything hidden in it                  |
| 4   | A picture is on the board                                 | Anyone asks for it                                                                                           | Only a person who may open the project sees it, checked on every read. For everyone else it does not exist                                                                                                                                                                                          | None                                                                                                                                                                        |
| 5   | A picture is on the board                                 | They remove it                                                                                               | It leaves the board, and undo brings it back                                                                                                                                                                                                                                                        | The file is deleted from storage by the first visit after 24 hours. Until somebody opens a project of the workspace or adds a picture, it stays there (`tech.md` section 6) |
| 6   | The brand holds pictures                                  | They add more                                                                                                | The room that is left, before the choice. At 20 pictures or 40 MB, words that say so                                                                                                                                                                                                                | Nothing over either limit is stored                                                                                                                                         |
| 7   | An upload is running                                      | It fails, or the connection drops                                                                            | The node says so and offers to try again or to take it away                                                                                                                                                                                                                                         | Nothing half-saved is on the board after a reload                                                                                                                           |
| 8   | A project the person cannot open                          | A picture is sent or asked for                                                                               | The one `not-found` answer                                                                                                                                                                                                                                                                          | Nothing is stored                                                                                                                                                           |
| 9   | Thai or English, light or dark, with a screen reader      | They do any of the above                                                                                     | Every word from the string files. Each picture has a name to say: "ภาพอ้างอิงที่ 3" / "Reference picture 3"                                                                                                                                                                                         | None                                                                                                                                                                        |
| 10  | The approved prototype beside the built board, dark first | The picture on the board, the upload with its limits, a refused file, the picture open large                 | As good as the prototype, from the components we have                                                                                                                                                                                                                                               | The pairs of pictures go on the card                                                                                                                                        |

## Why

The owner chose on 2026-12-25 that all of the canvas look and working experience enters the MVP (ORV-110 comment 11527). A business owner often has pictures already: the shop front, a menu, a look they like. Today the product takes no file at all.

## Bounds

- **Defaults the owner has not decided,** in section 09 of the Master Plan until they answer: the picture goes to no AI model and into no Brand Book, because we cannot know who owns it; and the numbers of rows 3, 5 and 6.
- A mood board button that adds a picture, if the design of ORV-370 has one, opens this same upload under the same rules.
- Rule 10 of `.claude/rules/security.md`, ADR 0015 decision 11 and ADR 0009 point 5 hold. The first upload of the product: what `security` checks in round 0 is `tech.md` section 10.
- One new direct dependency, `sharp`, in the version Next.js already brings.
- Reuse: the storage module of the logo drafts (ORV-339), `FileUpload` (ORV-227), `NodeImages` (ORV-364), and the door, undo and board mode of ORV-382.
- The look rule of ORV-110 comment 11542. Thai and English together. No middle dot and no long dash.

## Rows per PR

Two PRs. The builder writes each PR's number here before the qa walk.

1. PR of the server: rows 2, 3, 4, 8, and the data effect of rows 5, 6 and 7
2. PR of the board: rows 1-7, 9, 10

## Rows that render nothing

In the PR of the server: every row it holds. They are proven at the doors and in the database tests. qa walks the upload signed in on staging (`docs/specs/ORV-382/tech.md` section 0).

## Out of scope

Dropping a file on the board (ORV-256), a picture as an input for a draft, reading colours from a picture, keeping the original file, HEIC and moving pictures, and a name the person gives a picture.

## Changelog

- v2.5 (2026-12-26): tech notes only, after the review of the server (f866951): the worst picture takes about 950 MB (section 2); a second file under an id that is on its way is refused (section 4); going back to an older app (section 11). New reasons for a refusal rest on section 3 of the tech notes of ORV-382.
- v2.4 (2026-12-25), after the review of the planning documents (ORV-110 comment 11584): row 5 says when the file is really deleted. Nothing to build changes.
- v2.3 (2026-12-25): after the report of U1, U3 and U6. Tech notes: the measured worst case (511 MB, 3.7 seconds), one more refusal in a JPEG, what counts as already removed, and a bucket that keeps no old versions. The trial of the parts step is marked as behind the code. Design: "Try again" also goes away for a file that is too large. No row changed.
- v2.2 (2026-12-25): tech notes, section 2: three more kinds of file that hold the reader up, found while U1 was built (a WebP with many frames, a slow colour profile, scans behind a mark with no length), and the colours of a picture of 16 bits. No row changed.
- v2.1 (2026-12-25): the look, `design.md`, with the dialog composed of our real components, which need no change for it. The dialog closes once every chosen file is taken; the file's own name shows only where a file was refused.
- v2 (2026-12-25): after the review of operations: row 2, and in the tech notes the look at a file before it is opened, the three states of a stored picture, the second decision record and the closed way to delete a workspace.
- v1 (2026-12-25): first version, from the card.
