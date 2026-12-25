---
issue: ORV-375
spec: docs/specs/ORV-375/spec.md v4
base: docs/specs/ORV-361/design.md v2
version: 1
date: 2026-12-25
author: designer
---

# ORV-375 design: the six pages about the logo itself

## 1. The decision in short

**On each of the six pages the logo is the picture, and the page says one thing about it:** four versions (17), its measures (19), the space round it (20), how small and how large (21), in a square (24), as a pattern (25).

The intent behind it: the person has no design background and sends the page on to a sign maker, a printer or a relative. So a thing one can ask for has a number ("use 13.2"), and a limit is one figure one can read off.

Five rules carry the rest:

1. **No second system.** The frame, the unit, the type, the grounds, the states, the words of the foot, the phone column and the print are those of ORV-361 design v2. This file says only what is new.
2. **The kit decides the form.** Every piece and every number comes from `cutLogo`. Where it found less, the page shows less and says so.
3. **One colour on each ground,** and no white box. The picture itself stands only where the cut found nothing.
4. **A rule is called a rule.** The clear space and the smallest size say "กฎของเล่มนี้ ยังไม่ได้ทดสอบ", the icon and the pattern say "ข้อเสนอ คำนวณด้วยกฎ". No line says that a check was made.
5. **No word stands where it cannot be read.** Shapes and lights end before the words, or take the tone that the words read on.

**The mock is `mock/logo-pages.html`.** Open it from its folder: the six pages, and a bar to choose the brand, the language, the state and the logo. Its style blocks 1, 2, 3, 6 and the first half of 5 are taken over from the book's mock, without the glows that these pages do not use; blocks 2b, 4 and the second half of 5 are new. Where this file and the mock differ, the mock is right about a measure and this file about a rule.

Pages are named by their number in the prototype (17) and by id (`versions`). The number that is printed is the place in the list (13).

## 2. Where they stand in the book

<!-- prettier-ignore -->
| Page | Id | Place | Rests on | Numbered |
| --- | --- | --- | --- | --- |
| 17 | `versions` | 13, before `grounds` | `logo-mark` | 13.1 to 13.4 |
| 19 | `proportions` | 15, after `grounds` | `logo-mark` | 15.1 to 15.6, in the table and on the drawing |
| 20 | `clearSpace` | 16 | `logo-mark` | |
| 21 | `logoSizes` | 17, before `doNot` | `logo-mark` | |
| 24 | `appIcon` | 20, after `history` | `logo-mark`, `color` (it prints two hex values) | 20.1, 20.2 |
| 25 | `pattern` | 21, before the opener of chapter 03 | `logo-mark` | 21.1, 21.2 |

- All six: `section: "logo"`, `after: "primary"`, `art: "logo"`, so the label of the logo (row 8) stands once at the foot of each.
- **Page 24 leaves the list when the logo was asked for as the name alone** (`logoType` is `wordmark`). Every later number moves by one, so a number in a text is read from the list that is shown.
- Chapter 02 then holds twelve pages with its opener. The column of the contents and the opener's two columns of names (six and five) hold them in both languages, also while nothing is there yet; tried on the book's mock.

## 3. What is new beside the book

**Three colour values,** worked out once on the server with the rest of `BookTheme`:

<!-- prettier-ignore -->
| Value | Rule | Tea | Stall | Clinic | Navy |
| --- | --- | --- | --- | --- | --- |
| `litLogo`, the light behind the logo on 19 | White ink: the value for dark over the colour, .60, lowered by hundredths until the ink reads 3.1 on it, for a logo stands there. Dark ink: the light of the cover | `#78997E` 3.15 | `#FF974D` 8.44 | `#D2E7F5` 14.22 | `#60749E` 4.67 |
| `shapeWords`, the big shape of 21, which a word may cross | The shape of the cover where the ink still reads 4.5 on it, else the darker part of the cover | `#425744` 7.84 | `#FF8E3D` 7.92 | `#CEE5F4` 13.92 | `#424E69` 8.31 |
| `onDarkLarge`, the large shape on dark of 25 | The main colour where it stands 3 to 1 on the dark ground, else its value for dark | `#5A7D61` 3.78 | `#FF6A00` 6.30 | `#BFDDF0` 12.51 | `#8EA5D6` 7.18 |

The figure is the ratio of the ink on the value, or of the value on the dark ground. On a grid of 4,096 colours with each of the three greys the lowest are 3.10, 4.50 and 3.00. No colour yet: the dark ground, its thin line, the near-white.

