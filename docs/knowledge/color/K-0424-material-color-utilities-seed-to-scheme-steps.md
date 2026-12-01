---
id: K-0424
topic: color
claim: "Material Color Utilities at the 0.4.0 commit eeaf82b (TypeScript, Apache-2.0) builds a scheme from one seed in HCT: each palette keeps one hue and one requested chroma across tones 0 to 100, the scheme variant sets each palette's hue (the seed's, or turned, for example tertiary at plus 60 degrees in the 2021 Tonal Spot) and chroma (2021 Tonal Spot: 36, 16 and 24, neutrals 6 and 8), the solver keeps hue and tone and lowers chroma when a request lies outside sRGB, and contrast is an input: each role has a target ratio per contrast level and its tone moves until the ratio is met"
source: "https://raw.githubusercontent.com/material-foundation/material-color-utilities/eeaf82b8e11bf20f6d8da7c76336575b69e79e01/typescript/palettes/tonal_palette.ts; https://raw.githubusercontent.com/material-foundation/material-color-utilities/eeaf82b8e11bf20f6d8da7c76336575b69e79e01/typescript/scheme/scheme_tonal_spot.ts; https://raw.githubusercontent.com/material-foundation/material-color-utilities/eeaf82b8e11bf20f6d8da7c76336575b69e79e01/typescript/dynamiccolor/dynamic_scheme.ts; https://api.github.com/repos/material-foundation/material-color-utilities/contents/typescript/dynamiccolor?ref=eeaf82b8e11bf20f6d8da7c76336575b69e79e01; https://raw.githubusercontent.com/material-foundation/material-color-utilities/eeaf82b8e11bf20f6d8da7c76336575b69e79e01/typescript/dynamiccolor/color_spec_2021.ts; https://raw.githubusercontent.com/material-foundation/material-color-utilities/eeaf82b8e11bf20f6d8da7c76336575b69e79e01/typescript/dynamiccolor/contrast_curve.ts; https://raw.githubusercontent.com/material-foundation/material-color-utilities/eeaf82b8e11bf20f6d8da7c76336575b69e79e01/typescript/dynamiccolor/dynamic_color.ts; https://raw.githubusercontent.com/material-foundation/material-color-utilities/eeaf82b8e11bf20f6d8da7c76336575b69e79e01/typescript/dynamiccolor/tone_delta_pair.ts; https://raw.githubusercontent.com/material-foundation/material-color-utilities/eeaf82b8e11bf20f6d8da7c76336575b69e79e01/typescript/contrast/contrast.ts; https://raw.githubusercontent.com/material-foundation/material-color-utilities/eeaf82b8e11bf20f6d8da7c76336575b69e79e01/typescript/hct/hct.ts; https://raw.githubusercontent.com/material-foundation/material-color-utilities/eeaf82b8e11bf20f6d8da7c76336575b69e79e01/typescript/hct/hct_solver.ts; https://raw.githubusercontent.com/material-foundation/material-color-utilities/eeaf82b8e11bf20f6d8da7c76336575b69e79e01/typescript/dislike/dislike_analyzer.ts; https://raw.githubusercontent.com/material-foundation/material-color-utilities/eeaf82b8e11bf20f6d8da7c76336575b69e79e01/typescript/temperature/temperature_cache.ts"
retrieved: 2026-12-01
confidence: 0.8
applies_to: [ORV-315, ORV-316]
license: own-words
---

## Evidence

Practice. The steps below are read from Google's own TypeScript source of Material Color Utilities at commit `eeaf82b8e11bf20f6d8da7c76336575b69e79e01`, the `gitHead` the npm record of 0.4.0 names ([[K-0088-material-color-utilities-0-4-0-quantizer-api-and-determinism]]), on 2026-12-01 through a fetch tool that quoted lines from each file. [[K-0021-material-color-utilities-hct-deterministic-schemes]] read the README only; this entry records the scheme, tonal palette and dynamic colour code it left open, and repeats none of its facts. Confidence 0.8: one publisher, source at a pinned commit, each step below quoted from the file named; no code was run, so every "the output is" below is our reading of the lines, not a measurement. Code is cited by file and function name, because the fetch tool gave no line numbers.

