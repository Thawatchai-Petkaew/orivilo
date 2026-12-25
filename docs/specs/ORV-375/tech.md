---
issue: ORV-375
version: 6
---

# ORV-375 tech: the contract of `cutLogo`

Code: `packages/intent-engine/src/business/logo-kit.ts` (the reading) and `logo-trace.ts` (the outlines, internal). Rule-based, not AI. Pure: no canvas, DOM, random, date or network. It begins from the trial on `claude/project-thread-8zg9vo`.

## Surface

`cutLogo(rgba: Uint8Array | Uint8ClampedArray, width, height, about?: { nameAlone?: boolean; name?: string }): LogoKit`, from the package root. `about` is what the board knows of the picked draft: `nameAlone` when its frame's logo type is `wordmark`, `name` as its frame has it. Without `about` the cut works from the picture alone, as before. `rgba` is what `ImageData.data` holds; a clear pixel counts as laid on white. It never throws, keeps no state and does not write to `rgba`.

Constants: `LOGO_UNITS`, `LOGO_FILL_RULE`, `LOGO_BOUNDS`, `LOGO_CLEAR_SPACE_LETTERS`, `LOGO_SMALLEST`, `LOCKUP_RULE`, `LOGO_COLOUR_GAP`. Types: `LogoKit`, `LogoPiece`, `LogoBox`, `LogoLetters`, `LogoLockup`, `LogoPlace`, `LogoProportions`, `LogoSize`, `LogoNoneReason`, `LogoWholeReason`.

`LogoKit` by `status`:

- `none` and `reason`: no pieces. The page shows the picture on white (row 9).
- `whole` and `reason` (`name-alone`, `badge`, `not-clear`): `whole` only, with the measures. `name-alone` is said only of a logo asked for so, or when the caller gave no `about`; the same reading of a logo asked for with a symbol is `not-clear`.
- `whole` and `split` carry `colourGap`: true when a gap parts two colours somewhere in the pieces.
- `split`: also `layout` (`stacked` or `beside`, as the picture is), `symbol`, `name`, `lockup`, `proportions`.

## Units

- The whole logo is `LOGO_UNITS` = 1000 on its longer side, from (0, 0). Every piece is in this one system.
- A piece is `{ path, box }`. `path` holds `M`, `L`, `C`, `Z` and finite numbers with two decimals at most (`Q` is allowed to a reader, not written today). Fill with `evenodd`; holes are loops of the same path.
- `source { x, y, unitsPerPixel }`: `pixel = unit / unitsPerPixel + (x, y)`, to lay a line on the picture.
- `lockup { layout, width, height, symbol, name }`: the other arrangement, 1000 on its longer side. A point `p` of a piece stands at `place.{x,y} + (p - piece.box.{x,y}) * place.scale`.

## Rules