**Two shared parts:**

- **A table of facts** (`facts`, pages 19, 21 and 24): rows of 55 units, the name at 18, the value at 21 and 600 at the end, a thin line over each row and under the last.
- **A hatch** (page 20): lines of 1.3 at 45 degrees, 14 apart across, in the value for dark. Under 1.2 to 1 on the background they take the thin line's grey.

**English breaks into even lines** (`text-wrap: balance` on `p`, `dt` and `figcaption` of these pages, weaker than every class that says otherwise), so no text ends in one lone word. Thai keeps the breaks set by hand.

**A number keeps its unit** in our own strings: `_` in section 7 marks a space that does not break (\u00A0). So `Ours` splits a Thai string at a plain space or at \u200B, no longer at every kind of space.

## 4. What stands there, by what the cut found

<!-- prettier-ignore -->
| The kit | 17 | 19 | 20 | 21 | 24 | 25 |
| --- | --- | --- | --- | --- | --- | --- |
| `split` | whole, the other arrangement, symbol, name | six rows and their guides | one X on every side | the whole logo at its smallest, then the symbol at 48, 24 and 16 px | the symbol | the symbol run off the page, and in rows |
| A name in two lines or more | all lines in every place | the guides and the height are those of the line with the most letters, the space ends at the line nearest the symbol | X from the same line | the size comes from the lowest letters, as the kit gives it | no change | no change |
| `whole`, the name alone | the whole name on the four grounds, "แบบเดียว ใช้ทั้งชิ้น" | two rows: width to height, height of the letters | as `split` | the name at four times, twice and once its smallest | out of the list | the whole name, never cut, and in rows |
| `whole`, a badge or not clear | as the name alone | as the name alone | as `split` | as the name alone | the whole logo in the squares | as the name alone |
| No letters (`letters` is null) | as the name alone | the first row, and that there are no letters to measure | the logo in the place of the band, with no hatch, no line and no X; why there is no number | the logo alone; why there is no number; "how large" stays | the whole logo in the squares | as the name alone |
| Very wide (tried at 7.5 to 1) | low and long on white; the other arrangement stacks it | the full width of its room, 67 units high, with all its guides; no light when a number is too near | the zone fills the width of the band, hatch over and under it | its first step takes most of the line, the symbol's steps get small | no change: the symbol, or a wide logo by its longer side | rows of the symbol; a wide name is at most 200 units wide in them |
| Very tall (tried at 1 to 2.1) | as high as its room, narrow; the arrangement side by side makes up for it | narrow in the middle of its room, with all its guides | a narrow zone in the middle of the band | its first step is 230 units high at most | the symbol by its longer side | a piece of the stem; the rows by their area |
| `none` | one form for all six, below | | | | | |
| Still being cut | the grounds, and every word that does not depend on the kit; the rest is empty, and nothing moves when it comes | | | | | |

- **The line of row 3** ("แยกสัญลักษณ์ออกจากชื่อไม่ได้ จึงใช้โลโก้ทั้งชิ้น") stands once, in the body, on 17, 19, 24 and 25 whenever the kit is `whole`: on 17 under the title, on 19 under the rows, on 24 under the caption of the squares, on 25 as the last line.
- **`none`, one form:** white [0 0 .573 1] with the picture as it is [.084 .175 .406 .650]; the main colour [.573 0 .427 1] with the page's name (40) and one line (27) in the middle: what this page cannot give. The line of row 3 stands at the foot, as on the book's own pages.
- **Two levels that nearly meet** (under .9 per cent of the logo) are one guide. A gap under 1 per cent or none is "ชิดกัน".

## 5. The pages

Boxes are shares of the page: `[x y w h]`. Sizes are units. "In" a room means as large as it fits, in the middle, never stretched.

