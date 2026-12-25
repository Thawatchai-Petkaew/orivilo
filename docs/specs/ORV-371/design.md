---
issue: ORV-371
spec: docs/specs/ORV-371/spec.md v3
version: 1
date: 2026-12-25
author: designer
---

# ORV-371 design: the brand in use, nine pages and one node

## 1. The decision in short

**Each page is one thing seen large, with the brand on it.** The scene fills the page, the book's words stay in the four corners and in one short caption. The owner's picture is the measure (`docs/specs/ORV-361/mock/target-pages-same.jpg`, pages 41, 43, 44, 46 and 48): a page that reads like it is right.

Five rules carry the rest:

1. **A picture is drawn once.** Scene and artwork are one piece, in units of the scene. The page, a tile of page 36, the phone form, the board and the viewer each show it through a window of their own.
2. **Flat first, the photograph after.** From the first paint a thing stands there as a flat field in the brand's colour, with its logo and its words. The painted photograph comes in under it when it is ready. So nobody sees a blank scene, a spinner or our violet, even when a scene never comes.
3. **One ink for one colour.** A thing carries the ink that colour has in the rest of the book. Where the light of the scene takes it under 4.5 to 1, a shade evens the light: the least that reads, and none where none is needed.
4. **One logo on a thing, once and whole.** Only a symbol may run off an edge, and only where it stands alone or is a quiet shape behind words.
5. **A sentence stands whole or not at all.** Nothing on a thing is cut with an ellipsis, and no line is written to fill a place.

**The mock is `mock/in-use.html`.** Open it from its folder: the nine pages, the contents page as this card changes it, and the node with the six pictures of its viewer. Its bar chooses the brand, the language, the state, a logo that could not be cut, the core idea, the key message, the mood board picture, and scenes that are still being painted. Style blocks 1 to 7 and the code of words, type, logo and frame are those of the accepted `book.html`; blocks 8 and 9 and the parts marked "New in ORV-371" are this card's. The scenes beside it are the six blank ones, painted by `repaintScene` of this branch. Where this file and the mock differ, the mock is right about a measure and this file about a rule.

Everything `docs/specs/ORV-361/design.md` says of the frame, the type, the colours, the states and the Thai lines holds here and is not written again. Pages are named by their number in the prototype (43) and by id (`poster`). `[x y w h]` are shares of the page; a number without brackets is a unit of the 1280 by 800 page; `(x, y)` on a thing counts from the corner of its face.

## 2. The picture: canvas, face, window

A scene has a canvas in units: a wide one 1280 by 853.33, a square one 800 by 800. On the page a wide one is seen through the window (0, 26.67, 1280, 800), the cover crop that `coverCrop` gives. A half of page 46 shows a square one through (80, 0, 640, 800).

<!-- prettier-ignore -->
| Picture | Its face, in units of the canvas | Window of its tile on 36 | Window in the phone form |
| --- | --- | --- | --- |
| `phones` | two screens 265.2 by 556.6, corner 34, at (294.9, 148.4) and (721.6, 148.4) | 208 121 438 627, the left phone | two pictures: 240 106 374 634 and 667 106 374 634 |
| `poster` | (459.2, 138.3), 361.7 by 520 | 422 14 436 832 | 424 60 432 690 |
| `panel` | (255, 260), 770 by 320.8 | 115 118 1050 572 | 214 226 852 390; its tile 240 202 800 436 |
| `card` | 413 by 236 on its four corners | 108 98 594 552 | 96 214 600 380 |
| `sign` | 540 by 300 on its four corners | 152 62 468 670 | 96 150 600 460 |
| `badge` | (476.7, 239.2), 326.7 by 496.7, corner 20.8 | 393 78 494 707 | 424 60 432 730 |
| `papers` | drawn, no scene, 1280 by 800 | none | two pictures: 70 110 641 540 and 748 122 424 540 |

- **The slanted faces** take one CSS transform that holds at any width, so no script measures and paper is right too: `translate(c, f) perspective(1000) matrix3d(a - cg, d - fg, -1000g, 0, b - ch, e - fh, -1000h, 0, 0, 0, 1, 0, 0, 0, 0, 1)`, with the lengths times the page unit `--u` and a to h from `homography`. The mock's `QUADS` holds both.
- The sign's face is 540 by 300 and not the prototype's 600 by 300: on the wider one a round symbol came out as an egg.
- On a slanted face the logo lies as a picture, an SVG data address in its one ink. Real Chrome drew inline SVG wrongly under such a transform (ORV-308).
- The badge needs no `clip`: nothing is drawn where its clip and slot are.
- **Order, from below:** the ground, the photograph, the shade under the page's words, the face with its artwork, the words of the frame.

