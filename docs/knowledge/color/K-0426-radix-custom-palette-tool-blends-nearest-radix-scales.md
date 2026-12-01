---
id: K-0426
topic: color
claim: "Radix's custom palette tool is published in the radix-ui/website repository (MIT, `components/generate-radix-colors.tsx` at commit 88a9f14, called from `app/colors/custom/color-theme-provider.tsx`); it does not compute steps from the seed by formula but works in OKLCH from the Radix scales: it finds the two scales nearest the accent by OKLab distance, mixes them, gives all twelve steps the accent's hue and scales their chroma by the accent's ratio to the nearest step (capped at 1.5 times the accent's chroma), re-eases lightness toward the chosen background with Bezier curves, uses the accent itself as step 9 unless it lies within 25 (OKLab distance times 100) of step 1, picks the text colour on step 9 by APCA Lc 40, takes the gray from a separate input matched only to the six Radix grays, and calls no gamut-mapping function"
source: "https://www.radix-ui.com/colors/docs/overview/custom-palettes; https://api.github.com/repos/radix-ui/website/contents/components; https://api.github.com/repos/radix-ui/website/commits?path=components/generate-radix-colors.tsx&per_page=3; https://raw.githubusercontent.com/radix-ui/website/main/LICENSE; https://raw.githubusercontent.com/radix-ui/website/88a9f14dbe36e7285d32df01e139b0ab2e1de574/LICENSE; https://raw.githubusercontent.com/radix-ui/website/88a9f14dbe36e7285d32df01e139b0ab2e1de574/README.md; https://api.github.com/repos/radix-ui/website/contents/?ref=88a9f14dbe36e7285d32df01e139b0ab2e1de574; https://api.github.com/repos/radix-ui/website/contents/app?ref=88a9f14dbe36e7285d32df01e139b0ab2e1de574; https://api.github.com/repos/radix-ui/website/contents/app/colors?ref=88a9f14dbe36e7285d32df01e139b0ab2e1de574; https://api.github.com/repos/radix-ui/website/contents/app/colors/custom?ref=88a9f14dbe36e7285d32df01e139b0ab2e1de574; https://raw.githubusercontent.com/radix-ui/website/88a9f14dbe36e7285d32df01e139b0ab2e1de574/app/colors/custom/color-theme-provider.tsx; https://raw.githubusercontent.com/radix-ui/website/88a9f14dbe36e7285d32df01e139b0ab2e1de574/app/colors/custom/utils.ts; https://raw.githubusercontent.com/radix-ui/website/88a9f14dbe36e7285d32df01e139b0ab2e1de574/app/colors/custom/page.client.tsx; https://raw.githubusercontent.com/radix-ui/website/88a9f14dbe36e7285d32df01e139b0ab2e1de574/components/generate-radix-colors.tsx"
retrieved: 2026-12-01
confidence: 0.75
applies_to: [ORV-315, ORV-316]
license: own-words
---

## Evidence

Practice. The steps below are read from the Radix website's own source at commit `88a9f14dbe36e7285d32df01e139b0ab2e1de574` (2026-06-15, "remove unused code", the newest commit touching `components/generate-radix-colors.tsx`) on 2026-12-01 through a fetch tool that quoted lines from the file. [[K-0023-radix-colors-step-roles-and-apca-guarantee]] found no published method and named a third-party package that reimplements the tool; this entry records the maintainer's own source, which K-0023 left open, and repeats none of K-0023's facts. The pinned source contradicts one statement of K-0023, which lists under what its sources do not show "A search did not find its source in the official website repo": the tool's source is in that repository at this commit, `components/generate-radix-colors.tsx`, called from `app/colors/custom/color-theme-provider.tsx`. The third-party package was not used here; it is listed once at the end. Confidence 0.75, under 0.8: one publisher and pinned source, but a few steps came to us as the fetch tool's summary of the file rather than as quoted lines (listed at the end), and the Radix scale values the method starts from were not read. Code quotes show the source's tab indentation as two spaces.

