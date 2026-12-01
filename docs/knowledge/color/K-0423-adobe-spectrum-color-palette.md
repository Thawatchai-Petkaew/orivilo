---
id: K-0423
topic: color
claim: "Adobe Spectrum's `@adobe/spectrum-tokens` 15.9.1 (Apache-2.0, in the repository renamed to `adobe/spectrum-design-data`) holds its palette in `packages/tokens/src/color-palette.json`: hue families of 16 steps (100 to 1600), a gray family from 25 to 1000, and static and transparent families, each value an `rgb()` string per light, dark and wireframe set, and its docs say the colours are generated with the Leonardo tool and meet WCAG contrast minimums; principles only"
source: "https://raw.githubusercontent.com/adobe/spectrum-tokens/main/LICENSE; https://raw.githubusercontent.com/adobe/spectrum-tokens/main/README.md; https://api.github.com/repos/adobe/spectrum-tokens/contents/; https://raw.githubusercontent.com/adobe/spectrum-design-data/main/LICENSE; https://raw.githubusercontent.com/adobe/spectrum-design-data/main/COPYRIGHT; https://api.github.com/repos/adobe/spectrum-design-data/contents/; https://raw.githubusercontent.com/adobe/spectrum-design-data/main/packages/tokens/package.json; https://api.github.com/repos/adobe/spectrum-design-data/contents/packages/tokens/src; https://raw.githubusercontent.com/adobe/spectrum-design-data/main/packages/tokens/src/color-palette.json; https://spectrum.adobe.com/page/color-palette/"
retrieved: 2026-12-01
confidence: 0.75
applies_to: [ORV-315, ORV-316, ORV-317]
license: own-words
---

## Evidence

Practice. The shape below is read from Adobe's own repositories on `main` and the Spectrum docs site on 2026-12-01 through a fetch tool, no commit hash shown. Apache-2.0 is not on the README licence list, so this entry is in our words with short quotes and holds no table of values (`scale-licence-1`). The licence reading is our reading of the text, not legal advice. Confidence 0.75, under 0.8: the palette file is about 330,000 characters and the fetch tool read it in four parts, so the family list below joins four partial readings, and the docs page's own figure differs from it (see the last section).

### Licence

The old repository's README: "This repository has been renamed from **`spectrum-tokens`** to **`spectrum-design-data`**" and "All active development has moved to adobe/spectrum-design-data"; the npm package keeps the name `@adobe/spectrum-tokens`. Both repositories' `LICENSE` files are the Apache License, Version 2.0; the new one's Appendix names "Copyright 2026 Adobe", and its `COPYRIGHT` file says "Adobe holds the copyright for all the files found in this repository." `packages/tokens/package.json` says `"license": "Apache-2.0"`. Section 4 of the licence sets the conditions, among them:

> (c) You must retain, in the Source form of any Derivative Works
> that You distribute, all copyright, patent, trademark, and
> attribution notices from the Source form of the Work,
> excluding those notices that do not pertain to any part of
> the Derivative Works; and

- **What it allows (our reading):** Apache-2.0 allows copying and redistribution of the Work, values included, on the section 4 conditions: a copy of the licence (a), a notice on modified files (b), the retained notices (c) above, and the NOTICE file's notices when the Work has one (d). The new repository's root listing shows a `COPYRIGHT` file and no NOTICE file.
- **Attribution it asks:** a copy of the licence and the retained copyright notices.
- **What this card does with it:** Apache-2.0 is not on the README list, so under `scale-licence-1` the values are principles only here (spec open question 2). The docs page states no licence or terms.

### Shape

- **File:** `packages/tokens/src/color-palette.json`, beside `color-aliases.json`, `semantic-color-palette.json` and component token files. Token names are `<family>-<step>`; each token points at a `$schema` for colour tokens, has a `uuid`, and holds a `color-set` with `light`, `dark` and `wireframe` values, for example `blue-100` light `"rgb(245, 249, 255)"`.
- **Families and steps, from the four partial readings:** 18 hue families at 100 to 1600 in hundreds: blue, brown, celery, chartreuse, cinnamon, cyan, fuchsia, green, indigo, magenta, orange, pink, purple, red, seafoam, silver, turquoise and yellow (red's 100 and 1000 to 1300 fell outside the parts that showed it, so its full range is not confirmed). Gray at 25, 50, 75, 100 and 200 to 1000 in hundreds. `static-*` families (blue, chartreuse, cyan, fuchsia, green, indigo, magenta, orange, purple, red, turquoise) with a few steps each; `transparent-black`, `transparent-white`, `transparent-neutral`, `transparent-neutral-inverse`, `transparent-static-black` and `transparent-static-white` with steps between 0 and 1000; a deprecated `black` ("Replaced with transparent-static-black-1000") and a `white`. These are the fetch tool's readings, not a script count.
- **Method and contrast, from the docs page:** "Spectrum colors are generated using the Leonardo color tool." (Leonardo is [[K-0022-adobe-leonardo-contrast-targeted-palettes]].) "Lightness stops are input for each color in order to get aliased colors." The tokens are "guaranteed to meet or exceed WCAG contrast minimums", and the page says "The icon or illustration should use the 900 index in light theme."

### Open points

- The docs page's image description shows "15 hue rows", each "with 16 columns transitioning from light to dark", while the file read here holds 18 hue families at 16 steps. The pages read do not explain the gap.
- Which pairs of steps the WCAG guarantee covers; the page sentence does not say.

## Why it matters for ORIVILO

Answers ORV-315 question A1. Spectrum is a shipped palette made by a contrast-targeting generator with one value per theme for every step, which ORV-316 may use as a principle; its values stay out of the repo unless the owner adds Apache-2.0 to the list.