## 3. Colour, ink and shade

<!-- prettier-ignore -->
| Part | Colour | Ink |
| --- | --- | --- |
| Backdrop of the phones, desk of the card | the main colour, always | its ink |
| Poster, large sign, shop sign, badge, left screen | the main colour. Under 1.25 to 1 on `#16151D`, the wall of the scenes, its value for dark grounds (a black brand; navy at 1.27 keeps its own) | the ink of that value |
| Right screen | the brand's background; under 1.5 to 1 from the main colour, the dark ground | that ground's own |
| Card, letter paper, bill, back of the card | white | `logo` of `BookTheme`: the main colour, or near-black where that does not reach 3 to 1 |
| App icon | the main colour | its ink |
| The words of the book on a photograph | | near-white, every one. No grey: size and weight tell a name from its line |

**`scene-ink-1`, the shade.** Under a light ink it is the brand's deepest ground, under a dark ink white. Its share is the first hundredth at which the ink reads 4.5 to 1 on the lightest and on the darkest pixel of its place: `faceShades` for a face, every pixel under the words elsewhere. It is worked out with the painting, never typed.

<!-- prettier-ignore -->
| Place, heights in shares of the canvas | Tea | Stall | Clinic | Navy | White thing | Red | Blue | Near-white yellow | Black |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Face of the poster | .02 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Face of the large sign | .09 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Face of the shop sign | .08 | 0 | 0 | 0 | 0 | .02 | .02 | 0 | 0 |
| 41, the whole backdrop | .03 | 0 | 0 | 0 | | 0 | 0 | 0 | 0 |
| 46, the desk from the top to .24, gone at .44 | 0 | .25 | 0 | 0 | | .30 | .30 | 0 | 0 |
| 46, the desk under the foot row: from .84 and gone at .74, with a dark ink from .73 and gone at .63 | .03 | 0 | 0 | 0 | | .10 | .10 | 0 | 0 |
| 44, the floor under the yellow line, from .859 | .09 | .24 | .44 | 0 | .52 | .12 | .16 | .51 | .28 |
| 43, the wet floor, from .906 | .36 | .35 | .35 | .35 | .35 | .35 | .35 | .36 | .35 |

The badge needs none in any of them. These are the mock's numbers, two hundredths over the least, because JPEG moves a level or two. Without the shade white on the tea brand's large sign reads 4.06.

- **46 with a dark ink:** the scene's black pencil lies under the foot of the page, where dark words cannot stand. The window moves in past it: (110.5, 0, 527.8, 659.8). With a white ink the pencil stays, as in the owner's picture.
- **44:** the caption stands at .497, 45 units lower than in the owner's picture, on a tile with no light on it, so it needs no shade.
- **The quiet shape** on a face is white at .17 under a white ink and at .24 under a dark one, as on the cover. A headline never touches it. The logo may lie on it: white on the tea brand reads 3.4 there, the lowest of the four brands.
- **Two that are alike** keep the thin line of the brand's middle grey, as all fields do: the halves of 46 and a flat thing on its ground under 1.5 to 1. In the photograph a thing has its own shadow, so there only the white card on a nearly white desk takes the line, under 1.25.

## 4. The logo on a thing

- **Its arrangement:** as it was drawn, or the other one of ORV-375 (`lockup`) where that makes its letters a quarter larger in the place it is given. So a symbol over its name goes beside it on the card and the shop sign, and the other way round on the badge.
- **Too small:** where its letters would stand under 10 units, the symbol stands alone (section 4 of ORV-361).
- **The app icon:** the main colour with the symbol on it, .60 of its side, corner 22.7 per cent, as in the owner's picture. Page 24 (ORV-375) takes the same one.
- **A logo that could not be cut:** the thing itself turns white and carries the picture as it was drawn. `repaintScene` with `#FFFFFF` paints the four things on dark walls; screens, papers and the field of 36 are white. The face lies on its scene with `mix-blend-mode: multiply`, so the white of the picture takes the light of the scene and no box shows, also in print. The backdrop, the desk and the frame keep the brand's colour.

## 5. The words on a thing

Only the board's: the name, the core idea, a key message, and the website the person gave. The idea and the name come from `bookValuesOf`, which is empty after a skip, so an idea the person passed over never stands on a poster. The book adds two words of a thing's own, "ทีมงาน" on the badge and "บิลเงินสด" on the bill.

**`thing-words-1`:** the first step at which every word fits the line, Thai breaks at its phrases and all lines fit the box. Where the last step does not hold it, the line is left out and the thing takes its form without it. A line that would stand under 14 units where the thing is shown small is left out there, and one under 13 px in the phone form.

