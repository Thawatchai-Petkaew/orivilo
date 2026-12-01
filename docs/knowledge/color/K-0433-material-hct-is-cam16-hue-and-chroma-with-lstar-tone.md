---
id: K-0433
topic: color
claim: "HCT, the space Material Color Utilities works in, is Google's own (TypeScript at commit eeaf82b, Apache-2.0), not a standard: hue and chroma are the CAM16 correlates of the colour under default sRGB-like viewing conditions (D65 white, adapting luminance 11.72 by the code comment, background L* 50, surround 2.0, no discounting) and tone is CIELAB L* from 0 to 100, with hue from 0 up to 360 and no stated top for chroma; the files read cite no CIE publication"
source: "https://raw.githubusercontent.com/material-foundation/material-color-utilities/eeaf82b8e11bf20f6d8da7c76336575b69e79e01/typescript/hct/hct.ts; https://raw.githubusercontent.com/material-foundation/material-color-utilities/eeaf82b8e11bf20f6d8da7c76336575b69e79e01/typescript/hct/cam16.ts; https://raw.githubusercontent.com/material-foundation/material-color-utilities/eeaf82b8e11bf20f6d8da7c76336575b69e79e01/typescript/hct/viewing_conditions.ts"
retrieved: 2026-12-01
confidence: 0.8
applies_to: [ORV-315, ORV-316]
license: own-words
---

## Evidence

Practice. HCT has no standards body behind it: it is defined in Google's Material Color Utilities source, read on 2026-12-01 at commit `eeaf82b8e11bf20f6d8da7c76336575b69e79e01` (the commit [[K-0424-material-color-utilities-seed-to-scheme-steps]] and [[K-0088-material-color-utilities-0-4-0-quantizer-api-and-determinism]] pin) through a fetch tool that quoted lines from three files. [[K-0021-material-color-utilities-hct-deterministic-schemes]] read the same repository's README earlier and names HCT in its claim; this entry reads the source files that define the space. K-0424 records how the generator uses HCT (palettes, tones, the gamut solver) and is not repeated here; this entry records only the space's definition, which K-0424 left to B2. Confidence 0.8: one publisher, source at a pinned commit, each fact quoted from the file named; no code was run.

Licence, one line: `hct.ts` opens "Copyright 2021 Google LLC" and "Licensed under the Apache License, Version 2.0", not on the README list, so this entry is in our words with short quotes.

### Who defines it and its purpose

- **`Hct` class comment (`hct.ts`):**

> HCT, hue, chroma, and tone. A color system that provides a perceptually
> accurate color measurement system that can also accurately render what colors
> will appear as in different lighting environments.

### Coordinates and ranges (`hct.ts`)

- **Hue:** "A number, in degrees, representing ex. red, orange, yellow, etc." and `Ranges from 0 <= hue < 360.`
- **Chroma:** no doc comment on the getter; the setter's parameter reads `@param newChroma 0 <= newChroma < ?`, so the code states no top.
- **Tone:** "Lightness. Ranges from 0 to 100."

### Conversion from sRGB (`hct.ts`, `setInternalState`)

```text
const cam = Cam16.fromInt(argb);
this.internalHue = cam.hue;
this.internalChroma = cam.chroma;
this.internalTone = utils.lstarFromArgb(argb);
```

So, by our reading, hue and chroma are CAM16 correlates of the sRGB colour and tone is its CIELAB `L*` ([[K-0428-cielab-and-lch-in-css-color-4-and-iso-cie-11664-4]]). The way back, from HCT to sRGB, is the solver K-0424 records in step 7. The `inViewingConditions` comment: "HCT is based on CAM16, a color appearance model, and uses it to make these calculations."

### CAM16 as the code describes it (`cam16.ts`)

- The class comment: "CAM16, a color appearance model. Colors are not just defined by their hex" "code, but rather, a hex code and viewing conditions." It adds that CAM16-UCS "is included in the CAM16" "specification, and should be used when measuring distances between colors."
- **Citation:** the file names no paper and no CIE publication; it refers only to "the CAM16 specification" without a link (the fetch tool's check of the file). How Material's CAM16 relates to CIE 248:2022 (CIECAM16) is [[K-0432-ciecam16-cie-248-text-not-read]]'s open point.

### Default viewing conditions (`viewing_conditions.ts`)

- `DEFAULT` is "sRGB-like viewing conditions." and calls `make()` with no arguments, so these defaults hold:
  - white point: "default = D65, or sunny day afternoon";
  - adapting luminance: "default = 11.72," "or 200 lux", computed as `(200.0 / Math.PI) * utils.yFromLstar(50.0) / 100.0`;
  - background: `measured by L* in L*a*b*. default = 50.0` (quoted in a code span so the asterisks stay as the file has them);
  - surround: "default = 2.0", where "2.0 means there" "is no difference between the lighting on the color and around it";
  - discounting the illuminant: "default = false, the eye does not perform this process on" "self-luminous objects like displays."

## Why it matters for ORIVILO

Answers ORV-315 question B2. HCT is a practice space: its tone axis is the CIE's `L*`, but its hue and chroma come from Google's CAM16 code under fixed sRGB-like viewing conditions, and no standard text read defines HCT itself.
