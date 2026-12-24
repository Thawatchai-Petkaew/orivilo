---
issue: ORV-375
version: 3
---

# ORV-375 tech: the contract of `cutLogo`

Code: `packages/intent-engine/src/business/logo-kit.ts` (the reading) and `logo-trace.ts` (the outlines, internal). Rule-based, not AI. Pure: no canvas, DOM, random, date or network. It begins from the trial on `claude/project-thread-8zg9vo`.

## Surface

`cutLogo(rgba: Uint8Array | Uint8ClampedArray, width, height, about?: { nameAlone?: boolean; name?: string }): LogoKit`, from the package root. `about` is what the board knows of the picked draft: `nameAlone` when its frame's logo type is `wordmark`, `name` as its frame has it. Without `about` the cut works from the picture alone, as before. `rgba` is what `ImageData.data` holds; a clear pixel counts as laid on white. It never throws, keeps no state and does not write to `rgba`.

Constants: `LOGO_UNITS`, `LOGO_FILL_RULE`, `LOGO_BOUNDS`, `LOGO_CLEAR_SPACE_LETTERS`, `LOGO_SMALLEST`, `LOCKUP_RULE`, `LOGO_COLOUR_GAP`. Types: `LogoKit`, `LogoPiece`, `LogoBox`, `LogoLetters`, `LogoLockup`, `LogoPlace`, `LogoProportions`, `LogoSize`, `LogoNoneReason`, `LogoWholeReason`.

`LogoKit` by `status`:

- `none` and `reason`: no pieces. The page shows the picture on white (row 9).
- `whole` and `reason` (`name-alone`, `badge`, `not-clear`): `whole` only, with the measures.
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

## Two colours that touch (spec v3)

`LOGO_COLOUR_GAP = { share: 1/80, leastPx: 3, apart: 96, reachPx: 4 }`.

- A flat colour: an inked pixel (rule 1, `PALE_INK` or more, laid on white) whose 3 by 3 neighbours each differ from it by `FLAT` at most in red, green and blue. Each inked pixel within `reachPx` of one takes its colour.
- Two neighbours whose colours are `apart` or more (distance in RGB) are a meeting. So orange beside a darker orange, or black beside dark navy, is one shape. The white is no colour, so an edge to the ground is never a meeting.
- The ink within half a gap of a meeting is taken out, the same from both colours. The gap is `share` of the longer side of the ink, `leastPx` picture pixels at least: 0.75 px when a square logo stands 60 px high, more when it is wider than high.
- A soft edge is a meeting, a gradient is not: between orange and black a blend of 8 px gets a gap and one of 10 px does not. Colours closer together may blend over fewer pixels and still count as a gradient.
- It comes after rule 3: the parts, and so the split and the letters, are read without the gap. A letter in two colours stays one part, with each colour's shape whole up to the gap.

## Measures

`widthToHeight` (guides: `whole.box`); `letters { height, top, baseline, share }`, the median line of the letters, `share` of the whole height; `clearSpace` = `letters.height` on all sides; `smallest { logo, symbol }`, each `{ mm, px }` or null.

- `smallest.logo`: the width of the whole logo at which its letters are `letterMm` 2 in print and `letterPx` 10 on a screen, rounded up (0.1 mm, 1 px).
- `smallest.symbol`: `symbolMm` 5 and `symbolPx` 16, the symbol's longer side. Null unless `split`.
- With no line of letters (`not-clear`, or a logo asked for as the name alone whose letters give no line), `letters`, `clearSpace` and `smallest.logo` are null. Nothing is guessed: the band of rule 4 is not used for a name alone.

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
- A colour shape that touches another loses half a gap on that side, so one narrower than that is lost. A thin outline of a second colour around a shape can be lost the same way.
- An accent painted across a whole stroke separates the two ends of the stroke from it, as the colours do.
- A symbol part with the letters' height and foot reads as a letter, as in the trial.
- The letters of a line are counted as its parts of like height and foot, so a letter drawn in two strokes counts twice and two joined letters once.
- A second line is not looked for when the first already holds 0.8 of the written name's letters, and a line of one part is never taken.
- The height of a line is the middle height of its letters, so a mixed-case Latin line measures as its small letters; rule 2 of "What the board knows" holds a further line against the first line's tallest letter instead.
- The tests draw their pictures in code. The trial's 13 and the 16 real drafts of ORV-364 are not in this repository; a run over them is noted in the PR.