<!-- prettier-ignore -->
| Text | Box, in units | Steps |
| --- | --- | --- |
| Idea on 41, over the icon or on a picture | 216 by 118 | 27 25 23 21 19 17 16 |
| Idea on 41, alone on its screen | 214 by 300 | 44 40 36 32 28 25 22 20 18 |
| Idea on 43 | 300 by 160, with a message 112 | 56 50 46 42 38 34 31 28 25 22 20 |
| Idea on 44 | 312 by 232, with a message 176; 400 wide beside a name alone | 66 62 57 52 47 43 39 35 31 28 25 |
| Key message on 43 and on 44 | 300 by 52 and the idea's width by 60 | 18 and 19 |
| Name under the icon, site and name on the papers | | 16 |

**`website-line-1`:** no `https://` and no `www.`, Thai letters as Thai, with its path when that has 20 letters or fewer, else the host alone. On a platform (Facebook, Instagram, TikTok, LINE, Shopee, Lazada, Linktree) the host alone names the platform and not the shop, so with no path or a longer one the line goes.

## 6. The pages

<!-- prettier-ignore -->
| Page | Ground and picture | What stands where | Whole logo or symbol, and its ink | Sizes |
| --- | --- | --- | --- | --- |
| 35 `inUseOpener` | `open`, as page 3 | As the other openers. New: one line under the chapter's name [.040 .458 .297], for it holds for every picture. The list is .391 wide and ends with page 51 | The symbol, quiet, near-white at .12, 1.263 high from [.584 -.188], run off top, foot and end. A name whole, [.361 .375 .599] | 192, 52, 18, 17 |
| 36 `glance` | the brand's background | Six pictures and a field, 16 apart, in [.040 .128 .920 .675]: `panel` [.040 .128 .376 .328], `poster` [.428 .128 .221 .675], the field [.662 .128 .298 .328], `phones` [.040 .475 .143 .328], `card` [.195 .475 .220 .328], `badge` [.662 .475 .143 .328], `sign` [.817 .475 .143 .328]. The page's name and the mockup line end at .880 | On the things as on their own pages. On the field, the main colour, the symbol in full ink, 330 high, run off foot and end | 18, 16 |
| 41 `phones` | the main colour, `phones` over the page | Screens [.230 .152 .207 .696] and [.564 .152 .207 .696]. Right: the idea from 84, centred; the icon, 86, at 298; the name under it. Caption [.040 .432 .153] | Left: whole, in 168 by 200 in the middle, the ink of the main colour. Right: the symbol on the icon in the same ink, and quiet behind it in the ground's thin-line colour, 420 high from (96, 214) | 27, 16; idea by section 5 |
| 43 `poster` | `poster` over the page | Face [.359 .140 .283 .650]. Idea with its foot 30 over the edge, start 31. Caption at .040, ending at .875 | Whole, in 128 by 84 at (31, 30), the ink of the thing. The symbol quiet, 372 high from (138, -64), clear of the words | 27, 16; idea by section 5 |
| 44 `panel` | `panel` over the page | Face [.199 .292 .602 .401]. Idea from 46, in the middle of the height. Caption [.040 .497 .145] | Whole, in 186 by 164 at (553, 78), the ink of the thing. The symbol quiet, 470 high from (368, -38) | 27, 16; idea by section 5 |
| 45 `picture` | the brand's background | The brand's picture [.040 .128 .328 .662] and the share card [.461 .210 .499 .580], both ending at .790, a caption under each at .808. On the card's white part the idea and the site | On the main colour the symbol in full ink, 520 high, run off foot and end. On the card, on dark: the symbol in the value for dark, 470 high, run off, and whole in near-white, in 210 by 76 at (32, 226) | 27 24 21 18, site 21 |
| 46 `cardSign` | two halves: `card` on the main colour, `sign` | Names at .122, at .040 and .540; the mockup line once, on the first half | Whole, in the middle: on the card in 321 by 120, in `logo`; on the sign in 404 by 156, in the ink of the thing | 27, 16 |
| 47 `papers` | the deepest ground, `low` in its middle | Envelope [.070 .161 .360 .287], letter paper [.300 .258 .240 .527], card front [.600 .177 .190 .182], bill [.600 .432 .170 .367] with a band of the main colour, 68 high, card back [.710 .305 .190 .182]. Later ones lie on top. Caption ending at .880 | Envelope, main colour: the symbol, 300 high, cut by its foot. Letter paper and card back, white: whole, at the top end, in `logo`. Card front, the value for dark: the symbol in that value's ink, run off the end. Band of the bill: the symbol | 27, 16 |
| 48 `badge` | `badge` over the page | Face [.372 .266 .255 .621]. "ทีมงาน" at 424, centred. Caption [.040 .432 .258], with the line that no person's name stands on it | Whole, once, in 214.7 by 256 from 92, in the ink of the thing | 27, 16, 25 |

