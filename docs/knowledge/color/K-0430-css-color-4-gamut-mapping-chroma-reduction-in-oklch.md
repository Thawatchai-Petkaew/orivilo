---
id: K-0430
topic: color
claim: "CSS Color Module Level 4 (W3C Candidate Recommendation Draft, 23 November 2026) section 14.2, which has no non-normative label, lets an implementation choose one of three gamut-mapping algorithms that keep OkLCh lightness and hue and reduce chroma, returns white at lightness 1.0 or more and black at 0 or less, and in its binary search algorithm stops when the clipped colour is within one JND (deltaEOK 0.02); no text read states the engine's claim that light high chroma exists in sRGB only from yellow to cyan, and the non-normative section 14.1.4 names very light yellow and cyan only as colours where the gamut's upper edge can be shallow"
source: "https://www.w3.org/TR/css-color-4/; https://webstore.iec.ch/en/publication/6169"
retrieved: 2026-12-01
confidence: 0.75
applies_to: [ORV-315, ORV-316]
license: link-only
---

## Evidence

Standard. CSS Color Module Level 4, read on 2026-12-01 at <https://www.w3.org/TR/css-color-4/> (status line "W3C Candidate Recommendation Draft, 23 November 2026"), sections 11.2, 14.1 to 14.1.6 and 14.2 to 14.2.6. Confidence 0.75: one standard's text, read through a fetch tool that quotes at most about 125 characters at a time, so the step list below is the tool's summary of section 14.2.1 with the values and the short phrases quoted; the pseudocode of 14.2.2 was not copied.

Where the B1 generators stand: Material's solver keeps hue and `L*` and lowers chroma ([[K-0424-material-color-utilities-seed-to-scheme-steps]], step 7); the Leonardo code read has no gamut step ([[K-0425-adobe-leonardo-key-colours-to-contrast-solved-scale]], step 6); the Radix tool calls no gamut-mapping function ([[K-0426-radix-custom-palette-tool-blends-nearest-radix-scales]], step 8).

### Normative or not

