---
id: K-0429
topic: color
claim: "CSS Color Module Level 4 (W3C Candidate Recommendation Draft, 23 November 2026) defines Oklab and its polar form OkLCh in sections 9.2 (not normative) and 9.4: a Lab-like space with a D65 white, made by numerical optimisation and cited to Björn Ottosson's 2020 article, with L from 0 to 1, 0.4 as the 100% reference for a, b and C, a colour difference that is the Euclidean distance (ΔEOK, section 20.3), and its conversion code only in the non-normative section 19"
source: "https://www.w3.org/TR/css-color-4/"
retrieved: 2026-12-01
confidence: 0.75
applies_to: [ORV-315, ORV-316]
license: link-only
---

## Evidence

Standard. CSS Color Module Level 4, read on 2026-12-01 at <https://www.w3.org/TR/css-color-4/> (status line "W3C Candidate Recommendation Draft, 23 November 2026"), sections 9.2, 9.4, 9.5, 9.6, 19 and 20.3, and its reference list. The W3C text defines the `oklab()` and `oklch()` notations; the space itself comes from an author's own article, which CSS cites as `[Oklab]` and which was not fetched, so nothing below is taken from it. Confidence 0.75: one standard's text, read through a fetch tool that quotes at most about 125 characters at a time, with the descriptive section 9.2 labelled not normative.

Where the B1 generators use it: the Radix custom tool works in OKLCH and compares colours by `deltaEOK` ([[K-0426-radix-custom-palette-tool-blends-nearest-radix-scales]], steps 1 to 3), and Leonardo scales its keys' OKLCH chroma and offers OKLAB and OKLCH as interpolation spaces ([[K-0425-adobe-leonardo-key-colours-to-contrast-solved-scale]], steps 1 and 3). CSS gamut mapping works in OkLCh ([[K-0430-css-color-4-gamut-mapping-chroma-reduction-in-oklch]]).

### Who defines it and its status

- **Section 9.2, "Oklab and OkLCh", is not normative** ("This section is not normative."). It opens "Recently, Oklab, an improved Lab-like space has been developed" and says:

> It was produced by numerical optimization of a large dataset of visually similar colors

- **The source CSS cites (reference list):** "Björn Ottosson. A perceptual color space for image processing. December 2020. URL: https://bottosson.github.io/posts/oklab/". By the bound of this card, that article is an author's own publication, not a standard; CSS Color 4 is the standards text that adopts the space. The CSS text read names no designer in its body.
- **Section 9.4, the `oklab()` and `oklch()` notations**, carries no "not normative" label.

### Coordinates and ranges (section 9.4, as the fetch tool reported them)

- **L:** 0% to 100%, where "100% means an L value of 1.0."
- **a and b:** -100% is -0.4 and 100% is 0.4; in practice they "do not exceed ±0.5" (tool's quote).
- **C (OkLCh):** 0% is 0.0 and 100% is 0.4; in practice not above 0.5.
- **h:** an angle with the same layout as `lch()`: 0 degrees toward purplish red, 90 toward mustard yellow, 180 toward greenish cyan, 270 toward sky blue.
- **White:** section 9.2: "The illuminant is D65, the same white point as most RGB color spaces." So no white adaptation is needed between sRGB and Oklab, while Lab needs one (D50, [[K-0428-cielab-and-lch-in-css-color-4-and-iso-cie-11664-4]]).
- **Polar form:** "OkLCh has the same L axis as Oklab, but uses polar coordinates C (chroma) and H (hue)." Sections 9.5 and 9.6 convert between the rectangular and polar forms.

### Conversion to and from sRGB

- The path is section 11.2's: linear light, XYZ, then the destination ([[K-0427-css-color-4-srgb-and-iec-61966-2-1]]). The functions `XYZ_to_OKLab`, `OKLab_to_XYZ`, `OKLab_to_OKLCH` and `OKLCH_to_OKLab` appear in section 19, "Sample code for Color Conversions", which states "This section is not normative."; the matrices were not copied here. In the parts read, no normative section gives the Oklab matrices; that is a reading of the section list, not a statement of the text.

### Colour difference

- Section 9.2: in Oklab "the color difference is a straightforward distance in 3D space (root sum of squares)", pointing to section 20.3 for code. Section 20.3, ΔEOK: "ΔEOK is simply the Euclidean distance in Oklab color space." Section 20 is labelled not normative (fetch tool's report for sections 19 and 20).

### Purpose and limits the text states

- Section 9.2, in the tool's summary: Oklab has better hue linearity, hue uniformity and chroma uniformity than CIE LCH. The "Lab and LCH" weaknesses section 9.1 lists (the blue hue bend, over-predicted high-chroma differences) are the reason given for adding it.
- The text read gives no statement of where Oklab is weak.

## Why it matters for ORIVILO

Answers ORV-315 question B2. OKLCH is the space of the Radix tool and of CSS gamut mapping, and CSS Color 4 is a public standards text for its notation and ranges; its conversion matrices sit in a non-normative sample section, and the space comes from an author's article that this card has not read.
