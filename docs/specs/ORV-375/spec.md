---
issue: ORV-375
lane: L
version: 7
---

# ORV-375: the logo in pieces, cut from the picked draft by code

The picked logo is one square picture on white. The Brand Book of 51 pages (ORV-361) shows the logo on the brand's colour, on dark, very large and as an app icon, so it has to come off its white ground. This card cuts it out and measures it, and brings the six pages about the logo itself.

## Acceptance criteria

| #   | Given                                               | When                            | User sees                                                                                                                                                                                                                                                                                                                                                        | Data effect                                         |
| --- | --------------------------------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| 1   | A picked draft on white, or the one the run carried | Any page of the book opens      | The logo on the brand's colour, on dark and on light, in one colour that reads there, with no white box around it                                                                                                                                                                                                                                                | None; the same picture always gives the same pieces |
| 2   | A symbol with a name                                | Page 17, versions               | The whole logo, symbol and name side by side, the symbol alone, the name alone. The app icon on page 24 holds the symbol                                                                                                                                                                                                                                         | None                                                |
| 3   | A name alone, or a name inside a badge              | Pages 17 and 25                 | The whole logo in every place, and one line: "แยกสัญลักษณ์ออกจากชื่อไม่ได้ จึงใช้โลโก้ทั้งชิ้น" / "The symbol cannot be told apart from the name, so the whole logo is used." Nothing is guessed. For a logo asked for as the name alone the line is that of page 16: "โลโก้คือชื่อที่วาดขึ้น ไม่มีสัญลักษณ์แยก" / "The drawn name is the logo, with no symbol." | None                                                |
| 4   | Page 19, "สัดส่วนของโลโก้" / "Proportions"          | The person reads it             | Width to height, the symbol's share, the gap, the letters' height, name to symbol, whether the two are centred, each beside its guide line, and that code measured them from the picture                                                                                                                                                                         | None                                                |
| 5   | Pages 20 and 21                                     | The person reads them           | Clear space of one letter's height on all sides. The smallest size by one fixed rule that the page names, and that it was not tested                                                                                                                                                                                                                             | None                                                |
| 6   | A very large crop, on pages 1 and 25 and in print   | The person looks close          | Smooth edges, no steps from the picture's pixels                                                                                                                                                                                                                                                                                                                 | None                                                |
| 7   | Another draft is picked                             | The book opens again            | Every piece from the new logo                                                                                                                                                                                                                                                                                                                                    | None                                                |
| 8   | Any page with a piece                               | The person looks for its source | Once on the page: "ทำจากภาพร่างของ AI ยังไม่ใช่ไฟล์เวกเตอร์" / "Made from an AI draft picture, not a vector file."                                                                                                                                                                                                                                               | None                                                |
| 9   | A picture that gives no clear ink (blank, a photo)  | The pieces are cut              | The picture as it is on a white ground, and the line of row 3. The page never breaks                                                                                                                                                                                                                                                                             | None                                                |

## Why

The owner decided on 2026-12-24 that the customer's Brand Book has the 51 pages of the Storybook prototype in the prototype's look (ORV-361 comment 11516, rule 4: no white box around the logo). Rows 1 to 8 are those of the card.

## Rules