Licence, one line: each file read opens with a Google LLC copyright and "Licensed under the Apache License, Version 2.0", which is not on the README list, so this entry is in our words with short quotes (K-0021 records the same licence).

### Step 1. The seed becomes an HCT colour

- **Input:** one seed colour as ARGB, or an `Hct`. A scheme takes `sourceColorHct`, a `variant`, a `contrastLevel`, `isDark`, and optional `platform` and `specVersion` (`DynamicSchemeOptions` in `dynamic_scheme.ts`).
- **Colour space:** HCT (hue, chroma, tone). Its definition is question B2's to record, not this entry's. The library's own note in `contrast.ts`, a code comment:

```text
Tone is equivalent to L* in the L*a*b* color space, or L in the LCH color
space.
```

- **Defaults** (`DynamicScheme` constructor): `this.platform = args.platform ?? 'phone';` and `args.specVersion ?? '2021'`. `maybeFallbackSpecVersion` keeps 2021 for every variant except Expressive, Vibrant, Tonal Spot and Neutral, even when 2025 is asked for (the fetch tool's reading of that function).
- **The default scheme:** `SchemeTonalSpot` sets `variant: Variant.TONAL_SPOT` and passes everything else to `DynamicScheme`. Its doc comment: "The default Material You theme on Android 12 and 13."

### Step 2. Each palette gets one hue and one chroma from the seed

- **Operation:** for each of primary, secondary, tertiary, neutral and neutral variant, the palette delegate for the spec version returns `TonalPalette.fromHueAndChroma(hue, chroma)`, where hue and chroma are a function of the seed and the variant. A tonal palette is, in the class's own words, "constant in hue and chroma, but vary in tone".
- **Constants, 2021 delegate (`DynamicSchemePalettesDelegateImpl2021`), Tonal Spot:** primary seed hue at chroma 36 (`return TonalPalette.fromHueAndChroma(sourceColorHct.hue, 36.0);`); secondary seed hue at 16; tertiary at `math.sanitizeDegreesDouble(sourceColorHct.hue + 60.0), 24.0);`, that is, the seed hue plus 60 degrees at chroma 24; neutral seed hue at 6; neutral variant seed hue at 8.
- **Other 2021 variants, by the lines quoted from the same delegate:** Monochrome sets chroma 0 on all five. Neutral uses 12, 8, 16, 2 and 2. Vibrant asks primary for chroma 200 (`return TonalPalette.fromHueAndChroma(sourceColorHct.hue, 200.0);`), that is, the most the gamut gives at each tone. Rainbow uses 48, 16, then tertiary at plus 60 degrees and 24, and 0 for both neutrals. Fruit Salad turns primary and secondary by minus 50 degrees (`math.sanitizeDegreesDouble(sourceColorHct.hue - 50.0), 48.0);`). Expressive turns primary by plus 240 degrees at 40 and the neutrals by plus 15 degrees at 8 and 12.
- **Content and Fidelity keep the seed's own chroma:** primary is `sourceColorHct.hue, sourceColorHct.chroma`; secondary is `Math.max(sourceColorHct.chroma - 32.0, sourceColorHct.chroma * 0.5));`; neutral is the seed chroma divided by 8, and neutral variant `(sourceColorHct.chroma / 8.0) + 4.0);`.
- **2025 delegate (`DynamicSchemePalettesDelegateImpl2025`), Tonal Spot:** chroma depends on platform and mode, for example primary `sourceColorHct.hue, platform === 'phone' && isDark ? 26 : 32);`; secondary 16; neutral `platform === 'phone' ? 5 : 10`, and neutral variant that value times 1.7.
- **Error palette:** not taken from the seed in 2021. The constructor falls back to `TonalPalette.fromHueAndChroma(25.0, 84.0)`. In 2025 Tonal Spot it is a piecewise `errorHue` at chroma 60 on phone and 48 elsewhere; the breakpoints of `errorHue` were not read.

### Step 3. Hue relations between palettes

- **Fixed turns:** 2021 Tonal Spot and Rainbow put tertiary at the seed hue plus 60 degrees; Expressive and Fruit Salad turn by fixed angles (step 2).
- **Turns that depend on the seed's hue band:** `DynamicScheme.getRotatedHue(sourceColorHct, hueBreakpoints, rotations)` finds the band the seed hue falls in and adds that band's rotation:

```text
for (let i = 0; i < size; i++) {
  if (sourceHue >= hueBreakpoints[i] && sourceHue < hueBreakpoints[i + 1]) {
    return math.sanitizeDegreesDouble(hues[i]);
  }
}
```

That loop is `getPiecewiseHue`; `getRotatedHue` returns `math.sanitizeDegreesDouble(sourceColorHct.hue + rotation);`. The 2025 Tonal Spot tertiary uses it with breakpoints `[0, 20, 71, 161, 333, 360]` and rotations `[-40, 48, -32, 40, -32]` at chroma 28 on phone and 32 elsewhere. The 2021 Expressive and Vibrant secondary and tertiary use it too, each with its own nine breakpoints.

- **Turns by colour temperature (2021 Content and Fidelity tertiary):** Content takes `new TemperatureCache(sourceColorHct)` `.analogous(/* count= */ 3, /* divisions= */ 6)[2]`, Fidelity takes `.complement`, and both pass the result through `DislikeAnalyzer.fixIfDisliked`. `TemperatureCache` describes `complement` as "A color that complements the input color aesthetically." and `rawTemperature` as an "Implementation of Ou, Woodcock and Wright's algorithm". The temperature model and the colour preference studies behind it are question B3's to record.
- **Disliked colours:** `isDisliked` is true when the rounded hue is from 90 to 111, chroma above 16 and tone below 65; `fixIfDisliked` then keeps hue and chroma and sets tone 70. Its doc comment cites "Palmer and Schloss, 2010"; that study is B3's.

### Step 4. Tones: how lightness steps are set

- **Operation:** a palette has no fixed list of steps. `TonalPalette.tone(t)` makes any tone on request with `argb = Hct.from(this.hue, this.chroma, tone).toInt();` and caches it. The scale is 0 to 100 in tone, which the library equates with L* (step 1). One exception: `if (tone == 99 && Hct.isYellow(this.hue)) {` the palette averages tones 98 and 100; `isYellow` is `return hue >= 105 && hue < 125;`.
- **Which tone a role takes (2021 colour spec, `color_spec_2021.ts`):** primary `return s.isDark ? 80 : 40;`, on primary `return s.isDark ? 20 : 100;`, primary container `return s.isDark ? 30 : 90;`, on primary container `return s.isDark ? 90 : 30;`; secondary, tertiary and error take 40 in light and 80 in dark; background and surface `tone: (s) => s.isDark ? 6 : 98,`. Fidelity and Content give primary container the seed's own tone (`return s.sourceColorHct.tone;` under `if (isFidelity(s)) {`, which covers both variants by the fetch tool's reading), and Monochrome uses tones 0 and 100 for primary.
- **The 2025 colour spec** (`color_spec_2025.ts`, listed in the directory) was not read; its role tones are not shown in the pages read.