**Is this the tool's code?** The repository README opens "# Radix UI website and documentation" and says "For full documentation, visit [radix-ui.com](https://radix-ui.com)." The route `app/colors/custom/` holds the page, and its `color-theme-provider.tsx` has `import { generateRadixColors } from "@components/generate-radix-colors";` and calls it once with `appearance: "light"` and once with `appearance: "dark"`, each with `accent`, `gray` and `background` from the palette. The docs page links the tool at `/colors/custom` and links no source.

Licence, one line: the repository's `LICENSE` is the MIT License, "Copyright (c) 2024 WorkOS" (the Radix Colors values repo is a separate MIT repo, [[K-0414-radix-colors-values-files-notation-and-mit-notice]]). This entry records the method in our words with short quotes and copies no code.

### Step 1. Inputs and colour space

- **Input:** `appearance` (`"light" | "dark"`), `accent`, `gray` and `background`, each a CSS colour string. The docs page: "You can use any common CSS color format in the input fields".
- **Libraries:** `import * as RadixColors from "@radix-ui/colors";`, `import Color from "colorjs.io";`, `import BezierEasing from "bezier-easing";`.
- **Colour space:** OKLCH, with distance as `deltaEOK` (OKLab difference). The definitions of OKLab and OKLCH are question B2's to record.
- **Reference scales:** `const allScales = appearance === "light" ? lightColors : darkColors;` covers the six grays (`'gray', 'mauve', 'slate', 'sage', 'olive', 'sand'`) and 23 hue scales named after them in `scaleNames`, from `'tomato'` to `'amber'` (own count over the `scaleNames` list of `generate-radix-colors.tsx` as the fetch tool quoted it, names after the six grays); the grays alone are `grayScales`.

### Step 2. Find and mix the two nearest Radix scales

- **Nearest scales (`getScaleFromColor`):** the accent is compared with every step of every reference scale by `source.deltaEOK(color)`, and each scale is ranked by its nearest step. The two best, A and B, are mixed.
- **Mix ratio:** from the triangle of the accent and the nearest steps of A and B, by the law of cosines:

```text
// The ratio of the tangents corresponds to the ratio of the distances AD to BD
// In the end, it means how much of scale B we want to mix into scale A.
// If it’s "0" or less, this is an obtuse triangle from case 2, and we use just scale A.
const ratio = Math.max(0, tanC1 / tanC2) * 0.5;
```

By our reading, A and B are the nearest steps of the two scales, D is the foot of the accent's perpendicular on the line from A to B, and the mix amount is the length AD over the length BD, halved, or 0 when the angle at A is obtuse. Each of the twelve steps is then `Color.mix(scaleA[i], scaleB[i], ratio)`, converted to OKLCH (`.to("oklch")`), and the base colour is the step of that mixed scale nearest the accent. Which space `Color.mix` mixes in by default is not shown in the pages read.

### Step 3. Hue and chroma across the steps

```text
const ratioC = source.coords[1] / baseColor.coords[1];
// Modify hue and chroma of the scale to match the source color
scale.forEach((color) => {
  color.coords[1] = Math.min(source.coords[1] * 1.5, color.coords[1] * ratioC);
  color.coords[2] = source.coords[2];
});
```

- **Hue:** every step takes the accent's hue exactly. There is no hue shift across steps beyond that.
- **Chroma:** each step keeps the chroma curve of the mixed Radix scale, scaled by the accent's chroma over the base step's chroma, and capped at 1.5 times the accent's chroma. So the shape of chroma across lightness comes from the hand-tuned Radix scales, not from a formula.

### Step 4. Lightness steps

- **Source:** each step keeps the lightness of the mixed Radix scale, then the whole list is bent toward the chosen background by `transposeProgressionStart(to, arr, curve)`, which returns `n - diff * fn(1 - i / lastIndex)` with `diff = arr[0] - to` and `fn = BezierEasing(...curve)`. By our reading, the first entry lands exactly on `to` and later entries move less, by the easing curve, down to no move at the last step.
- **Light mode:** `to` is the background's lightness clamped to 0 to 1, the list is `[1, ...lightnessScale]` (the comment `// Add white as the first "step" of the light scale`), and the curve is `const lightModeEasing = [0, 2, 0, 2]`. The mode is chosen by `if (scale[0].coords[0] > 0.5) {`.
- **Dark mode:** the curve starts as `const darkModeEasing = [1, 0, 1, 0]`. When the background is lighter than step 1 (`const ratioL = backgroundColorL / referenceBackgroundColorL;`, `if (ratioL > 1) {`), each control value is weakened by `ease[i] = ratioL > maxRatio ? 0 : Math.max(0, ease[i] * (1 - metaRatio));` with `const maxRatio = 1.5;`, so the easing goes toward a straight line ("If background is lighter than step 0, we want to gradually change the easing to linear").

