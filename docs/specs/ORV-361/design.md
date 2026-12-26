---
issue: ORV-361
spec: docs/specs/ORV-361/spec.md v4
version: 3
date: 2026-12-25
author: designer
---

# ORV-361 design: the Brand Book in the look of the prototype, 25 pages

## 1. The decision in short

**Every page is painted whole in the brand's own colours, and the brand is the loudest thing on it.** Dark, colour and light pages follow each other as in the prototype. Where the prototype has glass, the brand's own symbol stands very large and runs off the page. The book's own voice is small and stays in the four corners.

The intent behind it: the person has no design background and will hand this book to a printer, a page admin or a relative. The owner chose this look from two pictures, `mock/target-pages-same.jpg` and `mock/target-pages-changed.jpg`. A page that looks like them is right.

Five rules carry the rest:

1. **One page, drawn once.** The card, the viewer, the long page and the paper show the same page at another size. Only a phone gets another arrangement.
2. **No colour is refused and none is bent.** The ink is chosen by measuring. A hard colour changes the order of the grounds or the strength of a glow, never a value the board holds.
3. **Nothing reads as decided before the person decided it.** A stand-in never stands under a line that says how to use it.
4. **An answer has one home.** It is told large on one page. Where the name or the core idea comes back (15, 30, 33, 34), it is a sample of a colour, a typeface or a sum.
5. **Buttons stand under a page, never on it.** What is on the page is what prints.

**The mock is `mock/book.html`,** the look as the owner accepted it. Open it from its folder: 25 pages, and a bar to choose the brand, the language, the state, and a logo that could not be cut. Page ids are those of `BOOK_PAGES`, colour names those of `BookTheme`, sizes are units of the 1280 by 800 page. The pages were built from it on 2026-12-25 and it is not changed any more: where it and this file differ, this file is right.

**New in version 3** is what the first visual sign-off of the built pages and an early read of the same code asked for. Where a line of Thai ends is a new rule (section 6), what a page shows while the logo is being read is settled (5), and single measures change (2, 4, 7, 9, 10). The look is as it was accepted. Section 12 says for each point which half builds it.

Pages are named here by their number in the prototype (27) and by id (`colours`). The number that is printed is the place in the list. It stands in brackets in section 7, and the findings of a review use it: 27 `colours` is printed 17.

## 2. The frame

```
.040                                                                       .960
  [symbol] Brand Book                                              01 Brand        .064

  the body: from .128 to .880

  who made it, and what it waits for              AI draft picture, model id       .919
  the brand's name, "draft"                                                4       .951
```

<!-- prettier-ignore -->
| Part | Where | What |
| --- | --- | --- |
| Head, start | .040, middle at .064 | The symbol, 26 units high, then "Brand Book", 16 units at 500. No symbol: the brand's name in type at 600, up to 150 units wide, takes its place |
| Head, end | ends at .960 | "01 Brand", or "Contents". Page 51 says "Last page". The cover has no head |
| Foot, start, row 1 | .919 | Who made it, in grey. With a state: in bold, then the one line of section 5 |
| Foot, start, row 2 | .951 | The brand's name. While the page has a mark: "ฉบับร่าง" / "draft" after it. A long name is cut there with an ellipsis, that word never is |
| Foot, end | ends at .960 | The page number. Over it, on each page whose body shows the logo or a piece of it, two rows of 14 units: "ภาพร่างจาก AI {id}" and "ทำจากภาพร่างของ AI ยังไม่ใช่ไฟล์เวกเตอร์". On 16 the first row stands under the picture itself |

- Each corner takes the ink of the field that is really under it, also where a page holds fewer fields than places (22 with a Latin name, 29 with two pairs). On a page of several fields the rows stay inside the first and the last field, and the label of the logo wraps there. On 23 that label may run over all the columns at the end that share one ground, for one column of five is too narrow for it.
- **Row 1 fits the room it has** (`BOOK_PAGE_FOOT`) in one line. On 23 the room is its column less 67, and the row has two lines there on one start edge. It breaks after its comma, its colon or who made it and nowhere else: "Drafted by AI, / chosen by you", "Waits for your decision: / Positioning". What does not fit goes in this order: who made it, then the sentence that the rest is on the board. What the page waits for never goes; it then stands alone in bold, 332 units at most: **รอคุณตัดสินใจ: จุดยืน** / **Waits for your decision: Positioning**. "Check again" loses the sentence after it and not itself. On a phone the row has the whole width, wraps, and nothing goes. The page measures its own words with `bookWidthOf`, in the language it shows. No line of ours ends in an ellipsis.
- An id is one unbroken piece, here and on page 51: a line breaks before "google/gemini-nano-banana-2.1" and never at a hyphen in it.
- The symbol in the head does not count as "shows the logo", or every page would carry the label.
- The cover has only the foot: with a state, row 1 as above; row 2 holds "draft" and the label of the logo.
- Side margin .040. Inside a field, text starts .022 to .034 after the field's edge. Lines are 1 unit. Fields are square, with no gap, no radius and no shadow.

<!-- prettier-ignore -->
| Step | Units | On A4 | Used for |
| --- | --- | --- | --- |
| Label of the logo | 14 | 9 pt | only that. Nothing is smaller |
| Small | 16 | 10.5 pt | head, foot, captions, hex values in narrow fields (17) |
| Note | 18 | 12 pt | notes, names over a text, reading text |
| Lead | 21, 27 | 14, 18 pt | a name in a field, a hex value to copy |
| Title | 40 | 26 pt | the one size of a page title. A rule or a chapter on the contents page: 33 |
| Chapter | 52, numeral 192 | 34, 126 pt | openers |
| The brand | 24 to 264 | | its words, name and letters, by the steps of section 7 |

Headings are Inter and Anuphan at 600, the rest Inter and Sarabun at 400 and 600. "Brand Book" on the cover is 56 at 500.

## 3. The colours, `book-look-2`

The prototype's violet is the brand's main colour, its lilac the main colour's value for dark grounds, its paper the background, its ink the dark ground, and its deepest black one step darker.

**The value for dark grounds** follows the main session's decision: a colour that reaches 7 to 1 on `#1C1915` keeps its hex, every other one takes the first lighter value of its hue that reaches 7 there and stands 1.5 from the colour itself.

**The ink on a ground** is white, else near-black `#16151D`, else black, the first that reaches 4.5 to 1. On dark it is the brand's near-white. There is no grey on the colour or on its value for dark: size and weight tell a label from its text. On the background the colour is used for words only at 4.5, for a logo at 3, else both are near-black.

<!-- prettier-ignore -->
| Measured | Tea `#5A7D61` | Stall `#FF6A00` | Clinic `#BFDDF0` | Navy `#1B2A4A` | Test red `#E53935` |
| --- | --- | --- | --- | --- | --- |
| Ink on the colour | white 4.62 | near-black 6.30 | near-black 12.78 | white 14.22 | black 4.96 |
| Its value for dark | `#8CAC92` | `#FFA96B` | the same | `#8EA5D6` | `#EF8986` |
| Near-black on that value | 7.27 | 9.61 | 12.78 | 7.33 | 7.41 |
| That value on the dark ground | 7.03 | 9.61 | 12.51 | 7.18 | 7.41 |
| The colour on the background | 4.17, logo only | 2.87, neither | 1.29, neither | 13.02 | 4.22, logo only |
| Share of the glow, pages 3, 4, 26 | .60 | .60 | .40 | 1 | .60 |
| Share of the glow, pages 7, 14 | .75 | .61 | .40 | 1 | .75 |
| Near-white on the lightest part of these two, symbol over it | 5.83 and 4.66 | 4.66 and 4.54 | 4.55 | 9.01 | 6.05 and 4.80 |
| Share of the faint glow, pages 6, 15, 23, 30, 34 | .28 | .28 | .20 | .80 | .28 |
| Grey on its lightest part | 5.21 | 4.94 | 4.55 | 6.41 | 5.67 |

**The glows, `book-glow-1`:**

- The glow is the main colour over the ground, at the prototype's share. A colour under 2 to 1 on the deepest ground glows at 1 (.80 for the faint one): navy light in a black room.
- The share is lowered by hundredths until the page's own light ink reads 4.5 on the lightest point **with the symbol over it**. For the faint glow the grey must read.
- Grey stands on pages 3, 4, 7, 14 and 26 only before x .45, where the glow has run down to .15 (.40 for a navy). All other type there is near-white.
- **The cover** is the main colour itself, as in the owner's picture. With white ink it runs from a light part (85 per cent of the value for dark) behind the symbol to a darker one (38 per cent of the dark ground) behind the name; every word stands before x .42, on the colour or darker. White ink and no symbol: no light part, for the name is as wide as the page. With dark ink the light part is 30 per cent white and there is no darker one, so type may cross it.
- Page 28 has the board's ground: the deepest black with a dot every 24 units.

**Fields that touch:** under **1.5 to 1** a line of the brand's middle grey parts them, on every page. In a row of three or four fields the grounds change places when two that touch are under 2 to 1 (`bookFieldsOf`); the words stay where they are. So page 5 of the clinic runs background, dark, blue, and page 18 of the navy brand runs navy, background, dark.

**No colour yet:** the colour becomes the dark ground, its value for dark the near-white, and no page glows. The book is black and white until there is a colour.

## 4. The big shape, and the logo

- **The big shape** is the brand's symbol in one quiet colour: near-white at .12 on dark; on the cover white at .17 with white ink, at .24 with dark ink. It is never the picture and never two colours. The openers show three crops: nearly whole, a close one, one that rises from the foot.
- **A logo that is the name alone** gets no made-up symbol and is never cut. The whole name stands in the same quiet colour, .39 to .60 of the page wide, in a place free of large words: beside the list on an opener, under the idea on page 4, at the foot start of page 7. The same holds for a badge and for a symbol the cut could not tell apart.
- **On the cover** the picked name itself is the big thing, 1178 wide, in the ink. While nobody picked it, the name stands there in type and the draft is small at the top.
- **Every logo on a ground is one colour:** the ink on the colour, near-white on dark, the main colour or near-black on the background. The value for dark is for numerals and fields, never for a logo.
- **Page 16 alone shows the picture itself.** It lies on the brand's background with `mix-blend-mode: multiply`, so its white lets the ground through and no box shows. The outer 2 per cent of it is left out (`clip-path: inset(2%)`), for the rim of a real draft is a shade darker than its white.
- **The cut found nothing** (`none`, row 9 of ORV-375): the picture stands on a white square of its own on 15, 18 and 23, with ORV-375's line "แยกสัญลักษณ์ออกจากชื่อไม่ได้ จึงใช้โลโก้ทั้งชิ้น" at the foot end. Page 18 says "ภาพตามที่วาด บนพื้นขาว" in place of the hex. Page 22 shows its rules in words alone, at 27. No page has a big shape, the cover sets the name in type and leaves the logo out, and the head shows the name.
- **Too small to read:** where the letters of the whole logo would stand under 10 units high, the symbol stands alone. On the cover this happens to the long name.

## 5. The states of a page

A page rests on the nodes whose value it shows. What it is dressed in (its colour, its typefaces, the symbol in the head and behind the words) does not count: their own pages carry that mark, or every page would. The first line that fits wins:

