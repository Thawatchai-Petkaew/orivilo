---
id: K-0415
topic: color
claim: "shadcn/ui ships two sets of colour values in its MIT repository: `apps/v4/registry/_legacy-colors.ts`, 26 scales of 11 steps that its Colors page calls the complete Tailwind color palette, each step in hex, rgb, hsl and oklch, and `apps/v4/registry/themes.ts`, 24 themes of role variables in `oklch()` whose origin the pages read do not state; may copy as data under MIT, attribution: the shadcn copyright line and the MIT permission notice, and for the Tailwind-origin scales also the Tailwind Labs copyright line and notice"
source: "https://raw.githubusercontent.com/shadcn-ui/ui/main/LICENSE.md; https://api.github.com/repos/shadcn-ui/ui/contents/apps/v4/registry; https://raw.githubusercontent.com/shadcn-ui/ui/main/apps/v4/registry/_legacy-colors.ts; https://raw.githubusercontent.com/shadcn-ui/ui/main/apps/v4/registry/base-colors.ts; https://raw.githubusercontent.com/shadcn-ui/ui/main/apps/v4/registry/themes.ts; https://ui.shadcn.com/colors; https://ui.shadcn.com/docs/theming; https://raw.githubusercontent.com/tailwindlabs/tailwindcss/main/LICENSE"
retrieved: 2026-12-01
confidence: 0.75
applies_to: [ORV-315, ORV-316, ORV-317]
license: MIT
---

## Evidence

Practice. The shape below is read from the maintainer's repository on `main` and its docs site on 2026-12-01 through a fetch tool, no commit hash shown. [[K-0393-shadcn-ui-registry-dependency-and-persian-path]] already records the library as MIT; this entry records only what it left open, whether the colour values fall under that licence or come from another source. The licence reading is our reading of the text, not legal advice. Confidence 0.75, under the 0.8 a single publisher allows: the origin of the theme values is not stated in the pages read, and the scale values were not compared one by one with Tailwind's.

### Licence

The repository's `LICENSE.md`:

> MIT License
>
> Copyright (c) 2023 shadcn

Its condition:

> The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software

- **What it allows (our reading):** both files are source files of the Software, so the shadcn grant covers copying them as data.
- **Where the scale values come from:** the Colors page, built from this repository, is titled "Tailwind Colors in Every Format" and says: "The complete Tailwind color palette in HEX, RGB, HSL, CSS variables, and classes." Tailwind's own `LICENSE` is MIT, "Copyright (c) Tailwind Labs, Inc.", with the same condition (K-0419). Our reading: a copy of these scales keeps both notices, shadcn's for the file and Tailwind Labs' for the palette.
- **Attribution it asks:** the copyright notice and the permission notice in all copies or substantial portions. The text does not say whether a list of colour values is a substantial portion, so a copy keeps the notices.

### Shape

- **Scales, `_legacy-colors.ts`:** no comment and no source named in the file. Top-level keys: `inherit`, `current`, `transparent`, `black`, `white`, then 26 scales: neutral, stone, zinc, slate, gray, mauve, olive, mist, taupe, red, orange, amber, yellow, lime, green, emerald, teal, cyan, sky, blue, indigo, violet, purple, fuchsia, pink and rose, each at 50, 100, 200, 300, 400, 500, 600, 700, 800, 900 and 950 (the fetch tool's reading of the file, not a script count). They are the same 26 names as Tailwind's `theme.css` (own comparison with K-0419). Each step is an object with `scale`, `hex`, `rgb`, `hsl` and `oklch`:

```text
{
  scale: 50,
  hex: "#fafafa",
```

- **Themes, `themes.ts`:** 24 themes: neutral, stone, zinc, mauve, olive, mist, taupe, then amber, blue, cyan, emerald, fuchsia, green, indigo, lime, orange, pink, purple, red, rose, sky, teal, violet and yellow. The neutral theme's light set has 32 variables, among them `background`, `foreground`, `primary`, `primary-foreground`, `destructive`, `border`, `input`, `ring`, `chart-1` to `chart-5`, eight `sidebar` variables and `radius`, which is not a colour. Values are OKLCH with lightness from 0 to 1, for example `background: "oklch(1 0 0)"` and `foreground: "oklch(0.145 0 0)"`.
- **Base colours:** `base-colors.ts` selects seven of those themes, neutral, stone, zinc, mauve, olive, mist and taupe; the theming page names the same seven as the options of `tailwind.baseColor`.
- **Roles:** the theme variables are roles by name (background and foreground pairs, primary, border, ring, chart, sidebar); the scales carry none.
- **Contrast:** no guarantee stated in the pages read.

### What the pages read do not show

- Where the theme values come from. Some may be Tailwind steps written in another notation; that was not checked.
- Whether each hex, rgb and hsl value in `_legacy-colors.ts` equals Tailwind's OKLCH value after conversion; no conversion was run.

## Why it matters for ORIVILO

Answers ORV-315 question A1. The colour scales shadcn/ui ships are Tailwind's palette by its own Colors page, which Tailwind's own file also holds (K-0419). Its theme values are MIT under shadcn; while their origin is unknown, our reading is that a copy carries both notices.
