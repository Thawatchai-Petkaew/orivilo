---
id: K-0416
topic: color
claim: "Untitled UI React defines one colour scale of its own in `styles/theme.css`, `brand` at steps 50 to 950 in `rgb()`, and takes the other 14 scales its semantic tokens name (among them neutral, red, green and yellow) from Tailwind's default palette through the Tailwind import in `styles/globals.css`; its LICENSE file grants MIT on the Software while its README says the licence applies only to the components in the repository, and the pages read do not settle whether the theme file is covered, so the brand scale is recorded as principles only"
source: "https://raw.githubusercontent.com/untitleduico/react/main/LICENSE; https://github.com/untitleduico/react (README); https://raw.githubusercontent.com/untitleduico/react/main/README.md; https://api.github.com/repos/untitleduico/react/contents/; https://api.github.com/repos/untitleduico/react/contents/styles; https://raw.githubusercontent.com/untitleduico/react/main/styles/theme.css; https://raw.githubusercontent.com/untitleduico/react/main/styles/globals.css"
retrieved: 2026-12-01
confidence: 0.65
applies_to: [ORV-315, ORV-316, ORV-317]
license: own-words
---

## Evidence

Practice. The shape below is read from the maintainer's repository on `main` on 2026-12-01 through a fetch tool, no commit hash shown. [[K-0386-untitled-ui-libraries-versions-and-licenses]] already records the library as MIT; this entry records only what it left open, whether the colour values fall under that licence or come from another source. The licence reading is our reading of the text, not legal advice. Confidence 0.65, below 0.7 on purpose: the pages read do not settle whether the licence covers the theme file, so this entry is a lead, not grounds for a decision.

### Licence

The repository's `LICENSE` file opens:

> MIT License
>
> Copyright (c) 2025 Untitled UI

and carries the standard MIT grant ("to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software") with the condition "The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software."

The README, under its License heading, scopes it:

> Untitled UI React open-source components are licensed under the MIT license, which means you can use them for free in unlimited commercial projects.

Its note:

> This license applies only to the components included in this open-source repository.

It adds that "Untitled UI React PRO" "is subject to a separate license agreement".

- **What it allows (our reading):** the LICENSE file alone would cover every file of the repository, `styles/theme.css` included. The README narrows the statement to "the components", and a theme stylesheet is not a component by name. The two pages read do not settle which reading the maintainer means, so under `scale-licence-1` the brand scale is recorded in our words, with no values beyond the short sample below.
- **Attribution it asks, if MIT covers the file:** the copyright notice and the permission notice in all copies or substantial portions.

### Shape

- **Files:** `styles/` holds `globals.css`, `theme.css` and `typography.css`. `globals.css` imports `tailwindcss`, then `./theme.css` and `./typography.css`, and defines no `--color-` property.
- **Own scale:** `theme.css` defines one stepped scale, `brand`, at 50, 100, 200, 300, 400, 500, 600, 700, 800, 900 and 950, in `rgb(r g b)`. A sample:

```text
--color-brand-50: rgb(249 245 255);
--color-brand-100: rgb(244 235 255);
```

- **Borrowed scales:** `theme.css` refers to 14 more scales by `var(...)` without defining them: neutral, blue, red, yellow, green, orange, indigo, fuchsia, pink, purple, sky, slate, emerald and amber (the fetch tool's reading of the roughly 590-line file, not a script count). The file holds no `--color-gray-`, `--color-error-`, `--color-success-` or `--color-warning-` scale. Our reading: since `globals.css` imports `tailwindcss` first, those names resolve to Tailwind's default palette, MIT ([[K-0419-tailwind-default-palette-oklch]]).
- **Roles:** semantic tokens name the role and point at a step, for example `--color-text-primary: var(--color-neutral-900);`, `--color-bg-brand-solid: var(--color-brand-600);` and `--color-text-error-primary: var(--color-red-600);`. The file also holds a `.dark-mode` block, not read in detail.
- **Contrast:** no guarantee stated in the pages read.

### What the pages read do not show

- Whether "components" in the README includes the files under `styles/`.
- Where the brand values come from, and whether they match the palette of the Untitled UI Figma kit, which the README names as the base and which was not read.

## Why it matters for ORIVILO

Answers ORV-315 question A1. Untitled UI React's colours are mostly Tailwind's, which K-0419 covers; its one own scale stays principles only until the maintainer's licence scope for `styles/` is settled, a question for the owner or a later envelope.
