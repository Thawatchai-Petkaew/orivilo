---
issue: ORV-383
spec: docs/specs/ORV-383/spec.md v1
adr: docs/adr/0015-standards-and-required-controls.md, addition to decision 11, proposed in section 8
version: 1
author: architect
date: 2026-12-25
---

# ORV-383 tech notes: the first upload

Read on `feature/ORV-374-run-on-board` at `cc2dcc7`. Section 0 of `docs/specs/ORV-382/tech.md` holds here too (start from `develop` with round 1, ask for the migration number, follow the guards by hand, open no PR from a cloud session). This card builds on ORV-382's server PR: `board_item`, `POST /api/board`, the page's queue and history.

## 1. Decisions in short

| #   | Point           | Choice                                                                                                                                               |
| --- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1  | What is stored  | A new WebP that the server makes from the picture, never a byte of the file the person sent (section 2)                                              |
| P2  | With what       | `sharp`, pinned to the version Next.js brings (0.35.5 today), in one module, with three readers switched on and every other one off                  |
| P3  | Transport       | `PUT /api/board-pictures/<project id>/<picture id>`, the raw bytes, one file for each request. `GET` on the same address reads it (sections 4 and 5) |
| P4  | Order of saving | A row first, then the file, then the picture on the board. So no file can lie in storage without a row that names it (section 4)                     |
| P5  | Numbers         | 20 pictures and 40,000,000 bytes a brand, counted after the server made them. 40 uploads an hour and 100 a day a person                              |
| P6  | Removing        | Off the board at once. The file goes 24 hours later, by a small sweep that a visit starts (section 6)                                                |
| P7  | Storage         | A second private bucket, `board-pictures`, behind the one storage module. Only this bucket can lose an object                                        |
| P8  | Who sees it     | It travels as a board item, never inside `BusinessView`: no prompt, no chat and no Brand Book page can reach it                                      |
| P9  | Order           | PR 1: the server and the page's upload module. PR 2: the board                                                                                       |

## 2. The server makes the picture again

`apps/web/server/picture.ts`, the only file that imports `sharp` (a test holds that, as for the S3 client):

1. **By content first.** `mediaTypeOf` of the engine: PNG, JPEG or WebP by the first bytes, else refused. The name and the browser's type are never read for this.
2. **Three readers only,** set once when the module loads: `sharp.block({ operation: ["VipsForeignLoad"] })`, then `unblock` for `VipsForeignLoadJpegBuffer`, `VipsForeignLoadPngBuffer` and `VipsForeignLoadWebpBuffer`.
3. **Bounds:** `limitInputPixels: 50_000_000`, `failOn: "error"`, `animated: false`, `timeout({ seconds: 10 })`, `sharp.concurrency(1)`, `sharp.cache(false)`, and one picture at a time in one server instance.
4. **Made again:** turned upright (`autoOrient`), at most 2,048 pixels on the long side and never enlarged, WebP at quality 85. No call that keeps metadata.
5. **Answer:** `{ bytes, width, height, sha256 }`, or why not: `type`, `unreadable` or `too-many-pixels`.

**Measured here on 2026-12-25** with sharp 0.35.5 and libvips 8.18.7, on made-up files:

| Tried                                                                                                              | Result                                                                                          |
| ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| A JPEG with a camera name, a GPS place, XMP and text after its end                                                 | None of the four is in the result; no Exif, XMP or colour profile                               |
| A photo that is stored lying on its side                                                                           | Comes out upright, 800 x 1,200                                                                  |
| A Display P3 photo                                                                                                 | The same colour in sRGB, so taking the profile out does not change how it looks                 |
| GIF, TIFF, AVIF, SVG with the three readers only; HTML; a JPEG cut in half; an HTML file with a JPEG's first bytes | All refused. Without step 2 the GIF and the SVG are read, so step 2 is needed as well as step 1 |
| A PNG of 169 KB that opens to 54 million pixels                                                                    | Refused before it is opened                                                                     |
| 12 million pixels, 2.2 MB                                                                                          | 0.63 MB in 0.8 seconds                                                                          |
| 49 million pixels, interlaced PNG, the worst kind                                                                  | 1.8 seconds, about 240 MB of memory at the peak                                                 |
| Pure noise at 2,048 x 2,048, the worst for size                                                                    | 3.1 MB, under the bucket's 4,194,304 bytes                                                      |

