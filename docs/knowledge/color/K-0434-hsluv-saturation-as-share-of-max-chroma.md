---
id: K-0434
topic: color
claim: "HSLuv, whose lightness Leonardo reads to build its background list and which it offers as an interpolation space, is Alexei Boronine's own space published at hsluv.org with no standards body behind it: it is defined as a conversion to and from CIELUV LCh, with saturation a percentage of the maximum chroma for the given L and H inside the RGB gamut; the pages read state no licence, version, white point or coordinate ranges"
source: "https://www.hsluv.org/; https://www.hsluv.org/math/"
retrieved: 2026-12-01
confidence: 0.75
applies_to: [ORV-315, ORV-316]
license: link-only
---

## Evidence

Practice. HSLuv is defined on its author's own site, read on 2026-12-01; no standards body publishes it, so it is recorded as a practice space, not a standard. Confidence 0.75, under 0.8: one publisher, two pages quoted, but the pages leave the white point, the ranges and the RGB space unstated, and the reference implementation they point to was not read.

Where a B1 generator uses it: Leonardo maps each background colour to its rounded HSLuv lightness and offers HSLuv as an interpolation space ([[K-0425-adobe-leonardo-key-colours-to-contrast-solved-scale]], steps 1 and 4). How it uses it is recorded there.

### Who and what (`hsluv.org`)

- **Description:** "HSLuv is a human-friendly alternative to HSL."
- **Base space:** "Here you can see CIELUV, a color space designed for perceptual uniformity based on human experiments." HSLuv "extends CIELUV with a new saturation component that allows you to span all the available chroma as a neat percentage." The page notes that CIELUV's chroma "doesn't fit into a specific range."
- **Publisher:** the page footer reads "© Copyright 2026 by Alexei Boronine". No licence is stated on the page; a licence for the reference implementation, if any, was not read.

### Definition (`hsluv.org/math/`)

- "HSLuv is defined as a conversion to and from CIELUV LCh."
- **Saturation:** "The distance from (0, 0) to this point is the maximum chroma for given L and H." and "Scale saturation to be a percentage of this distance."
- **The gamut that sets the maximum:** "These are lines, crossing which will push the color out of the RGB gamut." and "Each of them represents one of three RGB channels being pushed either below 0 or above 1." The page says RGB, not sRGB; which RGB space and white are meant is not stated on the pages read.
- **Implementation:** "The rest is simple geometry you can see in the reference implementation." (not read).

### Path to and from sRGB, ranges, limits

- Not stated on the pages read: the steps from sRGB to CIELUV, the white point, the ranges of H, S and L, and a version number. CIELUV itself is a CIE space this card did not look up; it was not among B2's candidates and no B1 generator names it except through HSLuv.
- By the definition above, an HSLuv saturation of 100 is the most chroma the RGB gamut holds at that lightness and hue, so the same saturation means different chroma at different hues; the pages read do not state this consequence.

## Why it matters for ORIVILO

Answers ORV-315 question B2. HSLuv is a practice space with one author and no published licence on the pages read; a rule that rests on HSLuv lightness rests on CIELUV through an author's site, not on a standard.