### Step 5. How chroma changes across lightness

- **Requested chroma is constant** across a palette's tones (step 4 calls `Hct.from` with the palette's one chroma at every tone).
- **Delivered chroma falls where the gamut cannot hold it.** `Hct.from` is `return new Hct(HctSolver.solveToInt(hue, chroma, tone));`, and the `Hct` doc comment reads: "The color returned may be lower than the requested chroma. Chroma has a different maximum for any given hue and tone." So, by our reading, chroma near tones 0 and 100 drops toward 0 and peaks where the gamut is widest for that hue.
- **Key colour:** `KeyColor.create()` searches tones 0 to 100 by bisection for a tone whose maximum chroma reaches the requested chroma (within `const epsilon = 0.01;`), preferring the side nearer tone 50 ("Pivot around T50 because T50 has the most chroma available, on average."). `maxChroma(tone)` asks for chroma `200.0` at that tone and reads back what the solver gives. How the key colour is used by roles is not shown in the pages read.

### Step 6. Neutrals

- **Operation:** neutral and neutral variant are tonal palettes at the seed's own hue (or the seed hue turned, in Expressive and in 2025 Expressive and Vibrant by their own functions) with a low chroma: 6 and 8 in 2021 Tonal Spot, the seed chroma over 8 (plus 4 for neutral variant) in Content and Fidelity, 0 in Monochrome and Rainbow (step 2). So by our reading a neutral carries a trace of the seed hue except where chroma is 0.

