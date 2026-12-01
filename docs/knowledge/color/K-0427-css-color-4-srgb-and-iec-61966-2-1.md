---
id: K-0427
topic: color
claim: "CSS Color Module Level 4 (W3C Candidate Recommendation Draft, 23 November 2026) section 10.2 defines the predefined sRGB space with a D65 white, red, green and blue chromaticities 0.640 0.330, 0.300 0.600 and 0.150 0.060, a piecewise transfer function (linear up to 0.04045, a 2.4 power above) and in-gamut components from 0 to 1, citing IEC 61966-2-1, whose text (1999, 51 pages, amended 2003) the IEC sells and was not read"
source: "https://www.w3.org/TR/css-color-4/; https://webstore.iec.ch/en/publication/6169; https://webstore.iec.ch/en/publication/6168"
retrieved: 2026-12-01
confidence: 0.75
applies_to: [ORV-315, ORV-316]
license: link-only
---

## Evidence

Standard. The sRGB space as CSS Color Module Level 4 defines it, read on 2026-12-01 at <https://www.w3.org/TR/css-color-4/>, whose status line reads "W3C Candidate Recommendation Draft, 23 November 2026" (its "This version" link is `https://www.w3.org/TR/2026/CRD-css-color-4-20261123/`, not fetched separately). Section 10.2, "The Predefined sRGB Color Space: the sRGB keyword", carries no "not normative" label in the part read. The IEC standard it cites, IEC 61966-2-1, is sold by the IEC; only its two public catalogue pages were read, so nothing below is taken from the IEC text. Confidence 0.75, under 0.8: one standard's text, read through a fetch tool that quotes at most about 125 characters at a time, so the chromaticities and the transfer function below are the tool's transcription of the section's table and formula, not a copied block.

This is the gamut every B1 generator maps into or writes out to: Material's solver returns sRGB ([[K-0424-material-color-utilities-seed-to-scheme-steps]], step 7), Leonardo's default interpolation space is RGB ([[K-0425-adobe-leonardo-key-colours-to-contrast-solved-scale]], step 1), and the Radix tool writes sRGB hex ([[K-0426-radix-custom-palette-tool-blends-nearest-radix-scales]], step 8). How each uses it is recorded there.

### What section 10.2 states

- **Who and where:** the W3C CSS Working Group, CSS Color Module Level 4, section 10.2. Section 10.3 defines `srgb-linear`, the same space without the transfer function (not read further).
- **Coordinates and range:** three components, red, green and blue.

> In-gamut colors have all three components in the range [0, 1].

- **Primaries (the section's table, as the fetch tool gave it):** red x 0.640, y 0.330; green x 0.300, y 0.600; blue x 0.150, y 0.060.
- **White:**

> The whitepoint is D65.

- **Transfer function, from encoded to linear light (the section's formula as the fetch tool transcribed it, `c` the encoded value, `cl` the linear value):**

```text
if abs(c) <= 0.04045:  cl = c / 12.92
else:                  cl = sign(c) * ((abs(c) + 0.055) / 1.055) ^ 2.4
```

- **Viewing conditions:** the section takes the encoding conditions of the IEC text, not its viewing conditions:

> The ICC recommends using the _encoding_ conditions for color conversion and for optimal viewing.

- **Conversion to other spaces:** section 11.2, "Algorithm for Converting Colors" (no "not normative" label found), runs every conversion through CIE XYZ: undo the transfer function to linear light, convert to XYZ with the source white, adapt the white with "a linear Bradford chromatic adaptation transform" when the whites differ, convert to the destination, and "gamut map" when the destination is a physical output (the step list is the fetch tool's summary; the two phrases are quoted). The matrices from linear sRGB to XYZ appear as `lin_sRGB_to_XYZ` and `XYZ_to_lin_sRGB` in section 19, "Sample code for Color Conversions", which states "This section is not normative."; the matrix values were not copied here.

### What the IEC pages show (text not read)

- **IEC 61966-2-1:1999**, <https://webstore.iec.ch/en/publication/6169>: title "Multimedia systems and equipment - Colour measurement and management - Part 2-1: Colour management - Default RGB colour space - sRGB", publication date 1999-10-18, edition 1.0, International Standard, 51 pages, "CHF 210.-", stability date 2040. Scope, as quoted by the tool: "Applies to the encoding and communication of RGB colours used in computer systems and similar applications". The page adds: "The contents of the corrigendum of January 2014 have been included in this copy."
- **Amendment 1**, <https://webstore.iec.ch/en/publication/6168>: "IEC 61966-2-1:1999/AMD1:2003", publication date 2003-01-23, edition 1.0, 16 pages, "CHF 80.-", stability date 2040; the page shows no abstract.
- Neither page states the primaries, the white point or the transfer function. The CSS text cites the IEC standard as `[SRGB]`; whether its values match the IEC text was not checked, because the IEC text was not read.

### Purpose and limits the texts state

- Section 10.2 says the sRGB space is the one the legacy colour functions such as `rgb()` use (fetch tool's summary). Section 14.1 (labelled non-normative) adds that out-of-gamut values "must be converted to an in-gamut color" when the destination is a display; how is [[K-0430-css-color-4-gamut-mapping-chroma-reduction-in-oklch]].
- Section 9.1 (not normative) gives the sRGB primaries in Lab as an example of how far apart their lightness lies; that note is quoted in [[K-0428-cielab-and-lch-in-css-color-4-and-iso-cie-11664-4]].

## Why it matters for ORIVILO

Answers ORV-315 question B2. sRGB is the target gamut of every palette ORV-316 may derive, and CSS Color 4 is a public text that gives its white, primaries and transfer function, while the IEC original is paid and unread. A rule that rests on a value of the IEC text itself has no read source yet.