- **The papers** are flat: square, no shadow (a soft one printed as a grey box in the PDF), and a line of the middle grey where two that touch, or a paper and the ground, are under 1.5 to 1. Letter paper and card back hold the logo at the top end and the site at the foot. The rest of the letter is empty, as letter paper is.
- **Row 1 of the foot** follows section 5 of ORV-361. A page rests on what it shows: 36, 41, 43, 44 and 45 on Logo mark, Colour and Core idea, 46, 47 and 48 on Logo mark and Colour. Name counts where the name stands in type: on 41, on 45 in the place of the idea, on 47 at the foot of the papers. Inside the logo it is the logo's: a new name puts the logo out of date, and that marks the page. A key message adds Brand words, a picture adds the mood board. The logo is each page's main value: it says who made it. What waits is named with the gate first, "รอคุณตัดสินใจ: แนวคิดหลัก สัญลักษณ์โลโก้ และสี", and the button opens the first one named. A page whose idea is left out does not wait for it.
- **No colour or no logo:** every page but 35 asks, as `after` pages do. Without a colour it is "หน้านี้รอหน้า 17 ก่อน", the page of the colours, because the logo is drawn in it. With a colour and no logo it is page 12, the logo's.

## 7. With less on the board, and with more

<!-- prettier-ignore -->
| | 41 | 43 | 44 | 45 | The others |
| --- | --- | --- | --- | --- | --- |
| **The logo is the name alone**, also a badge or a symbol not told apart | Called "มือถือ" / "Phone". No icon: the idea takes the right screen, up to 44 | The name in the middle, 300 wide, nothing at the top; no quiet shape | The name in 246 by 136 at (486, 92); idea up to 400 wide; no quiet shape | The name whole in both, .72 and .90 wide | 35: the whole name. 36: whole on the field. 46: 262 wide on the card. 47: whole on every paper, clear of the one that lies on it |
| **The logo could not be cut** | Both screens white or light, no icon | White poster, the picture at the top | White sign, the picture at the end | White field; the card's upper part white | 36, 46, 47, 48: white things, section 4. Foot: "แยกสัญลักษณ์ออกจากชื่อไม่ได้ จึงใช้โลโก้ทั้งชิ้น" |
| **A long Thai name** (57 letters) | The symbol alone; under the icon the name whole, in three lines | The symbol alone | The symbol alone | The symbol alone | 46: the logo whole, its name beside the symbol. 47: the symbol, and the name in type at the foot of the letter and the card back. 48: whole |
| **No core idea**, or one too long | The icon and the name alone; a name alone stands on both grounds | The logo in the middle, 300 by 260 | The logo in the middle, 520 by 208 | The name in its place on the card | 36: its tiles do the same |
| **No key message yet** (ORV-376) | | The idea stands alone at the foot | The idea alone in the middle | | |
| **A key message** | | The second one under the idea | The first one under the idea | | |
| **No mood board picture yet** (ORV-370) | The background with the symbol in its thin-line colour | The main colour with the quiet symbol | The same with a picture | The main colour with the symbol in full ink, run off the field | |
| **A mood board picture** | On the right screen, behind the idea and the icon | Over the whole face | | In the field, cut to it | 36: on the poster |

- **Words on a picture** follow `scene-ink-1` with one step more: at the top (the idea on 41, the logo on 43) near-black where it reads on the darkest pixel, else near-white where it reads on the lightest, else near-white on a shade. At the foot always near-white on a shade, in a gradient that ends over the words. A logo needs 3 to 1, a text 4.5.
- **45 without a website** has no share card. The brand's picture then takes the full width, [.040 .128 .920 .662], and the page is called "ภาพของแบรนด์" / "The brand's picture".

## 8. The half second, and paper

**What a page shows:** the ground, the frame, the caption and the flat thing with its words, from the server. The logo comes when it is cut (ORV-361), the photograph when it is painted, at once and without a fade; nothing moves or changes its size. The flat colour is the one the face is painted in, so only the light changes. `?scene=wait` in the mock shows it.

**What the node shows:** the same sheet, each tile on the ground of its scene with the flat thing on it. The tiles get their photographs one after the other.

