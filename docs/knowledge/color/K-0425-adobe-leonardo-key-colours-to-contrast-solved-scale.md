---
id: K-0425
topic: color
claim: "Adobe Leonardo's `@adobe/leonardo-contrast-colors` 1.1.0 (commit eb6481d, Apache-2.0) turns one or more key colours into a scale by placing each key at its CAM02 lightness on a white-to-black line and interpolating 3000 swatches in a chosen colour space (RGB by default for a Color), then binary-searches that scale for each target contrast ratio against a background picked by the theme's lightness (WCAG 2 by default, APCA when the formula is wcag3); hue and chroma follow the keys with no rule of their own, the theme's saturation scales the keys' OKLCH chroma, no neutral is derived from the seed, the code read has no gamut step, and contrast is the input"
source: "https://api.github.com/repos/adobe/leonardo/commits?per_page=1; https://api.github.com/repos/adobe/leonardo/contents/packages/contrast-colors; https://api.github.com/repos/adobe/leonardo/contents/packages/contrast-colors/lib; https://raw.githubusercontent.com/adobe/leonardo/main/packages/contrast-colors/package.json; https://raw.githubusercontent.com/adobe/leonardo/eb6481da40df27654ac8efa42038007f6fad2431/packages/contrast-colors/lib/color.js; https://raw.githubusercontent.com/adobe/leonardo/eb6481da40df27654ac8efa42038007f6fad2431/packages/contrast-colors/lib/utils.js; https://raw.githubusercontent.com/adobe/leonardo/eb6481da40df27654ac8efa42038007f6fad2431/packages/contrast-colors/lib/theme.js; https://raw.githubusercontent.com/adobe/leonardo/eb6481da40df27654ac8efa42038007f6fad2431/packages/contrast-colors/lib/backgroundcolor.js; https://raw.githubusercontent.com/adobe/leonardo/eb6481da40df27654ac8efa42038007f6fad2431/packages/contrast-colors/README.md"
retrieved: 2026-12-01
confidence: 0.8
applies_to: [ORV-315, ORV-316]
license: own-words
---

## Evidence

Practice. The steps below are read from Adobe's own source of `@adobe/leonardo-contrast-colors` at commit `eb6481da40df27654ac8efa42038007f6fad2431` (the newest commit on the repository on 2026-12-01, dated 2026-07-08), whose `package.json` on `main` gives `"version": "1.1.0"`, through a fetch tool that quoted lines from each file. [[K-0022-adobe-leonardo-contrast-targeted-palettes]] read the READMEs and left open how the lightness and saturation settings interact with the ratios and what a seed alone drives; this entry records those from the code and repeats none of K-0022's facts. The pinned source contradicts one statement of K-0022, whose claim says Leonardo works "by interpolating between key colors in a chosen color space with D3 Color" and whose stack line reads "JavaScript, D3 Color (with modules such as CIE CAM02)": the `package.json` read names five dependencies, none of them a D3 package (step 1), and the interpolation calls chroma-js (step 2); it also fills a gap K-0022 lists as not shown, "APCA or any contrast formula other than WCAG 2; neither README read mentions one.", since the code has an APCA path (step 4). Confidence 0.8: one publisher, source at a pinned commit, each step quoted from the file named; no code was run, so every "the output is" below is our reading of the lines. Code is cited by file and function name, because the fetch tool gave no line numbers.

Licence, one line: `package.json` says `"license": "Apache-2.0"`, not on the README list, so this entry is in our words with short quotes (K-0022 records the README's licence sentence; Spectrum's palette, made with Leonardo, is [[K-0423-adobe-spectrum-color-palette]]).

### Step 1. Inputs and colour spaces

