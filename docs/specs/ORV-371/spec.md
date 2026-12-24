---
issue: ORV-371
lane: L
version: 5
---

# ORV-371: the brand in use, a node on the canvas and nine pages of the Brand Book

The node before the Brand Book, and nine pages of the book's last chapter. They show the person's own logo and colour on real things, as chapter 04 of the Storybook prototype does for ORIVILO. The target look: `docs/specs/ORV-361/mock/target-pages-same.jpg`, pages 41, 43, 44, 46 and 48 (the owner's choice of 2026-12-24, ORV-361).

## Acceptance criteria

| #   | Given                                                               | When                        | User sees                                                                                                                                                                                         | Data effect                     |
| --- | ------------------------------------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| 1   | A logo, picked or carried forward, and a colour, settled or drafted | The board opens             | A node "แบรนด์ในการใช้งาน" / "The brand in use" with one sheet of pictures, each with this brand's logo and colour                                                                                | None; put together on each read |
| 2   | The node                                                            | The person opens it         | The pictures large, one after the other, by button, arrow key and swipe. Each has its name and the line "ภาพจำลอง ไม่ใช่ภาพถ่ายของจริง" / "A mockup, not a photo of a real thing"                 | None                            |
| 3   | A picture with the logo on it                                       | The person looks at it      | The whole logo or its symbol, inside the thing's face and following its angle, with no white box. On the brand's colour and on dark it is in the one ink that reads there, on white in its colour | None                            |
| 4   | A colour that is very light, very dark or very bright               | The pictures are drawn      | The scene in that colour, with its light and its shadows as they were. Every word and every logo can still be read, by the checks the Brand Book uses                                             | None                            |
| 5   | No logo or no colour yet                                            | The board opens             | The node says what it waits for. No empty scene, and never ORIVILO's violet in its place                                                                                                          | None                            |
| 6   | The logo or the colour is still a draft, or out of date             | The node or a page shows    | The same mark as on the node it rests on. Nothing reads as decided                                                                                                                                | None                            |
| 7   | Another logo or colour is chosen                                    | The board opens again       | The new one in every picture. Nothing is paid for                                                                                                                                                 | None                            |
| 8   | The Brand Book is open                                              | The person reads chapter 04 | Nine pages: 35 opener, 36 at a glance, 41 phone and app icon, 43 poster, 44 station panel, 45 photo and share card, 46 card and sign, 47 stationery, 48 staff badge                               | None                            |
| 9   | A person who uses a screen reader                                   | They reach a picture        | Its words: what the thing is and which name stands on it                                                                                                                                          | None                            |
| 10  | A scene in a brand's colour was made once on this screen            | The person turns pages back | The picture is there at once, and it is not worked out again                                                                                                                                      | Kept in the open page only      |

## Why

The owner's picture of the MVP ends at a Brand Book that shows the brand alive, as in the prototype. A logo on a white square and a colour as a swatch do not say what the brand will look like on a street or on a phone.

## Rules

- **Code places the logo, no model draws it.** The piece of the logo (ORV-375) is laid on a blank scene by its four measured corners (`homography`, today in `packages/design-system/src/examples/orivilo-canvas.data.ts`). No AI call, no cost per brand.
- **The scene's violet becomes the brand's colour by code.** The six blank scenes in `packages/design-system/.storybook/static/orv-274/` were made with one flat violet. Only the violet pixels move, in OKLab with their lightness, so the black phone, the white card, the wall and the light stay as they are. The trial is `docs/specs/ORV-371/trial/recolour-scene.mjs` on branch `claude/project-thread-8zg9vo`.
- **The scene keeps its light.** A face lit brighter than the flat violet stays brighter in the brand's colour. The brand's exact value stands on the colour pages, not in a photograph.
- **A colour too close to the dark wall** (under 1.25 to 1, a black brand) takes the brand's value for dark grounds on the poster, the panel, the sign and the badge, so the thing can be seen. The card's desk and the phones' backdrop keep the exact colour.
- **A word stands on a flat face.** On a face that was repainted the ink is chosen against the lightest and the darkest part of that face.
- **Words on a picture** come from the board: the brand's name, the core idea, a key message once ORV-376 is in, and the host of the website the person gave. The line on a picture (pages 43, 44 and 45) follows `book-line-1` of ORV-376: the first key message of at most 30 characters, else the shortest message, else the core idea. A core idea is 30 to 88 characters long, and the owner's pictures stand on a line of 21. No invented address, price, phone number, person or slogan. The stationery and the badge leave those places out.
- **Pages 41, 43 and 45** take a mood board picture when there is one (ORV-370), else the brand's colour.

## Bounds

- No new scene is made. The six exist, with their prompt, tool, date and terms on record.
- Asset licensing: our own AI-made blank scenes enter the product, so ADR 0018 gets a short addition.
- Text in Thai and English together, from the string files. No middle dot and no long dash.
- The pictures come from one list, so one more thing later is one entry.
- Two PRs: the scene code with the nine pages (rows 3, 4, 6 to 10), then the node and its viewer (rows 1, 2 and 5) in the node frame of ORV-380, over the canvas of ORV-379.

## Rows that render nothing

None: every row is seen on screen.

## Out of scope

Downloading a picture, choosing which things to show, a person's own photo as a scene, new scenes, and anything that needs a vector logo file.

## Depends on

ORV-375 (the logo in pieces), ORV-361 (the book's pages and viewer) and ORV-363 (the colour and its value for dark grounds).

## Changelog

- v5 (2026-12-25): which line stands on a picture, `book-line-1`.
- v4 (2026-12-25): the design of the nine pages and the node; two PRs; the website's host may stand on a thing.
- v3 (2026-12-24): two rules from the first look at the repainted scenes, and one PR in place of two.
- v2 (2026-12-24): nine pages in place of four pictures, the scenes repainted by code, the logo from ORV-375 with no white ground (the owner's choice of the 51 pages, ORV-361).
- v1 (2026-12-24): first version, from the card.
