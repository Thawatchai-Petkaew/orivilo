---
id: K-0417
topic: color
claim: "Google publishes a fixed Material hue palette as Sass variables in `packages/mdc-theme/_color-palette.scss` of its MIT repository `material-components-web`: 19 hues at steps 50 to 900, 16 of them with accent steps a100, a200, a400 and a700, all in hex, with no roles or contrast guarantee in the pages read; may copy as data under MIT, attribution: the Google copyright line and the MIT permission notice in all copies or substantial portions"
source: "https://raw.githubusercontent.com/material-components/material-components-web/master/LICENSE; https://api.github.com/repos/material-components/material-components-web/contents/packages/mdc-theme; https://raw.githubusercontent.com/material-components/material-components-web/master/packages/mdc-theme/_color-palette.scss"
retrieved: 2026-12-01
confidence: 0.75
applies_to: [ORV-315, ORV-316, ORV-317]
license: MIT
---

## Evidence

Practice. The shape below is read from Google's own repository on `master` on 2026-12-01 through a fetch tool, no commit hash shown. [[K-0021-material-color-utilities-hct-deterministic-schemes]] records Material's generator, not fixed values; this entry is the fixed palette, and [[K-0418-material-3-reference-palette-in-material-web]] is Material 3's reference palette. The licence reading is our reading of the text, not legal advice. Confidence 0.75, under 0.8: Material's guideline page on colour (<https://m2.material.io/design/color/the-color-system.html>) returned only its title to the fetch tool, so the palette's role and any terms on that page were not read.

### Licence

The repository's `LICENSE` file opens:

> The MIT License
>
> Copyright (c) 2014-2020 Google, Inc.

The palette file carries its own header, which opens:

```text
//
// Copyright 2017 Google Inc.
//
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
```

The repository licence's condition:

> The above copyright notice and this permission notice shall be included in
> all copies or substantial portions of the Software.

- **What it allows (our reading):** the copyright holder, Google, licenses the palette file itself under the MIT grant, so copying its values as data is inside "copy, modify, merge, publish, distribute".
- **Attribution it asks:** the copyright notice and the permission notice in all copies or substantial portions; a copy keeps the file's "Copyright 2017 Google Inc." line and the MIT text.
- **The origin:** the pages read do not say where the values were first published. Google's guideline page was not read, so any terms it states are not recorded.

### Shape

- **File:** `packages/mdc-theme/_color-palette.scss`, Sass variables `$<hue>-<step>`; the folder also holds `_color-palette.import.scss`.
- **Hues and steps:** 19 hues in file order: red, pink, purple, deep-purple, indigo, blue, light-blue, cyan, teal, green, light-green, lime, yellow, amber, orange, deep-orange, brown, grey and blue-grey. Each has 50, 100, 200, 300, 400, 500, 600, 700, 800 and 900; the 16 from red to deep-orange also have a100, a200, a400 and a700, and brown, grey and blue-grey do not. That is the fetch tool's reading of the file, not a script count. No black or white variable.
- **Notation:** hex. A sample:

```text
$red-50: #ffebee;
$red-100: #ffcdd2;
$red-200: #ef9a9a;
```

- **Roles and contrast:** none stated in the file; the guideline page that would state them was not read.

## Why it matters for ORIVILO

Answers ORV-315 question A1. Of the two fixed Material palettes this task found, this is the one under a licence on the README list, so ORV-316 and ORV-317 may use it as data with the Google MIT notice; its step roles stay unknown until the guideline page is read.
