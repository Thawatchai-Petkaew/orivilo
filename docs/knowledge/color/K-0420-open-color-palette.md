---
id: K-0420
topic: color
claim: "Open Color 1.9.1 holds 13 hues of 10 steps (array index 0 to 9) plus white and black as hex in `open-color.json`, with CSS, Sass, Less and Stylus copies, and its pages read give no role per step beyond UI use and no contrast guarantee; may copy as data under MIT, attribution: the copyright line (2016 heeyeun) and the MIT permission notice in all copies or substantial portions"
source: "https://raw.githubusercontent.com/yeun/open-color/master/LICENSE; https://raw.githubusercontent.com/yeun/open-color/master/package.json; https://raw.githubusercontent.com/yeun/open-color/master/open-color.json; https://raw.githubusercontent.com/yeun/open-color/master/README.md; https://yeun.github.io/open-color/"
retrieved: 2026-12-01
confidence: 0.8
applies_to: [ORV-315, ORV-316, ORV-317]
license: MIT
---

## Evidence

Practice. The shape below is read from the maintainer's repository on `master` and the project site on 2026-12-01 through a fetch tool, no commit hash shown. The licence reading is our reading of the text, not legal advice. Confidence 0.8: one maintainer, licence file, package file, data file and site agree.

### Licence

The repository's `LICENSE` file opens:

> MIT License
>
> Copyright (c) 2016 heeyeun

Its grant:

> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, ...

Its condition:

> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.

`package.json` says `"license": "MIT"`; the site lists "MIT license" and "Version 1.9.1". The README calls the project open source and names no licence.

- **What it allows (our reading):** `open-color.json` is a file of the Software, so copying its values into our repo as data is inside the grant.
- **Attribution it asks:** the copyright notice and the permission notice in all copies or substantial portions. The text does not say whether a list of colour values is a substantial portion, so a copy keeps both.

### Shape

- **Files:** `package.json` (`open-color` 1.9.1, `main` `open-color.json`) ships `open-color.js`, `open-color.json`, `open-color.css`, `open-color.scss`, `open-color.less`, `open-color.styl` and `open-color.d.ts`. The README also names SVG, TeX and Open Color Tools (`.oco`) formats.
- **Hues and steps:** `open-color.json` has `white`, `black`, then 13 hues: gray, red, pink, grape, violet, indigo, blue, cyan, teal, green, lime, yellow and orange, each an array of 10 hex strings with no step labels, running from lightest to darkest (the fetch tool's reading of the file, not a script count). The README: "0 to 9. Brightness spectrum."
- **Notation:** six-digit lowercase hex. The file opens:

```text
{
  "white": "#ffffff",
  "black": "#000000",
  "gray": [
```

- **Roles:** none per step. The README says the palette is a "color scheme optimized for UI like font, background, border, etc." and lists goals ("All colors shall have adequate use", "All colors will be beautiful in itself and harmonious"), with no selection method.
- **Contrast:** no guarantee stated in the pages read.

## Why it matters for ORIVILO

Answers ORV-315 question A1. Open Color is MIT and small (13 hues by 10 steps in hex), so ORV-316 and ORV-317 may use it as data with its notice; it carries no roles, no contrast promise and no stated method.