<!-- prettier-ignore -->
| Page | Grounds | What stands where | Type |
| --- | --- | --- | --- |
| 17 `versions` | white [0 0 .573 .666], background [0 .666 .573 .334]; at x .573, .427 wide, a stack of three: colour, dark, value for dark (y 0, .334, .666), in the order of `bookFieldsOf`; the words stay where they are | Whole logo in .406 by .363 about [.287 .343]. In the stack, about x .787: the other arrangement in .273 by .123 at y .165, the symbol in .234 by .170 at .474, the name in .228 by .090 at .814. Captions at x .040 and .597, at the foot of the first three cells and the head of the last. At [.040 .691]: the page's name, the title, one line | captions 16, title 40, name and line 18 |
| 19 `proportions` | the colour, darker to the end (`shade`), `litLogo` behind the logo | Logo in [.048 .238 .422 .525], side by side in [.077 .238 .395 .525]. Table at [.588 .220 .373]. The guides below | title 40, line 18, rows 18 and 21, numbers 16 |
| 20 `clearSpace` | background | Title at .123. Band [0 .210 1 .490], hatched. In its middle the zone, the logo with one X on every side, in .920 by .445: blank, a dashed line round it, in each corner a square of X by X in the colour, and a band of the thin lines' grey behind the letters that X is taken from. Notes at .735, x .040 .357 .674, .286 wide, under a line | title 40, notes 18, X .42 of the square, 14 to 34 |
| 21 `logoSizes` | background [0 0 .600 1], colour [.600 0 .400 1] | Title at .123, "ไม่ใช่ขนาดจริง" ending at .560. Four steps on a line at .525, x .040 to .560, spread over it, their size and use under them. Table of the smallest sizes from .643, the rule under it. End: the symbol, .708 high, at [.686 -.238], cut by the head and the end; "ใหญ่ได้แค่ไหน" and three rows from .483, x .640, .320 wide | title 40, heading 33, captions and the rule 16, rows 18 and 21, on the colour 18 and 18 |
| 24 `appIcon` | value for dark [0 0 .460 1], background [.460 0 .540 1] | Three squares of 264, 108 and 54 units from x .040, 32 apart, feet at .665, their caption under them. At [.510 .128 .450]: "ข้อเสนอ", the title, a light and a dark browser tab of 576 by 90, their caption, three rows | label 18, title 40, captions 16, rows 18 and 21 |
| 25 `pattern` | dark [0 0 .500 1], colour [.500 0 .500 .664], dark [.500 .664 .500 .336] | Start: the symbol run off all four edges; the whole logo in [.040 .150 .420 .700] where there is none. End: its rows from .115 down. Words at [.540 .689 .420] | label 18, title 40, line 18, 16 |

**17, versions.** On white the logo is near-black, as in the owner's picture; on the colour it takes the ink, on dark the near-white, on the value for dark its ink. With no symbol the four cells are named by their grounds, for nothing else differs, and white is "ตรายาง ใบเสร็จ และเอกสารขาวดำ". The page prints no hex: that is page 18.

**19, proportions.** The owner's picture, with the numbers of the rows on the drawing:

- **Heights:** thin guides from the page's edge to x .500 at the top and the foot of the symbol, of the space and of the letters. The number stands after them, in the middle of its height. Numbers nearer than 22 units are pushed apart and keep their order.
- **Widths:** a line with an end mark on each side, 30 units over the symbol and 30 under the logo, its number after it.
- **Centre:** a dashed line from the head of the page to .875; two of them when the centres differ.
- **Side by side:** the symbol's guides come from the edge it stands at and end at it, the letters' guides begin at the name; two upright lines mark the space.
- **The light** reaches .76 of the room's height where the ink reads 4.5 on it. Else it ends before the nearest number, and is left out when that leaves less than .45.
- **The rows:** width to height with two decimals; symbol, space and letters in whole per cent of the logo's height (the space of a logo side by side, of its width); name to symbol with one decimal, turned round when the symbol is the wider one, "กว้างเท่ากัน" between .95 and 1.05; the centres.

**20, clear space.** The hatch is what other things may take, the blank is what they may not. Under 19 units a square holds no letter: then the X stands once, outside the dashed line, at the height of the letters it is taken from. The example is a logo 50 mm wide, rounded up to a tenth. The squares get the line of section 3 of the book's design under 1.5 to 1 on the background.

**21, sizes.** All steps are drawn at one scale, 4 at most, so that the highest is 230 units and the line holds them all. The two smallest sizes and the two figures of the rule are `smallest` and `LOGO_SMALLEST`. **How large** speaks of the picture that is downloaded, for the pieces in the book print sharp at any size: the width of the ink in the picture's own pixels (`whole.box.width / source.unitsPerPixel`), and that at 300 dots to the inch, both rounded down. A logo with no symbol stands whole in [.640 .115 .320 .338], never cut.

**24, app and tab icon.** The square is the brand's dark ground, the only one that stands out on the panel for every colour. The symbol is near-white, its longer side .62 of the square; the corner is .225 of it, the phone's and not the book's. The tab is drawn from the brand's greys, with no lock and no other sign of trust. It shows the host of the website the person gave, else "เว็บไซต์ของแบรนด์". The symbol there is 16 units, in the colour that the logo has on the background, near-white on dark.

