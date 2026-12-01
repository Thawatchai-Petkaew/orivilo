---
id: K-0418
topic: color
claim: "Material Web's `tokens/versions/v0_192/_md-ref-palette.scss`, a generated file for Google Material 3 under Apache-2.0, holds a fixed reference palette of six tonal palettes (primary, secondary, tertiary, neutral, neutral-variant, error) on a tone scale from 0 to 100, 13 tones each and 24 for neutral, plus black and white, in hex; principles only"
source: "https://raw.githubusercontent.com/material-components/material-web/main/LICENSE; https://api.github.com/repos/material-components/material-web/contents/; https://api.github.com/repos/material-components/material-web/contents/tokens; https://raw.githubusercontent.com/material-components/material-web/main/tokens/versions/v0_192/_md-ref-palette.scss"
retrieved: 2026-12-01
confidence: 0.8
applies_to: [ORV-315, ORV-316, ORV-317]
license: own-words
---

## Evidence

Practice. The shape below is read from Google's own repository on `main` on 2026-12-01 through a fetch tool, no commit hash shown. [[K-0021-material-color-utilities-hct-deterministic-schemes]] records the generator that derives such tones from a seed; this entry records the fixed values Material Web ships. Apache-2.0 is not on the README licence list, so this entry is in our words with short quotes and holds no table of values (`scale-licence-1`). The licence reading is our reading of the text, not legal advice. Confidence 0.8: one publisher, licence file and source file agree.

### Licence

The repository's `LICENSE` file is the Apache License, Version 2.0; its Appendix names "Copyright 2018-2023 Google, Inc." The palette file's header:

```text
// Copyright 2023 Google LLC
// SPDX-License-Identifier: Apache-2.0
// !!! THIS FILE WAS AUTOMATICALLY GENERATED !!!
// !!! DO NOT MODIFY IT BY HAND !!!
// Design system display name: Google Material 3
// Design system version: v0.192
```

Section 4 of the licence sets the conditions for redistribution, among them:

> (a) You must give any other recipients of the Work or
> Derivative Works a copy of this License; and

and:

> (c) You must retain, in the Source form of any Derivative Works
> that You distribute, all copyright, patent, trademark, and
> attribution notices from the Source form of the Work, ...

- **What it allows (our reading):** Apache-2.0 allows copying and redistribution of the Work, values included, on the section 4 conditions: a copy of the licence, a notice on modified files (b), the retained notices (c), and the NOTICE file's notices when the Work has one (d). The repository's root listing shows no NOTICE file.
- **Attribution it asks:** a copy of the licence and the retained copyright notices.
- **What this card does with it:** Apache-2.0 is not on the README list, so under `scale-licence-1` the values are principles only here, whatever the licence would allow (spec open question 2).

### Shape

- **Files:** `tokens/` holds `_md-ref-palette.scss`, `_md-sys-color.scss` and other `_md-*` files, plus `versions/` and `v0_192/`; the file read is the one under `versions/v0_192/`.
- **Palettes and tones:** six palettes. Primary, secondary, tertiary, neutral-variant and error each have tones 0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 99 and 100. Neutral has 24 tones, adding 4, 6, 12, 17, 22, 24, 87, 92, 94, 96 and 98. Black and white stand alone. That is the fetch tool's reading of the keys, 91 in all, not a script count.
- **Notation:** each key maps to a Sass `if()` that returns `null` when `$exclude-hardcoded-values` is set and a hex value otherwise, for example `'error10': if($exclude-hardcoded-values, null, #410e0b),`.
- **Roles and contrast:** the palette names say the role family (primary, error and so on); the tone number is a lightness step. No contrast guarantee is stated in the file; `_md-sys-color.scss` was not read.

## Why it matters for ORIVILO

Answers ORV-315 question A1. Material 3's fixed tones show the shape of a generated palette (six role palettes on one tone scale, a denser neutral), which ORV-316 may use as a principle; the values themselves stay out of the repo unless the owner adds Apache-2.0 to the list.