<!-- prettier-ignore -->
| State | When | Row 1 of the foot | Button under the page |
| --- | --- | --- | --- |
| Not yet | the main value is not there | **ยังไม่มี** ตอบได้ที่: {node} / **Not yet** Answer it at: {node}. For the logo, and for a page drawn from another: ทำต่อได้ที่ / Go on at | "ไปที่{node}" / "Open {node}" |
| Skipped | the person skipped it | **ข้ามไว้ก่อน** ทำต่อได้ที่: {node} / **Skipped for now** Go on at: {node} | the same |
| Check again | one of its nodes is out of date | **ดูอีกครั้ง** สิ่งที่หน้านี้อิงอยู่เปลี่ยนไปแล้ว / **Check again** What it rests on has changed | the node that is out of date |
| Draft | one of its nodes is a draft, rests on a skipped step, or has a gate not agreed to | who made it in bold, then what waits: **AI ร่าง** รอคุณตัดสินใจ: {nodes} / **Drafted by AI** Waits for your decision: {nodes} | the first of them |
| Settled | the rest | who made it, in grey | none |

- Gates are named first. On a page of several fields the row names the first step only: there is no room for two, and the button opens that one. The columns of 23 are such fields.
- **Not yet:** the page stands on the background with its name small and its question large, near-black, 128 down to 60 units. No swatch, no picture, no download, no example. A page drawn from another says "หน้านี้รอหน้า {n} ก่อน" / "This page waits for page {n}".
- **They never ask:** contents, the three openers, page 51. They rest on nothing, and page 51 never has a mark: it is the list of what is a draft and what is not.
- **Pages 6 and 8** are the person's own answers. Page 6 waits only for a drafted colour, because its ring holds it: "คุณเขียนเอง รอคุณตัดสินใจ: สี". On page 8 a part with no answer keeps its place, loses its colour, asks its own question and says "ยังไม่มีข้อมูล ตอบได้ที่: กลุ่มลูกค้า" (row 5 of the spec). On 4 and 7 such a part is left out.
- **A stand-in never gives an order.** Page 5: a name from the form says so and where to confirm it, in place of "write it this way"; the middle field asks while nobody answered. Page 16: a carried draft says "ยังไม่ได้เลือก" and where to pick. Page 28: reasons 2 and 3 say "AI ร่างบุคลิก กฎคำนวณสี" until the personality is agreed to.
- **While the logo is being read,** its place stays empty on its ground, no text waits for it, and no label says what the cut has not said yet: "แยกสัญลักษณ์ออกจากชื่อไม่ได้" comes only when a reading ended so. A white square comes with its picture, never before it. The 4 seconds count from the moment the picture has arrived, and a form once taken stays until the book is opened again.
- **The cover does not jump.** Its form comes from the kind of logo, which the record knows, and not from the cut. With a symbol to come, the light is on and the name has its size and place beside the symbol from the first paint. A picked logo that is the name alone leaves its big place empty, and no typed name stands in for it. The box of the small logo is there and empty, on a phone too, where it holds the name in its place. Only a reading that ended with no symbol sets the name alone, once.
- **When the picture cannot be read,** the pages take the form of a cut that found nothing, and `business.logoMark.imageFailed` says so once on a page, 18 units at 600, centred both ways in the place of the logo: on 15 and 16 where it would stand, on 18 in the middle field alone, on 23 for each draft that failed, at the start edge of its place. It is drawn like every sentence of ours, with its hand-set places to break. What speaks of a picture that is not there goes: its label with the model, the hex, "ภาพตามที่วาด บนพื้นขาว". No download button.
- **Words for the owner are on screen only:** how many pages still wait (2), where to add competitors' colours (6), that the rest of a text is on the board, and that a picture could not be read.
- **Print** leaves out the pages that ask, their lines in the contents and the openers, and the opener of a chapter in which every page asks. In the contents such a chapter keeps its ground and loses its page number, its name and its numeral. Numbers do not move.

## 6. Long, short, Thai and Latin

All sizes are worked out once on the server, with the record, from the letter widths of the repo's own font files. Nothing is measured in the browser, so nothing jumps.

**`phrase-first-2`, where a line of large Thai ends.** People write Thai without spaces, and a dictionary ends a word where a reader does not: "ร้านสะดวก / ซื้อ", "หน้า / จอ", "ขนม / ไทย". So the record chooses the lines, as it already chooses the size, and no browser's dictionary has a say. `mock/phrase-first-2.mjs` is this rule as code, the one the pictures were drawn with. Its lists are the closed lists. The builder ports it, and its rows become a test.

1. **A phrase** stands between two typed spaces. A line ends between phrases first, and inside one only when the phrase is longer than the line.
2. **A stretch** is a part of a phrase that opens at a linking word. Linking words side by side open one stretch: "และของในกล่อง".
3. **A piece** is a word of the dictionary with the words it holds, by the table. A line never ends inside a piece, and between two pieces only when their stretch is longer than the line.
4. **Nothing short stands alone.** A stretch of under four letters does not open: it joins the one before it, and a first one joins the one after it. A piece of under three letters joins the piece before it: "ชื่นใจ", "คั้นสด". A mark above or below is no letter.
5. **One word, whatever the dictionary says:** the brand's name by `name-keep-1`; a number with its unit, in digits or in words, and the small word before it ("ใน 5 นาที", "สามสิบนาที"); ๆ with the word and the space before it. The dictionary reads the text without ๆ, else it ends a word inside "ของอุ่นๆ".
6. **The lines** are the fewest that hold the text. Of those, the ones that end least inside a stretch, where an end before a word that leans counts half; then the ones whose longest line is shortest; then the most even. A phrase longer than the line has its lines to itself.

<!-- prettier-ignore -->
| Words | What they do |
| --- | --- |
| **Linking, 29:** และ หรือ แต่ ที่ ซึ่ง เพื่อ เพราะ จาก ใน ของ ก่อน เมื่อ ว่า ก็ กับ ให้ สำหรับ ไม่ โดย ด้วย ตั้งแต่ ตาม บน พร้อม คือ จน แค่ อยาก ต้อง | Open a stretch and hold the word after them. Two kinds open none before a word of under four letters: ไม่ and แค่ close what stands before them ("นอนไม่หลับ", "รีบแค่ไหน"), and ที่ จาก ใน ของ กับ ให้ ด้วย ตาม บน lean on it ("ออกจากบ้าน" stays together as long as it fits the line) |
| **ที่ with a word of under four letters** that names no place (บ้าน ร้าน ห้อง สวน ไร่ ครัว) | Goes on through ว่า ก่อน ไม่ แค่ and the words that lean, and opens a stretch with them: "ที่รู้ว่าใครปลูก", "ที่สีไม่เข้ากับของเดิม". ที่มา is read as these two words |
| **Small, 38:** เป็น กว่า ทุก การ ความ นัก ใบ ยัง จะ ควร มี ไม่มี ไม่ใช่ ใช้ ทำให้ ถึง จนถึง ภายใน เหมือน สิ่ง แบบ ตอน ช่วง ราย เฉพาะ หลาย บาง แต่ละ อีก ทั้ง ออก เพิ่ง กำลัง เคย ทัน สัก ถ้า รู้สึก | Hold the word after them |
| **First words of a compound, 50, in the file,** such as คน ร้าน เครื่อง ขนม วัน หน้า ช่าง ทำ | Hold the word after them when it is neither linking nor small: "ขนมไทย", "วันละสองครั้ง", but "คน / ที่" |
| **Last words, 17:** เอง แล้ว ใหม่ เก่า เล็ก ใหญ่ ง่าย ยาก เร็ว มาก น้อย เดิม เดียว แรก จริง เสมอ เที่ยง | Join the word before them: "ตัวเอง", "กลุ่มเล็ก" |
| **Pairs:** ส่ง after จัด รับ; ตรง after ส่ง; ถึง after ส่ง ตรง ไป มา; ของ after ส่ง ซื้อ ขาย ใช้ มี กิน เก็บ ทำ สร้าง เห็น | Stay together: "จัดส่งถึงบ้าน". ของ is the word for things there and opens nothing: "ส่งของ / ที่ใช้รถ" |
| **Whole words, 53, in the file,** such as รถเข็น ผู้สูงอายุ โรงพยาบาล ออเดอร์ ดีไซน์; and จาก ของ ตาม โดย ก่อน ต้อง เพราะ, which the dictionary cuts before a loan word ("ตา / มออเดอร์") | One word each |

A word joins a list when a reader finds a line that ends inside an expression: here, in the code and in its test, in one change.

<!-- prettier-ignore -->
| Page | As built | Version 3 |
| --- | --- | --- |
| 6, sheet, 114 | นมกล่องจากร้านสะดวก / ซื้อและรถเข็นหน้าตลาด | นมกล่อง / จากร้านสะดวกซื้อ / และรถเข็นหน้าตลาด |
| 8, sheet, 60 | ผู้ปกครองที่อยาก / ให้ลูกใช้เวลาหน้า / จอให้เกิดประโยชน์ | ผู้ปกครอง / ที่อยากให้ลูก / ใช้เวลาหน้าจอ / ให้เกิดประโยชน์ |
| 8, sheet, 60 | ไรเดอร์ส่งของที่ใช้ / รถวันละหลายชั่วโมง | ไรเดอร์ส่งของที่ใช้รถ / วันละหลายชั่วโมง |
| 8, sheet, 48 | ร้านซ่อมทั่วไปเปลี่ยน / สายหรือซิปที่สี / ไม่เข้ากับของเดิม | ร้านซ่อมทั่วไปเปลี่ยนสาย / หรือซิป / ที่สีไม่เข้ากับของเดิม |
| 7, phone, 50 | ส่งคลิปสั้นวัน / ละสองครั้ง / และรับแมว / ไม่เกินแปดตัว | ส่งคลิปสั้น / วันละสองครั้ง / และรับแมว / ไม่เกินแปดตัว |
| 7, phone, 34, then 30 | น้ำเต้าหู้คั้นสดส่งถึง / บ้านตอนเช้าสำหรับ / ครอบครัวที่ต้อง / รีบออกจากบ้าน / ในขวดแก้วที่เก็บคืน | น้ำเต้าหู้คั้นสด / ส่งถึงบ้านตอนเช้า / สำหรับครอบครัว / ที่ต้องรีบออกจากบ้าน / ในขวดแก้วที่เก็บคืน |

It takes the place of `phrase-first-1` and `thai-keep-1`. No character is added, so a copied text is the person's own.