**25, pattern.** Rules, no choice:

- **Large:** the symbol 1.35 times as large as would fill the field, its middle on the field's middle, in `onDarkLarge`. The dark ground comes back under the words: whole to .073 and from .895, gone between .188 and .788. When under 10 or over 90 per cent of the free part of the field is ink (a thin ring, a solid disc), nobody would see a shape: then the symbol stands whole in the place of a whole logo.
- **No symbol:** the rows end at .631 and not at .664, and the words move up with them, so the line of row 3, two lines in English, stays clear of the label at the foot. For a name alone the server knows it from the start.
- **Small:** each symbol takes the area of 86 by 86 units, at most 200 wide and 104 high, 72 apart across and 32 down, the marks of a Thai name counted. Every second row moves half a step, every second one stands at .4. Never turned, never stretched, one colour.

## 6. States, the phone and the paper

- **Nothing yet, skipped, out of date, draft:** as section 5 of the book's design. An empty page asks nothing of its own: "หน้านี้ รอหน้า 12 ก่อน". With no colour yet the button under 24 opens Colour, as on 18.
- **The picture cannot be loaded:** the form for `none`, with today's line `business.logoMark.imageFailed` where the picture would stand.
- Nothing on a page can be pressed and nothing moves, so there is no other state.
- **A draft gives no order.** On 17 "ใช้แบบนี้ก่อน" becomes "ยังไม่ได้เลือก", on 19 the line says "โค้ดวัดจากภาพร่างที่ใช้ไปก่อน". All other lines describe what is drawn, so they stand in every state.
- **The foot:** `room` and `last` are 650 and 480 on 17, 640 and 560 on 19, 640 and 440 on 21, 510 and 480 on 24, 560 and 480 on 25. 24 and 25 name the first step only.

**The phone form,** in px; a drawing is 328 wide and stands in the middle of a wider column:

<!-- prettier-ignore -->
| Page | One under the other |
| --- | --- |
| 17 | the whole logo (220 high) on white, the title, the three cells (116) with their captions |
| 19 | the drawing (316) with its guides and numbers at 13, the title, the table in rows of 46 and more. The light stands behind the drawing |
| 20 | title, the hatched band (276) from edge to edge, the three notes |
| 21 | title, the four steps in four narrow columns, the table; then on the colour the symbol, the heading and three rows |
| 24 | the squares at .62 of their size on the value for dark; the rest on the background |
| 25 | the large shape (320), the rows, the words. No dark comes back over the shape, for no word stands on it |

**Paper:** each page is one sheet, in outlines only: the PDF of the mock holds no picture, so every logo prints sharp (row 6).

## 7. Words

Prefix `business.book.`. `~` is a place set by hand where a Thai line may break (\u200B), `_` a space that does not break (\u00A0). The mock's `WORDS` is the source for both string files. Already there and used again: `title`, `edition`, `chapter.logo`, `mark.*`, `by.*`, `waits`, `stale`, `goOnAt`, `afterPage`, `picture`, `piece`, `whole`, `open`, `ground.signature`, `ground.dark`, `primary.notPicked`, `sizes.times` (its space becomes `_`).

