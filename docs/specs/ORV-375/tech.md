---
issue: ORV-375
version: 2
---

# ORV-375 tech: the contract of `cutLogo`

Code: `packages/intent-engine/src/business/logo-kit.ts` (the reading) and `logo-trace.ts` (the outlines, internal). Rule-based, not AI. Pure: no canvas, DOM, random, date or network. It begins from the trial on `claude/project-thread-8zg9vo`.

## Surface

`cutLogo(rgba: Uint8Array | Uint8ClampedArray, width, height): LogoKit`, from the package root. `rgba` is what `ImageData.data` holds; a clear pixel counts as laid on white. It never throws, keeps no state and does not write to `rgba`.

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
- With no line of letters (`not-clear` only), `letters`, `clearSpace` and `smallest.logo` are null. Nothing is guessed.

`proportions` (`split`): `symbolShare { value, top, bottom }` of the whole height; `gap { value, share, axis, from, to }` between the facing edges, the upper or left one first, with the name's edge the letters' line when stacked, and `share` of the height (`y`) or width (`x`); `nameToSymbolWidth`; `centred` (centres across within 2% of the width); `symbolCentreX`, `nameCentreX`.

## The other lockup (`LOCKUP_RULE`, in letter heights)

- From stacked, side by side: symbol 2 high, gap 0.75, the middle of the letters' line on the symbol's middle. Symbol first.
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
- Tested on pictures drawn in code, not on model drafts: the trial's 13 are not in this repository.
