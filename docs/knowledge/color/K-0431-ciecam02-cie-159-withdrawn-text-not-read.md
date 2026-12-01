---
id: K-0431
topic: color
claim: "CIECAM02, the appearance model behind the CAM02 lightness Leonardo places its keys by, is CIE 159:2004, a 22-page CIE report that transforms tristimulus values to and from perceptual attribute correlates under given viewing conditions and is based on CIECAM97s; the CIE page marks it withdrawn in 2022 and superseded by CIE 248:2022 (CIECAM16), and its text, sold by the CIE, was not read, so its coordinates, ranges and equations are not recorded"
source: "https://cie.co.at/publications/colour-appearance-model-colour-management-systems-ciecam02"
retrieved: 2026-12-01
confidence: 0.7
applies_to: [ORV-315, ORV-316]
license: link-only
---

## Evidence

Standard. Only the CIE's own catalogue page for CIE 159:2004 was read, on 2026-12-01; the report itself is sold through the CIE store and its text was not read, so this entry records the page's facts and abstract and nothing of the model's content. Confidence 0.7: one first-party page, quoted, holding the status and abstract only.

Where a B1 generator uses it: Leonardo places each key at its CAM02 lightness `jch()[0]` and offers CAM02 and CAM02p as interpolation spaces, through the `ciecam02` package, with viewing conditions [[K-0425-adobe-leonardo-key-colours-to-contrast-solved-scale]] could not see. Whether that package follows CIE 159:2004 is not shown in the pages read.

### What the CIE page shows

- **Title and number:** "A colour appearance model for colour management systems: CIECAM02", CIE 159:2004, ISBN 978 3 901906 29 9.
- **Size:** "It consists of 22 pages with 1 figure and 7 tables."
- **Status:** withdrawn in 2022 and superseded by "CIE 248:2022 The CIE 2016 colour appearance model for colour management systems: CIECAM16" (the tool's quote of the supersession link; [[K-0432-ciecam16-cie-248-text-not-read]]).
- **Sold:** through the CIE store; the page says "Other distributors are not authorized," and "Members receive a 66,7 % discount!"
- **What it does (abstract):** "a viewing condition specific method for transforming tristimulus values" to and from perceptual attribute correlates (the tool's summary of the rest of the sentence); "This model is based on CIECAM97s colour appearance model." It "consists of a chromatic adaptation transform and equations for computing a set of perceptual attribute correlates."
- **What it replaced:** "This report replaces CIE 131-1998, The CIE 1997 interim colour appearance model (simple version) CIECAM97s."
- **Purpose:** the abstract says it "may be useful for colour management applications."
- **Limits:** none stated on the page.

### Not shown on the page

- The names and ranges of the correlates (lightness, chroma, hue and the rest), the viewing-condition parameters and their defaults, the path to and from sRGB, and any uniform-space variant such as the CAM02p that Leonardo names.

## Why it matters for ORIVILO

Answers ORV-315 question B2. Leonardo's lightness axis rests on a CIE model the CIE itself withdrew in 2022 in favour of CIECAM16; with the text unread, nothing about CAM02 lightness values can be grounded in the standard from this entry.