<!-- prettier-ignore -->
| Page | Thai / English |
| --- | --- |
| Page names | `page.versions` รูปแบบโลโก้ / Versions; `page.proportions` สัดส่วนของโลโก้ / Proportions; `page.clearSpace` ที่ว่างรอบโลโก้ / Clear space; `page.logoSizes` ขนาดของโลโก้ / Logo sizes; `page.appIcon` ไอคอนแอป~และไอคอนแท็บ / App icon and tab icon; `page.pattern` ลายจากโลโก้ / Pattern from the logo |
| On more than one page | `proposal` ข้อเสนอ คำนวณด้วยกฎ / A proposal, worked out by rules; `untested` กฎของเล่มนี้ ยังไม่ได้ทดสอบ / A rule of this book, not tested; `noLetters` ภาพนี้ไม่มีตัวอักษรให้วัด / This picture has no letters to measure by |
| The cut found nothing | `cutNone.versions` ภาพนี้ตัดออกจากพื้นขาวไม่ได้~ จึงมีแบบเดียว~ คือภาพตามที่วาด / This picture cannot be cut from its white ground, so there is one version: the picture as drawn.; `cutNone.numbers` วัดภาพนี้ไม่ได้~ จึงไม่มีตัวเลข / This picture could not be measured, so there are no numbers.; `cutNone.icon` ภาพนี้ตัดออกจากพื้นขาวไม่ได้~ จึงยังไม่มีไอคอน / This picture cannot be cut from its white ground, so there is no icon yet.; `cutNone.pattern` ภาพนี้ตัดออกจากพื้นขาวไม่ได้~ จึงยังไม่มีลาย / This picture cannot be cut from its white ground, so there is no pattern yet. |
| 17 | `versions.title` สี่แบบจากภาพเดียว / Four versions from one picture; `versions.made` โค้ดตัดและจัดวาง~จากภาพโลโก้ภาพเดียว / Cut and arranged by code from the one logo picture; `versions.titleWhole` แบบเดียว ใช้ทั้งชิ้น / One version, always whole; `versions.full` แบบเต็ม / Whole logo; `versions.fullUse` ใช้แบบนี้ก่อน / Use this one first; `versions.beside` แนวนอน / Side by side; `versions.besideUse` พื้นที่แนวนอน เช่น หัวเว็บไซต์ / Low, wide places, such as the top of a website; `versions.stacked` แนวตั้ง / Stacked; `versions.stackedUse` พื้นที่แคบหรือเกือบจัตุรัส เช่น ฉลาก / Narrow or nearly square places, such as a label; `versions.symbol` สัญลักษณ์ / Symbol alone; `versions.symbolUse` รูปโปรไฟล์ และพื้นที่เล็กมาก / Profile pictures and very small places; `versions.name` ชื่อ / Name alone; `versions.nameUse` เมื่อมีสัญลักษณ์อยู่แล้ว / Where the symbol already shows; `versions.onWhite` บนพื้นขาว / On white; `versions.onWhiteUse` ตรายาง ใบเสร็จ และเอกสารขาวดำ / Stamps, receipts and black and white papers; `versions.onTone` บนสีหลักสำหรับพื้นเข้ม / On the main colour made for dark |
| 19 | `proportions.how` โค้ดวัดจากภาพที่คุณเลือก / Measured by code from the picture you picked; `proportions.howDraft` โค้ดวัดจากภาพร่างที่ใช้ไปก่อน / Measured by code from the draft used for now; `proportions.ratio` กว้างต่อสูง / Width to height; `proportions.symbol` สัญลักษณ์สูง / Height of the symbol; `proportions.gap` ช่องว่างถึงชื่อ / Space to the name; `proportions.letters` ตัวอักษรของชื่อสูง / Height of the letters; `proportions.nameWider` ชื่อกว้างกว่าสัญลักษณ์ / Name wider than the symbol; `proportions.symbolWider` สัญลักษณ์กว้างกว่าชื่อ / Symbol wider than the name; `proportions.sameWidth` ชื่อกับสัญลักษณ์ / Name and symbol; `proportions.centre` แนวกลาง / Centres; `proportions.ofHeight` {n}% ของโลโก้ / {n}% of the logo; `proportions.ofWidth` {n}% ของความกว้าง / {n}% of the width; `proportions.touching` ชิดกัน / Touching; `proportions.same` กว้างเท่ากัน / Equally wide; `proportions.centred` ตรงกัน / Lined up; `proportions.apart` ห่างกัน {n}% ของความกว้าง / {n}% of the width apart; `proportions.besideEach` วางข้างกัน / Side by side |
| 20 | `clearSpace.what` X คือความสูงของตัวอักษรในชื่อ / X is the height of a letter in the name; `clearSpace.whatNote` วัดจากตัวโลโก้ ไม่ใช่จากขอบของไฟล์ภาพ / Measured from the logo itself, not from the edge of the picture file; `clearSpace.keep` รอบโลโก้มีที่ว่างหนึ่ง_X ทุกด้าน / One_X stays clear on every side; `clearSpace.keepNote` ตัวหนังสือ รูป และขอบกระดาษ อยู่นอกเส้นประ / Words, pictures and the edge of the paper stay outside the dashed line; `clearSpace.noNumber` กฎของเล่มนี้วัดที่ว่าง~จากความสูงของตัวอักษร~ หน้านี้จึงไม่มีตัวเลข / This book measures clear space by the height of a letter, so this page gives no number; `clearSpace.example` โลโก้กว้าง_{w}_มม.~ ว่างด้านละ_{x}_มม. / A {w}_mm wide logo: {x}_mm on each side |
| 21 | `logoSizes.scale` ไม่ใช่ขนาดจริง / Not at real size; `logoSizes.large` ใหญ่ได้แค่ไหน / How large; `logoSizes.logo` โลโก้ทั้งชิ้น / The whole logo; `logoSizes.logoWide` โลโก้ทั้งชิ้น ความกว้าง / The whole logo, width; `logoSizes.symbolLong` สัญลักษณ์อย่างเดียว ด้านที่ยาวกว่า / The symbol alone, longer side; `logoSizes.screen` บนหน้าจอ / On a screen; `logoSizes.paper` บนกระดาษ / On paper; `logoSizes.smallest` เล็กที่สุด / Smallest; `logoSizes.app` ไอคอนแอป / App icon; `logoSizes.interface` ในแอป / In an app; `logoSizes.tab` ไอคอนแท็บ / Browser tab; `logoSizes.px` {n}_px / {n}_px; `logoSizes.mm` {n}_มม. / {n}_mm; `logoSizes.rule` ตัวอักษรในโลโก้ต้องสูงอย่างน้อย~ {px}_px บนหน้าจอ~ หรือ {mm}_มม. บนกระดาษ / The letters in the logo must be at least {px}_px high on a screen, or {mm}_mm on paper; `logoSizes.noNumber` กฎของเล่มนี้วัดขนาดเล็กที่สุด~จากความสูงของตัวอักษร~ หน้านี้จึงไม่มีตัวเลข / This book measures the smallest size by the height of a letter, so this page gives no number; `logoSizes.file` ไฟล์ภาพที่ดาวน์โหลด / The picture you download; `logoSizes.upTo` กว้างได้ถึง {n} / Up to {n} wide; `logoSizes.sign` ป้ายใหญ่ / A large sign; `logoSizes.vector` ต้องมีไฟล์เวกเตอร์ก่อน / Needs a vector file first; `logoSizes.soft` ใหญ่กว่านี้ ขอบภาพจะไม่คม~ บนกระดาษคิดที่_300_จุดต่อนิ้ว / Any larger and its edges turn soft. Paper_is counted at 300_dots to the inch. |
| 24 | `appIcon.app` ไอคอนแอป / App icon; `appIcon.three` ภาพเดียวกัน สามขนาด / One picture, three sizes; `appIcon.tab` ไอคอนแท็บ / Tab icon; `appIcon.tabNote` ในแท็บของเบราว์เซอร์ มีขนาดแค่ 16_px / In a browser tab it is only 16_px; `appIcon.site` เว็บไซต์ของแบรนด์ / The brand's website; `appIcon.ground` พื้น / Ground; `appIcon.symbol` สัญลักษณ์ / Symbol; `appIcon.logo` โลโก้ / Logo; `appIcon.symbolSize` ขนาดสัญลักษณ์ / Symbol size; `appIcon.logoSize` ขนาดโลโก้ / Logo size; `appIcon.share` {n}% ของช่อง / {n}% of the square |
| 25 | `pattern.use` ใช้กับถุง กระดาษห่อ และพื้นหลังโพสต์ / For bags, wrapping paper and the background of posts; `pattern.large` ลายใหญ่ / Large; `pattern.small` ลายเล็ก / Small |