- **One scene at a time, off the page's thread.** One queue for the open page, in one worker, so typing, turning a page and panning the board never wait. A page asks for one scene (41, 43, 44, 48), two (46) or six (36); the board for the six of its node, once the node is in view. What is on the screen goes first.
- One scene took 0.1 to 0.3 s in the engine's own notes, and 0.3 to 2.6 s here in Node on a machine that was very busy. The flat form is good enough to wait for either.
- **Kept by scene and colour** while the page is open, so page 36, page 43, the board and the viewer share one painting (row 10). Another colour: the flat things have it at once, the photographs follow.
- **A scene that cannot be read or painted** leaves the flat thing for good. No message: the page is whole without it.
- **Print** asks for every scene of the book and waits within the 3 seconds ORV-361 gives the pictures. What is not ready prints flat.
- **Seen in Chromium:** nine pages and the contents give 10 sheets of 960 by 600 pt from a wide and from a narrow window, 687 kB. Slanted logos, shades and a logo that could not be cut print right, flat things too, and A4 cuts no edge. With nothing on the board the chapter prints no page.

## 9. The phone form

As section 9 of ORV-361: one column in a room under 720 px, the grounds stay, type in px.

- A scene is a block as wide as the page, cut closer to its thing by the windows of section 2; its caption stands under it, on 41 and 47 over it. No word of the book lies on a photograph, so the shades of 41, 43, 44 and 46 go; those of a face stay.
- 41 shows its two phones one under the other, 46 its two halves, 47 its papers in two pictures.
- 36 becomes two columns, 170 to 110, 8 px apart: `panel` over both, `poster` beside `phones` and `badge`, `card` over both, the symbol beside `sign`.
- The site and the name on the papers never go under 13 px there; a long site breaks.

## 10. The node on the board

"แบรนด์ในการใช้งาน" / "The brand in use" closes stage 03, "หน้าตาแบรนด์": it is where the colour, the letters and the logo come together. The Brand Book follows it. Picture: `mock/node-board.jpg`.

<!-- prettier-ignore -->
| Part | Decision |
| --- | --- |
| Card | `CanvasNode`, kind `artifact`, `pad: "media"`, `size: "custom"`, 560 wide, `open: {}` (one view, no count) |
| Place, board px | (3340, 4). It is there with the other brand nodes, also while it waits |
| Sheet | the seven tiles of page 36, drawn by the same component, 542 wide, 1178 to 540, in `.ds-node__media`. One `role="img"` with the words of `use.alt.sheet` (row 9); what is in it is not read and not in the Tab order. The ground of the card shows between the tiles |
| Under it | the mark, when there is one; then always "ภาพจำลอง ไม่ใช่ภาพถ่ายของจริง" |
| Lines in | three, derived, no label: Typography, Colour, Logo mark, in that order from the top |
| Line out | one, derived, to the Brand Book's cover. It takes the place of the three that ORV-361 draws there |

- **The Brand Book moves 712 px to the end:** its cover to x 4112, the chapters to 4962 and 5338, all else as in section 10 of ORV-361. The fifth card is `book-use`, "04 ใช้งานจริง" / "04 In use", 9 pages, at (5338, 161): it opens page 35.
- **First view:** measured on the real board in its 15 states at 1280, 1440, 1920 and 360 px, with the node waiting and with it full, against the board of ORV-361: every card is whole or outside, and no zoom changes by more than .01.

**Its states.** The node rests on what its sheet shows, as page 36 does: Logo mark, Colour, and the core idea while that stands on it. It wears the pill of the one that waits (`node-mark.tsx` of ORV-374), so nothing reads as decided:

<!-- prettier-ignore -->
| State | Under the sheet |
| --- | --- |
| Settled | the mockup line alone |
| One of them is a draft | pill `neutral`, `DraftStepIcon`, "AI ร่าง" (or "ร่างด้วยกฎ"); "รอคุณตัดสินใจ: แนวคิดหลัก สัญลักษณ์โลโก้ และสี", only those that wait, the gate first |
| One of them is out of date | pill `warning`, `StaleIcon`, "ต้องดูใหม่"; "ทำต่อได้ที่: {node}" |
| No logo or no colour, also while the run is still making it | no sheet, `pad: "text"`: "รอ สัญลักษณ์โลโก้และสี ก่อน", only the missing one. The card keeps its 560, so nothing moves when it fills |

Hover, focus, selection and the open glyph are those of every node. It holds no button.

## 11. Its viewer

The shell of the Brand Book's viewer: `Dialog size="viewer"`, the same stage, keys, swipe, focus and foot. Picture: `mock/viewer.jpg`.