- **`book-fit-1`, the size:** the largest step at which every piece fits the line; every phrase of 8 em or less, and every stretch of 8 em or less on the sheet and 9.4 on a phone (what fits 288 px at 30), stands on one line; a longer stretch takes a line for every 8 em of it at most; and all lines fit the box. Else the smallest step. It is worked out for the sheet and for the phone, and so are the lines.
- **On the page** a piece is a span that does not break, and the piece a line starts at carries a line break of the stylesheet (`::before`, `content: "\A"`, `white-space: pre`). `BookRun` gains `line`, on which form that is: the sheet, the phone or both. Between two pieces stands a `<wbr>`, so a phone narrower than 328 px still breaks at a piece. A piece wider than its line at the smallest step is no span, and the browser breaks it. `text-wrap: balance` stays for Latin alone.
- **Small running text** (notes, reasons, answers) holds the same pieces, and its lines are counted as the running text it is.
- **`name-keep-1`:** inside a large text the brand's name is one piece up to 24 letters, as long as it fits the phone's line at the smallest step: 12 em in 288 px, less in a narrower column. In small text the 24 letters alone count. A wider name breaks at its groups or its spaces. **`name-keep-2`:** a longer Thai name, and the name alone in a box, never ends a line on คุณ ป้า ลุง น้า อา ตา ยาย เจ๊ เฮีย แม่ พ่อ นาย ร้าน บ้าน ครัว ไร่ สวน สาขา ริม. In a name of two scripts the Latin words stay together up to 8 em, wherever the name stands.
- **`book-lead-1`, how far lines of large Thai stand apart:** what the marks of that text need, between 1.2 and 1.47 (the most Anuphan asks: 1.11 + .30 + .06). Up: 1.11 em with a tone mark on a vowel, .93 with โ ใ ไ, else .87. Down: .30 with ุ ู, .23 with ญ ฐ ฎ ฏ ฤ ฦ, else .02. Add .06. The owner's picture stands at 1.2; with all lines at the largest value, two short lines fell apart. Latin 1.12. Running text stays at 1.7, and 1.8 at 16 units and under.
- **Room for high marks.** Where a tone mark stands on a vowel in the first stretch ("ที่พัก", "ซื้อ"), the ink of the text rises .12 em over its line and reaches the small label above it. Such a text starts 12 units lower, 12 px on a phone: on 4, 6, 7, 15 (the brief) and 34, and on a phone on 11 too. Its box keeps its height; only on 34, where a line stands right under it, the box is 12 less high. Then 4 units or more stay free at every step on a sheet, and 8 px on a phone.
- **Too long for the smallest step:** whole lines, 1.5 apart, then an ellipsis. In a note, where the lines stand 1.8 apart, the box ends .1 em higher, so no mark of the next line shows. "อ่านส่วนที่เหลือได้บนกระดาน" / "The rest of the text is on the board" stands in row 1 of the foot for every text that ends so, on the sheet and on screen only: paper leaves the sentence out, and the phone form cuts nothing. The name is never cut in a body.
- Large type hangs out .05 em, so letters stand on the text edge. No letter spacing on Thai; -.015 em on large Latin.

## 7. The pages

Boxes are shares of the page: `[x y w h]`. Sizes are units. "Steps" run down to the first that fits. The number in brackets is the one that is printed.