### Step 7. Out-of-gamut values

- **Operation:** `HctSolver.solveToInt` handles every tone request. Its doc comment:

```text
 * @return A hexadecimal representing the sRGB color. The color
 * has sufficiently close hue, chroma, and L* to the desired
 * values, if possible; otherwise, the hue and L* will be
 * sufficiently close, and chroma will be maximized.
```

- **Steps in the function:** if `chroma < 0.0001 || lstar < 0.0001 || lstar > 99.9999` it returns the grey of that L* (`colorUtils.argbFromLstar(lstar)`); else it tries `HctSolver.findResultByJ(hueRadians, chroma, y)`, and when that returns 0 it falls back to `HctSolver.bisectToLimit(y, hueRadians)`. So hue and tone are held and chroma gives way. The target gamut is sRGB. How a standard defines gamut mapping is question B2's.

### Step 8. Contrast is an input, adjusted per role

- **Targets per role:** each role names a background and a `ContrastCurve(low, normal, medium, high)`, "values for contrast levels -1.0, 0.0, 0.5, and 1.0, respectively", with linear interpolation between them (`ContrastCurve.get`). In the 2021 spec primary, secondary, tertiary and error take `new ContrastCurve(3, 4.5, 7, 7)` against `this.highestSurface(s)`, on primary takes `new ContrastCurve(4.5, 7, 11, 21)` against primary, and primary container `new ContrastCurve(1, 1, 3, 4.5)`.
- **The adjustment (`ColorCalculationDelegateImpl2021.getTone`, a role with no tone pair):**

```text
if (Contrast.ratioOfTones(bgTone, answer) >= desiredRatio) {
  // Don't "improve" what's good enough.
} else {
  // Rough improvement.
  answer = DynamicColor.foregroundTone(bgTone, desiredRatio);
}
```

- **`foregroundTone(bgTone, ratio)`** computes the lighter and the darker tone that reach the ratio and picks one; `tonePrefersLightForeground` is `return Math.round(tone) < 60.0;`, with the comment "People prefer white foregrounds on ~T60-70."
- **The ratio formula in the code:** `ratioOfTones` turns each tone to Y and returns `(lighter + 5.0) / (darker + 5.0)`, with Y on a 0 to 100 scale. Whether this matches the WCAG formula is a standards question (B2), not checked here.
- **Pairs of roles:** a `ToneDeltaPair` keeps two roles a set number of tones apart, for example primary container and primary `10, 'nearer', false`; its doc comment says the pair is for "tonal distance, literally contrast, between two colors that don't have a background / foreground relationship". The type's comment says "nearer and farther are deprecated."
- **The awkward band:** the 2021 `getTone` moves a background role out of tones 50 to 59 (`if (color.isBackground && 50 <= answer && answer < 60) {`). The 2025 `getTone` uses another rule: a background role at 57 or more is clamped to 65 to 100, else to 0 to 49.

### What the pages read do not show

- The role tones and contrast curves of the 2025 colour spec, and the breakpoints of the 2025 `errorHue`.
- How the key colour of a palette is used by any role.
- Whether the Java, Kotlin, Dart, Swift and C++ ports give the same steps; only TypeScript was read.
- Whether commits on `main` after 0.4.0 change these steps (K-0088 records commits on the `typescript/` folder after the publish date, among them one titled "Update Watch dynamic colors and SchemeContent across Java, Kotlin, and TypeScript."; not re-read here).
- The source of the scheme from an image (Score) is out of this question.

## Why it matters for ORIVILO

Answers ORV-315 question B1. Material is a rebuildable seed-to-scheme recipe: fixed chroma per role palette, hue turns by variant, tones chosen per role and then moved to meet a contrast target, and chroma that gives way at the gamut edge. ORV-316's design may take any of these steps as a principle; the values stay out of the repo (Apache-2.0, `scale-licence-1`).