- **Section 14.1, "An Introduction to Gamut Mapping", and its subsections 14.1.1 to 14.1.6 are not normative** (the tool's quote: "This section is non-normative."). They compare methods; 14.1 says that when the destination is a display "out of gamut values must be converted to an in-gamut color."
- **Section 14.2, "CSS Gamut Mapping to an RGB Destination", carries no non-normative label** and holds the requirement, split by the tool into two quotes: "Implementations may choose any of the three algorithms based on their quality and runtime efficiency tradeoffs" and they "must use their chosen algorithm wherever CSS mandates that gamut mapping be performed."
- **Section 11.2** puts the step in every conversion: when the destination is a physical output, gamut map the colour (tool's summary of the step).

### The three algorithms (section 14.2)

- **Common aim:** they "aim at constant-lightness, constant-hue chroma reduction in the OkLCh color space". Space: OkLCh ([[K-0429-oklab-and-oklch-in-css-color-4]]). Destination named in the heading: an RGB space; for HSL and HWB the in-gamut test is sRGB (step 5 below).
- **14.2.1 and 14.2.2, Binary Search Gamut Mapping with Local MINDE.** Difference measure deltaEOK; threshold:

> For the OkLCh color space, one JND is an OkLCh difference of 0.02.

- **14.2.3 and 14.2.4, EdgeSeeker:** a table holds the highest-chroma OkLCh colour on each hue slice; "the gamut boundary slice is represented as a curved top section and a linear bottom section", "joining at the highest chroma point for that hue", and "Intersection of the constant-lightness ray with the gamut boundary is then calculated."
- **14.2.5 and 14.2.6, Ray Trace:** "a constant hue, constant lightness ray is actually a curved path in RGB space"; the text calls its results "comparable to binary search with local MINDE using a low JND".

### Binary search with local MINDE, step by step (14.2.1, the tool's summary)

- 1: if the destination has no gamut limits, convert the origin and return it.
- 2: convert the origin colour to OkLCh.
- 3 and 4: if lightness is 100% or more, return white in the destination; if 0% or less, return black ("white is returned in the destination color space if the Lightness is greater than or equal to 1.0").
- 5: define the in-gamut test for the destination (sRGB for HSL and HWB).
- 6: if the origin is in gamut, convert and return it.
- 7 to 10: the difference measure is deltaEOK, JND is 0.02, epsilon is 0.0001, and `clip` converts and then clamps each component to its reference range.
- 11 to 14: current is the origin in OkLCh; clipped is `clip(current)`; E is the deltaEOK between clipped and current; if E is below the JND, return clipped.
- 15 to 18: set min chroma 0 and max chroma the origin's OkLCh chroma; while max minus min exceeds epsilon, bisect chroma: an in-gamut chroma raises min; an out-of-gamut one is clipped and compared with deltaEOK, and the result either is accepted or lowers max.
- 19: return clipped.

### What section 14.1 says against simpler methods (not normative)

- **14.1.1 Clipping:** "The simplest and least acceptable method is simply to clip the component values".
- **14.1.3 Chroma Reduction:** "The gamut mapping color space is OkLCh." The method holds hue and lightness while "reducing the chroma until the color falls in gamut."
- **14.1.4 Excessive Chroma Reduction:** the sentence below, quoted in two parts by the tool, then the next sentence.

> Also, this simple MINDE approach will give sub-optimal results for certain colors, principally very light colors like yellow
> and cyan, if the upper edge of the gamut boundary is shallow, or even slightly concave.
> The line of constant lightness can skim just above the gamut boundary, resulting in an excessively low chroma in those cases.

### The engine's claim `color.light-chroma-gamut`

The engine entry says: "In sRGB, high chroma at high lightness exists only from yellow to cyan" (confidence 0.6, citing CSS Color 4 as a link). What the texts read say:

- **Does not address it as stated.** No sentence found in the CSS Color 4 page text from its start to section 20.2 (asked in four reads of the page by segment; the part after that, ΔEOK code, appendices and references, was read for references only) states which hues can be both light and highly chromatic in sRGB, names an arc from yellow to cyan, or says that blue or violet cannot be light and vivid. The IEC 61966-2-1 text was not read ([[K-0427-css-color-4-srgb-and-iec-61966-2-1]]), so whether it addresses the claim is unknown. This negative rests on the fetch tool's answers when asked to search those four segments, not on a full-text search of the page that we ran, so it is not proof that no such sentence exists in CSS Color 4.
- **Consistent with part of it, without the "only":** section 14.1.4 (not normative, quoted above) treats yellow and cyan as "very light colors" sitting near a shallow upper edge of the gamut, which is what a light colour with chroma near the boundary looks like; it names no other hue and draws no arc. The section 9.1 note gives sRGB yellow at Lab L 97.607 and sRGB blue at L 29.567 ([[K-0428-cielab-and-lch-in-css-color-4-and-iso-cie-11664-4]]); two primaries are two points, not the hues between them. Section 14.1.6 gives "up to 0.315 (the sRGB limit at this hue)" for the OkLCh chroma of a blue slice in a figure caption, at a lightness the quote does not give.
- **Contradicts it:** nothing found.
- **What kind of source could state it:** the sRGB gamut boundary per hue, that is, the lightness at which each hue reaches its highest chroma (the cusp EdgeSeeker stores per hue slice, 14.2.3). A boundary we compute from the sRGB definition would be our own computation, labelled Hypothesis until someone runs it and records the run; a published measurement or table of the sRGB boundary from a standards body or a study with its method would be Standard or Research. None was run or found in this task.

## Why it matters for ORIVILO

Answers ORV-315 question B2. When ORV-316 derives a colour outside sRGB, CSS Color 4 gives the public, normative procedure browsers follow (keep OkLCh lightness and hue, reduce chroma, stop within 0.02 deltaEOK), close to Material's own solver; and the engine's light-chroma claim has no standard behind it in the texts read, so nothing here lifts it above its 0.6.