- **Six pictures, in the order of `SCENES`:** phones, poster, large sign, business card, shop sign, staff badge, 16 to 10. The two square scenes are seen through (0, 150, 800, 500) and (0, 131, 800, 500). One more scene in the list is one more picture.
- **Title** "แบรนด์ในการใช้งาน: {name}", a long name ends with an ellipsis.
- **Foot, start:** the thing's name in `label-md`, the mockup line in `body-xs`. **Middle:** previous, "2 จาก 6", next. **End,** only while there is a mark: the pill, the first step that waits, and "ไปที่{node}", which closes the viewer and opens that step. It is the mark of the picture and not of the node: the card, the sign and the badge hold no idea, so they never wait for one. There is no room for more names than one; the node holds them all.
- Arrow keys, Home and End turn the pictures. There is no list, no PageDown and no print: six pictures need none, and the book prints them.
- A picture has no small type, so unlike a page it shrinks with the stage and never scrolls there; it stands in the middle. Under a stage of 560 px it takes its phone window, and one that is longer than the stage (the two phones, the poster) scrolls down, as a page does.
- Under a 1024 px window the foot is a stack: name and line, the pill, the pager, the button over the full width.
- The picture is `role="img"` with its words (row 9), its inside is not read. After each turn a screen reader hears "ภาพที่ 2 จาก 6: โปสเตอร์".

## 12. What changes on the pages of ORV-361

- **Contents:** the fourth column is chapter 04, its numeral in the place of the symbol, page 51 its last row. Drawn in the mock with nine rows.
- `BOOK_SECTIONS` gains `inUse`; the head of these pages says "04 ใช้งานจริง". Page 51 keeps "ท้ายเล่ม".
- The book has 34 pages. Printed numbers follow the list, as they do now.

## 13. Words

Prefix `business.book.` for the first three rows and `business.inUse.` for the last. `~` marks a hand-set place where a Thai line may break.

<!-- prettier-ignore -->
| Where | Thai / English |
| --- | --- |
| Names | `chapter.inUse` ใช้งานจริง / In use; `page.glance` ภาพรวม / At a glance; `page.phones` มือถือและไอคอน / Phone and app icon; `page.phone` มือถือ / Phone; `page.poster` โปสเตอร์ / Poster; `page.panel` ป้ายขนาดใหญ่ / Large sign; `page.picture` ภาพและการ์ดแชร์ / Picture and share card; `page.pictureAlone` ภาพของแบรนด์ / The brand's picture; `page.cardSign` นามบัตรและป้าย / Business card and sign; `page.papers` ซอง นามบัตร และบิล / Envelope, cards and bills; `page.badge` บัตรพนักงาน / Staff badge |
| On and beside a thing | `use.opener` ภาพในบทนี้เป็นภาพจำลอง~ ไม่ใช่ภาพถ่ายของจริง / The pictures in this chapter are mockups, not photos of real things.; `use.mockup` ภาพจำลอง~ ไม่ใช่ภาพถ่ายของจริง / A mockup, not a photo of a real thing; `use.card` นามบัตร / Business card; `use.sign` ป้ายร้าน / Shop sign; `use.team` ทีมงาน / Team; `use.noName` บนบัตร~ไม่มีชื่อคน / No person's name on it; `use.bill` บิลเงินสด / Cash bill; `use.drawn` วาดด้วยโค้ด ไม่ใช่ภาพถ่าย~ ยังไม่มีชิ้นใดพิมพ์จริง / Drawn by code, not photographed. Nothing here is printed yet.; `use.picture` ภาพของแบรนด์ / The brand's picture; `use.flat` สีหลักกับโลโก้ วางด้วยโค้ด / The main colour and the logo, laid out by code; `use.fromMood` ภาพจาก mood board / A picture from the mood board; `use.share` การ์ดเมื่อแชร์ลิงก์ / Card for a shared link; `use.shareNote` ภาพจำลอง วาดด้วยโค้ดจากโลโก้ สี และเว็บไซต์ของคุณ / A mockup, drawn by code from your logo, colour and website |
| Heard, not seen | `use.alt.phones` มือถือสองเครื่องที่มีโลโก้ {name} / Two phones with the {name} logo; `use.alt.poster` โปสเตอร์ในกรอบบนผนัง มีโลโก้ {name} / A framed poster on a wall, with the {name} logo; `use.alt.panel` ป้ายขนาดใหญ่บนผนังสถานี มีโลโก้ {name} / A large sign on a station wall, with the {name} logo; `use.alt.card` นามบัตรสีขาวบนโต๊ะ มีโลโก้ {name} / A white business card on a desk, with the {name} logo; `use.alt.sign` ป้ายบนผนังสีเข้ม มีโลโก้ {name} / A sign on a dark wall, with the {name} logo; `use.alt.badge` บัตรพนักงานห้อยสายคล้อง มีโลโก้ {name} / A staff badge on a strap, with the {name} logo; `use.alt.papers` ซอง กระดาษจดหมาย นามบัตรสองด้าน และเล่มบิล มีโลโก้ {name} / An envelope, letter paper, both sides of a card and a bill book, with the {name} logo; `use.alt.sheet` ภาพจำลองหกภาพของสิ่งที่มีโลโก้ {name}: มือถือ โปสเตอร์ ป้ายขนาดใหญ่ นามบัตร ป้ายร้าน และบัตรพนักงาน / Six mockups of things with the {name} logo: phones, a poster, a large sign, a business card, a shop sign and a staff badge; `use.alt.words`, after a thing with a sentence on it, and only what really stands there: และคำว่า {words} / and the words {words} |
| Node and viewer | `title` แบรนด์ในการใช้งาน / The brand in use; `of` แบรนด์ในการใช้งาน: {name} / The brand in use: {name}; `previous` ภาพก่อน / Previous picture; `next` ภาพถัดไป / Next picture; `countLong` ภาพที่ {page} จาก {count}: {title} / Picture {page} of {count}: {title} |