### Step 5. Step 9, its hover step and its text colour

- **Step 9 (`getStep9Colors`):** `const distance = accentBaseColor.deltaEOK(referenceBackgroundColor) * 100;` against step 1; `if (distance < 25) {` step 9 stays the scale's own step 9 ("it's likely white on white or black on black"), else `return [accentBaseColor, getTextColor(accentBaseColor)];`, the accent itself.
- **Text on step 9 (`getTextColor`):**

```text
const white = new Color("oklch", [1, 0, 0]);
if (Math.abs(white.contrastAPCA(background)) < 40) {
  const [, C, H] = background.coords;
  return new Color("oklch", [0.25, Math.max(0.08 * C, 0.04), H]);
}
return white;
```

- **Step 10 (`getButtonHoverColor`):** `const newL = L > 0.4 ? L - 0.03 / (L + 0.1) : L + 0.03 / (L + 0.1);`, a small lightness move away from the middle.

### Step 6. Neutrals

- **Operation:** the gray is not derived from the accent. A second input, `gray`, goes through the same nearest-scale, mix and hue-and-chroma steps, matched only against the six Radix grays (`const grayBaseColor = new Color(args.gray).to("oklch");`, the fetch tool's quote). So the neutral takes the hue of the gray the person gives, with the chroma curve of the nearest Radix grays scaled to it. The tool's default gray value lives in `palette-cookie.ts`, which was not read.

### Step 7. Contrast: a check on one pair only

- The only contrast computation found is APCA in `getTextColor`, threshold `40` (step 5). No contrast target is set for steps 11 and 12 or any other step; their contrast follows from the Radix scales they come from and from the lightness easing. K-0023 records Radix's own Lc 60 and Lc 90 guarantee for its fixed scales and the docs' weaker words for custom ones. APCA as a method is B2's to record.

### Step 8. Out-of-gamut values

- The file has no `.toGamut(` call (the fetch tool searched the file for it). Output is written two ways: sRGB hex by `color.to("srgb").toString({ format: "hex" })`, and wide gamut as an `oklch(...)` string by `toOklchString`. What colorjs.io does with an out-of-sRGB colour at that `toString` call is not shown in the pages read. The docs page: "The generated CSS will provide the closest sRGB fallbacks." Gamut mapping as a standard defines it is B2's.

### Claims that did not re-check

These came to us as the fetch tool's summary of `generate-radix-colors.tsx`, not as quoted lines. They carry none of this entry's confidence and are not grounds for a decision. Pages searched for a quote: the pinned `generate-radix-colors.tsx` (three reads) and the docs page `custom-palettes`.

- In light mode the added white is dropped again after the easing (`shift()`), and the dark-mode call is `transposeProgressionStart(backgroundL, lightnessScale, ease)`.
- When the nearest scale is a gray and not every match is a gray, later grays are dropped so that the second scale is a hue scale.
- An accent of pure black or pure white is replaced by a copy of the gray scale.
- Steps 11 and 12 have their chroma capped by their neighbours (the fetch tool showed only `accentScaleColors[10].coords[1] = Math.min(`).

### What the pages read do not show

- The values of the Radix scales used as reference (sRGB or P3), and the default accent, gray and background of the tool.
- Which space `Color.mix` uses and how colorjs.io converts an out-of-sRGB colour to hex.
- Whether the published site runs this commit.

### Other generators met

- `radix-theme-generator`, <https://app.unpkg.com/radix-theme-generator@0.1.1/files/README.md>: a third-party package seen in a search result only, not read, not a source for this entry.

## Why it matters for ORIVILO

Answers ORV-315 question B1. The Radix tool's recipe is: start from hand-tuned reference scales, pick the ones nearest the seed, and impose the seed's hue and chroma on their shape. ORV-316's design may take it as a principle; the reference values it needs are A1's (K-0414).
