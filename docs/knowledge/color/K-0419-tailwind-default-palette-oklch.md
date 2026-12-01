---
id: K-0419
topic: color
claim: "Tailwind CSS's default palette lives in `packages/tailwindcss/theme.css` of its MIT repository as 26 named scales of 11 steps (50 to 950) written in `oklch()`, plus black and white in hex, and the pages read give no step roles and no contrast guarantee; may copy as data under MIT, attribution: the Tailwind Labs copyright line and the MIT permission notice in all copies or substantial portions"
source: "https://raw.githubusercontent.com/tailwindlabs/tailwindcss/main/LICENSE; https://raw.githubusercontent.com/tailwindlabs/tailwindcss/main/packages/tailwindcss/theme.css; https://tailwindcss.com/docs/colors"
retrieved: 2026-12-01
confidence: 0.8
applies_to: [ORV-315, ORV-316, ORV-317]
license: MIT
---

## Evidence

Practice. The shape below is read from the maintainer's repository on `main` and its docs page on 2026-12-01 through a fetch tool, no commit hash and no package version read. The licence reading is our reading of the text, not legal advice. Confidence 0.8: one publisher, licence file, source file and docs page agree.

### Licence

The repository's `LICENSE` file opens:

> MIT License
>
> Copyright (c) Tailwind Labs, Inc.

Its grant:

> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, ...

Its condition:

> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.

- **What it allows (our reading):** `theme.css` is a file of the Software, so copying its values into our repo as data is inside the grant.
- **Attribution it asks:** the copyright notice and the permission notice in all copies or substantial portions. The text does not say whether a list of colour values is a substantial portion, so a copy keeps both.
- **The docs page:** it states no licence for the palette; its footer is a general site notice ("Copyright © 2026 Tailwind Labs Inc." and a trademark policy link). The values are taken from the repository file, not the page.

### Shape

- **File:** `packages/tailwindcss/theme.css`, custom properties `--color-<name>-<step>`.
- **Scales and steps:** 26 names in file order: red, orange, amber, yellow, lime, green, emerald, teal, cyan, sky, blue, indigo, violet, purple, fuchsia, pink, rose, slate, gray, zinc, neutral, stone, mauve, olive, mist and taupe, each at 50, 100, 200, 300, 400, 500, 600, 700, 800, 900 and 950. That is the fetch tool's reading of the `--color-` lines (286 scale lines plus `--color-black` and `--color-white`, 288 in all), not a script count. The docs page: "Every color in the default palette includes 11 steps, with 50 being the lightest, and 950 being the darkest."
- **Notation:** `oklch(L% C H)`, lightness as a percentage, chroma, hue in degrees; black and white in hex. A sample:

```text
--color-red-50: oklch(97.1% 0.013 17.38);
--color-red-100: oklch(93.6% 0.032 17.717);
--color-mauve-50: oklch(98.5% 0 none);
--color-olive-50: oklch(98.8% 0.003 106.5);
--color-black: #000;
```

- **Hex on the docs page:** the page offers "the nearest hex value" on shift-click, so hex is a conversion the site makes, not a value the file holds.
- **Roles:** none per step in the pages read; the page says only that the palette is "carefully crafted by expert designers" and that a scale can be reused under another name, "like redefining `--color-gray-*` to use the `--color-slate-*` scale".
- **Contrast:** no guarantee stated in the pages read.

### Copies of this palette in other libraries

shadcn/ui ([[K-0415-shadcn-ui-color-values-are-tailwind-palette]]) and Untitled UI React ([[K-0416-untitled-ui-react-brand-scale-and-licence-scope]]) use this palette; their entries record it.

## Why it matters for ORIVILO

Answers ORV-315 question A1. The Tailwind palette is MIT and in OKLCH, so ORV-316 may use it as a fixture or a reference and ORV-317 may show it, with the Tailwind Labs notice; it carries no roles or contrast promise, so any role mapping or contrast claim is ours to check.