- **One pure function** in the engine, from the picture's RGBA bytes to the pieces. No AI call, no library, no random, no date. It runs in the browser when the page opens, or on the server; both give the same.
- **The ink:** how far a pixel is from white, measured against the flat colour its edge belongs to, so a light colour keeps its form also where it touches a dark one. The split is the trial's (`docs/specs/ORV-375/trial/logo-kit.mjs` on branch `claude/project-thread-8zg9vo`, 13 of 13 test pictures right there).
- **The pieces are outlines, not pictures.** Each piece comes out as path data traced along the edge of the ink between the pixels, so it takes any colour as a fill, stays smooth at any size and prints sharp (row 6). Path data holds numbers and the letters M, L, Q, C and Z only.
- **Two colours keep their form in one colour.** A colour too pale for white comes as one accent on a black logo (ORV-364), and in one colour the two would melt into one shape. A colour that lies wholly inside another is left open, like the filling of a drawn outline: the outline says the form. Where two colours meet and both reach the ground, the one-colour piece has a thin even gap along the line between them. The gap never costs a shape: a thin stroke keeps its width, and the edges of the gap are as even as the drawing's own.
- **No letters to measure** (a logo that is not clear, or a name whose letters all join): pages 20 and 21 show the whole logo and say that this picture has no letters to measure by, so they give no number.
- **Split by connected parts,** never by rows, because a Thai tone mark can stand as high as the symbol's foot. When the split is not clear the function says so and the page uses the whole logo. A split is given only when it agrees with itself and with the written name (`tech.md`, "When a split is given"): a wrong piece is worse than none.
- **How sure a split is.** Of the splits given, at most 2 in 1,000 are wrong on ordinary type and at most 10 in 1,000 on type whose letters join, measured on logos drawn by lot with names, fonts and symbols the rules were not fitted to. A shape that falls inside that rate stands under Limits in `tech.md`. It is measured again whenever a rule of the split changes.
- **What the board knows helps the cut** (from the first 16 real drafts, 2026-12-25). When the logo was asked for as the name alone, it is never split, whatever drawing stands in its letters. The written name says how many letters to look for, so a name in two lines ("มะลิ" over "Mali Home") stays one name and its first line never counts as part of the symbol.
- **Clear space and smallest size (row 5):** clear space is one letter's height; the smallest size is the width of the whole logo at which its letters are 2 mm high in print and 10 px on a screen, and for the symbol alone 5 mm and 16 px (its longer side). For a name alone the same rules hold with its letters. The contract is `tech.md`.
- **A logo that is the name alone gets no invented symbol** (strategy thread, 2026-12-24). The app icon page (24) leaves the list, and wherever a page has the big symbol the name itself stands, whole and very large.
- **One colour.** A piece is drawn in one colour. The picture in its own colours stays what page 16 shows and what the person downloads.
- **A bound on the work:** a picture is read at 1024 px on its long side at most, and a picture with more parts or points than a fixed number falls back to row 9, so no picture can hold the page up.

## Bounds

- Asset licensing: a changed AI picture leaves the product in the PDF. ADR 0018 gets a short addition. The label of ADR 0009 point 6 stays on the page of the logo.
- Two PRs: the function with its tests and the ADR addition (rows 1, 3, 6, 7 and 9 as pieces), then the six pages, on the page frame of ORV-361.
- Text in Thai and English together, from the string files. No middle dot and no long dash.

## Rows per PR

- PR 327: rows 1, 3, 6, 7, 9

PR 327 is the function: it proves these rows as pieces, in tests. The pages show them, with every other row, in the next PR.

## Rows that render nothing

- Rows: 1, 3, 6, 7, 9

## Out of scope

A real vector file to download (ORV-378), better drawing (ORV-343), a logo in more than one flat colour, and handwriting that joins into one stroke with its symbol.

## Changelog

- v7 (2026-12-25): after the second review and a look at a real draft whose filled flower came out torn. A colour inside another is left open; a rate says how sure a split has to be; no number of letters is given for a name whose letters all join. No row changed.
- v6 (2026-12-25): from the first review. A split that contradicts itself or the written name is not given; Thai names that begin with ใ ไ โ; a gap that costs no shape. No row changed.
- v5 (2026-12-25): the design of the six pages, a truer line for a name alone, more room between the lines of a Thai name.
- v4 (2026-12-25): the cut takes what the board knows, the kind of logo and the written name, after 5 of the first 16 real drafts were split wrongly without it.
- v1 (2026-12-24): first version, from the card.
- v3 (2026-12-25): a gap where two colours touch, pages 20 and 21 with no letters, the name alone has no app icon page, the rows of the first PR.
- v2 (2026-12-24): the rule of row 5 is written out; the ink is measured against the flat colour near each edge, not one peak per part; `tech.md` added.
