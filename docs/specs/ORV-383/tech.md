---
issue: ORV-383
spec: docs/specs/ORV-383/spec.md v2.5
design: docs/specs/ORV-383/design.md
adr: docs/adr/0015-standards-and-required-controls.md (decision 11) and docs/adr/0018-image-generation-provider.md, one addition each, proposed in section 8
version: 2.5
author: architect
date: 2026-12-25
---

# ORV-383 tech notes: the first upload

Read on `feature/ORV-374-run-on-board` at `cc2dcc7`. **Section 0 of `docs/specs/ORV-382/tech.md` holds here too:** where to start, the migration that is made again at its merge, what a cloud session does by hand, and where words and lists go. This card builds on ORV-382's server PR: `board_item`, `POST /api/board`, the page's queue and history. Version 2 settles what operations found in version 1, and two files that would have cost the server far more than their size (section 2).

## 1. Decisions in short

| #   | Point           | Choice                                                                                                                                                                                                 |
| --- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| P1  | What is stored  | A new WebP that the server makes from the picture, never a byte of the file the person sent (section 2)                                                                                                |
| P2  | With what       | `sharp`, pinned to the version Next.js brings (0.35.5 today), in one module, with three readers switched on and every other one off. Before any of them opens a file, code looks at what it is made of |
| P3  | Transport       | `PUT /api/board-pictures/<project id>/<picture id>`, the raw bytes, one file for each request. `GET` on the same address reads it (sections 4 and 5)                                                   |
| P4  | Order of saving | A row first, then the file, then the picture on the board. So no file can lie in storage without a row that names it (section 4)                                                                       |
| P5  | Numbers         | 20 pictures and 40,000,000 bytes a brand, counted after the server made them. The page counts the room itself from the pictures it holds. 40 uploads an hour and 100 a day a person                    |
| P6  | Removing        | Off the board at once. The file goes with the first visit after 24 hours, which starts a small sweep (section 6)                                                                                       |
| P7  | Storage         | A second private bucket, `board-pictures`, behind the one storage module. Only this bucket can lose an object                                                                                          |
| P8  | Who sees it     | It travels as a board item, never inside `BusinessView`: no prompt, no chat and no Brand Book page can reach it                                                                                        |
| P9  | Order           | PR 1: the server and the page's upload module. PR 2: the board                                                                                                                                         |

## 2. The server makes the picture again

`apps/web/server/picture.ts`, the only file that imports `sharp` (a test holds that, as for the S3 client):

1. **By content first.** `mediaTypeOf` of the engine: PNG, JPEG or WebP by the first bytes, else refused. The name and the browser's type are never read for this.
2. **What the file is made of,** in `apps/web/server/picture-parts.ts`, pure code that opens no picture. **Build and read from this file only:** the first trial, `docs/specs/ORV-383/trial/picture-parts.mjs`, is behind it. The code of U1 found four more ways to hold the reader up or to lead it another way, and they are here too.
   - A PNG keeps only the chunks it is drawn from, each once but for the picture data. Text chunks go: they can be packed, and the reader unpacks each to 50 MB before any limit of ours.
   - A JPEG is cut at its first end mark, and one with more than 100 scans is refused; an ordinary photo has one, a progressive one about ten. Every scan makes the reader walk the whole picture again, and the timer of step 4 cannot stop it there. A mark between its parts that has no length, a second frame, and a frame of another kind than the three ordinary ones are refused too, and so is a scan whose head is not as long as its own count of colours says: the reader takes them in another way than this walk, so scans could hide behind them (400 scans in 163 KB held it for 3.9 seconds).
   - A WebP keeps the chunks it is drawn from, each once, so a moving one is its first frame, and inside that frame only its picture stays. The reader counts the frames of a file before it draws one, in a time that grows with their square: 80,000 frames in 4 MB took 39 seconds.
   - A colour profile that lists steps to work through for each colour (the tags D2B0 to D2B3) is not used, and its picture is read as sRGB. A profile with 30,000 steps in a PNG of 1 KB took 45 seconds.
   - A list of parts that does not add up is refused.
