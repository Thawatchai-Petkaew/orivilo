---
id: K-0422
topic: color
claim: "GitHub Primer's `@primer/primitives` 11.10.0 (MIT) holds base colour scales per theme in `src/tokens/base/color/<mode>/*.json5`: `light.json5` has nine families (neutral at steps 0 to 13, eight hues at 0 to 9) and `display-light.json5` has 19 display hues at 0 to 9, each value an hsl object with hex, and the pages read state no contrast guarantee for the base scales; may copy as data under MIT, attribution: the GitHub copyright line and the MIT permission notice in all copies or substantial portions"
source: "https://raw.githubusercontent.com/primer/primitives/main/LICENSE; https://raw.githubusercontent.com/primer/primitives/main/package.json; https://raw.githubusercontent.com/primer/primitives/main/README.md; https://api.github.com/repos/primer/primitives/contents/src/tokens/base/color; https://api.github.com/repos/primer/primitives/contents/src/tokens/base/color/light; https://api.github.com/repos/primer/primitives/contents/src/tokens/base/color/dark; https://raw.githubusercontent.com/primer/primitives/main/src/tokens/base/color/light/light.json5; https://raw.githubusercontent.com/primer/primitives/main/src/tokens/base/color/light/display-light.json5; https://primer.style/product/primitives/color/"
retrieved: 2026-12-01
confidence: 0.8
applies_to: [ORV-315, ORV-316, ORV-317]
license: MIT
---

## Evidence

Practice. The shape below is read from GitHub's own repository on `main` and the Primer docs site on 2026-12-01 through a fetch tool, no commit hash shown. The licence reading is our reading of the text, not legal advice. Confidence 0.8: one publisher, licence file, package file and token files agree.

### Licence

The repository's `LICENSE` file opens:

> The MIT License (MIT)
>
> Copyright (c) 2018 GitHub Inc.

Its grant:

> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, ...

Its condition:

> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.

`package.json` says `"license": "MIT"`, and the README's licence line is `[MIT](./LICENSE) &copy; [GitHub](https://github.com/)`.

- **What it allows (our reading):** the token files are files of the Software, so copying their values into our repo as data is inside the grant.
- **Attribution it asks:** the copyright notice and the permission notice in all copies or substantial portions. The text does not say whether a list of colour values is a substantial portion, so a copy keeps both.

### Shape

- **Files:** `src/tokens/base/color/light/` holds `light.json5`, `light.high-contrast.json5` and `display-light.json5`; `src/tokens/base/color/dark/` holds `dark.json5`, `dark.dimmed.json5`, `dark.high-contrast.json5` and `display-dark.json5`. Only the two light files named in the claim were opened. The README says built data is served from `dist/`, with "`dist/css` contains CSS files with values available as CSS variables", and imports nine themes, among them light, dark, dark-dimmed, the high-contrast pair, two colorblind and two tritanopia themes.
- **Base scales, `light.json5`:** under `base.color`, nine families: neutral, blue, green, yellow, orange, red, purple, pink and coral. Neutral runs 0 to 13, with 0 an alias of `{base.color.white}` and 13 of `{base.color.black}`; the other eight run 0 to 9. `black`, `inset`, `transparent` and `white` stand alone. That is the fetch tool's reading, not a script count.
- **Display scales, `display-light.json5`:** under `base.display.color`, 19 hues, each 0 to 9: gray, auburn, brown, orange, yellow, lemon, olive, lime, green, pine, teal, cyan, blue, indigo, purple, plum, pink, red and coral, plus black and white.
- **Notation:** each token has `$type: 'color'`, a `$value` object with `colorSpace: 'hsl'`, `components` and `hex`, and `$extensions` naming a Figma collection. A sample from `light.json5`:

```text
      black: {
        $value: {
          colorSpace: 'hsl',
          components: [213.3, 12.7, 13.9],
          hex: '#1f2328',
        },
```

- **Roles:** the base files carry none per step. The docs page groups the CSS variables it lists as Foundational (Foreground, Background, Border, Shadow) and Pattern (Button, Control, Data visualization, Focus, Overlay), and says "This page only shows colors in the site's active theme".
- **Contrast:** no guarantee stated in the pages read; the high-contrast theme files exist but were not opened.

### What the pages read do not show

- Whether Primer means its base scales to be used directly or only through the functional tokens; the README and the docs page read do not say.
- The purpose of the display scales; the file has no comment on it.

## Why it matters for ORIVILO

Answers ORV-315 question A1. Primer is MIT and ships one scale set per theme, including high-contrast and colour-vision themes, so ORV-316 and ORV-317 may use its base scales as data with the GitHub notice.