## 8. On the board

Tried at the size of a chapter's card (304 px, and 152 px at zoom .5) beside the opener, in four brands:

- **17 and 25 still say what they are.** On 17 the logo is known at a glance, four times, also when it is a name alone. 25 is the strongest picture of the chapter and needs no word. 19 holds at 304 px and turns to small print at 152. 20, 21 and 24 are pages to read, not to look at from afar.
- **The card keeps the opener.** Its "02" is read at any zoom, and the three chapters look like one family. If the board should show the logo instead, take 17: it is right for every kind of logo.
- The title of the card counts twelve pages, eleven for a name alone; it is read from the list.

## 9. Builder tasks

`E` is `packages/intent-engine/src/business/`, `X` is `packages/design-system/src/examples/`. Both start when the pages of ORV-361 are on `develop`.

<!-- prettier-ignore -->
| Task | Files | Rows |
| --- | --- | --- |
| **T1. The record** | `E/book-pages.ts`: six ids, six arms of `BookSheetValue`, six records in their places, `cornersOf`, `BOOK_PAGE_FOOT`; the list without `appIcon` for a `wordmark`, from which all numbers come (the contents, `print`, `sources`, and page 51, which counts in `BOOK_PAGES` today); `BookLogo.name`, the name of the picture's own frame. `E/book-paint.ts`: the three values. `E/book-pages.test.ts`, `E/book-paint.test.ts` | what 2 to 5 and 8 need from the server |
| **T2. The pages** | New `X/brand-book-logo-plan.ts` with its test: the mock's `measures`, `planOf`, `zoneIn`, `ladder`, `crop` and `repeat` as pure functions of a `LogoKit` and a room. New `X/brand-book-logo-parts.tsx`: the six pages and the one form for `none`. `X/brand-book-logo.tsx` and `X/brand-book-page.tsx`: the two switches, and `Ours` (section 3). `X/brand-book-art.tsx`: the other arrangement. `X/brand-book-logo-kit.ts`: hands `cutLogo` the kind of logo and the name (spec v4), and tells how far a larger picture was scaled down, for page 21. `packages/design-system/src/recipes/book.css`: the mock's blocks 4 and 5. `th.ts` and `en.ts` in `packages/design-system/src/i18n/messages/`. `X/brand-book-marks.data.ts` and `X/brand-book-fixtures.ts`: the mock's `KITS` whole, for today's `kitOf` fills the measures with stand-ins. `X/brand-book.stories.tsx`; `X/brand-book-audit.ts` with the new fields (`.ver`, `.words`, `.giant-field`, `.from-logo`) | 1 to 9 on the page |