3. **Three readers only:** `sharp.block({ operation: ["VipsForeignLoad"] })`, then `unblock` for `VipsForeignLoadJpegBuffer`, `VipsForeignLoadPngBuffer` and `VipsForeignLoadWebpBuffer`. Set again before each picture is opened and not once at load, because Next.js's own picture optimizer changes the same list in `next start`.
4. **Bounds:** `limitInputPixels: 50_000_000`, `failOn: "warning"`, `animated: false`, `timeout({ seconds: 10 })`, `sharp.concurrency(1)`, `sharp.cache(false)`, and one picture at a time in one server instance.
5. **Made again:** turned upright (`autoOrient`), at most 2,048 pixels on the long side and never enlarged, WebP at quality 85. No call that keeps metadata. A picture of 16 bits is worked on in sRGB, or it comes out in other colours when it has a colour profile.
6. **Answer:** `{ bytes, width, height, sha256 }`, or why not: `type`, `unreadable`, `too-many-pixels`, or `too-large` when the made file is over 4,194,304 bytes.

**Why the strict level.** At `failOn: "error"` not one of 25 JPEGs with 500 bytes cut out was refused; at `"warning"` all 25 were. The strict level has one known price: some Samsung phones write a wrong value into a field that readers ignore, and it refuses their photos ([sharp 1578](https://github.com/lovell/sharp/issues/1578)). Step 2 sets that field right, so they pass. If a real photo is still refused on staging, name its cause and record the reason for a looser level.

**Measured here on 2026-12-25** with sharp 0.35.5 and libvips 8.18.7, on made-up files:

| Tried                                                                                                               | Result                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| A JPEG with a camera name, a GPS place, XMP and text after its end                                                  | None of the four is in the result; no Exif, XMP or colour profile                                               |
| A photo that is stored lying on its side                                                                            | Comes out upright, 800 x 1,200                                                                                  |
| A Display P3 photo                                                                                                  | The same colour in sRGB, so taking the profile out does not change how it looks                                 |
| GIF, TIFF, AVIF, SVG with the three readers only; HTML; a JPEG cut in half; an HTML file with a JPEG's first bytes  | All refused. Without step 3 the GIF and the SVG are read, so step 3 is needed as well as step 1                 |
| A PNG of 169 KB that opens to 54 million pixels                                                                     | Refused before it is opened                                                                                     |
| 12 million pixels, 2.2 MB                                                                                           | 0.63 MB in 0.8 seconds                                                                                          |
| 49 million pixels: a progressive JPEG with 100 scans; an interlaced PNG of 16 bits, see-through, stored on its side | 2.7 seconds and about 320 MB; 3.7 seconds and 511 MB (measured on the code of U1; the worst is under the table) |
| **A PNG of 204 KB with four packed texts**                                                                          | About 850 MB of memory without step 2, nothing to measure with it. Ten such texts would end a function of 2 GB  |
| **A JPEG of 4.0 MB with 1,200 scans, no rule of the format broken**                                                 | 20 seconds without step 2, and the 10 second timer did not stop it. Refused in 3 milliseconds with it           |
| Photo-like noise at 2,048 x 2,048                                                                                   | 3.1 MB                                                                                                          |
| 128 random see-through colours at 2,048 x 2,048, the worst for size                                                 | 3.7 MB in, 6.5 MB made: refused as `too-large`                                                                  |

**The worst that still gets in, measured again on the Mac** (26 December, on f866951): a lossless WebP takes about 950 MB, and the slowest picture 2.9 seconds. That is near the 1 GB a small function has, so the staging walk reads the memory of the function while such a file goes in.

`node docs/specs/ORV-383/trial/hostile.mjs` makes the two hostile files again and measures them.

**Why not take the metadata out with our own code.** It would need no new dependency and open no picture on the server. But it means our own readers for three file formats, it leaves the picture's own bytes as the person sent them, and it keeps 12 million pixels for a node of 240: twenty of them make the board slow, which row 10 does not allow. Writing it again is also what the OWASP [File Upload Cheat Sheet](https://github.com/OWASP/CheatSheetSeries/blob/master/cheatsheets/File_Upload_Cheat_Sheet.md) advises (read on 2026-12-25): "decode and re-encode to an allowed image format", with restricted formats and resource limits.

**The price,** which the same page names too: untrusted pictures are opened by native code, and here that code runs inside our own server function, with no sandbox of its own. What holds it: steps 1 to 4, an approved list of people, the upload limit, and sharp's advisories. `pnpm audit` in the gate stops at level high, so the moderate ones for sharp are read by hand before G3 and at each bump of Next.js or sharp. `sharp` is Apache-2.0; its libvips binary is LGPL-3.0-or-later, used as a shared library on the server and given to nobody.

**On Vercel.** Next.js up to 16.2 left libvips out of the packed function, so sharp built well and failed when called ([sharp 4567](https://github.com/lovell/sharp/issues/4567), fixed in Next.js 16.3). Checked here with our versions, Next.js 16.4.6 with Turbopack, pnpm 10.28 and sharp 0.35.5: `libvips-cpp.so` is in the list of files packed with the route. That it runs on Vercel is not proven until the staging walk uploads one picture. A bump of either package needs the same look at `route.js.nft.json`.

## 3. Storage

`board_picture`, workspace data in the form of `board_item`, primary key `(project_id, id)`:

| Column                                                   | Form                                                                                                                                                       |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `workspace_id`, `project_id`, `created_by`, `created_at` | As `board_item`                                                                                                                                            |
| `id`                                                     | A UUID v4 the page makes; the `board_item` of kind `picture` has the same id                                                                               |
| `storage_key`                                            | `<workspace id>/<UUID v4>`, made by the server, with the two checks of `logo_draft`. Tag `secret`                                                          |
| `byte_count`, `sha256`, `width`, `height`                | Of the stored WebP: 1 to 4,194,304; 64 hex letters; 1 to 2,048                                                                                             |
| `state`, `state_at`                                      | `coming` while the file is on its way in, `stored` once it is there, `leaving` while it is being deleted; and since when. Only a `stored` row is a picture |

- `board_item` gains the kind `picture` (its checks change): a place and `removed_at`, no text.
- **What opening a project gives** for each picture, as an item of `board`: its id and place, width, height, bytes and the time it was added. The place of the node, its name and the room that is left all come from these.
- Grants SELECT, INSERT, UPDATE, DELETE, row security and revokes as `board_item`. `TENANT_TABLES` and `classification.ts` gain the table.
- **Bucket** `board-pictures`, private, 4,194,304 bytes, `image/webp` only, in the form of `0026_logo_drafts_bucket.sql`. **It keeps no old versions of an object** (that is off by default at Supabase, and the migration leaves it off): with it on, a picture that was removed would still be there.
- **The storage module** `apps/web/server/logo-storage.ts` stays the one file that names the S3 keys. It gains a second store with its own bucket constant: `put`, `get` and `remove` (`DeleteObject`, 10 seconds, a missing object counts as removed, and only the storage's own code for it, `NoSuchKey`, says so: any other 404, for a wrong bucket name for example, is a failure and the sweep tries again). The logo store gains no `remove`. ORV-370 reuses the module as it is, so nothing of it is in the way.

## 4. Sending a picture

`PUT /api/board-pictures/<project id>/<picture id>?x=<n>&y=<n>`, `maxDuration = 60`. The order:

1. Session (none: the `signed-out` limit, 401), then the approved list.
2. `sec-fetch-site` is `same-origin` when it is there. Another site cannot send a `PUT` without a preflight that this app never allows. The browser's `content-type` is not looked at: a PNG named `.svg` comes with a wrong one and a `.webp` often with none, and only the content counts (ADR 0015 decision 11).
3. Both ids in UUID form (else the one 404), `x` and `y` in the range of `board_item` (else 422).
4. The `board-upload` limit.
5. The project in the session's active workspace, and room for one more picture.
6. The body, read with a bound of 4,000,000 bytes, then section 2.
7. **Row first:** under the project lock, count against both limits and insert the row as `coming`. What counts: every `stored` picture that is not removed, and every other `coming` row less than 2 minutes old, because this route ends after 60 seconds. So a failed upload and a picture on its way out hold no place.
8. **Then the file:** `put`.
9. **Then the board:** in one transaction, under the lock, the row becomes `stored` and the `board_item` is inserted.
10. After the answer, the sweep of section 6.

- **Why this order.** If the server stops after step 8, a row still names the file, and the sweep takes both away an hour later. The other way round a file could stay for ever with nothing pointing at it.
- **A repeat.** The page sends the same id again after a failure, by itself through `fetchWithRetry` (the request carries an `Idempotency-Key`) or when the person presses "Try again". What the server does with it, under the project lock:
  - `stored`: answers as stored and writes nothing;
  - `coming`: uses the row again with its key, sets `state_at` to now and writes the four measured columns again. The new time is what keeps the sweep away from it;
  - `leaving`: the one 404. The page then sends the file once more under a new id.
- **Another file under an id that is still on its way** is refused. The page sends it under a new id.
- **Two uploads at once** cannot pass a limit together, because step 7 counts what is on its way in.

| Answer                  | When                                                                                      | Words                                                                                                                         |
| ----------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| 200                     | `{ width, height, bytes }`                                                                | The picture                                                                                                                   |
| 404                     | Unknown or foreign project, a wrong id                                                    | The one `not-found`                                                                                                           |
| 409 `CONFLICT`          | The brand is full                                                                         | "กระดานนี้มีภาพครบ 20 ภาพหรือ 40 MB แล้ว ลบภาพหนึ่งก่อน" / "This board already holds 20 pictures or 40 MB. Remove one first." |
| 413 `PAYLOAD_TOO_LARGE` | Over 4,000,000 bytes or 50 million pixels, or over the bucket's cap once it is made again | "ภาพนี้ใหญ่เกินไป ใช้ได้ไม่เกิน 4 MB และ 50 ล้านจุด" / "This picture is too large. The most is 4 MB and 50 million pixels."   |
| 422 `INVALID_INPUT`     | Not one of the three kinds by its content, or damaged                                     | "อ่านไฟล์นี้เป็นภาพ PNG, JPEG หรือ WebP ไม่ได้" / "This file cannot be read as a PNG, JPEG or WebP picture."                  |
| 429, 502, 503           | The limit, or storage failed                                                              | The words these codes have, and "ลองอีกครั้ง" / "Try again"                                                                   |

**Limits:** `board-upload`, 40 an hour and 100 a Bangkok day a person; `board-picture-read`, 300 per 10 minutes and 1,200 an hour. In `LIMITS`, `limits.test.ts` and rule 6 of `.claude/rules/security.md`. Vercel takes at most 4.5 MB in one request, so one file for each request is also the only way.

**Log:** route `api/board-pictures`; step `board-picture` with `stored`, `refused`, `full`, `put-failed`, `get-failed`, `integrity`, `swept`, `sweep-failed`. No id, key, name, size or byte.

## 5. Reading a picture

`GET` on the same address is the logo draft's route with another row: session, approved list, `board-picture-read`, ids, the row through `withWorkspace`, storage, then length, SHA-256 and the first bytes, and the same headers (`nosniff`, `private, max-age=300`, `default-src 'none'; sandbox`, `cross-origin-resource-policy: same-origin`, `vary: Cookie`). `content-type` is always `image/webp`.

The shared part has one place, `apps/web/server/picture-route.ts`. ORV-370 moves the logo route's handler there for its own pictures. This card calls it with its own route name, limit, lookup and store, adds as parameters what it lacks, and takes nothing out of the logo route a second time. If this card is in `develop` first, it makes the file under that name and ORV-370 uses it. The logo route's tests pass unchanged.

A picture that is off the board is a 404 from that moment. Undo makes it readable again.

## 6. Removing, undo, and gone for good

- **At the board's door** a picture and a note both have a UUID, so a `restore` of a picture says that it is one: `{ do: "restore", id, at, picture: true }`, with no text. Under the project lock:

  | `do`      | A picture                                                                                                                                                 |
  | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `set`     | Takes `at` only. A text is `invalid`                                                                                                                      |
  | `remove`  | Sets `removed_at`                                                                                                                                         |
  | `restore` | Clears `removed_at` and sets the place when the row is `stored` and the brand has room; else `gone` or `full`. With no row it is `gone`: it never inserts |
  | `add`     | Not for a picture: only the upload puts one on the board                                                                                                  |

  The clean-up of ORV-382 (the newest 100 removed notes) goes by kind and touches notes only. After `gone` the page says "ภาพนี้ถูกลบถาวรแล้ว" / "This picture is gone for good."

- **The sweep,** in `after(...)`, for the one workspace of the request, at most 10 pictures a time:
  1. for each project with something to do, in one transaction under its lock: these rows become `leaving`: a picture removed more than 24 hours ago, a `coming` row older than an hour, and a `stored` row with no `board_item`. Rows that a broken sweep left as `leaving` are taken up again;
  2. `remove` each file;
  3. delete the rows that are `leaving`, and their board items.
- **Why the lock and the state.** An undo and the sweep in the same second meet at the lock: whoever comes first wins, and the other sees it. Undo first: the picture stays. Sweep first: `gone`, never a picture without a file. The same holds for a late "Try again".
- **What starts it:** an upload, a save of the board that names a picture, and opening a project page. It runs through `inWorkspace` with the workspace that the request's own check has resolved, never with a second session read.

## 7. On the page

- **The look** of the dialog and of every state of a picture: `design.md`.
- **The dialog** is `FileUpload` with `IMAGE_UPLOAD_LIMITS` (`maxFiles` is the smaller of 5 and the pictures that still fit), the line with the room that is left, and the two sentences of row 1. It shows no list of files and closes once every chosen one is taken, because each stands on the board at that moment with its own state. A refused file keeps it open. With no room an `Alert` stands in place of the field. `judgeFiles` refuses a file that the browser reports as another kind, which is a courtesy; the server decides, by content. The room is 20 and 40 MB less the pictures the page holds; a second tab can make it wrong, and then the server says so.
- **`apps/web/client/picture-upload.ts`,** pure states with `fetch` passed in: `waiting`, `sending`, `stored`, `failed` with its reason. Each holds the file's own name, for the page alone. One file is sent at a time. A file gets its id and its node at once and shows from the browser's own memory (`blob:`, which the content policy already allows).
- A picture that is not stored yet is in no save. Its later place follows as a `set` once it is stored. One that is taken away or undone while it is sent is not aborted, because the server may finish it all the same: the page waits for the answer and then sends `remove`. After a reload an unfinished one is gone.
- **The node** is `CanvasNode` with `own: true` and `NodeImages` with one picture, 240 wide as in the prototype, the whole picture in view at its own shape, in a box of 64 to 444 px, lazily read. Under it "ไม่ส่งให้ AI และไม่อยู่ใน Brand Book" / "Not sent to AI and not in the Brand Book". Opening it large is what `NodeImages` does for a logo draft.
- **Its name** counts the pictures of the board by the time they were added. The file's own name shows in two places only, so that a person knows which of five files is meant: where the dialog refuses one, and on a picture that the server refused by its content. It is never sent.
- **Undo** gains two rows: adding a picture (`remove`, and `restore` to do it again) and removing one (`restore`).

## 8. The decision records

The builder adds these, dated on the day, with the names of the tests.

**ADR 0015, decision 11:**

> Addition (ORV-383). The first upload path exists: a person's reference pictures on the board. The type is judged by the first bytes, never by the name or the browser's type. Code then looks at what the file is made of, and `sharp` opens it and writes it again as WebP, with only the JPEG, PNG and WebP readers on. Only the new file is stored, so no byte a person sent reaches storage or another browser. It is served by a same-origin route that checks on every read, never by a signed URL. A user's SVG or HTML cannot be stored, so the test of an SVG answer with `Content-Disposition: attachment` becomes a test that this route can answer nothing but `image/webp`. A removed picture's file is deleted at the first visit to its workspace after 24 hours. The stored bytes of AI drafts stay as the model returned them (ADR 0018 decision 4).

**ADR 0018, addition of 2026-12-07, section 3:**

> Addition (ORV-383). The storage module has a second private bucket, `board-pictures`, for pictures that customers bring themselves. The same key pair reaches it, so a leaked key now exposes those pictures too. For this bucket the module also offers a delete; for `logo-drafts` it still offers none, so code cannot delete an AI draft by mistake. That no image library was added stays true for AI drafts: `sharp` opens only what a person sent.

Rule 10 of `.claude/rules/security.md` gains one sentence: an uploaded picture is written again by the server before it is stored.

## 9. Builder tasks

PR 1, the server. Nothing in it renders.

| Task | Files                                                                                                                                                                                                                           | Test files                                                                                                                           | Overlaps            |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------- |
| U1   | `apps/web/server/picture-parts.ts`, `apps/web/server/picture.ts`, `apps/web/package.json`, `pnpm-lock.yaml`                                                                                                                     | One beside each, with files made in the test                                                                                         | None                |
| U2   | `packages/intent-engine/src/business/board.ts` (the kind `picture`, its `restore`, the numbers of P5), `packages/db/src/schema/board.ts`, `workspace.ts`, `classification.ts`, a migration for the table and one for the bucket | `board.test.ts`, `access.test.ts`, `classification.test.ts`                                                                          | ORV-382             |
| U3   | `apps/web/server/logo-storage.ts`                                                                                                                                                                                               | `logo-storage.test.ts`                                                                                                               | None                |
| U4   | `packages/auth/src/board-picture.ts` (reserve, confirm, read, sweep), `board.ts`, `rate-limit.ts`, `log.ts`, `index.ts`, `config.ts` (section 11), `.claude/rules/security.md`                                                  | `config.test.ts` or its neighbour, `board-picture.integration.test.ts`, `board.integration.test.ts`, `limits.test.ts`, `log.test.ts` | U2, ORV-382         |
| U5   | `apps/web/app/api/board-pictures/[projectId]/[pictureId]/route.ts`, `apps/web/server/picture-route.ts` (section 5), the sweep, the project page, the two texts of section 8                                                     | `route.test.ts` beside each                                                                                                          | U1, U3, U4, ORV-370 |
| U6   | `apps/web/client/picture-upload.ts`                                                                                                                                                                                             | `picture-upload.test.ts`                                                                                                             | None                |

PR 2, the board: U7 the dialog and the node with their stories and messages; U8 the wiring on the board page with `board-queue.ts` and `board-history.ts` (the picture's `restore`, the two rows of undo), and rows 1, 2, 5 and 7 in `ProjectBoard.test.tsx`.

The three server PRs land one after another, ORV-382, ORV-383, ORV-372: all three change `board.ts` in the engine, in the schema and in `packages/auth`.

## 10. Tests and reviews

| Row  | Test                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2    | A PNG named `.svg` is taken in and an SVG named `.png` is refused. SVG, HTML, GIF, TIFF, a cut file, a JPEG with 500 bytes missing in the middle and a file with a borrowed beginning are each refused by the right clause. The four hostile files of section 2: the PNG with packed texts is read with less than 100 MB, the JPEG is refused in less than a second, the WebP with 60,000 frames and the slow profile are read in less than a second. A JPEG with the wrong field of a Samsung phone is taken in. `picture-parts.ts` leaves an ordinary PNG and JPEG the same picture, with a colour profile, interlaced, with 16 bits and with a small preview inside |
| 3    | For JPEG, PNG and WebP: marker words in Exif, GPS, XMP, a comment, a small preview, a text chunk and behind the end are in no stored byte. Upright, at most 2,048, never enlarged. The key holds no part of the file's name                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 4, 8 | Another workspace's picture, an unknown id, a removed one and a session with no workspace give one and the same 404. Every header of the 200                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 5    | Remove, undo, remove, 24 hours by the clock, sweep: the object and both rows are gone, and undo gives `gone`. An undo and a sweep at the same moment, in both orders. A sweep that fails at each of its steps is finished by the next. `restore` of a picture with no row inserts nothing                                                                                                                                                                                                                                                                                                                                                                              |
| 6    | The 21st picture and the byte limit, and two uploads at once for the last place: one is stored. After 20 failed uploads there is room again 2 minutes later                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 7    | A server that stops after each step: nothing shows on the board, the same id can be sent again, and the sweep leaves no object without a row. A retry after 61 minutes while a sweep runs, in both orders: a picture that was answered as stored is there                                                                                                                                                                                                                                                                                                                                                                                                              |

**What `security` checks in round 0 of PR 1:**

1. The order of the door, and that another site can send neither a `PUT` nor a readable `GET`.
2. That only the server's own WebP is stored and served: no name, metadata, preview or tail, for all three kinds, and no byte of a file that is two things at once.
3. The native reader: three readers on and nothing else, the look at the parts and the pixel bound before a picture is opened, time and memory with the four hostile files, one at a time, one copy of `sharp` in the lockfile, its advisories (the moderate ones too) and its licences.
4. The key's form, and that it leaves the server nowhere.
5. Access on every read, the one 404, the headers, and that the bucket's public address answers nothing (on staging).
6. Both brand limits under uploads at the same moment, and that a limit that cannot count refuses.
7. Deleting: only this bucket, only keys read from the workspace's own rows, at most 10 a time, and the undo in the same second.
8. That no log line holds an id, a key, a name or a byte.
9. That nothing of a picture reaches a prompt, the chat's board or the Brand Book.

**On staging, by hand once:** a real phone photo with its place in it, from an iPhone, from an Android phone (a Samsung if there is one) and from a computer: each is taken in; read it back and look for the place; its public address; `DeleteObject` on Supabase, and that no old version of the object is left there. An iPhone is reported to turn its own HEIC into JPEG when the field asks for JPEG (WebKit bug reports, not a promise), so try that too.

## 11. Known limits

- The original file is not kept. A person who needs it back must have it themselves.
- A workspace that nobody opens keeps its removed files until somebody does. A daily job for all workspaces goes on the list for production (ORV-63).
- **Deleting a workspace.** The sign-in library serves `POST /api/auth/organization/delete` today, and a workspace's owner may call it by hand; no screen does. It would take every `board_picture` row with it and leave the files. This card therefore turns it off, `organizationPlugin({ disableOrganizationDeletion: true })`, with a test that the path answers 404. The card that brings deleting a project or a workspace removes the objects first; logo drafts have the same gap.
- Damage inside a WebP's picture data cannot be seen, because the format has no check of its own: such a file comes in as it looks.
- A moving WebP keeps its first frame.
- **After going back to an app without pictures,** a newer page that is still open and sends one has its whole list refused, places and notes with it. Nothing stored is lost; what is not saved stays on that page and goes with it. So a fault here is mended forward first. Read this again before the first release to production.