**Why not take the metadata out with our own code.** It would need no new dependency and open no picture on the server. But it means our own readers for three file formats, it leaves the picture's own bytes as the person sent them, and it keeps 12 million pixels for a node of 240: twenty of them make the board slow, which row 10 does not allow. Writing it again is also what the OWASP [File Upload Cheat Sheet](https://github.com/OWASP/CheatSheetSeries/blob/master/cheatsheets/File_Upload_Cheat_Sheet.md) advises (read on 2026-12-25): "decode and re-encode to an allowed image format", with restricted formats and resource limits.

**The price,** which the same page names too: untrusted pictures are opened by native code, and here that code runs inside our own server function, with no sandbox of its own. What holds it: steps 1 to 3, an approved list of people, the upload limit, and `pnpm audit` in the gate, which knows sharp's advisories. `sharp` is Apache-2.0; its libvips binary is LGPL-3.0-or-later, used as a shared library on the server and given to nobody.

**On Vercel.** Next.js up to 16.2 left libvips out of the packed function, so sharp built well and failed when called ([sharp 4567](https://github.com/lovell/sharp/issues/4567), fixed in Next.js 16.3). Checked here with our versions, Next.js 16.4.6 with Turbopack, pnpm 10.28 and sharp 0.35.5: `libvips-cpp.so` is in the list of files packed with the route. That it runs on Vercel is not proven until the staging walk uploads one picture. A bump of either package needs the same look at `route.js.nft.json`.

## 3. Storage

`board_picture`, workspace data in the form of `board_item`, primary key `(project_id, id)`:

| Column                                                   | Form                                                                                              |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `workspace_id`, `project_id`, `created_by`, `created_at` | As `board_item`                                                                                   |
| `id`                                                     | A UUID v4 the page makes; the `board_item` of kind `picture` has the same id                      |
| `storage_key`                                            | `<workspace id>/<UUID v4>`, made by the server, with the two checks of `logo_draft`. Tag `secret` |
| `byte_count`, `sha256`, `width`, `height`                | Of the stored WebP: 1 to 4,194,304; 64 hex letters; 1 to 2,048                                    |
| `stored_at`                                              | Null while the file is on its way in or on its way out. Only a row with a time is a picture       |

- `board_item` gains the kind `picture` (its checks change): a place and `removed_at`, no text.
- Grants SELECT, INSERT, UPDATE, DELETE, row security and revokes as `board_item`. `TENANT_TABLES` and `classification.ts` gain the table.
- **Bucket** `board-pictures`, private, 4,194,304 bytes, `image/webp` only, in the form of `0026_logo_drafts_bucket.sql`.
- **The storage module** `apps/web/server/logo-storage.ts` stays the one file that names the S3 keys. It gains a second store with its own bucket constant: `put`, `get` and `remove` (`DeleteObject`, 10 seconds, a missing object counts as removed). The logo store gains no `remove`. If ORV-370 has already given the module a bucket argument, use that.

## 4. Sending a picture

`PUT /api/board-pictures/<project id>/<picture id>?x=<n>&y=<n>`, `maxDuration = 60`. The order:

1. Session (none: the `signed-out` limit, 401), then the approved list.
2. `sec-fetch-site` is `same-origin` when it is there, and `content-type` is one of the three picture types. Another site cannot send a `PUT` without a preflight that this app never allows. The type is a hint for this check only.
3. Both ids in UUID form (else the one 404), `x` and `y` in the range of `board_item` (else 422).
4. The `board-upload` limit.
5. The project in the session's active workspace, and room for one more picture.
6. The body, read with a bound of 4,000,000 bytes, then section 2.
7. **Row first:** under the project lock, count what is on the board and what is on its way in, against both limits, and insert the row with `stored_at` null.
8. **Then the file:** `put`.
9. **Then the board:** in one transaction set `stored_at` and insert the `board_item`.
10. After the answer, the sweep of section 6.

- **Why this order.** If the server stops after step 8, a row still names the file, and the sweep takes both away an hour later. The other way round a file could stay for ever with nothing pointing at it.
- **A repeat.** The page sends the same id again after a failure. A row with a time answers as stored and writes nothing. A row without one is used again with its key. The request carries an `Idempotency-Key`, so `fetchWithRetry` may repeat it.
- **Two uploads at once** cannot pass a limit together, because step 7 counts what is on its way in.

| Answer                  | When                                                  | Words                                                                                                                         |
| ----------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| 200                     | `{ width, height, room: { pictures, bytes } }`        | The picture                                                                                                                   |
| 404                     | Unknown or foreign project, a wrong id                | The one `not-found`                                                                                                           |
| 409 `CONFLICT`          | The brand is full                                     | "กระดานนี้มีภาพครบ 20 ภาพหรือ 40 MB แล้ว ลบภาพหนึ่งก่อน" / "This board already holds 20 pictures or 40 MB. Remove one first." |
| 413 `PAYLOAD_TOO_LARGE` | Over 4,000,000 bytes or 50 million pixels             | "ภาพนี้ใหญ่เกินไป ใช้ได้ไม่เกิน 4 MB และ 50 ล้านจุด" / "This picture is too large. The most is 4 MB and 50 million pixels."   |
| 422 `INVALID_INPUT`     | Not one of the three kinds by its content, or damaged | "อ่านไฟล์นี้เป็นภาพ PNG, JPEG หรือ WebP ไม่ได้" / "This file cannot be read as a PNG, JPEG or WebP picture."                  |
| 429, 502, 503           | The limit, or storage failed                          | The words these codes have, and "ลองอีกครั้ง" / "Try again"                                                                   |

**Limits:** `board-upload`, 40 an hour and 100 a Bangkok day a person; `board-picture-read`, 300 per 10 minutes and 1,200 an hour. In `LIMITS`, `limits.test.ts` and rule 6 of `.claude/rules/security.md`. Vercel takes at most 4.5 MB in one request, so one file for each request is also the only way.

**Log:** route `api/board-pictures`; step `board-picture` with `stored`, `refused`, `full`, `put-failed`, `get-failed`, `integrity`, `swept`, `sweep-failed`. No id, key, name, size or byte.

## 5. Reading a picture

`GET` on the same address is the logo draft's route with another row: session, approved list, `board-picture-read`, ids, the row through `withWorkspace`, storage, then length, SHA-256 and the first bytes, and the same headers (`nosniff`, `private, max-age=300`, `default-src 'none'; sandbox`, `cross-origin-resource-policy: same-origin`, `vary: Cookie`). `content-type` is always `image/webp`.

Take the shared part out of `api/logo-drafts/[draftId]/route.ts` into one function in `apps/web/server/`, and let both routes call it. The logo route's tests pass unchanged.

A picture that is off the board is a 404 from that moment. Undo makes it readable again.

## 6. Removing, undo, and gone for good

- `remove` and `restore` of `POST /api/board` take a picture's id. `remove` sets `removed_at`. `restore` clears it and sets the place, when `stored_at` is still there and the brand has room; else `gone` or `full`. After `gone` the page says "ภาพนี้ถูกลบถาวรแล้ว" / "This picture is gone for good."
- **The sweep,** in `after(...)`, for the one workspace of the request, at most 10 pictures a time:
  1. in one transaction: pictures removed more than 24 hours ago lose their `stored_at`; take the rows without one that are older than an hour;
  2. `remove` each file;
  3. delete the two rows of each file that is gone.
- Clearing `stored_at` first means that an undo in that same second gets `gone`, not a picture without a file. A step that fails leaves the row for the next sweep.
- **What starts it:** an upload, a save of the board that names a picture, and opening a project page. It runs through `inWorkspace` with the workspace that the request's own check has resolved, never with a second session read.

## 7. On the page

- **The dialog** is `FileUpload` with `IMAGE_UPLOAD_LIMITS`, the line with the room that is left, and the two sentences of row 1. `judgeFiles` refuses early; the server decides.
- **`apps/web/client/picture-upload.ts`,** pure states with `fetch` passed in: `waiting`, `sending`, `stored`, `failed` with its reason. One file is sent at a time. A file gets its id and its node at once and shows from the browser's own memory (`blob:`, which the content policy already allows).
- A picture that is not stored yet is in no save. Its later place follows as a `set` once it is stored. After a reload an unfinished one is gone.
- **The node** is `CanvasNode` with `own: true` and `NodeImages` with one picture, 240 wide as in the prototype, the whole picture in view, lazily read. Under it "ไม่ส่งให้ AI และไม่อยู่ใน Brand Book" / "Not sent to AI and not in the Brand Book". Opening it large is what `NodeImages` does for a logo draft.
- **Its name** counts the pictures of the board by the time they were added. The file's own name is shown in the dialog while it uploads, and is never sent.
- **Undo** gains two rows: adding a picture (`remove`, and `restore` to do it again) and removing one (`restore`).

## 8. The decision record

The builder adds this to ADR 0015 decision 11, dated on the day, with the names of the tests:

> Addition (ORV-383). The first upload path exists: a person's reference pictures on the board. The type is judged by the first bytes. The picture is then opened and written again as WebP by `sharp`, with only the JPEG, PNG and WebP readers on, and only the new file is stored and served, so no byte a person sent reaches storage or another browser. A user's SVG or HTML cannot be stored, so the test of an SVG answer with `Content-Disposition: attachment` becomes a test that this route can answer nothing but `image/webp`. An object is deleted 24 hours after its picture was removed. The stored bytes of AI drafts stay as the model returned them (ADR 0018 decision 4).

Rule 10 of `.claude/rules/security.md` gains one sentence: an uploaded picture is written again by the server before it is stored.

## 9. Builder tasks

PR 1, the server. Nothing in it renders.

| Task | Files                                                                                                                                                                         | Test files                                                                                        | Overlaps    |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ----------- |
| U1   | `apps/web/server/picture.ts`, `apps/web/package.json`, `pnpm-lock.yaml`                                                                                                       | `picture.test.ts` beside it, with files made in the test                                          | None        |
| U2   | `packages/db/src/schema/board.ts`, `workspace.ts`, `classification.ts`, a migration for the table and one for the bucket                                                      | `access.test.ts`, `classification.test.ts`                                                        | ORV-382     |
| U3   | `apps/web/server/logo-storage.ts`                                                                                                                                             | `logo-storage.test.ts`                                                                            | ORV-370     |
| U4   | `packages/auth/src/board-picture.ts` (reserve, confirm, read, sweep), `board.ts`, `rate-limit.ts`, `log.ts`, `index.ts`, `.claude/rules/security.md`                          | `board-picture.integration.test.ts`, `board.integration.test.ts`, `limits.test.ts`, `log.test.ts` | U2, ORV-382 |
| U5   | `apps/web/app/api/board-pictures/[projectId]/[pictureId]/route.ts`, the shared read in `apps/web/server/`, the logo route, the sweep, the project page, the text of section 8 | `route.test.ts` beside each                                                                       | U1, U3, U4  |
| U6   | `apps/web/client/picture-upload.ts`                                                                                                                                           | `picture-upload.test.ts`                                                                          | None        |

PR 2, the board: U7 the dialog and the node with their stories and messages; U8 the wiring on the board page, with one e2e walk of rows 1, 2, 5 and 7.

## 10. Tests and reviews

| Row  | Test                                                                                                                                                                                                                        |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2    | A PNG named `.svg` is taken in and an SVG named `.png` is refused. SVG, HTML, GIF, TIFF, a cut file and a file with a borrowed beginning are each refused by the right clause                                               |
| 3    | For JPEG, PNG and WebP: marker words in Exif, GPS, XMP, a comment, a small preview, a text chunk and behind the end are in no stored byte. Upright, at most 2,048, never enlarged. The key holds no part of the file's name |
| 4, 8 | Another workspace's picture, an unknown id, a removed one and a session with no workspace give one and the same 404. Every header of the 200                                                                                |
| 5    | Remove, undo, remove, 24 hours by the clock, sweep: the object and both rows are gone, and undo gives `gone`. A sweep that fails at each of its steps is finished by the next                                               |
| 6    | The 21st picture and the byte limit, and two uploads at once for the last place: one is stored                                                                                                                              |
| 7    | A server that stops after each step: nothing shows on the board, the same id can be sent again, and the sweep leaves no object without a row                                                                                |

**What `security` checks in round 0 of PR 1:**

1. The order of the door, and that another site can send neither a `PUT` nor a readable `GET`.
2. That only the server's own WebP is stored and served: no name, metadata, preview or tail, for all three kinds, and no byte of a file that is two things at once.
3. The native reader: three readers on and nothing else, the pixel, time and memory bounds before a picture is opened, one at a time, one copy of `sharp` in the lockfile, its advisories and its licences.
4. The key's form, and that it leaves the server nowhere.
5. Access on every read, the one 404, the headers, and that the bucket's public address answers nothing (on staging).
6. Both brand limits under uploads at the same moment, and that a limit that cannot count refuses.
7. Deleting: only this bucket, only keys read from the workspace's own rows, at most 10 a time, and the undo in the same second.
8. That no log line holds an id, a key, a name or a byte.
9. That nothing of a picture reaches a prompt, the chat's board or the Brand Book.

**On staging, by hand once:** one real phone photo with its place in it, from an iPhone and from a computer: read it back and look for the place; its public address; `DeleteObject` on Supabase. An iPhone is reported to turn its own HEIC into JPEG when the field asks for JPEG (WebKit bug reports, not a promise), so try that too.

## 11. Known limits

- The original file is not kept. A person who needs it back must have it themselves.
- A workspace that nobody opens keeps its removed files until somebody does. A daily job for all workspaces goes on the list for production (ORV-63).
- No code deletes a project or a workspace today. The card that adds it removes the objects first; logo drafts have the same gap.
- A moving WebP keeps its first frame.