<!-- prettier-ignore -->
| Page | Ground | What stands where | Sizes and their steps | With less, or nothing |
| --- | --- | --- | --- | --- |
| 1 `cover` (1) | `cover` | Symbol [.447 -.045, 1.025 high]. Small whole logo [.040 .064 .184 .168]. Name over .735, "Brand Book" over .890. A picked name-alone logo: [.040 .268 .920 .425] | Name 112 100 88 78 68 60 52 46 40 36 in .380 by .463 with white ink, .920 wide with dark ink. No symbol: 220 196 172 150 132 116 102 90 78 68 60. 60 letters need 52, very wide ones 46. Under a name of less than 56, "Brand Book" is 40; on a phone, under one of less than 32, 21 in place of 32 | No name, or only a project's name of more than 60 letters: it asks. No logo: the name in type alone |
| 2 `contents` (2) | colour, dark, value for dark, background | Four columns of .250. In each: "หน้า 3" at .143, the chapter at .173, its pages from .255, the numeral over .880 | 16, 33, 16, 190. A column of 13 to 16 rows: rows of 24 units and all four numerals 120 | Column 4 is "ท้ายเล่ม" with page 51 and the symbol. Once chapter 04 is in it is 04, page 51 its last row. A page that asks: grey, ", ยังไม่มี". On screen only: how many pages still wait |
| 3 `brandOpener` (3) | `open` | Symbol [.490 .018, 1.063 high]; a whole name [.361 .375 .599]. Numeral [.031 .123], chapter at .363, the list in two columns over .880, .367 wide | 192, 52, 17 | No logo: the glow alone |
| 4 `idea` (4) | `open` | Symbol [.539 .025, 1.000 high]; a whole name [.460 .503 .500]. Label at .128, idea [.040 .173 .920 .500]. Three notes at .718, x .040 .357 .674, .286 wide, under a line: what it offers, the one thing to remember, business type | Idea 160 146 132 118 106 94 84 74 66 58 50 44. Notes 18 in three lines, else 16 in four; with four lines in one, all the notes start at .705, or the foot reads as a fifth | A note with no answer is left out and the others move to the start |
| 5 `name` (5) | background, colour, dark | Fields end at .397, .683, 1. The name once over all three, over .885, .920 wide; its ink changes at each border. Over it in each field, from .145: a label, a line, a note | Name 264 236 210 186 164 146 130 114 100 88 76 66 58 50 in .538. Label and note 16, line 27 | No name: as the cover. Else section 5. Brands above or under it: `name.others` |
| 6 `market` (6) | `ink` | Label at .128, answer [.040 .168 .370 .313], the count under it over .880. Ring [.419 .115 .560 .755]: the brand's colour in the middle with a hand to its place, the other brands as dots on the ring with their names outside, near-black and near-white ones under it. A family two or more use is a lighter part of the ring | Answer 52 48 44 40 36 32 28. Names in the ring 16. Dots nearer than 8 degrees share a label with two names at most, then "และอีก {n}" / "and {n} more" (`market.more`); a name over 16 letters is shortened there and whole in the list for a screen reader and the phone | No other colours given: no ring. The answer [.040 .173 .920 .550], 128 114 102 92 82 72 64 56 48 42, and where colours can be added. Colours but no answer: the question stands in its place, at 27. Neither: the page asks |
| 7 `positioning` (7) | `open-1` | Symbol [.547 -.120, 1.000 high]; a whole name [.040 .670 .391]. Statement [.040 .173 .883 .375]. Block in the value for dark from [.470 .598] to the end and the foot: what only this brand gives | Statement 76 70 64 58 54 50 46 42 38 34. Block 56 52 48 44 40 36 32 28 in .461 by .163, clear of the label of the logo under it | No such answer: no block, and the statement may be .675 high |
| 8 `audience` (8) | background | Title at .123. At [.500 .128 .460]: how to use the page, and that no real customer was asked. Step 1, the customer, in the colour [.040 .258 .460 .623]. Step 2, their problem, on dark [.500 .418 .460 .463]. Both end at .880 | 60 54 48 42 38 34 30 26 and 48 44 40 36 32 28 24 | An empty step asks (section 5). Both empty: the page asks |
| 11 `personality` (9) | background | Words in one line at .180. How it should never feel at .339. Five bars from .399, .090 high, .009 apart, from edge to edge | Words 100 92 84 76 68 60 52 44, all one size. A sentence: 44 40 36 32 28 in .148. Bars 28, 24, 18 | See under the table |
| 14 `logoOpener` (10) | `open-1` | As 3. Symbol [.438 -.238, 1.550 high]; a whole name [.361 .288 .599] | | As 3 |
| 15 `logoIdea` (11) | `ink` | Label at .128, the brief [.040 .173 .920 .188]. From .413 three equal parts: name, plus, core idea, equals, logo [.234 by .313] in near-white; what each is, over .843 | Brief 62 56 50 46 42 38. Name and idea 72 66 60 54 48 42 38 34 30 27 24 in .258 by .300 | A picture from before briefs were kept: no brief, the sum starts at .250, and the label is the page's name. No core idea in its frame: what they sell, and the caption says so, สินค้าหรือบริการ / What it offers. Neither: it asks |
| 16 `primary` (12) | background | The picture [.240 .158 .520 .480], its label at .663. Two notes at .755 under a line: the kind of logo; that its name is drawn | Notes 18 | Not picked: the second note says so |
| 18 `grounds` (13) | colour, dark, background | The whole logo, .202 by .288, in the middle of each third at .493. At the foot, over .875: which ground, the logo's hex | 16 | No colour yet: two fields, dark and background, and the button opens Colour |
| 22 `doNot` (14) | dark cell, eight white | Three by three. In each cell the logo, .164 by .158, with one thing done to it by code (the wrong colour is the opposite hue; tilted, it leans 20 degrees to the right, clear of the corner's words); its name with a cross in the ink. The logos of the last row are 88 high, not 100, so the label of the picture stands under them. The last cell: under the table | 40, 16. The typed name is set in Sarabun or Inter at 400, 46 down to 16, in the pieces of section 6 | A Latin name alone: seven, no typed name, and the last cell takes two places |
| 23 `history` (15) | `ink` | One column for each draft of the round, all equal. Picture from .283, .225 high; from .545 its number and brief. The picked column stands in the colour from top to foot. No line and no arrow: they were asked for together | 40, 27, 18, 16 | Nothing picked: no coloured column, the carried one says "ใช้ไปก่อน". A pick from an older round stands first as "ภาพร่างจากรอบก่อน", with "ที่เลือกใช้" and no brief, for 15 gives it. There are five columns then: the title is 33 and what stands over a brief 21 |
| 26 `colourOpener` (16) | `open-2` | As 3. Symbol [.428 .403, 1.125 high]; a whole name [.361 .525 .599] | | As 3 |
| 27 `colours` (17) | background | One strip [.040 .118 .920 .763]: background .497, text .248, main colour .083 with the text on it, then .092 with its value for dark over the grey. 60, 30 and 10 on one line over .755, only when all three stand, and under them that these shares are a starting point set by rules | Numerals 68, names 18 and 16, hex 18 and 17 | One value for light and dark: the last field is the grey alone, and a line says where the one value works |
| 28 `why` (18) | `board` | Title at .123. Three reasons under lines, x .040, .359 wide, at .238, .550 and .715: the words the colour started from with the one reason; what set the greys; what set the background. A thin line runs from each to its values at x .473, .487 wide: the colour with its name and hex, three greys, the background | Quote 40 36 32 28 24 in .130, reason 18 in three lines, hex 88 | Their own colour: "เจ้าของแบรนด์เลือกสีนี้เอง" and no reason. No personality: reason 1 alone |
| 29 `reads` (19) | the pairs | Three by two. Each field is the pair it measures: name, what it is good for, the ratio with two decimals cut and not rounded, two letters in the pair's own colours. Every word is in the ground's ink | 18, 16, 68, letters 100 | One value for light and dark: field 1 takes both rows. Up to three pairs (no greys yet): one row, each over the full height |
| 30 `onDark` (20) | `ink` | Title at .123. A scene [.040 .260 .547 .620] made of the six dark values and the brand's own words, and beside it [.630 .260 .330 .620] the six values, each to be found in the scene | Idea 84 76 68 60 54 48 42 38 34 30 27 in .263, in .225 when what they sell stands under it. That note: 21 in two lines, else 18 in three. Hex 27 | No core idea: what they sell takes its place |
| 31 `colourRules` (21) | background, dark, white, colour | Parted at x .565 and y .500. In each: a rule in 33 and its proof, a bar .341 by .100. Rule 3 shows the name and its ratio; under 4.5, where it says large text only, two large letters. Rule 4 crosses out a darker shade, never one that could be the value for dark | 33, 27, 16. The name in a bar 27 24 21 18 16, two lines sooner than cut | Two cautions at most under rule 1, culture before apps. One stands 8 under a bar of full height; only with two is the bar 46 units high and they 4 under it. On a sheet a name that does not fit the bar at 16 gives way to the sample letters |
| 32 `typefaces` (22) | background, colour, dark | Fields as page 5. From .145 the family's name in its own letters, its job, weights, licence. At the foot two letters, and the sample line under them | 33, 16, letters 236, sample 24 | One family: the whole page in the colour, "Aa" at 640 |
| 33 `typeSizes` (23) | background | Six rows from .215: the step, how many times the reading text, the brand's own line. Nothing is cut here | 84 48 36 30 24 22 | Under the table |
| 34 `thaiLatin` (24) | `ink` | One line in each script at one size [.040 .173 .920], each 172 units high at most and both together 300, the Latin one in the value for dark. At .565 the statement, .364 wide, and at x .439 five short rules in two columns | 104 96 88 80 72 64 56 48 42. One script: 144 130 116 104 92 82 74 | One script: its own title (ตัวอักษรไทย, Latin letters), one text in the value for dark, and two rules: `two`, with `marks` for Thai and `lines` for Latin. No words in a script: the sample letters, never a translation |
| 51 `notTested` (25) | background | Title at .123, one line at .195. Four empty rings of 132 at .260 with what still has to be checked. At .558 what code measured, and where everything came from, with the rule and model ids. Last, over .880, the line of row 6, in the start column under what was measured, 274 wide: the sources beside it can name six kinds of maker | 40, 18, 21, 16 | No logo: the line says to do these once there is one |

**Page 6, the ring.** The hand ends 84 units from the middle. "เขียวมะนาว" stands on 160, the other family names on 150; "ฟ้าอมเขียว" and "เขียวอมฟ้า" each stand 4 units further out to their side. The name of a near-black or near-white brand has 108 units.

**Page 11, the words.** One row and never two: no wrap, no gap, half a word's own size before the second and the third, nothing after the last. The record counts the same: the widths and half a size between two words, in 1178. The comma at the end of a word is dropped, a sentence keeps its own. When no step holds them, they stand as a sentence. What it should never feel is one line of 18 with its label; a longer answer ends with an ellipsis and the foot says where the rest is.

**Page 11, the bars.** The five scales have two ends, so a bar is two fields that touch, and the side the brand leans to is the longer one: 68, 60, 50, 40 or 32 per cent for points 1 to 5. The longer side is dark with its word bold, the other light with its word in grey. At point 3 the whole bar is dark and both words are bold. The one scale that leans most takes the main colour (the first of equals; none when all are 3). A screen reader gets the words of `axis-words-1`.

**Page 22, the last cell.** "Put it on a colour close to its own" has to show the logo and how badly it reads there. The ground is the brand's value (dark, grey, line, hair) nearest to the logo that stands 1.15 to 1.5 from it. Where none does, it is the logo's own colour moved 10 per cent to white, and on by twos until it stands 1.2 from it. Over 896 logo colours the logo stands 1.15 to 1.50 from its ground, and the words on it read at 4.82 or more.

**Page 33, the lines.** The four headings take the idea, or else the name: the first that fits 868 units at its size (914 less 5 percent for wider letters) and whose widest piece fits 288 px on a phone. Else the sample letters, without "Aa 123" where those do not fit. The two reading rows take what they sell when it fits 868 at 24, else its first phrases (up to a space in Thai, up to a comma or a full stop in Latin, which goes), else the sample letters.

**Numbers in a page** (5.1, 17.3) are the page's place in the list and a count. A page named in a text gets its number from the list. Neither is ever typed.

## 8. Words

Prefix `business.book.`. A Thai line of ours ends at a space, but never at the one before ๆ, or at a hand-set place, `~` here (\u200B). The mock's `WORDS` is the source for both string files. Names of nodes, colour families, greys and the ends of the scales are on the board already and stay as they are.

<!-- prettier-ignore -->
| Page | Thai / English |
| --- | --- |
| Frame | `title` Brand Book / Brand Book; `edition` ฉบับร่าง / draft; `pageNo` หน้า {n} / Page {n}; `chapter.brand` แบรนด์ / Brand; `chapter.logo` โลโก้ / Logo; `chapter.colourType` สีและตัวอักษร / Colour and type; `chapter.closing` ท้ายเล่ม / Last page; `mark.check` ดูอีกครั้ง / Check again; `mark.open` ยังไม่มี / Not yet; `by.own` คุณเขียนเอง / Written by you; `by.choice` คุณเลือกเอง / Your own choice; `by.picked` AI ร่าง คุณเป็นคนเลือก / Drafted by AI, chosen by you; `by.ai` AI ร่าง / Drafted by AI; `by.rules` คำนวณด้วยกฎ ไม่ได้ใช้ AI / Worked out by rules, not by AI; `by.form` มาจากชื่อในแบบฟอร์ม / From the name in your form; `waits` รอคุณตัดสินใจ: {nodes} / Waits for your decision: {nodes}; `stale` สิ่งที่หน้านี้อิงอยู่เปลี่ยนไปแล้ว / What it rests on has changed; `cut` อ่านส่วนที่เหลือได้บนกระดาน / The rest of the text is on the board; `nothing` ยังไม่มีข้อมูล / Nothing given yet; `answerAt` ตอบได้ที่: {node} / Answer it at: {node}; `goOnAt` ทำต่อได้ที่: {node} / Go on at: {node}; `afterPage` หน้านี้~ รอหน้า {n} ก่อน / This page waits for page {n}; `waiting` ยังเหลืออีก {n} หน้าให้คุณตัดสินใจ / Pages that still wait for you: {n}; `picture` ภาพร่างจาก AI {id} / AI draft picture {id}; `piece` ทำจากภาพร่างของ AI ยังไม่ใช่ไฟล์เวกเตอร์ / Made from an AI draft picture, not a vector file; `whole` แยกสัญลักษณ์ออกจากชื่อไม่ได้ จึงใช้โลโก้ทั้งชิ้น / The symbol cannot be told apart from the name, so the whole logo is used. |
| Beside a page | `open` ไปที่{node} / Open {node}; `download` ดาวน์โหลดภาพโลโก้ / Download the logo picture; `downloadNote` ภาพร่างจาก AI ยังไม่ใช่ไฟล์เวกเตอร์ และยังไม่ได้ตรวจเครื่องหมายการค้า / An AI draft picture, not a vector file, and not checked for trademarks.; `realCustomer` หน้านี้แสดงคำตอบของคุณทั้งประโยค ถ้ามีชื่อลูกค้าจริง แก้ก่อนพิมพ์ได้ที่: กลุ่มลูกค้า / This page shows your answer in full. If it names a real customer, change it before you print, at: Audience. |
| Page names | `page.cover` ปก / Cover; `page.contents` สารบัญ / Contents; `page.idea` แนวคิดหลัก / Core idea; `page.name` ชื่อแบรนด์ / The name; `page.market` ตลาด / Market; `page.positioning` จุดยืน / Positioning; `page.audience` ทำมาเพื่อใคร / Who it is for; `page.personality` บุคลิก / Personality; `page.logoIdea` แนวคิดของโลโก้ / The logo's idea; `page.primary` โลโก้หลัก / Primary logo; `page.grounds` โลโก้บนพื้นสามแบบ / On three grounds; `page.doNot` ข้อห้าม / Do not; `page.history` ภาพร่างของโลโก้นี้ / The drafts of this logo; `page.colours` สีของแบรนด์ / Brand colours; `page.why` ทำไมถึงเป็นสีนี้ / Why these colours; `page.reads` สีไหนอ่านออก / What reads on what; `page.onDark` สีบนพื้นเข้ม / On dark grounds; `page.colourRules` วิธีใช้สี / Colour rules; `page.typefaces` แบบตัวอักษร / Typefaces; `page.typeSizes` ขนาดตัวอักษร / Type sizes; `page.groundsTwo` โลโก้บนพื้นสองแบบ / On two grounds; `page.thaiLatin` ไทยกับอังกฤษ / Thai and Latin; `page.notTested` ยังไม่ได้ทดสอบ / Not tested yet |
| Questions | `ask.name` แบรนด์ของคุณ~ชื่ออะไร / What is your brand called?; `ask.idea` ถ้าคนจำแบรนด์คุณได้~อย่างเดียว~ อยากให้จำอะไร / If people remember one thing about you, what is it?; `ask.market` เมื่อลูกค้าไม่เลือกคุณ~ เขาเลือกใครหรืออะไรแทน / When a customer does not choose you, who or what do they choose instead?; `ask.positioning` ลูกค้าได้อะไรจากคุณ~ที่ที่อื่นไม่มี / What do customers get from you that they cannot get elsewhere?; `ask.audience` เล่าถึงลูกค้าหนึ่งคน~ที่คุณอยากได้แบบนี้~เพิ่มอีกสิบคน / Describe one customer you would like ten more of.; `ask.problem` ตอนที่เขาเจอคุณ~ เขากำลังพยายาม~แก้ปัญหาอะไรอยู่ / What problem were they trying to solve when they found you?; `ask.personality` ถ้าแบรนด์ของคุณเป็นคน~ เขาเป็นคนแบบไหน / If your brand were a person, who would they be?; `ask.logo` โลโก้ของคุณ~หน้าตาเป็นแบบไหน / What does your logo look like?; `ask.colour` สีไหนคือ~สีของแบรนด์คุณ / Which colour is yours?; `ask.type` แบรนด์ของคุณจะเขียน~ด้วยอักษรอะไรบ้าง / Which scripts will your brand be written in?; `ask.architecture` แบรนด์นี้อยู่เหนือ~หรืออยู่ใต้แบรนด์อื่นหรือไม่ / Does this brand sit above or below other brands? |
| Answers | `field.offer` สินค้าหรือบริการ / What it offers; `field.remember` สิ่งเดียวที่อยากให้คนจำ / The one thing to remember; `field.industry` ประเภทธุรกิจ / Business type; `field.customers` ลูกค้า / Customers; `field.problem` ปัญหาของลูกค้า / Their problem; `field.alternatives` สิ่งที่ลูกค้าเลือกแทน / What customers choose instead; `field.value` สิ่งที่ได้จากแบรนด์นี้เท่านั้น / Only from this brand; `field.never` ความรู้สึกที่แบรนด์ไม่ควรให้ / How it should never feel |
| 5 | `name.write` เขียนแบบนี้ทุกครั้ง / Write it this way, every time; `name.same` ตัวสะกดเดิม เว้นวรรคเดิม / Same letters, same spaces; `name.fromForm` ชื่อนี้มาจากแบบฟอร์ม / This name comes from the form; `name.confirmAt` ยืนยันได้ที่: {node} / Confirm it at: {node}; `name.one` แบรนด์เดียว / One brand; `name.oneNote` ไม่มีแบรนด์อื่น~อยู่เหนือหรืออยู่ใต้ / No other brand above or under it; `name.trademark` เครื่องหมายการค้า / Trademark; `name.notChecked` ยังไม่ได้ตรวจชื่อนี้ / This name is not checked yet; `name.see` ดูหน้า {n} / See page {n} |
| 6 | `market.where` สีของแต่ละแบรนด์~ อยู่ตรงไหนบนวงสี / Where each brand's colour sits; `market.many` หลายแบรนด์ใช้ / Several brands use; `market.one` แบรนด์เดียวใช้ / One brand uses; `market.none` ไม่มีแบรนด์ไหนในนี้ใช้ / None of these brands use; `market.share` แบรนด์ที่ใช้กลุ่มสีเดียวกับ{name}: {n} จาก {count} / Brands in the same colour family as {name}: {n} of {count}; `market.given` สีที่เจ้าของแบรนด์ให้มา ไม่ได้ค้นหาเพิ่ม / Colours given by the owner, not looked up; `market.noColours` ยังไม่มีสีของคู่แข่ง เพิ่มได้ที่: {node} (ไม่บังคับ) / No competitors' colours yet. Add them at: {node} (optional); `market.thin` มีสีมาแค่ {count} แบรนด์ ผลนี้จึงบอกได้คร่าว ๆ / Only {count} brands' colours, so this is a rough picture |
| 8 | `audience.use` ทุกครั้งที่เขียน ถ่ายรูป หรือออกแบบ~ ให้นึกถึงคนนี้ก่อน / Whenever you write, photograph or design, think of this person first.; `audience.from` มาจากคำตอบของเจ้าของแบรนด์ ยังไม่ได้ถามลูกค้าจริง / From the owner's own answers. No real customer was asked. |
| 11 | `personality.note` ห้าสเกลนี้บอกว่าบุคลิกเอนไปทางไหน ไม่ใช่ผลวิจัย / Five scales that show which way the personality leans, not research; `axis.leans` ค่อนไปทาง {end} / Leans to {end}; `axis.between` อยู่กลางระหว่าง {low} กับ {high} / Between {low} and {high} |
| 15 | `logoIdea.brief` โจทย์ที่ใช้วาดโลโก้นี้ / The brief this logo was drawn from; `logoIdea.picture` ของใกล้ตัวหนึ่งอย่าง~ วาดให้เหลือเท่าที่จำเป็น / One everyday thing, drawn as simply as it can be.; `logoIdea.abstract-shape` รูปทรงง่าย ๆ สองสามชิ้น~ รวมกันเป็นรูปเดียว / Two or three plain shapes, joined into one.; `logoIdea.empty-space` ที่ว่างในรูป~ วาดอีกภาพหนึ่งขึ้นมา / The empty space in the shape draws a second picture.; `logoIdea.one-form` ทุกตัวอักษร~ สร้างจากเส้นชุดเดียวกัน / Every letter, built from the same few strokes.; `logoIdea.logo` โลโก้ / Logo |
| 15, the ideas of ORV-364 | `logoIdea.letter` ตัวอักษรหนึ่งตัวจากชื่อ~ ปรับให้เป็นเครื่องหมาย / One letter of the name, reshaped into a sign.; `logoIdea.pattern` รูปทรงเดียว~ วางซ้ำเป็นจังหวะ / One plain shape, repeated in a rhythm.; `logoIdea.picture-in-letter` ภาพเล็กหนึ่งภาพ~ อยู่ในตัวอักษรของชื่อ / One small picture, drawn into a letter of the name.; `logoIdea.long-line` เส้นหนึ่งเส้นลากต่อจากตัวอักษร~ โยงทั้งชื่อไว้ด้วยกัน / One stroke runs on from a letter and ties the name together. |
| 16 | `primary.symbol` สัญลักษณ์คู่กับชื่อ / Symbol plus name; `primary.word` โลโก้คือชื่อที่วาดขึ้น~ ไม่มีสัญลักษณ์แยก / The drawn name is the logo, with no symbol; `primary.drawn` ชื่อในโลโก้เป็นตัวที่วาดขึ้น / The name in the logo is drawn; `primary.drawnNote` อย่าพิมพ์ชื่อด้วยฟอนต์แทน / Never type it in a font instead.; `primary.notPicked` ยังไม่ได้เลือก / Not picked yet; `primary.pickAt` เลือกได้ที่: {node} / Pick it at: {node} |
| 18 | `ground.signature` บนสีหลัก / On the main colour; `ground.dark` บนพื้นเข้ม / On dark; `ground.canvas` บนพื้นหลังของแบรนด์ / On the background; `ground.ink` โลโก้สี {hex} / Logo in {hex}; `ground.asDrawn` ภาพตามที่วาด บนพื้นขาว / The picture as it was drawn, on white |
| 22 | `doNot.lead` {n} วิธีที่ทำให้~โลโก้ไม่ใช่โลโก้เดิม / {n} ways the logo stops being the logo; `doNot.squeeze` บีบหรือยืด / Squeeze or stretch it; `doNot.tilt` วางเอียง / Tilt it; `doNot.colour` ใช้สีอื่นที่ไม่ใช่สีแบรนด์~ ขาว~ หรือเกือบดำ / Use a colour other than the brand colour, white or near-black; `doNot.fade` ไล่สี / Fade one colour into another; `doNot.outline` ทำเป็นเส้นขอบ / Turn it into an outline; `doNot.shadow` ใส่เงาหรือแสง / Add a shadow or a glow; `doNot.type` พิมพ์ชื่อแทนโลโก้ / Type the name instead; `doNot.near` วางบนสีที่ใกล้กับสีโลโก้ / Put it on a colour close to its own |
| 23 | `history.draft` ภาพร่างที่ {n} / Draft {n}; `history.brief` โจทย์ / Asked for; `history.picked` ที่เลือกใช้ / Picked; `history.carried` ใช้ไปก่อน / Used for now; `history.note` ทุกภาพเป็นภาพร่างจาก AI~ ภาพที่ไม่ได้เลือก~ไม่ใช่โลโก้ของแบรนด์ / All are AI drafts. Only the picked one is the logo. |
| 27, 28, 30 | `colour.background` พื้นหลัง / Background; `colour.text` ตัวอักษร / Text; `colour.main` สีหลัก / Main colour; `colour.onMain` ตัวอักษร~บนสีหลัก / Text on it; `colour.onDark` สีหลัก~บนพื้นเข้ม / Main on dark; `colour.small` ตัวอักษรรอง / Smaller text; `colour.line` เส้นแบ่ง / Line; `colour.greys` สีเทา / Greys; `colours.most` พื้นที่ส่วนใหญ่ / Most of the space; `colours.words` ตัวอักษรและพื้นเข้ม / Text and dark grounds; `colours.start` สัดส่วนนี้เป็นจุดเริ่มต้นที่ตั้งด้วยกฎ / These shares are a starting point set by rules; `colours.oneLight` สีหลักมีค่าเดียว ใช้ได้ทั้งบนพื้นสว่างและพื้นเข้ม / One value for the main colour, on light and on dark; `colours.oneGround` สีหลักมีค่าเดียว บนพื้นสว่างใช้เป็นพื้นสีเท่านั้น / One value for the main colour. On light grounds use it only as a ground; `why.from` จากคำของเจ้าของแบรนด์: {field} / From the owner's words: {field}; `why.own` เจ้าของแบรนด์~เลือกสีนี้เอง / The owner chose this colour.; `why.leans` บุคลิกค่อนไปทาง {end}~ จึงใช้{so} / The personality leans to {end}, so it takes {so}.; `why.between` บุคลิกอยู่กลางระหว่าง {low} กับ {high}~ จึงใช้{so} / The personality is between {low} and {high}, so it takes {so}.; `why.draft` AI ร่างบุคลิก กฎคำนวณสี / AI drafted the personality, rules worked out the colour; `greys.warm` เทาโทนอุ่น / warm greys; `greys.near` เทากลาง / neutral greys; `greys.cool` เทาโทนเย็น / cool greys; `canvas.soft` พื้นหลังขาวนวล / a soft off-white background; `canvas.bright` พื้นหลังขาวสว่าง / a bright white background; `onDark.lead` พื้นเข้มมีค่าสีของตัวเอง ไม่ใช่การกลับสีของพื้นสว่าง / Dark grounds have their own values. They are not the light ones turned around. |
| 29 | `pair.onSignature` ตัวอักษรบนสีหลัก / Text on the main colour; `pair.textOnBackground` ตัวอักษรบนพื้นหลัง / Text on the background; `pair.signatureOnBackground` สีหลักบนพื้นหลัง / Main colour on the background; `pair.onSignatureDark` ตัวอักษรบนสีหลัก~ สำหรับพื้นเข้ม / Text on the main colour made for dark; `pair.textOnBackgroundDark` ตัวอักษรบนพื้นเข้ม / Text on dark; `pair.signatureOnBackgroundDark` สีหลักบนพื้นเข้ม / Main colour on dark; `reads.all` ใช้กับตัวอักษรได้ทุกขนาด / Text of any size; `reads.large` ใช้กับตัวใหญ่และไอคอน~ ไม่ใช้กับตัวเล็ก / Large text and icons, not small text; `reads.none` ไม่ใช้กับตัวอักษร~ ใช้เป็นพื้นสีได้ / Not for text, but fine as a ground; `reads.needs` ตัวเล็กต้องได้ 4.5~ ตัวใหญ่ต้องได้ 3 / Small text needs 4.5, large text 3; `reads.how` วัดจากค่าสี ไม่ได้กะด้วยสายตา / Measured from the values, not by eye |
| 31 | `rules.n` ข้อ {n} / Rule {n}; `rules.1` สีหลักมีสีเดียว~ ที่เหลือคือพื้น ตัวอักษร~ และสีเทา / One main colour. The rest is background, text and grey.; `rules.2` บนพื้นเข้ม~ ใช้ค่าสีสำหรับพื้นเข้ม / On dark grounds, use the value made for dark.; `rules.2same` สีเดียวกันนี้~ ใช้ได้ทั้งพื้นสว่าง~และพื้นเข้ม / The same value works on light and on dark.; `rules.2ground` สีหลักมีค่าเดียว~ บนพื้นสว่าง~ใช้เป็นพื้นสีเท่านั้น / One value. On light grounds use it only as a ground.; `rules.3white` ตัวอักษรบนสีหลัก~ ใช้สีขาว / Text on the main colour is white.; `rules.3black` ตัวอักษรบนสีหลัก~ ใช้สีเกือบดำ / Text on the main colour is near-black.; `rules.3large` ตัวอักษรบนสีหลัก~ ใช้สีเกือบดำ~ และใช้ตัวใหญ่เท่านั้น / Text on the main colour is near-black, large text only.; `rules.4` ใช้ค่าสีตามนี้~ ไม่ปรับให้อ่อนหรือเข้มเอง / Use the value as it is. Never lighter or darker by eye.; `rules.status` สีนี้ใกล้กับสีแจ้งสถานะในแอป~ ถ้าจะทำแอป ควรแยกให้ต่างกัน / Close to the status colours of apps. Keep them apart if you build one.; `rules.yellow` ในไทย สีเหลืองมักถูกเชื่อมโยงกับสถาบันพระมหากษัตริย์ เป็นข้อควรพิจารณา ไม่ใช่ข้อห้าม / In Thailand, yellow is widely linked with the monarchy. A caution to weigh, not a rule against it.; `rules.political` ในไทย สีแดงหรือสีเหลืองที่ใช้เพียงสีเดียว เป็นสัญลักษณ์ของกลุ่มการเมือง เป็นข้อควรพิจารณา ไม่ใช่ข้อห้าม / In Thailand, red or yellow used alone has stood for political movements. A caution to weigh, not a rule against it. |
| 32 | `face.inter` Inter / Inter; `face.anuphan` อนุพันธ์ / อนุพันธ์; `face.sarabun` สารบรรณ / สารบรรณ; `role.headingThai` หัวเรื่อง ภาษาไทย / Headings, Thai; `role.readingThai` เนื้อความ ภาษาไทย / Reading text, Thai; `role.latin` ภาษาอังกฤษและตัวเลข / Latin letters and numbers; `role.latinOnly` หัวเรื่องและเนื้อความ / Headings and reading text; `faces.weights` น้ำหนัก {w} / Weights {w}; `faces.licence` สัญญาอนุญาต: {licence} / Licence: {licence}; `faces.same` เวอร์ชันนี้ทุกแบรนด์~ใช้แบบตัวอักษรชุดเดียวกัน / In this version every brand gets the same typefaces. |
| 33 | `size.1` พาดหัวใหญ่ / Largest heading; `size.2` หัวเรื่อง / Heading; `size.3` หัวเรื่องรอง / Subheading; `size.4` หัวเรื่องเล็ก / Small heading; `size.5` เนื้อความ / Reading text; `size.6` ตัวเล็ก / Small text; `sizes.times` {n} เท่า / {n} times; `sizes.how` ให้เนื้อความเป็น 1 ตัวเลขในแต่ละแถวบอกว่าใหญ่เป็นกี่เท่า ใช้ได้ทั้งบนจอและบนกระดาษ / Reading text is 1. Each number says how many times larger a line is, on a screen and on paper.; `sizes.start` ชุดขนาดนี้เป็นจุดเริ่มต้นที่ตั้งด้วยกฎ ทุกแบรนด์ได้เหมือนกัน / These sizes are a starting point set by rules, the same for every brand. |
| 34 | `pairing.title` ไทยกับอังกฤษใช้ร่วมกัน / Thai and Latin together; `pairing.latin` ตัวอักษรอังกฤษ / Latin letters; `pairing.thai` ตัวอักษรไทย / Thai letters; `pairing.loopless` หัวเรื่องใช้ตัวไม่มีหัว / Headings without loops; `pairing.looplessNote` Anuphan ไม่มีหัว ซึ่งเป็นแบบ~ที่นิยมใช้กับหัวเรื่อง / Anuphan has no loops, the style commonly used for titles.; `pairing.looped` เนื้อความใช้ตัวมีหัว / Reading text with loops; `pairing.loopedNote` Sarabun มีหัว ซึ่งเป็นแบบ~ที่นิยมใช้กับเนื้อความ / Sarabun has loops, the style commonly used for text.; `pairing.spread` ไม่ถ่างตัวอักษรไทย / No extra space between Thai letters; `pairing.spreadNote` อย่าเพิ่มช่องไฟเพื่อให้เต็มบรรทัด / Never spread them to fill a line.; `pairing.weight` น้ำหนักเท่ากันทั้งสองภาษา / The same weight in both scripts; `pairing.weightNote` หนาคู่กับหนา ปกติคู่กับปกติ / Bold beside bold, regular beside regular.; `pairing.marks` เว้นที่ให้สระและวรรณยุกต์ / Room for Thai marks; `pairing.marksNote` ระยะบรรทัด 1.47 ในหัวเรื่อง~ 1.7 ในเนื้อความ / 1.47 in headings, 1.7 in reading text.; `pairing.two` ใช้สองน้ำหนัก / Two weights; `pairing.twoNote` หัวเรื่องหนา เนื้อความปกติ / Headings bold, reading text regular.; `pairing.lines` ระยะบรรทัด / Line height; `pairing.linesNote` 1.12 ในหัวเรื่อง 1.7 ในเนื้อความ / 1.12 in headings, 1.7 in reading text. |
| 51 | `checks.lead` โลโก้นี้ยังเป็นภาพร่าง จนกว่าจะตรวจครบสี่ข้อนี้ วงว่างคือข้อที่ยังไม่ได้ตรวจ / This logo is a draft until these four checks are done. An empty ring is a check not done yet.; `checks.leadNoLogo` เมื่อมีโลโก้แล้ว ต้องตรวจสี่ข้อนี้ก่อนใช้จริง / Once there is a logo, do these four checks before you use it.; `checks.end` ฉบับร่างนี้ยังไม่ได้ตรวจเครื่องหมายการค้า~ และยังไม่ได้ทดสอบกับผู้คน / This draft is not checked for trademarks and not tested with people.; `checks.1` โลโก้คล้ายของคนอื่นหรือไม่ / Does it look like someone else's mark; `checks.2` ให้คนนอกทีม 3 คนดู / Show it to 3 people outside the team; `checks.3` พิมพ์จริง~ที่ขนาดเล็กที่สุดที่จะใช้ / Print it at the smallest size you will use; `checks.4` ตรวจชื่อกับ~กรมทรัพย์สินทางปัญญา / Check the name with the trademark office; `checks.measured` วัดแล้ว / Measured so far; `checks.pairs` สีไหนอ่านออก หน้า {n} / What reads on what, page {n}; `checks.rivals` สีหลักเทียบกับคู่แข่ง หน้า {n} / Main colour against competitors, page {n}; `checks.source` ที่มา / Where this came from; `checks.answers` คำตอบเรื่องธุรกิจ / Business answers; `checks.ids` กฎและโมเดลที่ใช้: {ids} / Rules and models used: {ids} |
| Around the pages | `of` Brand Book ของ {name} / Brand Book, {name}; `print` พิมพ์หรือบันทึกเป็น PDF / Print or save as PDF; `previous` หน้าก่อน / Previous page; `next` หน้าถัดไป / Next page; `count` {page} จาก {count} / {page} of {count}; `countLong` หน้า {page} จาก {count}: {title} / Page {page} of {count}: {title}; `jump` ไปที่หน้าอื่น / Go to another page; `print.check` บทที่ควรดูอีกครั้งก่อนพิมพ์: {chapters} พิมพ์เลยก็ได้ / Chapters to check before you print: {chapters}. You can still print; `print.empty` หน้าที่ยังไม่มีข้อมูล {n} หน้าจะไม่ถูกพิมพ์ / Pages left out because they are still empty: {n}; `back` กลับไปที่กระดาน / Back to the board |
| Cards | `card.check` บางหน้าต้องดูอีกครั้ง / Some pages need another look; `card.missing` ยังขาด: {nodes} / Still missing: {nodes}; `card.draft` ฉบับร่าง / Draft; `card.filled` ครบทุกหน้าแล้ว / Every page is filled |
| Not drawn in the mock | `skipped` ข้ามไว้ก่อน / Skipped for now; `name.others` อยู่เหนือหรืออยู่ใต้แบรนด์อื่น / It sits above or under other brands; `name.othersNote` เล่มนี้ยังไม่มีเรื่องความสัมพันธ์ระหว่างแบรนด์ / This book does not cover how the brands fit together yet; `history.older` ภาพร่างจากรอบก่อน / A draft from an earlier round |

**Settled on 2026-12-26, from the second sign-off.** The note under the drafts of page 23 starts at least its own line distance under the brief over it. On a phone page 23 is dark at its head and foot only while it shows drafts. The line distance of a ring label on page 6 is the Thai one (26) as soon as it counts the rest.

**Settled on 2026-12-26, from a run of the pages on Linux.** A line of Thai needs, in em, the highest tone mark over the lowest vowel of its face, measured on the fonts at weight 600 (Anuphan 1.106 + .296, Sarabun 1.275 + .345), and room: .06, or .18 (about 3 px) at 16 units or px and under, where Linux rounds a mark by a whole pixel. So large Thai stands 1.47 apart at most, and small Thai 1.8. `brand-book-lines.test.ts` holds every `line-height` of `book.css` to it. Changes, each the least that gives the room (units of the page):

| Where                                                               | Was                         | Is                                                                                          |
| ------------------------------------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------- |
| Small text 16, 17, 18                                               | 1.6, 27 units, 1.65         | 1.8, 29 units, 1.7                                                                          |
| Notes (`.ans`)                                                      | 1.65, cut box .15 em higher | 1.8, .1 em higher                                                                           |
| Small type in Anuphan (`.ans.hd`)                                   | the text's own              | never under 1.6                                                                             |
| Thai at 27 to 56, also Thai words on an English page                | 1.42 (56: 1.12)             | 1.47                                                                                        |
| Large Thai (`book-lead-1`)                                          | at most 1.42                | at most 1.47                                                                                |
| Bars of page 11                                                     | 1.3; on a phone 1.5         | 1.47; on a phone 1.6, the other side 1.8                                                    |
| Row at the foot, label of the picture                               | 25 units, 21 units          | 27 units, 24 units; the name 2 units lower than the row                                     |
| Typed name of page 22                                               | 1.5                         | 1.8                                                                                         |
| Phone: the page, 14 to 18 px text, captions of page 22              | 1.6 to 1.7                  | 1.8                                                                                         |
| Phone: sample line of page 32                                       | 1.5                         | 1.7                                                                                         |
| Ring of page 6, a label with a Thai name                            | 17 units apart              | 26 units; where three lines would leave the ring at its top or foot, one name and the count |
| Three notes of page 4: top (four lines, else), space under the rule | 564, 574; 12                | 546, 558; 6                                                                                 |
| Page 31 with two cautions: over the bar, between the cautions       | 18, 4                       | 12, 2                                                                                       |

For a line drawn about 5% wider than the font says:

| Where                                                        | Was                                     | Is                                        |
| ------------------------------------------------------------ | --------------------------------------- | ----------------------------------------- |
| Room of 5.5% past its box                                    | every large text                        | large Thai only; English keeps to its box |
| Large English and the row of words of page 11, counted width | .985 of the box                         | .945                                      |
| Names on the ring, their room                                | whole                                   | 1/1.05 of it                              |
| Name across page 5                                           | 1178 wide                               | 1229 wide                                 |
| Page 19, the sample letters                                  | 100, 24 from the end                    | 96, 12 from the end                       |
| Page 31, the heading of a rule; a caution of two             | 460 wide; ends with the field's padding | 500 wide; takes 20 of the padding         |
| Page 23 on a phone, the brand's name in a sample size        | one piece                               | breaks between its words                  |

**Settled on 2026-12-25, from the build of the pages:** the four sentences for the ideas of ORV-364, and two names at most in one label of the ring. A label never leaves the page or stands over a family name, with 20 competitors either.

## 9. The phone form

Where the room for a page is under 720 px wide, a page is one column, at most 480 px wide and as long as it needs. The grounds stay: the fields of a page stand one under the other, each in its own.

- 20 px at the sides. Type in px: 14 (13 for the label of the logo), 16, 17, 21, 25, title 28, chapter 36; the brand's words 88 down to 24 in 288 px.
- The head and the foot are strips in the ground of the first and the last field. No text is cut: row 1 of the foot has the whole width, whatever its room on a sheet, wraps, and keeps who made the page. Without a symbol the head shows the name alone, for with "Brand Book" beside it both fall into two columns.
- **Cover:** the light and the symbol keep to the first 380 px and every word stands under them. The label of the logo wraps in balanced lines.
- **Page 5** shows the name once on each ground. **Page 6** keeps the ring as a picture and puts its names in a list under it. **Page 11** gives each word a line of its own, all at the first phone step at which the widest fits 288 px ("Straightforward": 34), and keeps its bars, 66 px high. **Page 15** becomes a sum from top to bottom. **Page 22** has two columns, and its typed name takes the first of 17, 15 and 13 px that fits the 84 px of its place. **Page 28** loses its lines. **Page 33** balances its lines.
- **A field grows with its text** (page 19). In a list over a glow the pages that ask take the ink, not the grey. On page 21 the ratio goes under a name it does not fit beside.
- The whole name as a big shape is left out: in one column no place is free of words.
- A desktop zoomed to 200 per cent gets this form too, so the text can always be made larger.

In dark mode only the parts around the pages turn dark. A page is paper: it looks the same in both.

## 10. The board, the viewer, the long page and the paper

**The board: stage 04, "Brand Book".** It is there as soon as one of the nine brand nodes holds something, and then with all its cards. A chapter's card shows its opener: the numeral reads at any zoom, and the crop of the symbol tells the chapters apart.

<!-- prettier-ignore -->
| Card | Name | Place (board px) | Size | Opens at |
| --- | --- | --- | --- | --- |
| `book` | Brand Book, 25 pages | 3400, -135 | 794 x 539 | page 1 |
| `book-brand` | 01 แบรนด์ / 01 Brand, 7 pages | 4250, -135 | 320 x 242.5 | 3 |
| `book-logo` | 02 โลโก้ / 02 Logo, 6 pages | 4626, -135 | 320 x 242.5 | 14 |
| `book-colour` | 03 สีและตัวอักษร / 03 Colour and type, 9 pages | 4250, 161 | 320 x 242.5 | 26 |
| later | 04 ใช้งานจริง / 04 In use | 4626, 161 | 320 x 242.5 | 35 |

- Measured on today's board with four cards of these sizes: nothing overlaps, and the two rows end on one line. The place of 04 stays empty and has no outline until its first page is in. The counts are read from the list.
- `CanvasNode`, kind `artifact`, `pad: "media"`; the cover is `size: "custom"` with a node width of 794. A card draws one live page at 1280, scaled, with the light hairline of the viewer's pages (`border.control-hover`), hidden from a screen reader and out of the Tab order.
- **Under the page, one line,** the first that fits: `card.check`, `card.missing`, `card.draft`, `card.filled`.
- **Edges:** three into the cover, from Typography, Colour and Logo mark in that order from the top, meaning "derived", no label. The chapters are parts of the book and have none.
- **First view:** measured in all 15 states of the run at 1280, 1440, 1920 and 360 px, every card is whole. Only N10 changes its zoom, by .01 at 1280 and .07 at 1920. When every step is done, a wide board frames these four cards (zoom .50, .60 and .91). A phone keeps today's first view: the cover is not whole there.
- The words around the board that say "guidebook" say "Brand Book". They stay links to the long page. The cards open the viewer.

**The viewer:** `Dialog size="viewer"`, named by `of`; a long name ends with an ellipsis.

<!-- prettier-ignore -->
| Control | Where | Notes |
| --- | --- | --- |
| Previous, next | centre of the foot | `Button` icon only, 40 px. Off on the first and the last page; when the one with focus turns off, focus goes to the other |
| "6 จาก 25" / "6 of 25" | between them | A screen reader hears `countLong` after each turn |
| The list of pages, new | end of the foot, before Print | `Select` in a box of 208 px, its name `jump`. Groups are the chapters, an option is "6 ตลาด", an opener "3 แบรนด์"; one that asks ends with ", ยังไม่มี". Typing 25 finds page 25 |
| "ไปที่{node}" / "Open {node}" | start of the foot | By section 5. Closes the viewer and opens that node's step |
| Download | start, on 16 only | Its sentence beside it, or under it when there is no room |
| Print | end of the foot | On every page. Prints the whole book |
| Close | top end | Today's X, and Escape. Focus goes back to the card that opened it |

- **Keys:** left and right arrow turn a page, Home and End go to the first and the last, and new, PageDown and PageUp go to the next and the previous opener, as in the prototype. Never with Ctrl, Alt, Shift or Command, and not while the list is open.
- **Swipe:** one finger, 48 px or more across, and at least 1.5 times further across than down. The stage lets the browser keep scrolling down and pinching.
- A page is replaced at once, at its top. Nothing slides or fades, so there is nothing to switch off for reduced motion. Opening puts focus on "next".
- When a step of the run ends while the viewer is open, the page changes in place and its number stays.
- **Size:** as large as the stage lets it, less 1 px in height, so a whole page shows no scroll bar. Measured: 978 px wide in a window of 1280 by 800 (small type 12 px), 1138 at 1440 by 900, 722 at 1366 by 640 (9 px). It stops shrinking at 720 and the stage scrolls. Under a room of 720 the phone form takes over.
- **Under a 1024 px window the foot is a stack:** the page's buttons over the full width with the sentence under them, the pager and the list in one row, then Print as a ghost button. Under a 720 px high window the stage's padding goes from 16 to 4 px.
- While the viewer is open it keeps a copy of the whole book, shown on paper only and hidden from a screen reader. Each outline of the logo stands once in the document and the pages point to it (`<use>`), so a copy costs little: the mock, with the logos of four brands, is under 240 kB.

**The long page** is today's address, with the same sign-in and access notices. Header: "Brand Book", the name, Print as `primary`, "กลับไปที่กระดาน" as `secondary`; new under it, a row of links to the chapters. Pages up to 1120 wide, 32 apart, a page's buttons 12 under it at its start edge. On screen each page has the light hairline of the board's cards around it (`border.control-hover`): on the app's own ground the edge of a light page cannot be seen, nor in dark mode that of a book with no colour yet. Under 16 stand the download and its sentence, under 8 a line that asks the person to take a real customer's name out before they print. At the end, Print and Back again. Every page has one heading, `h2`, in the viewer `h3`. On 16, 18, 27, 29, 31 and 32, which draw no title, it is the page's name for a screen reader alone (`.sr`). On 15 it is the brief, or the label where there is none. On 23 it stands before the drafts in the document. "ไปที่{node}" is a link, `/business/<id>?step=<node>`: the board reads it once from its closed list of ids and ignores anything else.

**Print,** tried in Chromium from the mock:

<!-- prettier-ignore -->
| Rule | Seen |
| --- | --- |
| `@page { size: 1280px 800px; margin: 0 }`, one page on each sheet | 25 sheets of 960 by 600 pt, from a 1328 px window and from a 390 px one; 24 for the clinic, which did not answer page 6 |
| A page is 799.5 units high on paper | no empty sheet between two pages |
| `print-color-adjust: exact` on the page | grounds, glows and swatches print with "background graphics" off |
| Pages that ask, and their lines in the lists, are left out | an empty project gives 2 sheets, contents and page 51, still numbered 2 and 25 |
| On A4 the whole page prints, with a white band over and under it | 25 sheets, no edge cut |

- No header, button, note, link, hairline or scroll bar on paper; the app's own header is hidden, and the page's own ground turns transparent, else dark mode prints a dark band.
- Beside Print, on screen: `print.check` when a chapter is out of date, `print.empty` when a page is left out. Neither stops the person.
- If the picture has not arrived, Print waits for it, 3 seconds at most. The PDF is named "Brand Book {name}" by the page's title, set just before the print window opens and put back after.
- **Download:** a link in the shape of a button to the draft's own address, with the name of `logo-export-1`. The route checks access again.

## 11. What passes from the record to the pages

The nine points that stood here in version 2 are built. Version 3 adds or changes these values of the record; the names are the contract between the two halves of section 12.

<!-- prettier-ignore -->
| Value | What it says | Section |
| --- | --- | --- |
| `line` of a `BookRun` | a line starts at this piece: on the `sheet`, on the `phone` or on `both` | 6 |
| `high` of a `BookText` | a tone mark stands on a vowel in the first stretch, so the text starts 12 units lower under a label | 6 |
| `cut` of a note | counted as running text; a note of page 4 has a second step, 16 in four lines | 6, 7 |
| `set.words` of `personality` | the words without the comma at their end, counted with half a size between two and nothing after the last; one `phoneSize` for all | 7, 9 |
| `close` of `doNot` | the ground of the last cell and the ink on it | 7 |
| `tall` of the pairs of `reads`, and its corners | with up to three pairs every one is tall, and the end corners are those of the last field | 7 |
| `share` of the fields of `colours` | null unless background, text and main colour all stand | 7 |
| `row.nodes` of `history` | the first step alone | 5 |
| `text` of a row of `typeSizes` | always fits its row, so no row is cut | 7 |
| `phoneSize` of the typed name of `doNot` | 17, 15 or 13 | 9 |

## 12. Builder tasks

`E` is `packages/intent-engine/src/business/`, `X` is `packages/design-system/src/examples/`, `W` is `apps/web/app/`.

**Built:** the record and the 25 pages with the long page and print (B1 and B2 of version 2). **Still to come:** B3, the board and the viewer (`X/brand-book-viewer.tsx` and its stories, `X/business-graph.ts`, `X/business-board.tsx`, `X/next-step.ts`, `W/business/[projectId]/page.tsx`, `ProjectBoard.tsx`; rows 9, 10, 12, 14), and after it B4, the old book goes (`E/brand-book.ts`, `X/guidebook.tsx`, `E/guidebook.ts`, the examples that draw them, unused words).

**Version 3 is built in two halves, the record first.** The record is `E/book-fit.ts`, `E/book-pages.ts` and `E/book-ring.ts`. The pages are `X/brand-book-*.tsx`, `X/brand-book-text.ts`, `X/brand-book-logo-kit.ts`, their stories and audit, and `packages/design-system/src/recipes/book.css`. No new words are needed. F and S are the visual sign-off; P, fit and paper the early read. "Built" is what the task for the early read has done already, on a branch of its own.

<!-- prettier-ignore -->
| Point | Section | The record | The pages and the stylesheet |
| --- | --- | --- | --- |
| F01, S02 | 7, page 11 | the count of the row, no comma. The count of the early read (44 units after each word and 9 between) goes | `.traits`: no wrap, no gap, half a size before the second and the third; the words, the line and the bars at 144, 271 and 319 units |
| F02, F03, S03 | 6 | `phrase-first-2`, the size, the lines of both forms | a piece with its `line`; our own sentences hold the space before ๆ; the words of 11 and the typed name of 22 are drawn in pieces |
| F04, F05 | 5, 7, page 23 | one step in the row | no brief for an older pick, 33 and 21 with five columns; the row stays in its column in every state |
| F06 | 2, 9 | | the row that fits, its places to break; on a phone its whole width; the label on the phone's cover wraps |
| F07, P7 | 2, 7, page 22 | the ground and the ink of the last cell | the last cell over two places when there are seven, and the corner's ink from it |
| F08, P8 | 2, 7, pages 27 and 29 | the numerals, the tall pairs, the corners. With two pairs the end corners are the last field's, not the main colour's | up to three pairs in one row |
| F09 | 7, page 33 | the text of each row | |
| F10, paper S10 | 6, 7, page 4 | the count and the second step of a note | the start of the notes with one in four lines; the sentence about the rest in a span of its own, off on paper and on a phone; the box .15 em higher |
| F11 | 6, 7 | `high` | 12 units under a label; page 11 with F01 |
| S01 | 7, page 31 | | the bar of rule 1 |
| S04 | 7, page 6 | the numbers of the ring | |
| S05 | 10 | | the hairline around a page |
| S06 | 2 | | an id is one piece |
| S07 | 5 | | on screen only, and the bare chapter on paper |
| S08, paper S2, S6 | 5 | | the cover while the logo is read, the empty places, a picture that cannot be read (drawn as a sentence of ours), the 4 seconds |
| S09 | 9 | the steps of the typed name | the head, the balance of page 33 |
| S10 | 7, page 22 | | the tilt |
| S11 | 4 | | the rim of the picture |
| P5, fit S10 | 7, page 15 | | the caption of what they sell |
| P9 | 7, page 34 | built: one text, two rules. New: 300 units for the text or for both lines, 288 under a high mark | the title, the text in the value for dark |
| P10, fit S5 | 7, page 11 | built: an answer over 960 units is cut | the foot says so |
| fit S7 | 7, pages 1, 5 and 31 | built: the last steps. A project's name of more than 60 letters never reaches 1 or 5, they ask (D12). New: the sample letters where a name does not fit the bar of 31 | "Brand Book" at 40, on a phone 21 |
| fit S8 | 7, page 30 | built: 180 units. New: the steps 34, 30 and 27 | |
| fit S9 | 7, page 15 | there: `sumTop` | `.sum` reads it; the label is the page's name |
| paper S8 | 10 | | one heading on every page |

**What the tests of version 3 must hold:** the rows of `mock/phrase-first-2.mjs`, and over every recorded Thai text at every step no line that starts inside a word or with ๆ, or ends on a linking or a small word. The audit reads the lines as they are drawn against the lines of the record, and the ink and not the line box: no mark on the label over it. It fails on a line that ends in an ellipsis unless the record calls that text cut or it is the brand's name in the head or the foot. The 20 recorded drafts of a personality stand on one row. New stories, Thai and English: a pick from an older round, a logo being read on a sheet and on a phone (the name before and after at one size and place), a project name of 120 letters (1 and 5 ask, 30 and 31 hold it), a Latin name alone, two pairs. One fixture brand gives its answers without spaces.

**What the tests must hold, from version 2:** the ratios of section 3 for the five colours and for a grid of all colours; no text under 4.5 on the lightest and the darkest pixel under it, in a play for each page, both languages, both forms, with and without a cut logo; no text under 14 units (13 px on a phone), past an edge, swallowed by its field or over another; the word "ฉบับร่าง" whole beside the longest name; one state of each kind on 4, 5, 16, 18 and 28; a project with one answer; `page.pdf()` sheets equal the pages that hold a value.

## 13. The four made-up brands

Test data, in the mock's `BRANDS`. Nobody gave these answers.

<!-- prettier-ignore -->
| | Tea | Food stall | Clinic | Night Desk |
| --- | --- | --- | --- | --- |
| Shows | the owner's picture: symbol over name, four drafts, four other brands' colours | a name of 57 characters, a colour typed in, near-black ink, no other colours | a logo that is the name alone, a pale colour, two answers left out | English, Latin letters only, a colour close to black, a logo with its symbol beside the name |
| Name | หมอกเช้า | ร้านก๋วยเตี๋ยวเรือโบราณสูตรคุณยายริมคลองบางกอกน้อยสาขาสอง | ก้าวพอดี | Night Desk |
| Colour, greys, background | `#5A7D61`, warm, off-white | `#FF6A00`, middle, white | `#BFDDF0`, cool, off-white | `#1B2A4A`, cool, off-white |
| Core idea | เช้าบนดอย บนโต๊ะทำงาน | รสเดิมของคุณยาย ในชามเล็กริมคลอง | กลับไปเดินในแบบของคุณ ไม่ใช่แบบในตำรา | Your books, closed by morning |

The logos are shapes drawn by hand in code and cut into outlines with the function of ORV-375 as it stood at 18:45, so the mock holds the same kind of data. Their label reads `fixture/drawn-by-hand-1`. No AI was called.

## 14. Pictures and what was checked

In `docs/specs/ORV-361/mock/`: `target-pages-same.jpg`, `target-pages-changed.jpg` (the owner's); `pages-tea-th.jpg` and `pages-night-en.jpg`, all 25 pages; `pages-hard-colours.jpg`, pages 1, 3, 4, 18, 27 and 29 in the three hard colours; `states.jpg`, empty, draft, out of date, and a logo that could not be cut; `phone.jpg`, three pages in the phone form; `print.jpg`, the first two sheets of the PDF; `screens.jpg`, the board and the viewer on the real components. The numbers over the pages are those of the prototype.

New in version 3, the built pages before and with the change put in, by the numbers that are printed: `thai-lines.jpg`, where Thai lines end, on a sheet and on a phone; `high-marks.jpg`, the marks and the labels over them, with page 9; `single-pages.jpg`, the states and pages that were not drawn before; `phone-3.jpg`, the same on a phone. All brands are made up, all logos drawn by hand in code.

**By script, for version 3, on the built pages with the change put in:**

- **Lines:** 228 texts of 13 books, on a sheet and on a phone. All drawn as the record chose them, none wider than its place, and what a person copies is the typed text. The rule alone, over 468 recorded Thai texts at 119 line lengths: 58,260 line ends, no letter lost, no line that starts with ๆ, none too wide, none that ends on a word that holds the next.
- **Room under a label,** read from the pixels of 23 pages: as built 5 touch it on a sheet and 1 on a phone, now 4 units and 8 px stay free at the least.
- **Page 11:** the 20 recorded drafts and five sets of our own stand in one row, the widest 1173 of 1178 units.
- **The cover while the logo is read, and after:** the name and "Brand Book" on the same pixels, on a sheet and on a phone, with a symbol and with a name alone.
- **The last cell of 22** for 896 logo colours, and **row 1 of the foot** in every state and both languages against the room of each page.

**By script, on the pixels of the mock (version 2):** 98 books, 2,450 pages. The four brands in both languages and all four states, on a sheet and at the width a 360 px window gives; five more colours (red, yellow, violet, black, blue); a logo that could not be cut; the picked draft in the last column; the longest texts the board can hold; colours without an answer; the culture lines. **0 findings:** no text under 4.5 to 1 (lowest 4.58), none under 14 units on a sheet or 13 px on a phone, none past an edge, swallowed by its field or over another. Earlier runs caught, and the rules above now hold: white type over the light of a cover without a symbol (3.19), and the English label of the logo running out of its field.

**By script, on the real components:** the board in 15 states at four widths, the viewer at nine sizes, its keys and its list of pages.

**Rules only, not drawn:** chapter 04. The other states of that list were seen on the built pages, at the visual sign-off or now.

**Not tried:** Safari and Firefox, a real printer, a screen reader, live pages in the viewer and on the cards (`screens.jpg` holds pictures of them). The visual sign-off found that D2 holds for real AI drafts.

## 15. Visual QA

- [ ] Pages 1, 18 and 27 beside the owner's pictures: same grounds, same places, same weight.
- [ ] Each brand, both languages: one start edge, no word on a line's edge or under a symbol that it cannot be read on, no clipped Thai mark, no mark on the label over it, no line that ends on a small word or inside an expression, in a brand that types spaces and in one that does not.
- [ ] The name on the cover and page 5 never breaks inside a word.
- [ ] Every draft page says who made it and what it waits for; no page of a drafted book gives an order about the name or the logo.
- [ ] The book opened with a slow picture: the cover's name keeps its size and place when the symbol comes, on a sheet and on a phone, and no page says that a symbol cannot be told apart before that is known.
- [ ] A logo picked before the positioning is agreed to, a pick from an older round, a colour before the personality, a Latin name that is the whole logo: pages 13, 14, 15, 17 and 19 as printed.
- [ ] No line of ours ends in an ellipsis, in either language.
- [ ] A page that asks has no swatch and no picture, and is not in the PDF; the numbers in the contents are those on the sheets.
- [ ] The clinic: the whole name, never cut, on 1, 3, 4, 7, 14 and 26. The navy brand: a line between navy and black wherever they touch.
- [ ] The board at zoom .5: the openers are told apart. In English "03 Colour and type" fades out before its count at zoom .6.
- [ ] The viewer at 1280 by 800, 1366 by 640, 1024 by 768 and 360 by 800, light and dark: the page is whole with no scroll bar, or scrolls; the pager keeps its place.
- [ ] Printed once in colour on A4 from Chrome and Safari.
- [ ] No violet or lime of ours inside a page.

## 16. For the main session

D1 to D7 are accepted (2026-12-25, spec v4). D8 to D13 are where drawing the findings asked for more than they said. **They are accepted as drawn (2026-12-25, 10:35), and with them:**

- **One end edge on page 23 too:** the brief of its last column ends at .960, in Thai and in English, with four columns and with five.
- **Every paper takes the sheet form** (paper S4), however narrow it is.
- **Print waits for the pictures** (paper S5): until each one of the book has come or failed, 15 seconds at the most, and its button says so meanwhile. After that it prints what is there.
- **The board opens the step that a page names** (P2): `?step=` with an id of the board's closed list, and nothing else.
- **The rows of ORV-376's `thai-keep-2`** ("อยากแขวน", "น้ำผึ้ง", "ของตัวเอง" and "อุ่น ๆ" whole, a line that may end on "อาบน้ำ") are rows of `phrase-first-2` too, so one rule holds for all 51 pages.

- **D1. Row 7 of the spec and the logo's label.** The row says model ids stand once at the end; your list says on each page with a logo. This design does both: rule ids and text models once on page 51, the logo's model on each page that shows it. The row needs that half sentence.
- **D2. Page 16 stands on the brand's background** with the picture's white let through, and not on a white page. It keeps the prototype's ground. If a real draft's white shows as a square, the fallback is a white page.
- **D3. A logo that is the name alone on pages 4 and 7** stands under the text, and not behind it where your list puts the symbol: letters behind letters could not be read.
- **D4. The grounds change places** for a pale and a very dark colour (section 3). Row 15 says the ground of the same page in the prototype; the page keeps its grounds, not their order.
- **D5. The list of pages in the viewer** and PageDown to the next chapter are more than row 10 asks. With 25 pages, and 51 later, paging alone is too slow.
- **D6. Titles are 40 on every page,** by your decision. The prototype has 62 on page 22 and 48 on page 51.
- **D7. "ฉบับร่าง"** stands on settled pages too in the owner's pictures. By your decision it now shows only while a page has a mark.
- **D8. The record chooses the Thai lines,** and the browser no longer balances them. With the linking words alone, the browser still broke "ชาอู่ / หลง" and left "เขียน" on a line of its own.
- **D9. There are more lists than the linking words.** Those alone leave a line that ends on ยัง, มี or ใช้, or inside "ขนมไทย", "ตัดสินใจ" and "ส่งถึงบ้าน". ใจ left the small words, for it closes the word before it. Tried on 536 everyday and loan words of small businesses, placed in a stretch too long for its line: with the linking and the small words alone 200 could be parted, now 42, nearly all a verb and its object ("ล้าง / จาน").
- **D10. Large type on a phone gets smaller,** on pages 4 to 8 from 39 to 50 px on average to 31 to 38. A stretch that breaks reads worse than a line set smaller.
- **D11. A text with high marks starts 12 units lower and its box keeps its height.** The finding asked for 10 and a box 10 less high. Measured, 10 leaves 2 units on page 6 where the label has a low vowel of its own, and no size has to change for 12.
- **D12. A project's name of 61 to 120 letters never stands on the cover or on page 5** (fit S7). The board takes the form's name for the brand's only up to 60 letters (`draft-values-1`), so both pages ask for the name, as drawn. The steps that the early read's task added can stay: very wide names need the first of them. So long a name is read in the scene of 30, stands in the bar of 31 as sample letters, and is cut in the head and the foot.
- **D13. A note in four lines at 16** ran into the foot of page 4 when it was drawn, so the notes start 10 units higher then.
- **No question of look, settled above:** paper S4 (paper narrower than 720 px takes the phone form and cuts it; the sheet form belongs on every paper), paper S5 (Print gives up after 3 seconds while a picture may still be on its way), P2 (the board does not read `step` yet).
