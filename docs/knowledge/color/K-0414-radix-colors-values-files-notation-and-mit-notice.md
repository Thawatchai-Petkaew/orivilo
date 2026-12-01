---
id: K-0414
topic: color
claim: "Radix Colors 3.0.0 holds its values in `src/light.ts`, `src/dark.ts`, `src/blackA.ts` and `src/whiteA.ts` of the MIT repository `radix-ui/colors`, light scales written as hex and as `color(display-p3 r g b)` with alpha twins, and a build script turns them into CSS files of custom properties named `--<scale>-<step>`; may copy as data under MIT, attribution: the copyright lines (Modulz 2021-2022, WorkOS 2022-present) and the MIT permission notice in all copies or substantial portions"
source: "https://raw.githubusercontent.com/radix-ui/colors/main/LICENSE; https://github.com/radix-ui/colors (README); https://raw.githubusercontent.com/radix-ui/colors/main/package.json; https://api.github.com/repos/radix-ui/colors/contents/src; https://raw.githubusercontent.com/radix-ui/colors/main/src/light.ts; https://raw.githubusercontent.com/radix-ui/colors/main/scripts/build-css-modules.js; https://www.radix-ui.com/colors/docs/overview/installation; https://www.radix-ui.com/colors/docs/palette-composition/scales"
retrieved: 2026-12-01
confidence: 0.8
applies_to: [ORV-315, ORV-316, ORV-317]
license: MIT
---

## Evidence

Practice. The shape below is read from the maintainer's own repository on `main` and its docs site on 2026-12-01 through a fetch tool, no commit hash shown; the step roles and the APCA guarantee are already in [[K-0023-radix-colors-step-roles-and-apca-guarantee]] and are not repeated. The licence reading is our reading of the text, not legal advice. Confidence 0.8: one publisher, licence file, source and docs agree.

### Licence

The repository's `LICENSE` file opens:

> MIT License
>
> Copyright (c) 2021-2022 Modulz
> Copyright (c) 2022-Present WorkOS

Its grant:

> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, ...

Its condition:

> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.

`package.json` says `"license": "MIT"`, and the README's licence line reads "Licensed under the MIT License, Copyright © 2022-present WorkOS".

- **What it allows (our reading):** the values sit in source files of the repository, which is the Software the grant names, so copying them into our repo as data is inside "copy, modify, merge, publish, distribute".
- **Attribution it asks:** the copyright notice and the permission notice in all copies or substantial portions. The text does not say whether a list of colour values is a substantial portion, so a copy keeps both notices, with both copyright lines.
- **The docs site:** the installation page carries no licence or attribution statement (read 2026-12-01), as K-0023 found for the docs; the values are taken from the repository, not the site.

### Shape

- **Files:** `src/` holds `blackA.ts`, `dark.ts`, `index.ts`, `light.ts` and `whiteA.ts`. `package.json` names `@radix-ui/colors` version 3.0.0, `main` `./src/index.ts`, and a build that runs `tsup` and `scripts/build-css-modules.js`. `dark.ts`, `blackA.ts` and `whiteA.ts` were listed, not opened.
- **Scales and steps:** `src/light.ts` exports 124 constants, 31 base names times four forms (none, `A`, `P3`, `P3A`), each scale object with keys `<name>1` to `<name>12`; this count is the fetch tool's reading of the `export const` lines, not a script. The scales page lists the same 31 names (own comparison): Gray, Mauve, Slate, Sage, Olive, Sand, Gold, Bronze, Brown, Yellow, Amber, Orange, Tomato, Red, Ruby, Crimson, Pink, Plum, Purple, Violet, Iris, Indigo, Blue, Cyan, Teal, Jade, Green, Grass, Lime, Mint and Sky, then "Overlays" (Black Alpha and White Alpha), which "are designed for overlays and don't change across light and dark theme".
- **Notation:** sRGB values are hex strings; P3 values are `color(display-p3 r g b)` with components from 0 to 1. A sample from `src/light.ts`:

```text
export const gray = {
  gray1: "#fcfcfc",
  gray2: "#f9f9f9",
export const grayP3 = {
  gray1: "color(display-p3 0.988 0.988 0.988)",
  gray2: "color(display-p3 0.975 0.975 0.975)",
```

- **CSS output:** the build script writes one CSS file per sRGB scale (for example `gray.css`, `gray-dark.css`, `gray-alpha.css`, `black-alpha.css`), with the P3 values inside `@supports (color: color(display-p3 1 1 1))` and `@media (color-gamut: p3)` in the same file. Property names are lowercase kebab case with a hyphen before the step, `gray1` to `--gray-1`. The installation page loads these files from a CDN, for example `@radix-ui/colors@3.0.0/blue.css`, with dark scales under a `-dark` suffix.
- **Roles and contrast:** K-0023.

### What the pages read do not show

- The notation of the alpha scales and of `dark.ts`, which were not opened.
- The custom palette tool's method, which belongs to question B1, not A1.

## Why it matters for ORIVILO

Answers ORV-315 question A1. Radix's scales may serve ORV-316 as a fixture or a reference and ORV-317 as swatches, as long as the copy carries the MIT notice with both copyright lines.