Already in the string files and used as they are: from the board the pills and "รอ {nodes} ก่อน"; from the Brand Book "รอคุณตัดสินใจ: {nodes}", "ทำต่อได้ที่: {node}", "{page} จาก {count}" and "ไปที่{node}". A list of names is the one of `listOfNodes`.

## 14. The builder's list

`E` is `packages/intent-engine/src/business/`, `X` is `packages/design-system/src/examples/`, `W` is `apps/web/`. One PR, on top of ORV-361, 363, 374 (the pills) and 375 (the cut).

<!-- prettier-ignore -->
| Task | Files | Rows |
| --- | --- | --- |
| **B1. The record and the ink** | `E/scene-ink.ts`, new: `scene-ink-1`, the places of words of each page, the colour a thing takes. `E/scene-place.ts`: the numbers of a slanted face. `E/website-line.ts`, new. `E/book-fit.ts`: the boxes of section 5 and a set that is null when the text does not fit whole. `E/book-pages.ts`: `inUse`, the nine records with windows, places and states, the contents' fourth column | data half of 1 to 8 |
| **B2. The pictures and the pages** | `X/in-use-scenes.ts` and its worker, new: the queue, one painting for each scene and colour, the worker a file of our own and never a `blob:` one (the app's policy names no `worker-src`), `faceShades` and the shares with it, a JPEG as a `blob:` address. `X/in-use-picture.tsx`, new: a picture through a window, the sheet. `X/brand-book-in-use.tsx`, new: the pages. `X/brand-book-page.tsx`, `X/brand-book-text.ts`, `X/brand-book-closing.tsx` (contents). `packages/design-system/src/recipes/book.css`: blocks 8 and 9 of the mock. Both string files. Fixtures and stories | 1, 3 to 10 |
| **B3. The node and the viewer** | `X/in-use-node.tsx` and `X/in-use-viewer.tsx`, new, on the shell of `X/brand-book-viewer.tsx`; `X/business-graph.ts`, `X/business-board.tsx`; their stories | 1, 2, 5, 6, 7, 9 |
| **B4. The app and the record of the scenes** | the six files under `W/public/scenes/`; `W/app/business/[projectId]/page.tsx`, `ProjectBoard.tsx`, `guidebook/page.tsx`; the addition to ADR 0018 | 1, 8 |

**What the tests must hold:**

1. **Ink:** for a grid of colours and the eight of section 3, the ink reads 4.5 on the lightest and darkest pixel of every place after the shade, and the share is the least. A colour under 1.25 on the wall changes on the four things and nowhere else.
2. **Place:** the corners of a slanted face land on the four measured corners within one unit at 1280, 640 and 320 px.
3. **Record:** nine pages in order, each with the nodes it shows; the colour asked for before the logo; a name alone, no idea, an idea of 300 letters, a site with a long path and one on a platform; the chapter left out of print while nothing is there.
4. **Pages, on their pixels:** `expectPagesRead` for each page, four brands, both languages, sheet and phone, painted and flat, a logo that could not be cut, a long name, red, blue, near-white and black.
5. **No violet of ours:** no pixel over .04 of OKLab chroma within 35 degrees of `SCENE_VIOLET`, on a flat and on a painted page of the tea brand, the stall and the clinic. The mock has none; the most it reaches is .038, on the black edge of a phone.
6. **The queue:** never two scenes at once; the second ask for a scene and a colour starts nothing; a file that fails leaves the flat thing and no error; what is on the screen goes first.
7. **Node and viewer:** the four states, no picture while it waits, buttons, arrow keys and swipe, focus back on the node, the words of each picture; the first view of the board in its 15 states.
8. **Files and paper:** the scenes the app serves are byte for byte those of Storybook; `page.pdf()` gives one sheet for each page with a value, and prints flat what was not painted.

## 15. Pictures and what was checked

In `docs/specs/ORV-371/mock/`: `pages.jpg`, the nine pages for the tea shop in Thai and Night Desk in English; `with-picture.jpg`, pages 36, 41, 43, 44 and 45 with a mood board picture and a key message, the form of the owner's picture; `states.jpg`; `phone.jpg`; `node-board.jpg` and `viewer.jpg`, on the real components.

**Measured by a script on the finished mock, on its real pixels:** 170 books, 1,700 pages, 0 findings.

- **What it covers:** the four brands in both languages and four states, sheet and phone form; a logo that could not be cut; no core idea; with and without a key message and a mood board picture; scenes still being painted; red, a yellow close to white, ORIVILO's own violet as a customer's colour, black and blue; an idea of 120 and of 300 letters, a word with no break, messages of 100 letters, a name of 57, stacked Thai marks.
- **What it looks at:** every text against the lightest and the darkest pixel under it (4.5), every logo (3), sizes, a text past an edge, cut or swallowed by its field, two texts that touch. A logo that could not be cut is the draft's own picture, so its contrast is not measured.
- **The lowest it met:** text 4.60 (white on the tea brand's large sign), logo 3.23 (blue on its white card), type 14 units on the sheet and 13 px on the phone.

**On the real components:** the first views of section 10, and the node and its viewer in light and dark. The pictures inside them are taken from the mock.

**By eye, outside the repository:** six of the sixteen real AI drafts, cut by the code of ORV-375 as it stood that night, on pages 36, 41, 43, 44, 46 and 48. They have thin lines, a name in two lines and a drawing in a letter, and they hold. A draft whose first line of the name was taken for a part of the symbol shows that line in the icon and the quiet shape; that is the cut's to solve (ORV-375).

**Not tried:** Safari and Firefox, a real printer, a screen reader, a phone's own speed, a real mood board picture (the ones in the mock are drawn by code), key messages from ORV-376.

## 16. Visual QA

- [ ] Pages 41, 43, 44, 46 and 48 of the tea shop beside the owner's pictures: same crop, same places, same weight.
- [ ] No box round a logo on any thing, also with a logo that could not be cut; the logo follows the slant of card and sign.
- [ ] Each brand, both languages: the headline clear of the quiet symbol, no clipped Thai mark, no line that ends on a small word, captions clear of the thing.
- [ ] A name that is the logo is whole on every page, tile and paper.
- [ ] With the network slowed: flat things first, then the photographs, nothing moves, no violet.
- [ ] A draft: the foot says so on every page, the pill on the node and in the viewer.
- [ ] The navy brand is seen on the dark walls; a black brand takes its value for dark there and stays black on the desk.
- [ ] The board at zoom .6, light and dark: the seven tiles are told apart, no line crosses a card or a title.
- [ ] The viewer at 1280 by 800, 1366 by 640, 768 by 1024 and 360 by 800, light and dark: the whole picture, no scroll bar on a wide stage.
- [ ] Printed once in colour on A4.

## 17. For the main session

**Settled on 2026-12-25 (G2 under the owner's delegation, ORV-360 comment 11541).** D1 as recommended; the place and the frame of the node follow ORV-380's layout rule and node frame, and its sheet of pictures becomes that card's picture body. D2: the icon stands on the main colour in the whole book, and page 24 of ORV-375 follows. D3 yes, only the person's own answer and only its host. D4 as drawn. D5: 41, 43 and 45 take a mood board picture once ORV-370 is in. D6 as drawn. D7 waits for ORV-380. The pages are built first (row 8); the node and its viewer wait for the new canvas.

- **D1. The node takes the three lines into the Brand Book,** and the book's cards move 712 px. This changes section 10 of the accepted design. The prototype does the same: colour, type and logo go into "in use", and that goes into the book.
- **D2. One app icon.** The owner's picture has it on the main colour, the map of page 24 on the dark ground. This design follows the picture; page 24 (ORV-375) should follow too.
- **D3. The website** stands on the share card and on the papers. It is the person's own answer, but the spec's rule on words names only name, idea and message. Without it page 45 has no card.
- **D4. Row 3 of the spec** says "on white in its colour". A colour that does not reach 3 to 1 there takes near-black, as on the logo's own pages.
- **D5. A mood board picture on 41 and 43** is in the owner's picture; the spec names page 45 alone. All three are drawn here and can be built when ORV-370 is in.
- **D6. Two marks the list of fixes wants and this design does not give.** It rests 36, 43, 45, 47 and 48 on Name too; here Name counts only where the name stands in type (section 6), as on the logo pages of the accepted design. And it rests the opener on Logo mark and Colour; the accepted design says that an opener rests on nothing.
- **D7. The end of the run** could rest on this node: it is the moment the brand comes alive. The frames of ORV-368 stay as they are here.
