---
id: K-0432
topic: color
claim: "CIECAM16, the CIE model nearest the CAM16 that Material's HCT takes hue and chroma from, is CIE 248:2022, a 38-page CIE report (DOI 10.25039/TR.248.2022) that is based on the CAM16 model, revises CIECAM02 for colour management with related colours, is simpler than CIECAM02 by the CIE page's words, and names photographic prints and self-luminous displays as its main applications; its text, sold by the CIE, was not read, so its correlates, ranges and equations are not recorded"
source: "https://cie.co.at/publications/cie-2016-colour-appearance-model-colour-management-systems-ciecam16"
retrieved: 2026-12-01
confidence: 0.7
applies_to: [ORV-315, ORV-316]
license: link-only
---

## Evidence

Standard. Only the CIE's own catalogue page for CIE 248:2022 was read, on 2026-12-01; the report is sold through the CIE Webshop and its text was not read, so this entry records the page's facts and abstract and nothing of the model's content. Confidence 0.7: one first-party page, quoted, holding the status and abstract only.

Where a B1 generator uses the model family: Material's HCT takes hue and chroma from a class it calls CAM16 ([[K-0433-material-hct-is-cam16-hue-and-chroma-with-lstar-tone]]); that code names no CIE publication. Whether Material's CAM16 equals CIECAM16 as CIE 248:2022 defines it is not shown in the pages read: the page says CIECAM16 "is based on the CAM16 colour appearance model", which by its own words makes them two things.

### What the CIE page shows

- **Title and number:** "The CIE 2016 Colour Appearance Model for Colour Management Systems: CIECAM16", CIE 248:2022, DOI 10.25039/TR.248.2022, ISBN 978-3-902842-94-7. The abstract calls it "This report"; the page gives no other type label.
- **Size:** "It consists of 38 pages with 6 figures".
- **Supersedes:** "CIE 159:2004 A colour appearance model for colour management systems: CIECAM02" ([[K-0431-ciecam02-cie-159-withdrawn-text-not-read]]).
- **Sold:** it "is readily available from the CIE Webshop or from the National Committees of the CIE."
- **What it does (abstract):** it "provides a viewing-condition-specific method for the transformation of the tristimulus values" (the page continues to perceptual attribute correlates), and consists of "a chromatic adaptation transform and equations" for those correlates, for the CIE 1931 standard colorimetric observer (tool's summary of the last part).
- **Relation to CAM16 and CIECAM02:** "This report provides revisions to the CIE colour appearance model for colour management systems that involve related colours, CIECAM02"; the model "is based on the CAM16 colour appearance model"; "The CIECAM16 model is simpler than the original CIECAM02 model" (the page goes on, in the tool's summary, to say prediction performance for visual data stays the same).
- **Purpose:** "The main applications of the model are the evaluation of photographic prints and self-luminous displays".
- **Limits on the page:** related colours only, by the abstract's words above. No other limit is stated on the page.

### Not shown on the page

- The correlates (lightness J, chroma C, hue h, colourfulness M and the rest are not named on the page), their ranges, the viewing-condition parameters, the uniform space (CAM16-UCS), and the path to and from sRGB.

## Why it matters for ORIVILO

Answers ORV-315 question B2. The CIE's current appearance model for displays is CIECAM16, built on CAM16, the model Material's HCT names; with the text unread, whether HCT's hue and chroma match the CIE model is open.