- **Input:** a `Color` with a `name`, `colorKeys` (one or more colours; one key is the seed case), `ratios` (an array or an object of named ratios), and optional `colorSpace`, `smooth`, `output` and `saturation`. The `Color` constructor defaults are `colorSpace = colorspace ?? 'RGB', ratios, smooth = false, output = 'HEX', saturation = 100`.
- **Spaces the interpolation can run in** (`colorSpaces` in `utils.js`, by key): CAM02, CAM02p, HEX, HSL, HSLuv, HSV, LAB, LCH, RGB, OKLAB and OKLCH. Any other value throws "not supported". The definitions of these spaces are question B2's to record.
- **Dependencies** named in `package.json`: `chroma-js`, `ciecam02`, `ciebase`, `hsluv` and `apca-w3`.

### Step 2. From key colours to a lightness scale

- **Operation (`Color._generateColorScale`):** `createScale` is called with `swatches: 3000,`, `colorKeys: this._modifiedKeys,`, `colorSpace: this._colorspace,`, `shift: 1,`, `smooth: this._smooth,` and `asFun: true`, so the scale is a function over positions 0 to 3000.
- **Where each key sits (`createScale`, full scale, the default):**

```text
domains = colorKeys
  .map((key) => swatches - swatches * (chroma(key).jch()[0] / 100))
  .sort((a, b) => a - b)
  .concat(swatches);

domains.unshift(0);
```

By our reading, position 0 is white, position 3000 is black, and each key sits at 3000 times one minus its lightness over 100, where the lightness is `jch()[0]`, the first value of the space the `colorSpaces` map names `jch` (CAM02p). The comment above these lines says "as HSLuv lightness"; the code reads `jch()`. The colour list is `[white, ...sortedColor, black]`, with the keys sorted by that same `jch` lightness, darkest last.

- **Spacing of lightness:** the domains pass through `makePowScale(shift, [1, swatches], [1, swatches])`, a power curve; `Color` passes `shift: 1`, which by the formula `m * x ** exp + c` is a straight line. An option `distributeLightness: 'polynomial'` maps positions through `Math.sqrt(Math.sqrt((Math.pow(x, 2.25) + Math.pow(x, 4)) / 2))`, with the comment "polynomial mapping of lightness values in CIECAM02"; `Color` does not pass it, so the default `'linear'` holds.
- **Interpolation:** without `smooth`, `chroma.scale(...).domain(domains).mode(space)`, that is, chroma-js interpolates between the anchors in the chosen space. With `smooth`, `smoothScale` fits Catmull-Rom curves (`catmullRom2bezier`) per channel; for JCh it sets grey hues to `NaN` first ("JCh has some “random” hue for grey colors.").
- **What one seed alone drives:** with one key, the scale runs white, the key, black, with the key at its own lightness, interpolated in the chosen space. Steps are not fixed: they come out of the contrast search in step 4.

### Step 3. Hue and chroma across the scale

- **No rule of its own:** the code read sets no hue turn and no chroma curve. Hue and chroma are whatever the interpolation between white, the keys and black gives in the chosen space. More keys at other lightnesses (for example a lighter key with another hue) are how a person bends hue or chroma along the scale.
- **Saturation setting (`Color._updateColorSaturation`):** each key is converted to OKLCH, its lightness kept (`currentOklch[0]`) and its chroma scaled: `let newSaturation = currentSaturation * (this._saturation / 100);`. The modified keys feed `createScale`. A `Theme` with `saturation` below 100 sets that value on every colour (`Theme._updateColorSaturation`, `color.saturation = saturation;`) and then searches again. So saturation changes the keys' chroma before the scale is built, and the ratios then pick new steps from the new scale.

### Step 4. Contrast is the input: a search per ratio