The arms hold what the server knows: the grounds and lines of 17, the edge between the fields of 21, 24 and 25, the box round the squares of 20, the two hex values, the name and the host of 24, and if the draft is picked. Nothing measured on the logo goes into the record: the browser cuts, and the plan works in the browser. `crop` needs `Path2D`, so it runs only once there is a kit. The id of a repeated shape is made for each page (`useId`), for the viewer keeps a copy of the book for print.

**What the tests must hold:**

1. Each number of 19, 20 and 21 is the kit's: another kit gives another page (rows 4, 5, 7). A test for each form of section 4, and one kit whose space is under 0.
2. `planOf`: a guide at each level of the kit, for a symbol over, under, before and after the name; both forms have the same guides; no two numbers nearer than 21 units; none nearer than 38 units to the edge of the page.
3. The zone is the logo's box and one X on every side, and the square is as high as the letters.
4. The steps: their widths stand to each other as their px; the last whole step is `smallest.logo`; the line holds them for a name of 57 letters.
5. `crop`: a thin ring and a solid disc stand whole; the symbols of the tea shop, the food stall and Night Desk run off.
6. A `wordmark`: no page 24 in the pages, the contents, the opener and the print list; the numbers after it, and those on page 51, are the ones printed.
7. The three values on a grid of colours: 3.1, 4.5 and 3.
8. In a play for each page, both languages, both forms: no text under 4.5 on the lightest and the darkest pixel under it, under 14 units (13 px on a phone), past an edge, swallowed by its field or over another. The four brands; and on the tea shop each logo of the mock's bar, "still being cut" included.
9. Row 8: the label once on each page. Row 3: its line once on 17, 19, 24 and 25 with a kit that is `whole`, once at the foot with `none`.
10. `page.pdf()`: six more sheets, five for a name alone, and no picture in them.

## 10. Pictures and what was checked

In `docs/specs/ORV-375/mock/`: `contact-sheet.jpg`, the six pages for the tea shop and Night Desk in Thai and English; `hard-brands.jpg`, the food stall and the clinic; `logos.jpg`, a name in two lines, very wide, very tall, a badge, one stroke, nothing found; `states.jpg`; `phone.jpg`; `card.jpg`, at the size of the board's card with the opener; `print.jpg`, sheets of the PDF.

The logos are the made-up ones of the book's mock, each drawn as one picture of 1024 px and cut by `cutLogo`, and five more drawn in code the same way for the hard cases. None of them is a real draft, also not the one written in one stroke. No AI was called.

**By script, on the pixels of the mock:** 412 books, 2,416 pages. The four brands in both languages, in four states with their own logo, and settled and as a draft with the seven other logos of the bar; at the width of the sheet and in columns of 328 and 480 px (there the other logos settled only); five more colours (red, yellow, violet, black, blue) on a logo over its name, on one beside it and on a name alone; and no colour yet. **0 findings:** no text under 4.5 to 1 on any pixel under it (lowest 4.62), none under 14 units on a sheet or 13 px on a phone, none past an edge or in the margin, swallowed by its field or over another; no middle dot, no long dash, no letter spacing on Thai. Two more scripts found no Thai phrase of ours that breaks inside, in 176 books, and no text that ends in one lone word, in 96, but the food stall's 57 letters in the book's own foot at 480 px. Earlier runs caught, and the rules above now hold: numbers of 19 on the light (3.90), and a caption of 21 wider than its step.

