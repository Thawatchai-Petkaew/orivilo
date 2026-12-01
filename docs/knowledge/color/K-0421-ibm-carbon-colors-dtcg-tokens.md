---
id: K-0421
topic: color
claim: "IBM Carbon's `@carbon/colors` (11.63.0-rc.0 on main, Apache-2.0) holds its palette in `packages/colors/tokens/colors.tokens.json` in the W3C design tokens format: 12 families of ten grades (10 to 100), each grade with a hover value, plus black and white, written as sRGB components with hex, and its docs state contrast as a minimum number of grade steps; principles only"
source: "https://raw.githubusercontent.com/carbon-design-system/carbon/main/LICENSE; https://api.github.com/repos/carbon-design-system/carbon/contents/; https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/colors/package.json; https://api.github.com/repos/carbon-design-system/carbon/contents/packages/colors/src; https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/colors/src/index.ts; https://api.github.com/repos/carbon-design-system/carbon/contents/packages/colors/tokens; https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/colors/tokens/colors.tokens.json; https://carbondesignsystem.com/elements/color/overview/"
retrieved: 2026-12-01
confidence: 0.8
applies_to: [ORV-315, ORV-316, ORV-317]
license: own-words
---

## Evidence

Practice. The shape below is read from IBM's own repository on `main` and the Carbon docs site on 2026-12-01 through a fetch tool, no commit hash shown. Apache-2.0 is not on the README licence list, so this entry is in our words with short quotes and holds no table of values (`scale-licence-1`). The licence reading is our reading of the text, not legal advice. Confidence 0.8: one publisher, licence file, package file, token file and docs page agree.

### Licence

The repository's `LICENSE` file is the Apache License, Version 2.0, with "Copyright 2015 IBM Corp." in its Appendix; `packages/colors/package.json` says `"license": "Apache-2.0"`, and `src/index.ts` opens:

```text
/**
 * Copyright IBM Corp. 2018, 2026
 *
 * This source code is licensed under the Apache-2.0 license found in the
 * LICENSE file in the root directory of this source tree.
 */
```

Section 2 grants "a perpetual, worldwide, non-exclusive, no-charge, royalty-free, irrevocable copyright license to reproduce, prepare Derivative Works of, publicly display, publicly perform, sublicense, and distribute the Work". Section 4 sets the conditions:

> (a) You must give any other recipients of the Work or
> Derivative Works a copy of this License; and
>
> (b) You must cause any modified files to carry prominent notices
> stating that You changed the files; and

- **What it allows (our reading):** copying the values is inside the section 2 grant, on the section 4 conditions: (a) and (b) above, (c) keeping the copyright, patent, trademark and attribution notices of the source, and (d) carrying the NOTICE file's notices when the Work has one. The repository's root listing shows no NOTICE file.
- **Attribution it asks:** a copy of the licence and the retained copyright notices.
- **What this card does with it:** Apache-2.0 is not on the README list, so under `scale-licence-1` the values are principles only here (spec open question 2). The docs page states no palette licence; its footer reads "Copyright © 2026 IBM" with a terms link, not read.

### Shape

- **Files:** `packages/colors/tokens/colors.tokens.json` is the source; `src/` holds `index.ts` and `rgb.ts`, and `index.ts` re-exports `../js/generated/colors.js`, which a comment says is generated from the token file.
- **Format:** W3C Design Tokens, `$schema` pointing at the designtokens.org 2025.10 format; each token has `$type: "color"`, `$description` and a `$value` object with `colorSpace` (`srgb`), `components` from 0 to 1, and `hex`.
- **Families and grades:** 12 families in file order: yellow, orange, red, magenta, purple, blue, cyan, teal, green, coolGray, gray and warmGray, each with grades 10 to 100 in tens and a hover token per grade (`10Hover` and so on), plus `black`, `blackHover`, `white` and `whiteHover`; 244 colour tokens in all by the fetch tool's reading, not a script count. The docs page: "The IBM palette is comprised of twelve color grades[-]Black, White and ten values for each hue."
- **Roles:** the docs page: "The neutral gray family is dominant in the default themes." and "The core blue family serves as the primary action color across all IBM products and experiences."
- **Contrast:** the docs page gives "the minimum number of steps required to achieve commonly used contrast ratios"; for grade 10 its table reads "60 through Black (5 steps)" for 4.5:1 and "50 through Black (4 steps)" for 3:1.

## Why it matters for ORIVILO

Answers ORV-315 question A1. Carbon states contrast as a distance between grades of one scale, a rule ORV-316 may reuse as a principle; its values stay out of the repo unless the owner adds Apache-2.0 to the list.
