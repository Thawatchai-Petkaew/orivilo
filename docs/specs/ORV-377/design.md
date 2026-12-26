---
issue: ORV-377 (https://tpetkaew.atlassian.net/browse/ORV-377)
spec: docs/specs/ORV-377/spec.md
version: 1.5
---

# ORV-377 design: seven pages of the Brand Book, ready to build

The owner chose the subjects and the look from pictures on 2026-12-24 at 18:11 ("ใช้ตามภาพเลย"): `/mnt/project-files/brand-book-51/9-pages-changed.jpg`, a file in the planning thread's shared folder. The same pages are in git as `docs/specs/ORV-361/mock/target-pages-changed.jpg`, on ORV-361's branch. This record puts those pages on the frame of ORV-361, gives every measure, and decides what stands when something is missing. Section 5 lists what differs from the pictures.

- `mock/seven-pages.webp`: the seven pages of the made-up brand หมอกเช้า, and two of an English brand
- `mock/other-brands.webp`: no mood board, no brand words, a logo that is the name alone, the longest texts
- `mock/words-on-pictures.webp`: page 37 on nine pictures
- `mock/recorded-drafts.webp`: core ideas and personalities that AI really gave, with four other palettes
- `trial/pages.mjs`: the source of every measure below. It is a reference and not product code. `trial/text-on-picture.mjs` is the rule of section 3

## 1. What the seven share

**The frame** is ORV-361's and nothing here changes it: 1280 x 800 units, one sheet on paper, a column under 720 px, the four corners, the type steps, the typefaces, the words of the foot. All seven pages have `section: "inUse"`, chapter 04, and take their ground by the names of ORV-361 and ORV-371: `photo` is a picture over the page, `paper` the brand's background, `ink` its dark ground, `violet` its main colour, and `panels` a page of several fields. `BookSection` with `inUse`, and `BookGround` with `photo`, come with ORV-371. On ORV-361's branch (`b4e4779`, read on 2026-12-25) neither is there, so where ORV-371 is not in the base yet, this card adds the two by the same names. The one new key of the record is `photos` (below).

**Two nodes are not on that base either:** `look-feel` (ORV-370) and `verbal` (ORV-376) are no `BookPageNode` yet. The first PR leaves them out of `nodes`, and page 38 out of the list. The second PR adds them with the names those cards give their nodes. The functions that make a page's value take the pictures and the brand words as arguments that may be null, so the second PR only hands them over.

**Use what is there:** a text and its steps go through `bookSetIn` with a room of `BOOK_PAGE_BOXES`, the line height through `bookLeadOf`, a page through `Frame`, `FootRow` and `Drawn` (`brand-book-page.tsx`, `brand-book-art.tsx`). Where those measure another line height than the tables below, theirs holds. A box below is `[x y w h]` in units.

**Rounded things, square fields.** The book's own fields stay square and touch. What has a corner radius is a thing on the page: a photograph, a phone card, a browser window, a post, a tile, a swatch. The owner's pictures have them so. The radius is 22 for a photograph, a post and a tile, 20 for the window, 16 for a swatch or a typeface card. Only the window has a shadow.

**Colours** are the brand's, under ORV-361's names:

| Here       | ORV-361                                    | Used for                                                                                           |
| ---------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| signature  | `signature`, with its ink                  | The ground of 40, the left of 50, chips, buttons, the first post                                   |
| on dark    | `signatureDark`, with its ink              | The app icon's tile, the foot of the second post, icons on dark                                    |
| dark       | `dark`                                     | The ground of 39 and 49, the third post. A card on it is `dark` with 5 % white                     |
| canvas     | `canvas`                                   | The ground of 38, 42 and 50, the page inside the window. The window's bar is `canvas` with 8 % ink |
| ink, grey  | `ink`, `grey`                              | Words. Small words on the window's bar need 4.5:1 there too                                        |
| deep field | `signature` to `deep`, a radial, see below | Where a picture would stand                                                                        |

**The line** is `book-line-1` (ORV-376): the first key message of at most 30 letters, with none that short the shortest one, with no brand words yet the core idea.

**Where a line may end** is ORV-361's rule for Thai, and this card adds none. Two things hold on top of it: a number stays with the word it counts ("5 นาที"), and a word with a hyphen or a word of the personality moves to the next line whole ("Hands-on", "อบอุ่นแบบเป็นกันเอง"). The trial knows only the browser's word list. With the drafts that AI really gave, that list still ends lines inside an expression ("ของ / จริง", "ตัว / เอง", "เรื่อง / เดียว"), so nobody copies its breaks.

**How far apart the lines stand.** In Anuphan a tone mark over a vowel reaches 1.094 em over the line ("นี้") and a vowel under a letter 0.297 em below it ("ผู้"). Under 1.39 the two touch. So a Thai heading takes a line height of 1.44 on every page here, a Latin one the value in its table. Body text in Sarabun needs 1.62 (1.250 and 0.344). Should ORV-361 give the book other typefaces or its own line heights, those hold.

**A text too long for its last step** (`cut-1`) ends after its last whole word that fits, with "…". It happens only to a text far longer than any draft, on pages 39, 40, 42 and 50. The whole text stands on pages 4, 5 and 13.

**Where a picture would stand** when the brand has no mood board: a deep field, which is `signature` at its centre and moves to `deep` at its edges, away from the light of its ink. So words on it never read worse than on the plain colour. On it stands the symbol, very large and cropped, in the signature's ink at 17 % (22 % in the window of 40, 24 % in the post of 42). No word stands on the symbol. A logo that is the name alone has no symbol: then the name stands there whole, or the field stays empty.

**Which picture stands where** (the picked mood board of ORV-370, in its order): 37 and 39 the first, 42 the second, 40 the third, 38 all three with the third large. So no photograph fills two pages in a row. A picture that was not drawn is replaced by the first one.

**The logo** comes in the pieces of ORV-375: whole, symbol, name. On `canvas` it takes the signature where the signature has 3:1 there, else the ink. **Where it is small** (`logo-room-1`): the whole logo stands only where its name can be read, which is at least 9 units of width for each letter of the name, counted as in `book-line-1`. Else the symbol stands there alone. It decides on pages 37 and 42. Should ORV-375 give the logo a smallest width of its own, that one decides instead. Its label at the foot is ORV-361's (`art`). With no logo picked, the name stands in its place in the heading typeface, tiles with a symbol are left out, and so is the label.

**A photograph from AI says so on the page** (`photos: true` in the records of 37, 38, 39, 40 and 42). These pictures look like photographs of a real place, product or person, and the book goes to people who never saw the board. So the label `photos` of section 4 stands at the foot, in the row of the logo's label and before it, 28 apart, in the same size and paint. On page 38 it stands there alone. It is there whenever one of the pictures is, on the screen, on paper and in a column, where the two labels stand under each other. A page in its form without a mood board has no picture and no such label. Its words are those of the mood board, `business.mood.pictureLabel` (ORV-370, ADR 0018), so there is one label for the same thing and not two.

**A sample is not a control.** The menu, the button, the tab and the bubbles are plain text, outside the tab order, and nothing in them can be pressed. A screen reader meets the label that says "sample" before it meets the sample. A photograph carries the text alternative of the mood board.

**Marks.** `nodes` below is the list with the main value first. A node that holds nothing yet is passed over, so a page without its mood board is marked by the next node that fed it.

## 2. The pages

### 37, the brand's main picture

```ts
{ id: "main-picture", proto: 37, section: "inUse", ground: "photo",
  nodes: ["look-feel", "verbal", "core-idea", "logo-mark", "color"], asks: "core-idea", art: "logo",
  photos: true }
// value: line, picture | null. Null when there is neither a key message nor a core idea.
```

| Part                 | Box                                      | Type                                                                                       |
| -------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------ |
| Picture 1            | The whole sheet, cropped from its centre |                                                                                            |
| The line             | `[51.2 118 800 352]`                     | Heading, steps 92 76 62 52 44 36 30, line height 1.44, Latin 1.2                           |
| Whole logo, one tone | Right edge 1216, bottom 704, 160 wide    | 230 wide when the logo is more than 1.8 times as wide as it is high. The symbol alone: 110 |

- **Paint of the words, the logo and the corners:** section 3, once for the head and once for the foot. With both labels the foot's row starts at about 504, with the logo's alone at about 980.
- **No mood board:** a deep field with its centre at 72 % and 46 %. The symbol is 800 wide, its right edge at 1490, its top at -225. The line's box is 620 wide, so no letter meets the symbol. With a name alone there is no symbol, the box is 800 wide and the name is 380 wide at the foot.
- **Phone:** the sheet is 4:5 with the picture over all of it, the line at the top and the logo at the foot. The rule of section 3 is asked again for this crop.

### 38, the picture style

```ts
{ id: "picture-style", proto: 38, section: "inUse", ground: "paper",
  nodes: ["look-feel", "color"], asks: "look-feel", photos: true }
// value: pictures (1 to 3), look (3 to 5 words). Null without a mood board.
```

| Part           | Box                                                                           | Type                                                                                                                                                                                                                                                                                        |
| -------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Title, lead    | `[51.2 150 352]`, 14 between them                                             | Heading 40, lead 21 in `grey`                                                                                                                                                                                                                                                               |
| The look words | Under the lead, 34 below it, one under another, 12 between them               | Heading 27 in chips of the signature, padding 9 24 11, radius 28. All take one step: 27 24 21 18. At 18 a word may take two lines: five words of 40 letters then end at 668 of 704. A word with no space in it breaks where the chip ends, and a word that needs a third line ends with "…" |
| Pictures       | `[440 102.4 480 601.6]`, `[940 102.4 288.8 290.8]`, `[940 413.2 288.8 290.8]` |                                                                                                                                                                                                                                                                                             |

- **No mood board:** the page has nothing to show, pictures or words. It keeps its place in the list, asks for the mood board, and is not printed (ORV-361 row 2).
- **Two pictures:** the second box is 601.6 high. **One:** `[440 102.4 788.8 601.6]`.
- **Phone:** title, lead, the words in rows that wrap, the large picture at 4:5, the other two side by side as squares.

### 39, messages to customers

```ts
{ id: "customer-messages", proto: 39, section: "inUse", ground: "ink",
  nodes: ["verbal", "core-idea", "positioning", "name", "look-feel", "logo-mark", "color"],
  asks: "core-idea", art: "piece", photos: true }
// value: notice, reply { from: "doubt" | "hello" | "positioning" | "idea", text }, picture | null
```

`notice` is the first key message, else the core idea. `reply` is what the brand says to a customer who hesitates (`doubt` of the four voice samples of ORV-376), else its first words to a customer (`hello`), else the positioning, else the core idea. It is never the sample `offer`. **The positioning speaks here only whole:** when it does not fit at the smallest step (from about 165 letters), the core idea takes its place, so no message to a customer ends in "…". The customer's line before it is ours and fits what follows: section 4.

| Tile         | Box                         | What is in it                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------ | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Notification | `[51.2 102.4 660 290.8]`    | Picture 1 with black at 20 % over it. A white card 484 wide, 88 from the start, centred in height, radius 26, padding 20 22, gap 18: the symbol on the signature in a tile of 66 (radius 17), the name in 21 on one line (a longer one ends by `cut-1`), `notice` in 18 on at most three lines                                                                                                                     |
| Browser tab  | `[731.2 102.4 497.6 290.8]` | On the signature. A page on `canvas` that starts 48 in and 84 down and runs off the end and the foot, radius 18 at its first corner: symbol 26 and the name in 18, under them the address bar with "ตัวอย่าง ยังไม่มีเว็บไซต์นี้จริง"                                                                                                                                                                              |
| App icon     | `[51.2 413.2 330 290.8]`    | On `signatureDark`. The symbol on `dark` in a tile of 168, radius 40                                                                                                                                                                                                                                                                                                                                               |
| Chat         | `[401.2 413.2 827.6 290.8]` | On the card colour. At `[40 26]` in it "ตัวอย่างข้อความ ไม่ใช่บทสนทนาจริง" in 18. The customer's line at the end, on the signature, in 21. 20 under it the reply on `canvas`, at most 668 wide, body steps 27 24 21 in 620 x 108 at line height 1.62, which holds the 160 letters a sample may have, with the symbol on the signature in a circle of 52 before it. Bubbles: radius 24, the corner at the speaker 6 |

- **No mood board:** the notification stands on a deep field with the symbol 520 wide at `[70 -60]`.
- **A name alone:** no tile in the notification, no app icon, the chat takes the whole row, and the circle before the reply is plain.
- **Phone:** the four tiles one under another at full width. The card in the first keeps 20 from each side.

### 40, a sample website

```ts
{ id: "sample-site", proto: 40, section: "inUse", ground: "violet",
  nodes: ["verbal", "core-idea", "positioning", "look-feel", "logo-mark", "color"],
  asks: "core-idea", art: "piece", photos: true }
// value: line, text | null, picture | null
```

`text` is the first key message that is not the line, else the positioning. The positioning again only whole. With neither, the line and the button stand alone.

| Part      | Box                                                              | Type                                                                                                                                                  |
| --------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Window    | `[130 102.4 1020 601.6]`, shadow 0 30 70 of black at 27 %        | On `canvas`                                                                                                                                           |
| Its bar   | 46 high: three dots of 13, the address 460 wide on white         | 16: "ตัวอย่าง ยังไม่มีเว็บไซต์นี้จริง"                                                                                                                |
| Its head  | 76 high, 40 from each side                                       | Symbol 36 and the name beside it, the name alone at 29. Three menu words in 18, 32 between them                                                       |
| Words     | `[40 122 440 480]` in the window, centred in height              | The line: heading, steps 58 48 40 34 28 24 in 440 x 232, line height 1.44, Latin 1.25. Then `text` in 21, `grey`, at most four lines. Then the button |
| Picture 3 | `[504 122 516 480]` in the window, radius 20 at its first corner |                                                                                                                                                       |

- **No mood board:** a deep field with the symbol 620 wide at `[60 -20]`. A name alone stands whole in the middle, 300 wide.
- **Phone:** the window takes the width. The menu words are left out. Logo, line, text and button come first, the picture under them at 4:3.

### 42, social posts

```ts
{ id: "social-posts", proto: 42, section: "inUse", ground: "paper",
  nodes: ["verbal", "core-idea", "identity-frame", "look-feel", "logo-mark", "color"],
  asks: "core-idea", art: "logo", photos: true }
// value: line, second, third | null, picture | null
```

`second` and `third` are the two shortest key messages that are not the line. With no second one, the three words of the personality stand there.

| Part        | Box                                                              | Type                                                                                                                                                                                   |
| ----------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Title, lead | `[51.2 104]`                                                     | Heading 40, lead 21 in `grey`: "ตัวอย่าง ยังไม่ได้โพสต์จริง"                                                                                                                           |
| Post 1      | `[51.2 228 379.2 472]` on the signature                          | The line: heading, steps 50 42 36 30 26 22 in `[36 36 307 250]`, line height 1.44, Latin 1.28. The whole logo 112 wide (a wide one 180), the symbol alone 64, 36 from the start, 34 up |
| Post 2      | `[450.4 228 379.2 472]`: picture 2 for 328, then `signatureDark` | `second`: heading, steps 33 28 24 21 in 246 x 110, line height 1.44, Latin 1.34. The symbol, 54 wide, at the end                                                                       |
| Post 3      | `[849.6 228 379.2 472]` on `dark`                                | `third` in `signatureDark`: heading, steps 36 32 28 24 in `[36 36 307 300]`, line height 1.44, Latin 1.34. The name 160 wide in `canvas` at the foot                                   |

- **No third message:** post 3 is the whole logo in `signatureDark`, 236 wide, in the middle, or the symbol alone, 150 wide.
- **No mood board:** the top of post 2 is a deep field with the symbol 470 wide at `[-46 -50]`. A name alone stands there whole, 250 wide, and `second` takes 317.
- **Phone:** the three posts one under another at full width, each 4:5.

### 49, icons in the brand's colour

```ts
{ id: "icons", proto: 49, section: "inUse", ground: "ink", nodes: ["color"], asks: "color" }
// value: nothing of its own. The colours come with the page, and the foot says "ได้จากกฎ".
```

| Part  | Box                                                          | Type                                                                                             |
| ----- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| Icons | `[51.2 115]`: four by four tiles of 132, 16 apart, radius 20 | Lucide at 46, stroke 1.9, in `signatureDark` on the card colour                                  |
| Words | `[720 250 470]`                                              | Heading 40. Lead 21, 16 under it. "ไอคอนฟรีชุด Lucide ชุดเดียวกันทุกแบรนด์" in 18, 26 under that |

- **The sixteen,** in this order, all in `lucide-react` 1.52.0: `house`, `shopping-bag`, `package`, `truck`, `clock`, `calendar`, `map-pin`, `phone`, `message-circle`, `mail`, `heart`, `gift`, `credit-card`, `search`, `user`, `globe`.
- The icons are decoration for a screen reader. The words beside them say what they are.
- **Phone:** the words first, then the icons four in a row.

### 50, the brand on one page

```ts
{ id: "one-page", proto: 50, section: "inUse", ground: "panels", split: true,
  nodes: ["logo-mark", "color", "typography", "verbal", "core-idea", "identity-frame"],
  asks: "core-idea", art: "logo" }
// value: colours (4, with their values), faces (heading, body), key { kind: "line" | "idea", text }, personality
```

| Part            | Box                                                | Type                                                                                                                                                                                                                                                                                                  |
| --------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Left field      | `[0 0 470 800]` on the signature                   | The whole logo in the middle, 290 wide (a wide one 350)                                                                                                                                                                                                                                               |
| Right column    | `[526 102.4 702.8 601.6]`                          | Heading 40, lead 21 in `grey`                                                                                                                                                                                                                                                                         |
| Colours         | 28 under the lead: four, 132 high, 14 apart        | Name in 18 and value in 21, on the colour itself: main colour, text, on dark, background. A value that two roles share stands once and names both ("สีหลัก, บนพื้นเข้ม"), and the others take its room: a light brand colour is its own colour on dark. A role with no value is left out the same way |
| A note          | 12 under them                                      | 18 in `grey`: "เป็นค่าสีของหน้าจอ สีบนงานพิมพ์จะต่างไป ให้ดูตัวอย่างพิมพ์ก่อน"                                                                                                                                                                                                                        |
| Typefaces       | 20 under it: two cards, 14 apart, padding 12 20 14 | Label and family in 18, "กขค Aa 123" in 38 in that typeface                                                                                                                                                                                                                                           |
| Line, character | 24 under them: two halves, 14 apart                | Label in 18, text in the heading typeface, steps 27 24 21 in 344 x 122, line height 1.44. The label says "ประโยคหลัก" for a message, "ไอเดียหลัก" for the core idea                                                                                                                                   |

- The four corners stand on two grounds. Each keeps to its own field and takes that field's ink: at the start 380 wide at most, at the end 702.
- **Phone:** the left field on top at 4:3, then the column. The colours stand two by two, the typefaces and the two texts one under another.

## 3. Words on a picture (`text-on-picture-1`)

Page 37 puts words on a photograph that nobody has seen before. Code reads the picture and decides, and the same picture gives the same answer.

1. **Where:** the picture as the page crops it, drawn at 160 x 100. Two ends are asked apart. The head: the line and both words of the head row. The foot: the logo and both rows of the foot, both labels at its end among them.
2. **Two paints:** the brand's `ink`, and white. For each, the least veil of the other paint under the words at which 95 % of the pixels there give 4.5:1: 0, .12, .24, .36, .48, .6 or .72. The last one passes on any picture.
3. **Which:** `ink` when it needs no veil. Else white, unless it needs more than two steps more. A photograph takes a shadow well, a white veil looks like fog.
4. **The veil** is one gradient at each end. It is full from the edge to the end of the words, then fades over 42 % of the height at the head and 30 % at the foot, eased, so that no edge shows.

It runs in the browser beside the logo code of ORV-375, because the pictures come from the app's own address. **Until it has an answer, and when the picture does not load, the page stands in its form without a mood board.** The picture and its paint arrive together. Printing waits for the answer as it waits for the other pictures.

Page 39 needs no such rule, because its words stand on their own card. On page 42 the words stand under the picture.

## 4. Words of ours

From the string files, Thai and English together. The pictures in `mock/` show the label `photos` in an earlier, shorter wording; the table holds. The words of the four corners are ORV-361's.

| Key        | Thai                                                                           | English                                                                       |
| ---------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| photos     | `business.mood.pictureLabel`: ภาพจาก AI ไม่ใช่ภาพถ่ายสถานที่ สินค้า หรือคนจริง | Made by AI. Not a photo of a real place, product or person.                   |
| lookTitle  | แนวภาพ                                                                         | Picture style                                                                 |
| lookLead   | ภาพทุกภาพของแบรนด์อยู่ในชุดเดียวกัน                                            | Every picture of the brand belongs to one set                                 |
| sampleSite | ตัวอย่าง ยังไม่มีเว็บไซต์นี้จริง                                               | Sample, this website does not exist yet                                       |
| sampleTalk | ตัวอย่างข้อความ ไม่ใช่บทสนทนาจริง                                              | Sample messages, not a real conversation                                      |
| asksDoubt  | ยังลังเลอยู่เลย                                                                | I am not sure yet                                                             |
| asksHello  | สวัสดี ขอสอบถามหน่อย                                                           | Hi, I have a question                                                         |
| asksElse   | สนใจ ขอรายละเอียดหน่อย                                                         | Hi, can you tell me more?                                                     |
| menu       | หน้าแรก, เกี่ยวกับเรา, ติดต่อ                                                  | Home, About us, Contact                                                       |
| more       | ดูเพิ่มเติม                                                                    | See more                                                                      |
| postsTitle | โพสต์โซเชียล                                                                   | Social posts                                                                  |
| postsLead  | ตัวอย่าง ยังไม่ได้โพสต์จริง                                                    | Samples, not posted anywhere                                                  |
| iconsTitle | ไอคอนในสีของแบรนด์                                                             | Icons in the brand's colour                                                   |
| iconsLead  | ชุดเดียว เส้นหนาเท่ากันทุกตัว ใช้กับเมนู ป้าย และเว็บไซต์                      | One set, one line weight, for menus, signs and the website                    |
| iconsNote  | ไอคอนฟรีชุด Lucide ชุดเดียวกันทุกแบรนด์                                        | The free Lucide set, the same for every brand                                 |
| oneTitle   | แบรนด์ในหน้าเดียว                                                              | The brand on one page                                                         |
| oneLead    | สรุปทั้งแบรนด์ ไว้คุยกับร้านป้ายและโรงพิมพ์                                    | The whole brand in short, to talk with a sign maker or a printer              |
| oneNote    | เป็นค่าสีของหน้าจอ สีบนงานพิมพ์จะต่างไป ให้ดูตัวอย่างพิมพ์ก่อน                 | These are screen values. Print will differ, so look at a printed proof first. |
| colours    | สีหลัก, ตัวอักษร, บนพื้นเข้ม, พื้นหลัง                                         | Main colour, Text, On dark, Background                                        |
| faces      | หัวข้อ, เนื้อความ                                                              | Headings, Body text                                                           |
| keyLine    | ประโยคหลัก                                                                     | Key line                                                                      |
| keyIdea    | ไอเดียหลัก                                                                     | Core idea                                                                     |
| character  | บุคลิก                                                                         | Personality                                                                   |

## 5. What differs from the pictures the owner chose

Each is a choice made for the owner while the owner is away. They stand in section 09 of the Master Plan until the owner has seen them.

- **Page 49:** the leaf, the cup and the sun are gone. The set is the same for every brand, so it holds what any shop needs: a home, a mail and a globe.
- **Page 50:** "ส่งหน้านี้ให้ร้านป้ายหรือโรงพิมพ์ได้เลย" is now "สรุปทั้งแบรนด์ ไว้คุยกับร้านป้ายและโรงพิมพ์", with a line about print colour. The logo is an AI draft picture and not a vector file, so the page alone is not enough for a sign maker.
- **Pages 39 and 40:** the customer's line, the menu and the button are neutral words. The pictures had words about tea, which no brand's answers hold.
- **Pages 39, 40 and 42** say that they are samples, in the address bar, in the chat and under the title (the card's row 3).
- **The four corners** are ORV-361's: who made the page, and the label of the AI logo. Beside it stands the label of the AI photographs, which the pictures did not have either.
- **Page 38 without a mood board** leaves the book, where the card had it stand on the brand's colour. There would be no picture and no word on it.

## 5b. Where the built pages differ from sections 1 and 2

The first PR (be58dd7), agreed on 26 December:

- The ids are `mainPicture`, `customerMessages` and so on, as ORV-361 writes them.
- The edge of the deep field is the theme's `shade` under white ink and `lit` under dark ink, not `deep`: on a light colour `deep` made words read worse. The window's shadow is in that same colour, not black at 27 %.
- Page 37: the large symbol fades under the head and the foot, and it is not drawn on a phone.
- `logo-room-1` is not built. ORV-375's `logoIn` takes the symbol alone where letters would stand under 10 units.
- The styles are in `book-samples.css`, a file of their own with a test of its own, because the test of `book.css` refuses rounded corners and shadows.
- The contents page shows no piece of a logo, so it has no label of the logo. Chapter 04 is its fourth column.

## 6. What was tried

The trial drew the seven pages in Chromium with seven made-up brands: Thai and English, a green, a deep red and a light yellow, lines of 21 to 38 letters, core ideas of 51 to 300, voice samples up to 164, five look words of 40, two and three pictures, none at all, a name of 60 letters. The pairs of words and ground on the three palettes give 4.62:1 or more, and icons 6.88:1 or more. `text-on-picture-1` was tried on nine pictures, a checker board of black and white among them, and took about 12 ms at most, also with both labels at the foot (tried again on 2026-12-25).

**Then with what AI really gave** (2026-12-25): the 20 recorded drafts of `packages/intent-engine/src/business/brand-eval/recorded.json`, with all their 60 core ideas (30 to 88 characters), their personalities, made-up names of 6 to 40 letters and ten colours, near black, grey and pale pink among them. Pages 37, 39, 40, 42 and 50. It changed six things: the line heights (at 1.24 and 1.3 a tone mark ran into the line above), the room for the two texts of page 50, words with a hyphen, the second post, the logo with a long name, and one value for two roles. After that every text found a step in its box, none was cut, and the ink of two lines never came nearer than 0.05 em.

**The builder's tests use those recorded drafts too,** and ORV-376's recorded brand words, not only made-up brands. On ORV-361 that is what showed the faults (its comment 11558).

Not tried: the phone forms, paper, pictures that the mood board really drew, and brand words that AI really gave. The designer's sign-off looks at those on the built pages.