**In print,** from Chromium with background graphics off: 6 sheets of 960 by 600 pt from a window of 1328 px and of 390 px, 5 for the clinic, no picture in any of them; on A4 six whole pages.

**With the 16 real drafts,** outside the repository and by eye: every page was drawn with the kit of each, and the pages hold. The large crop of 25 gave a clear shape for all eight symbols. `cutLogo` as of commit 511c17a parts all of them as the eye does.

**Two more,** in the scratch folder: a symbol under its name and one after it (their guides change sides), and on 25 a thin ring, a solid disc and a wide wave.

**Not tried:** Safari and Firefox, a real printer, a screen reader, the pages on the real components.

## 11. Visual QA

- [ ] 19 and 25 beside the owner's `target-pages-changed.jpg`, 17 beside `target-pages-same.jpg`: same grounds, same places, same weight.
- [ ] 17: four cells, one logo; no white box on the colour, the dark or the tone; the last caption clear of the name and of the label.
- [ ] 19: every row finds its number on the drawing; no number under a line; the light is gone where a number stands.
- [ ] 20: the X in the corners is as high as the letters in the grey band; the hatch ends at the dashed line.
- [ ] 21: the drawings stand on one line, each over its own size; no word runs into the big shape.
- [ ] 24: the squares have one foot; no lock in the tab; page 24 is not there for the clinic, and 25 is number 20.
- [ ] 25: the words at the head and the foot read; the rows are cut by the edges and never by the words.
- [ ] Each of them with the logo not found: the same calm form, no empty place.
- [ ] No clipped Thai mark; a number never parted from its unit; one start edge.

## 12. For the main session

**Settled on 2026-12-25 (G2 under the owner's delegation, ORV-360 comment 11541).** D1: the limit becomes 2.5 (`tech.md`). D2: a logo asked for as the name alone gets page 16's line; row 3's line stays for a badge and for a split that is not clear. D3 stays: it speaks of the file the person downloads. D4, D5 and D6 as drawn. D7 stays as it is: none of the 16 real drafts ended there. D8 goes to ORV-361's next change of page 51.

- **D1. A Thai name of two lines still loses a line in the cut.** A Thai letter is .585 em high and its marks need room, so two lines set 1.2 to 1.7 em apart leave 1.05 to 1.9 letter heights between their letters. Rule 2 of "What the board knows" joins lines nearer than one. Tried with the function of commit 511c17a, on three made-up names at four distances: 9 of 12 give a line of the name to the symbol, and so does the food stall's name of three lines. **With the limit at 2.5 all 13 are right, and the kits of the 16 real drafts and of the mock's other logos do not change by a digit.** It was not run against that function's own tests. The stall's kit in the mock was cut with that limit, all other kits with the function as it is.
- **D2. The line of row 3 for a logo that is the name alone** says that something could not be told apart, where there was never a symbol. Page 16 says it better: "โลโก้คือชื่อที่วาดขึ้น ไม่มีสัญลักษณ์แยก". This design keeps the spec's words; your call.
- **D3. "How large" on 21** is not in row 5 of the spec. It comes from the page map, with your list's word that it speaks of the downloaded picture. Without it the end of the page would show the symbol alone.
- **D4. Two places leave the owner's pictures, both for words that must read.** The light of 19 stands behind the logo and not in the head: "Brand Book" stands there, and white on that light reads 2.7. The large shape of 25 fades under the head and the foot, where the picture lets it run on: near-white on the tea shop's green reads 4.07, on Night Desk's light blue 2.2.
- **D5. The hatch of 20 is new.** The prototype fills its white card with one wide logo; most logos here are nearly square and would stand lost in it. The hatch says in one look what the space is for.
- **D6. Page 24 proposes the dark square alone.** The owner's pictures show the icon once on dark and once on the main colour. When the board can hold a choice, the panel can show both.
- **D7. With `none`, six pages in a row show the same picture.** The server does not know the cut, so it cannot leave them out. If that looks poor in a real book, the reading would have to be stored with the draft.
- **D8. Page 51 can point here.** Its third check ("พิมพ์จริงที่ขนาดเล็กที่สุดที่จะใช้") could name the page of sizes, and "วัดแล้ว" the page of proportions. Not drawn: that page is ORV-361's.
