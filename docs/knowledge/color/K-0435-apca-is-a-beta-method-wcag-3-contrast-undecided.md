---
id: K-0435
topic: color
claim: "APCA, the contrast measure Leonardo runs when its formula is wcag3 and the Radix tool uses at Lc 40, is published by Myndex as the apca-w3 library (version 0.1.9, labelled beta, licensed to the W3C AGWG with limitations and exclusions), returning a signed value of about -108 to 106; the WCAG 3.0 Working Draft of 10 September 2026 does not name it in the part read and says its contrast algorithm is yet to be determined, so APCA is practice, not a standard"
source: "https://raw.githubusercontent.com/Myndex/apca-w3/master/README.md; https://www.w3.org/TR/wcag-3.0/"
retrieved: 2026-12-01
confidence: 0.75
applies_to: [ORV-315, ORV-316]
license: link-only
---

## Evidence

Practice. APCA is a contrast method published by its maintainer and is not part of any standard read: its own README calls the library beta, and the W3C draft it was built for leaves the contrast algorithm open. Two sources, read on 2026-12-01: the README of `Myndex/apca-w3` on the `master` branch (not pinned to a commit) and the WCAG 3.0 Working Draft at <https://www.w3.org/TR/wcag-3.0/>, of which only the first 100,000 characters (through guideline 2.2.1 and the heading of 2.2.2) were read. Confidence 0.75: both quoted, but the WCAG draft was read in part, and the library's licence file was not read. The WCAG 2.2 contrast floors are held by the engine entry `color.contrast-computed` and are not asked again here.

Where B1 generators use it: Leonardo calls `APCAcontrast(sRGBtoY(color), sRGBtoY(base))` when the theme's formula is `'wcag3'` ([[K-0425-adobe-leonardo-key-colours-to-contrast-solved-scale]], step 4), and the Radix tool picks the text colour on step 9 by APCA Lc 40 ([[K-0426-radix-custom-palette-tool-blends-nearest-radix-scales]], step 5). Radix's own Lc guarantee for its fixed scales is [[K-0023-radix-colors-step-roles-and-apca-guarantee]].

### What the maintainer publishes (`apca-w3` README)

- **Name:** "Accessible Perceptual Contrast Algorithm".
- **Version and status:** "Current Library Version: 0.1.9 (w3) (98G4g) beta." and the algorithm version "0.0.98G-4g (February 15, 2021) (w3)." The base algorithm "is stable and undergoing public beta validation." "The draft APCA Readability Criterion is up as a work in progress, still sections to be added and/or adjusted."
- **Relation to WCAG 3:** it was "developed as an assessment method for W3 Silver/WCAG3 accessibility standards." The README does not say it is part of a W3C standard.
- **Licence:** "licensed to the W3/AGWG per the collaborative agreement with specific limitations and exclusions." The README sends the reader to the licence file, which was not read.
- **Output:** "By default returns a signed float -108.0 to 106.0 (approx)." for the `calcAPCA()` shortcut.
- **Publisher:** the README links to `git.myndex.com` and the Myndex repositories; it names no person in the part the tool quoted.

### What the W3C draft says (WCAG 3.0)

- **Status line:** "W3C Working Draft 10 September 2026".
- **The text contrast requirement** "Text contrast sufficient (minimum)", under guideline 2.2.1 as the fetch tool located it: `The default visual presentation of text meets @@[contrast measure to be determined].`
- **Editor's note:**

> The contrast algorithm used in WCAG 3 is yet to be determined.

- **APCA in the draft:** neither "APCA" nor "Accessible Perceptual Contrast Algorithm" appears in the part read (the first 100,000 of about 373,000 characters). The rest of the draft was not searched, so this entry does not say the draft never names it.

## Why it matters for ORIVILO

Answers ORV-315 question B2. A palette rule that uses APCA Lc rests on a maintainer's beta method that the W3C draft has not adopted, while a rule on the WCAG 2.2 ratio rests on the text the engine entry `color.contrast-computed` already holds.