1. Ink: 1 minus the darkest channel over 255, times alpha.
2. The edge: each pixel's ink against the flat colour near it (3 by 3 varies by `FLAT` 0.08 at most, within `EDGE_REACH` 3 px), the palest where two meet; with none near, the strongest pixel near. The edge is at half (`ISO`). A level under `PALE_INK` 0.15 is ground, so noise on the white never reaches an outline.
3. Parts: connected by 8 neighbours; under `DIRT` 0.00002 of the picture's pixels is dropped.
4. Name (the trial's rule): the longest line of parts of like height and foot; then Thai marks and vowels, dots and tails near that line. The rest is the symbol. No line: one empty band (over 3% of the side) with a name at least 1.6 times as wide as high.
5. `name-alone`: nothing is left. `badge`: the name's box lies inside the symbol's. `not-clear`: neither line nor band.
6. `stacked` when the centres are further apart down than across, each against the two boxes' sizes.
7. Outlines: marching squares with places between pixels; corners (a turn of 40 degrees that does not grow with reach) are kept and sharpened; between them lines, or cubics within `FIT_TOLERANCE_PX` 0.35.

## What the board knows (spec v4)

Tried on the 16 real drafts of ORV-364's run of 2026-12-25 (they stay outside the repository). The outlines were right in all 16, and so were the splits of five of the eight drafts with a symbol. Wrong: three names alone with a drawing in a letter or a long stroke (split into a "symbol" that is a letter), and three names in two lines, whose first line went to the symbol.

1. **`nameAlone`:** no split. `whole`, reason `name-alone`, with the measures of rule 4's line.
2. **Lines of the name.** `name` gives the number of letters to expect: its characters without spaces, signs, tone marks and the vowels that stand over or under a letter. When the line of rule 4 holds under 0.8 of them, the parts that are left are searched for the name's other lines, nearest first, until enough letters are found or none fits. A line of the name has two parts or more of like height and foot, by the same test as rule 4; its letters are 0.4 to 2.5 times as high as the first line's tallest letter (not its middle height: in "Mali Home" that is a small letter, and a large "มะลิ" over it was still taken for the symbol in one of the 16 drafts); it overlaps that line across; and the gap between them is under 2.5 times the height of the taller letters (Thai lines need room for their marks: set as usual they stand 1.05 to 1.9 letter heights apart, design D1). Its marks, dots and tails join it as in rule 4. When no line fits, nothing changes.
3. **The name's box, its piece and `lockup.name` hold every line.** `letters` stays the line with the most letters. `smallest.logo` is worked out on the lowest letters of all lines, since they go first.
4. **The other lockup beside a name of two lines:** the symbol is as high as the name's box when that is more than 2 letter heights.

A symbol that is itself a row of like shapes over a name whose letters join is the case this can still read wrongly; a test holds what happens then.

**Time.** The 16 took 490 to 1,380 ms each on a busy machine, in one piece. The book reads the picture on the page's own thread, so the work is cut to half of that at least, with the same path data byte for byte where rules 1 to 3 above change nothing.

## When a split is given (2026-12-25, after `ORV-375-review-1`)

The 16 real drafts split right, and of 1,246 logos drawn with real fonts 269 split wrong and were given as sure. A wrong piece is worse than none: the person sees a house with a letter beside it as the own app icon. So a split has to agree with itself and with what is written, and whatever does not is `whole`, `not-clear`, the safe answer of row 3.

1. **The two do not overlap** on the axis that parts them: `proportions.gap.value` is 0 or more.
2. **The letters are the written ones.** With a name given, the parts found in its lines match its letters, counted as parts (ะ is two, a letter of two strokes two), and no more small marks join the lines than the name has: tone marks, vowels over and under a letter, dots and signs. A part counts as a letter only when it stands in its line; one that stands over or under the line is a mark, whatever its size. The bounds are named constants, held by a test on each side.
3. **No letter is left in the symbol.** A part that stands on the foot of a line, beside or between its letters, is a letter of the name: up to 1.9 letters high (ใ ไ โ stand 1.58 to 1.76 high in 13 ordinary Thai fonts), and a capital or a letter with a tail whatever its width: a Q or a J covers the line from its top to its foot and goes past it.
4. **One row only can be the name.** When two rows match about as well, none is taken. A row is also told by its count: parts left in the symbol that stand side by side and are as many as the written letters are a second row, also when their heights differ (three drops over "Joy").
5. **The written name makes an answer surer or safer.** It turns a split into `whole`, and what the rows call `whole` stays so: the name alone, a badge, two rows that match. One case goes the other way, as built: when the pieces overlap because a line of the name was not seen, the written name may find that further line and give the split. Without it a name in two lines beside its symbol would be lost.
6. **Each part stands nearer its own side.** This is how a person sees which things belong together, and counting alone does not: two letters that touch leave one place free, and a part of the symbol fills it. A part of the name that is nearer to the symbol than to the rest of the name, or a part of the symbol that is nearer to the name than to the rest of the symbol, makes the split unsure. So the handle of an umbrella, the dot of a wifi sign, the clapper of a bell and the body of a candle stay with their symbol, and a J with its name.
7. **No more wide gaps in a line than the name has spaces.** A cup in the row of the letters stands a word's gap away from a name of one word. Wide is meant against the other gaps of that line, so a name set with room between its letters keeps its split.
8. **An empty band only without doubt.** When all letters join, no letter can be counted. The band of rule 4 above is then taken only when one side alone can be the name and no second band is about as wide.

Rules 6 and 7 may do the same work twice. The numbers below decide which forms stay: as few wrong ones as the spec's rate allows, and no more than one in twenty of the right splits of today lost.

| Constant                | Value      | What it bounds                                                                       |
| ----------------------- | ---------- | ------------------------------------------------------------------------------------ |
| `SMALL_PART`            | 0.65       | under this many letter heights a part is a mark                                      |
| `LETTER_TALLEST`        | 1.9        | a part on the foot is a letter up to this height                                     |
| `ON_FOOT`               | 0.22       | how far from the foot a part may stand and still stand on it                         |
| `LETTERS_JOINED`        | 0.25       | the share of the written letters that may be drawn joined                            |
| `MARKS_OVER`            | 0          | marks more than the name has                                                         |
| `FAR_UNDER`, `FAR_OVER` | 0.4, 1.5   | a name alone is measured only when its row holds this share of the written letters   |
| `LINE_HEIGHTS`          | 0.4 to 2.5 | a further line's letters, against the first line's                                   |
| `LINE_APART`            | 2.5        | letter heights between two lines                                                     |
| `RIVAL_HEIGHTS`         | 0.25 to 4  | a row this high against the name's counts as a second row                            |
| `MARK_AWAY`             | 1.5        | a name short of a mark, with a part of that size in the symbol this near, is `whole` |

**What it gives, on the same 1,246 drawn logos:** 852 split right, 386 whole, 7 none, 1 wrong as sure (269 before). The wrong one is a house over มะลิ in Charmonman: the vowel over the last letter is drawn far up and higher than a letter. Letters that touch, hairline serifs and script fonts now give the whole logo: that is the price of the safe answer. Of the 16 real drafts 15 are as before and F4-0 keeps its flower.

`letters` is the height and the foot of the name's own letters without their tails, and null when the row that was read is not the name's: a badge read by its symbol, the holes of white letters, far too few or too many parts.

**No picture gives a broken kit.** Every number is finite and every piece has an outline and a box with a width and a height; what cannot be given so falls back to `whole` or `none`. `source` and `place.scale` are rounded to six decimals, so a browser and a server give the same kit to the last digit. `proportions.gap.value` is therefore never below 0. The other lockup has a cap on both sides: a symbol is never wider than the name, side by side too.

## Two colours that touch (spec v3)

`LOGO_COLOUR_GAP = { share: 1/80, leastPx: 3, apart: 96, reachPx: 4 }`.

- A flat colour: an inked pixel (rule 1, `PALE_INK` or more, laid on white) whose 3 by 3 neighbours each differ from it by `FLAT` at most in red, green and blue. Each inked pixel within `reachPx` of one takes its colour.
- Two neighbours whose colours are `apart` or more (distance in RGB) are a meeting. So orange beside a darker orange, or black beside dark navy, is one shape. The white is no colour, so an edge to the ground is never a meeting.
- **A colour wholly inside another is left open.** A region of one flat colour whose edge meets one other region and nothing else (for 95% of its length at least) becomes the ground, and what lies wholly inside it in turn is ink again. So a flower drawn in black lines with yellow petals is that line drawing, a star on a disc is a star-shaped opening, and no gap is cut there: the edge is the drawing's own. In draft F4-0, the only one of the 16 with two colours that touch, no gap is left at all. Two colours that meet each other inside a third keep a gap between them.
- **Where both reach the ground, a gap.** The ink within half a gap of a meeting is taken out, the same from both colours. The gap is `share` of the longer side of the ink, `leastPx` picture pixels at least: 0.75 px when a square logo stands 60 px high, more when it is wider than high.
- **A gap never costs a shape.** The narrower of the two keeps its width, and the gap is taken from the wider one. What each colour gives follows from the room both have, without a switch at one width: each gives up to half a gap, as far as it has the room, and the other gives what is then missing, as far as it has it. Where neither has room the gap runs out.
- **The edges of a gap keep the bound of all other edges,** half a pixel from an even line, on a slope and on a circle, on a shape that comes to a point and on a stroke that widens. So what a colour gives changes only slowly along the line, also where a stroke meets another and the room jumps. Whatever is under `DIRT` after the gap is dropped.
- A soft edge is a meeting, a gradient is not: between orange and black a blend of 8 px gets a gap and one of 10 px does not. Colours closer together may blend over fewer pixels and still count as a gradient.
- Both come after rule 3: the parts, and so the split and the letters, are read without them. A letter in two colours stays one part, with each colour's shape whole up to the gap.

## Measures

`widthToHeight` (guides: `whole.box`); `letters { height, top, baseline, share }`, the median line of the letters, `share` of the whole height; `clearSpace` = `letters.height` on all sides; `smallest { logo, symbol }`, each `{ mm, px }` or null.

- `smallest.logo`: the width of the whole logo at which its letters are `letterMm` 2 in print and `letterPx` 10 on a screen, rounded up (0.1 mm, 1 px).
- `smallest.symbol`: `symbolMm` 5 and `symbolPx` 16, the symbol's longer side. Null unless `split`.
- With no line of letters (`not-clear`, a logo asked for as the name alone whose letters give no line, or a split by the empty band, where all letters join), `letters`, `clearSpace` and `smallest.logo` are null. The other lockup of a split by the band takes the height of the joined word to go by. Nothing is guessed: the band of rule 4 is not used for a name alone.

`proportions` (`split`): `symbolShare { value, top, bottom }` of the whole height; `gap { value, share, axis, from, to }` between the facing edges, the upper or left one first, with the name's edge, when stacked, that of its line of letters nearest the symbol, and `share` of the height (`y`) or width (`x`); `nameToSymbolWidth`; `centred` (centres across within 2% of the width); `symbolCentreX`, `nameCentreX`.

## The other lockup (`LOCKUP_RULE`, in letter heights)

- From stacked, side by side: symbol 2 high, gap 0.75, the middle of the letters' line on the symbol's middle. Symbol first. Beside two lines, a symbol as high as the name's box stands level with it.
- From side by side, stacked: symbol 3 high but no wider than the name, gap 0.75 to the name's box (marks included), both centred. Symbol on top.

## Bounds and fallbacks

| `reason`       | When                                                                                                                  |
| -------------- | --------------------------------------------------------------------------------------------------------------------- |
| `bad-input`    | A side is not a whole number above 0, or `rgba` is not `width * height * 4` long                                      |
| `too-large`    | A side over `longSidePx` 1024. The caller scales down first                                                           |
| `not-on-white` | Over 2% of the outer two pixels hold ink                                                                              |
| `photo`        | Over 35% of the pixels deep inside the ink are not flat, with at least 500 deep ones                                  |
| `too-detailed` | Over `parts` 300 parts, or over `outlinePoints` 80,000 points before curves, or as many meeting places of two colours |
| `no-ink`       | No part                                                                                                               |

Work: fixed passes over the pixels, then over the bounded parts and points; curve splits stay off the ends, so n log n.

## Limits

- A pale stroke under 3 px that touches a dark colour may be lost there.
- A picture in two colours with many narrow strokes (bars of 7 px, a waved spiral) has more outline now that its strokes are kept, and can be `too-detailed`.
- The flower of draft F4-0 still loses 2% of its black (33% before).
- An accent painted across a whole stroke separates the two ends of the stroke from it, as the colours do.
- A symbol part with the letters' height and foot reads as a letter, as in the trial; with the written name given it is one letter too many, so the answer is `not-clear`.
- The letters of a line are counted as its parts of like height and foot, so a letter drawn in two strokes counts twice and two joined letters once.
- A second line is not looked for when the first already holds 0.8 of the written name's letters, and a line of one part is never taken.
- The height of a line is the middle height of its letters, so a mixed-case Latin line measures as its small letters; rule 2 of "What the board knows" holds a further line against the first line's tallest letter instead.
- The tests draw their pictures in code. The trial's 13 and the 16 real drafts of ORV-364 are not in this repository; a run over them is noted in the PR.

## The time it may take

The page's own thread waits for the cut. In Chromium an ordinary picture takes about 0.1 s and the costliest found inside the bounds 0.5 to 0.6 s; four times slower 0.4 and 1.4 to 1.8 s (`ORV-375-security-1`, SEC-5). So the pages of the book run it in a Worker, where it can hold nothing up: it is pure and takes a typed array. The time test holds two pictures just inside the bounds, one for the outline points and one for the meeting places, and goes red on a fit that is no longer n log n.
