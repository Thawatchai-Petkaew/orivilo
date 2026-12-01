---
id: K-0428
topic: color
claim: "CIELAB is the CIE 1976 L*a*b* space of ISO/CIE 11664-4:2019 (8 pages, sold by the CIE, text not read; its CIE abstract gives lightness, chroma and hue correlates and two colour-difference distances, for object colours and not for areas that appear to emit light), and CSS Color Module Level 4 sections 9.1 and 9.3 use it with a D50 white, L from 0 to 100, 125 as the 100% reference for a and b, and LCH as its polar form with 150 as the 100% reference for C"
source: "https://www.w3.org/TR/css-color-4/; https://www.cie.co.at/publications/colorimetry-part-4-cie-1976-lab-colour-space-1; https://www.iso.org/standard/74166.html"
retrieved: 2026-12-01
confidence: 0.75
applies_to: [ORV-315, ORV-316]
license: link-only
---

## Evidence

Standard. Two sources, read on 2026-12-01: the CIE's own catalogue page for ISO/CIE 11664-4:2019, whose text the CIE sells and which was not read, and CSS Color Module Level 4 (W3C Candidate Recommendation Draft, 23 November 2026), sections 9.1, 9.3, 9.5 and 9.6. The ISO catalogue page, <https://www.iso.org/standard/74166.html>, refused the fetch (HTTP 403) and was not read. Confidence 0.75: the CIE page is the standards body's own record but gives only the abstract; the CSS text was read through a fetch tool that quotes at most about 125 characters at a time, and section 9.1 is labelled not normative.

Where the B1 generators use it: Material's tone is `L*` ([[K-0424-material-color-utilities-seed-to-scheme-steps]], step 1, and [[K-0433-material-hct-is-cam16-hue-and-chroma-with-lstar-tone]]); Leonardo offers LAB and LCH as interpolation spaces ([[K-0425-adobe-leonardo-key-colours-to-contrast-solved-scale]], step 1).

### The CIE standard (public page only)

- **Who and status:** a joint ISO and CIE International Standard, "Colorimetry [-] Part 4: CIE 1976 `L*a*b*` colour space", ISO/CIE 11664-4:2019(E). The page: "It consists of 8 pages"; it is "readily available from the CIE Webshop or from the National Committees of the CIE"; it cancels and replaces the joint edition ISO 11664-4:2008 and CIE S 014-4:2007, "of which it constitutes a minor revision".
- **What it specifies (abstract, quoted in parts):** it "specifies a method of calculating the coordinates of the CIE 1976 `L*a*b*` colour space", "including correlates of lightness, chroma and hue", and "two methods for calculating Euclidean distances in this space" "to represent the perceived magnitude of colour differences".
- **Limits the abstract states:** it "is applicable to tristimulus values calculated using colour-matching functions of the CIE 1931" observer (the page continues past the quote), it is "for the specification of colour stimuli perceived as belonging to a reflecting or transmitting object", and it "does not apply to colour stimuli perceived as belonging to an area that appears to be emitting light". A screen is such an area; what that means for screen colours the abstract does not say.
- **Not shown on the page:** the `L*` formula, the white the coordinates are relative to, and the colour-difference formulas.

### CSS Color Module Level 4, sections 9.1 and 9.3

- **Section 9.1, "CIE Lab and LCH", is not normative** ("This section is not normative."). It says Lab was "created in 1976 by the CIE and commonly referred to simply as Lab", and on the white:

> The illuminant is D50 white, a standardized daylight spectrum

- **Polar form:** "CIE LCH has the same L axis as Lab, but uses polar coordinates C (chroma) and H (hue)" (section 9.1).
- **Limits section 9.1 names:** in the blue region "visual hue departs from what LCH predicts" (LCH hue between 270 and 330 degrees, the tool's summary), and "For high Chroma colors, changes in Chroma are less noticeable than for more neutral colors."
- **Section 9.3, the `lab()` and `lch()` notations (no "not normative" label), coordinates and ranges as the tool reported them:** L from 0% to 100%, where "100% means an L value of 100, not 1.0."; a and b with -100% at -125 and 100% at 125, "theoretically unbounded (but in practice do not exceed ±160 for real-world colors)"; C with 0% at 0 and 100% at 150, in practice not above 230; hue an angle with 0 degrees toward purplish red, 90 toward mustard yellow, 180 toward greenish cyan and 270 toward sky blue.
- **Sections 9.5 and 9.6** convert between the rectangular and polar forms only.
- **Path to and from sRGB:** section 11.2 converts through XYZ with a Bradford adaptation between D65 and D50 ([[K-0427-css-color-4-srgb-and-iec-61966-2-1]]). The functions `D65_to_D50`, `XYZ_to_Lab`, `Lab_to_XYZ`, `Lab_to_LCH` and `LCH_to_Lab` appear in section 19, which is not normative; the formulas were not copied here.
- **The sRGB primaries in Lab (section 9.1 note):**

> This is much clearer in Lab: sRGB blue is lab(29.567% 68.298 -112.0294) while sRGB yellow is lab(97.607% -15.753 93.388).

The note contrasts this with HSL, where both read 50% lightness "even though visually, blue is much darker." Own arithmetic on the quoted values (C as the square root of a squared plus b squared): sRGB yellow has L 97.607 and C about 94.7; sRGB blue has L 29.567 and C about 131.2. Two primaries are two points; they say nothing about the hues between them.

## Why it matters for ORIVILO

Answers ORV-315 question B2. `L*` is the lightness axis Material's tones stand on and one of Leonardo's interpolation spaces; the CIE standard behind it is paid and unread, and its own abstract excludes light-emitting areas, so a rule that treats screen colours as CIELAB rests on CSS's use of it, not on the CIE text.