- **Background:** a `Theme` needs one `BackgroundColor`. Its scale (`BackgroundColor._generateColorScale`) is `createScale` with `swatches: 1000,`, each colour mapped to its rounded HSLuv lightness (`Math.round(hsluvArray(c)[2])`), colours with the same rounded lightness dropped, the list cut to 100 when it reaches 101, and white appended. The theme's `lightness` (README: "Value from 0-100 for desired lightness of generated theme background color (whole number)") indexes that list: `this._backgroundColorValue = this._backgroundColor.backgroundColorScale[this._lightness];`.
- **Contrast multiplier (`Theme._findContrastColors`, `multiplyRatios` in `utils.js`):** each ratio is changed before the search by `r = (ratio - 1) * multiplier + 1;` for a ratio above 1 (and the mirror for below minus 1), rounded to 2 places. The code comment: "Normalize contrast ratios before multiplying by this._contrast by making 1 = 0."
- **The search (`searchColors` in `utils.js`):** for each target it bisects the 3000-position scale, starting with `let step = colorLen / 2;`, at most `let counter = 100;` rounds, until `while (Math.abs(val - x) > ε && counter) {` with `const ε = 0.01;`. Before the search each target is nudged outward, `x += 0.005 * Math.sign(x);`, which by our reading is why the output tends to land slightly above the target (the README: "most often outputs a contrast ratio slightly higher."). Direction is set by `const dir = first < last ? 1 : -1;`. The found position is rounded to 3 places and the colour at it is converted to the output format.
- **Formulas (`getContrast` in `utils.js`):** the theme's `formula` defaults to `'wcag2'`; `'wcag3'` calls `APCAcontrast(sRGBtoY(color), sRGBtoY(base))`; any other value throws. The WCAG 2 path uses `luminance(r, g, b)`, a weighted sum `a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722` of linearised channels. The README read does not mention the `formula` option or APCA. Whether these formulas match the standards is B2's.
- **Signed ratios:** `getContrast` returns a signed value. By our reading of its arithmetic, on a light background (`baseV` 0.5 or more) a colour darker than the background gets a positive ratio and a lighter one a negative ratio, and the other way round on a dark background; the code comments beside those lines say the opposite of the arithmetic, so this is our reading, not the source's statement. The README: "Colors with a **negative contrast ratio** with the base (ie -2:1) will be named in increments less than 100".
- **Names of steps (`ratioName`):** with an array of ratios, the positive ratios are named 100, 200, 300 and so on in sorted order, and the negative ones get evenly spaced names below 100.

### Step 5. Neutrals

- No neutral is derived from a seed. A grey is another `Color` with its own keys, and the `BackgroundColor` is a `Color` subclass with its own keys (README examples). Nothing in the files read ties a grey's hue or chroma to another colour.

### Step 6. Out-of-gamut values

- The files read have no explicit step that maps a colour into sRGB. `utils.js` clamps only JCh chroma below 0 (`if (space === 'jch' && ch[1] < 0) { ch[1] = 0; }` in `smoothScale`) and turns `NaN` channels to 0 in `convertColorValue`. Interpolation in a wide space such as LCH or OKLCH can produce colours outside sRGB; what chroma-js does with them at `.rgb()` and `.hex()` is not shown in the pages read. Gamut mapping as a standard defines it is B2's.
- The README's own note on reach: "If 8.58 is input as the target ratio with the starting color of blue, the output will not be exact." The theme code does no check that a ratio is reachable (the fetch tool's reading of `theme.js`).

### What the pages read do not show

- What chroma-js does with an out-of-sRGB colour on conversion, and which CAM02 viewing conditions `jch()` uses.
- Whether the theme's `lightness` changes any colour scale besides the background; the code read uses it only to index the background list.
- The package version at the pinned commit itself: `package.json` was read on `main`, and the pinned commit was the newest on the repository the same day, so by our reading they are the same.

## Why it matters for ORIVILO

Answers ORV-315 question B1. Leonardo is the contrast-first recipe: the person gives key colours and target ratios, and the steps are found by searching one interpolated lightness line, so no hue, chroma or neutral rule exists beyond the keys. ORV-316's design may take these steps as principles; the code stays out of the repo (Apache-2.0, `scale-licence-1`).
