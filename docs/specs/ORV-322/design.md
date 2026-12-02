---
issue: ORV-322 (https://tpetkaew.atlassian.net/browse/ORV-322)
spec: docs/specs/ORV-322/spec.md v2.1
tech: docs/specs/ORV-322/tech.md (round 1)
head: f19e659 (PR 265, round 1 the token flip)
task: ORV-322-r1-design-fix
author: designer
date: 2026-12-02
---

# ORV-322 design, round 1 part: disabled states, a neutral grey, the field's lines

Three rows. R1-A is a fix the builder takes as written: findings F1 and F2 of the sign-off `ORV-322-r1-signoff` (comment 10941) and the same fault in five more disabled tokens. R1-B and R1-C are proposals the owner chooses from (his questions of 2026-12-02); no builder takes them until he does. Every row was rendered before this file was written: the proposed values were injected as CSS custom properties on the profile boundary (`[data-design-profile][data-mode]`) of the static Storybook build at f19e659, in headed Google Chrome, and no source file was edited.

## Rows

<!-- prettier-ignore -->
| # | What is drawn | Token-level change (token: old to new) | Measures | Proof |
| --- | --- | --- | --- | --- |
| R1-A | A disabled field, checkbox, radio, switch, tag, toggle item and secondary, ghost and link button look quieter than their enabled form under neutral, Professional and Friendly, light and dark: the rest fill, a fainter label, no edge, no hover | `input.bg-disabled`: `{surface.disabled}` to `{surface.sunken}`; `input.fg-disabled`: `{text.secondary}` to `{text.disabled}`; `checkbox.bg-disabled`: `{surface.disabled}` to `{surface.sunken}`; `checkbox.fg-disabled`: `{text.secondary}` to `{text.disabled}`; `radio.bg-disabled`: `{surface.disabled}` to `{surface.sunken}`; `radio.dot-disabled`: `{text.secondary}` to `{text.disabled}`; `button.secondary.fg-disabled`: `{text.secondary}` to `{text.disabled}`; `button.ghost.fg-disabled`: `{text.secondary}` to `{text.disabled}`; `button.link.fg-disabled`: `{text.secondary}` to `{text.disabled}`; `switch.track-disabled`: `{surface.disabled}` to `{surface.sunken}`; `switch.thumb-disabled`: `{text.secondary}` to `{text.disabled}`; `tag.bg-disabled`: `{surface.disabled}` to `{surface.sunken}`; `toggle.fg-disabled`: `{text.secondary}` to `{text.disabled}`. One recipe rule: the placeholder of a disabled field takes `--cmp-input-fg-disabled` (section R1-A.3) | Every disabled label at 3.046 or more on its fill (table R1-A.2); a disabled fill never a stronger step than the rest fill (the same value) | `shots/A-*-before.png`, `shots/A-*-after.png`; sheets band A |
| R1-B | The Studio's light side in a grey with no hue: page, board, overlay, fill, hover, disabled fill, light hairline. Card stays white. Proposal for the owner | New hue-free primitives (name for the ds-architect), read by the light value of `surface.canvas` #F4F4F0 to #F4F4F4, `surface.raised` #FCFCFA to #FCFCFC, `surface.board` #F2F1EC to #F1F1F1, `surface.sunken` #EBEAE4 to #EAEAEA, `surface.hover` and `surface.disabled` #E3E2DC to #E2E2E2, `border.control-hover` and `action.primary-disabled` #C6C5CC to #C6C6C6. Dark values, text values, Professional, Friendly: unchanged | Ladder: card on page 1.100, fill on page 1.094, fill on card 1.203, hover on fill 1.077, node on board 1.129; lowest text pair 4.511; placeholder on fill 5.63; no pair fails (table R1-B.2) | `shots/B-*-warm.png`, `shots/B-*-neutral.png`; sheets band B |
| R1-C | The text field at rest, hover, focus, invalid and disabled, as built and with one lighter line each. Proposal for the owner | Options only: hover `input.border-hover`: `{border.control-hover}` to `{surface.hover}`; focus `focus.ring` light `violet.600` to `violet.500`, dark `violet.400` to `violet.500`; invalid `border.error` light `red.700` to `red.600`, dark `red.400` to `red.500` | Table R1-C.1 | `shots/C-*.png`; sheets band C |

## R1-A: disabled states (fix, builder takes it)

Source: findings F1 and F2 of `ORV-322-r1-signoff` at f19e659 (comment 10941), DESIGN.md section 7 (disabled: reduced contrast, 3.0 or more still), tech notes section 5 (which prescribed `fill surface.disabled`, so this row also corrects the tech notes table "States, as tokens", column Disabled).

### R1-A.1 What was wrong, and the rule the fix follows

Round 1 moved every control's rest fill to `surface.sunken` and left the disabled fill on `surface.disabled`, one step darker in light and one step lighter in dark; in Professional and Friendly dark, where the fill is a well darker than the page, `surface.disabled` is the brightest fill on the page (2.05 on the page against 1.20 for an enabled field). The disabled labels read `text.secondary`, the tone of an enabled field's placeholder and of a secondary label. So a disabled control read as the active one.

The rule from here: **a disabled control keeps its rest fill, drops its edge (already `border.disabled`, transparent), drops its hover, and takes `text.disabled` for its label, glyph, dot or thumb.** Disabled is quieter than rest in every set and mode, never louder. The only exception is a control whose rest fill is the action colour (primary, destructive, intent): its disabled fill is `action.primary-disabled` and its label stays `text.secondary`, because `text.disabled` on that fill is below 3.0 (2.02 to 3.79).

### R1-A.2 Every disabled token of the form controls and actions

Measured with the static build (computed `background-color` and `color` of each disabled element in the Recipes and modes Matrix, files `measures-jobs-a.json` in the scratch folder) and checked with the exact WCAG ratio.

<!-- prettier-ignore -->
| Control | Disabled token(s) today | Verdict | New | Measure (neutral, Professional, Friendly; light / dark) |
| --- | --- | --- | --- | --- |
| Input, Textarea, Select trigger, Combobox, InputGroup, PasswordInput (all read `input.*` through `.ds-control` and `.ds-input-group`) | `input.bg-disabled` `{surface.disabled}`, `input.fg-disabled` `{text.secondary}` | F1: louder than rest | `{surface.sunken}`, `{text.disabled}`, plus the placeholder rule R1-A.3 | Label on fill 3.089, 3.046, 3.116 / 4.116, 5.530, 5.455. Disabled fill on page = rest fill on page: 1.093, 1.114, 1.090 / 1.182, 1.205, 1.198 (was 1.177, 1.296, 1.296 / 1.283, 2.052, 2.042) |
| Secondary button | `button.secondary.fg-disabled` `{text.secondary}` (fill is already the rest fill) | F2: hard to tell from enabled in Professional and Friendly dark (11.2 against 16.8) | `{text.disabled}` | 3.089, 3.046, 3.116 / 4.116, 5.530, 5.455 on the fill |
| Ghost button (also the Combobox's clear and open buttons) | `button.ghost.fg-disabled` `{text.secondary}` | Same fault: only the label tone differs and both are bright in dark (Professional dark 9.29 against 13.98) | `{text.disabled}` | On the page 3.377, 3.392, 3.396 / 4.866, 4.588, 4.554; on a card 3.723, 3.643, 3.659 / 4.480, 3.350, 3.334 |
| Link button | `button.link.fg-disabled` `{text.secondary}` | Same fault: rest link and disabled differ by hue only (Professional dark 9.19 against 9.29) | `{text.disabled}` | As the ghost button |
| Checkbox | `checkbox.bg-disabled` `{surface.disabled}`, `checkbox.fg-disabled` `{text.secondary}` (the glyph of a checked disabled box) | F1 | `{surface.sunken}`, `{text.disabled}` | Glyph on fill 3.089, 3.046, 3.116 / 4.116, 5.530, 5.455; the unchecked disabled box has no hairline (rest has one), so it is found by its fill (1.09 to 1.21) and its label |
| Radio | `radio.bg-disabled` `{surface.disabled}`, `radio.dot-disabled` `{text.secondary}` | F1 | `{surface.sunken}`, `{text.disabled}` | As the checkbox |
| Switch | `switch.track-disabled` `{surface.disabled}`, `switch.thumb-disabled` `{text.secondary}` | Same fault: in light the disabled thumb is the darkest thing in the row (5.22 on its track, while the enabled white thumb is 1.71); in Professional and Friendly dark the disabled track is the brightest | `{surface.sunken}`, `{text.disabled}` | Thumb on track 3.089, 3.046, 3.116 / 4.116, 5.530, 5.455, so on and off still read at 3.0 |
| Tag | `tag.bg-disabled` `{surface.disabled}`; `tag.fg-disabled` is already `{text.disabled}` | Fails today: the label is under 3.0 on the darker fill (2.868, 2.617, 2.621 / 3.793, 2.236, 2.230) | `tag.bg-disabled` `{surface.sunken}` (the recipe draws the edge in the same token, so it follows) | Label 3.089, 3.046, 3.116 / 4.116, 5.530, 5.455 |
| Toggle group item | `toggle.fg-disabled` `{text.secondary}`, the same token as `toggle.fg` at rest | Fails: a disabled item looks exactly like an enabled one | `{text.disabled}` | On the track 3.089, 3.046, 3.116 / 4.116, 5.530, 5.455 |
| Primary, intent and destructive buttons | `button.primary.bg-disabled` and `button.destructive.bg-disabled` `{action.primary-disabled}`, `*.fg-disabled` `{text.secondary}` | Right as built: the ink, lime or red fill goes to a pale grey (light) or dark grey (dark) | none | Label on the disabled fill 3.956, 3.049, 3.069 / 5.961, 4.525, 4.518; `text.disabled` there would be 2.174, 2.024, 2.026 / 3.793, 2.236, 2.230, so it stays `text.secondary` |
| Slider and range slider | range and thumb take `slider.track` when disabled | Right as built: the ink range and thumb go to the light hairline | none | Track on the page 1.553, 1.676, 1.676 / 2.674, 3.045, 3.007 |
| File upload | `file-upload.zone-border-disabled` `{border.disabled}`; hint `text.disabled`; its Choose button is a secondary button | Right as built once the secondary button row lands: the dashed edge goes and the hint fades | none (follows the secondary button) | Hint on the page 3.377, 3.392, 3.396 / 4.866, 4.588, 4.554 |
| Tabs, menu options, calendar days, ports | already `text.disabled` | Right as built | none | |

### R1-A.3 The placeholder of a disabled field (recipe, one rule)

With the fill fix alone, an empty disabled field is the same fill as an empty enabled field and shows its hint in the same `text.placeholder` (#5B5A66 light, #A9A7B3 dark): the two become identical. Measured in the Input Disabled story with its value cleared: before, fill #E3E2DC and hint #5B5A66; with R1-A injected, fill #EBEAE4 and hint #85838F (`text.disabled`), light; dark #2B2A36 and #A9A7B3 before, #25242E and #85838F after (`shots/A-input-empty-disabled-*`). The recipe gains one rule in `src/recipes/recipes.css`, after the `.ds-control:disabled` block:

```css
.ds-control:disabled::placeholder,
.ds-control[data-disabled] [data-placeholder],
.ds-input-group[data-disabled] .ds-input-group__input::placeholder {
  color: var(--cmp-input-fg-disabled);
}
```

It reads a component token, adds no value, and covers Input, Textarea, the Select trigger's placeholder and the Combobox and InputGroup inputs.

### R1-A.4 Play that proves it

In each Recipes and modes story of Input, Checkbox, RadioGroup, Switch, Tag, ToggleGroup and Button, for every Matrix cell: the disabled control's computed `background-color` equals the enabled control's in the same cell (or, for the switch, the off track's `surface.sunken`), and its `color` equals the cell's `--ds-text-disabled`; the ratio of that colour on that fill is at least 3.0. For Input, one more field in the fixture: an empty disabled field whose placeholder colour equals `--ds-text-disabled`. The tech notes table "States, as tokens" takes the new Disabled column.

### R1-A.5 What does not change

Rest, hover, focus, invalid, checked and on looks; every semantic value; `border.disabled` (transparent); the primary, intent and destructive disabled look; read-only (still looks like text).

## R1-B: a neutral grey for the light side (proposal, the owner decides)

Source: the owner's question of 2026-12-02 after seeing two reference works that use a grey with no hue. Principle only: a neutral grey is a property (no hue), not a copied value; the values below are derived from ORIVILO's own ramp, not taken from the references (`uil-copy-1`).

### R1-B.1 Values and method

Method: each warm step is replaced by the grey (R = G = B) whose relative luminance is nearest to the step's own, rounded to the nearer of the two greys that bracket it. So every step keeps its lightness, and every ratio of the ladder and of text on it stays within 0.004 of today's; only the hue goes.

<!-- prettier-ignore -->
| Step today | Warm value | Read on the light side by | Neutral value | Luminance today / neutral |
| --- | --- | --- | --- | --- |
| `gray.25` | #FCFCFA | `surface.raised` (menus, popovers, dialogs) | #FCFCFC | 0.9722 / 0.9734 |
| `gray.50` | #F4F4F0 | `surface.canvas` (the page) | #F4F4F4 | 0.9023 / 0.9047 |
| `gray.100` | #F2F1EC | `surface.board` (the board's ground) | #F1F1F1 | 0.8784 / 0.8796 |
| `gray.150` | #EBEAE4 | `surface.sunken` (fill of every control, nested panels) | #EAEAEA | 0.8211 / 0.8228 |
| `gray.200` | #E3E2DC | `surface.hover`, `surface.disabled` | #E2E2E2 | 0.7589 / 0.7605 |
| `gray.300` | #C6C5CC | `border.control-hover` (the light hairline), `action.primary-disabled` | #C6C6C6 | 0.5630 / 0.5647 |
| `white` | #FFFFFF | `surface.card` | unchanged | |

How it would be built: the warm steps cannot change in place, because `gray.100` is also dark text (`text.primary` dark), `gray.50` the dark inverse surface and `gray.200` the dark primary press. So the build adds six hue-free primitives (the ds-architect names them, for example a separate `color.neutral.*` ramp) and points only the light values of the eight semantic tokens above at them. `canvas.grid` (locked group) keeps `gray.300`.

### R1-B.2 Measures, neutral light (exact ratios)

<!-- prettier-ignore -->
| Pair | Warm today | Neutral proposed | Bound |
| --- | --- | --- | --- |
| Card on page | 1.103 | 1.100 | 1.07 |
| Fill on page | 1.093 | 1.094 | 1.07 |
| Fill on card | 1.205 | 1.203 | 1.07 |
| Hover on fill | 1.077 | 1.077 | 1.07 |
| Node on board | 1.131 | 1.129 | 1.07 |
| Overlay on page | 1.073 | 1.072 | none (shadowed) |
| Light hairline on page / card / fill | 1.553 / 1.713 / 1.421 | 1.553 / 1.708 / 1.420 | none (ADR 0024) |
| Lowest declared text pair (`status.stale` on `surface.sunken`) | 4.502 | 4.511 | 4.5 |
| Placeholder on the field's fill | 5.621 | 5.632 | 4.5 |
| `text.secondary` on hover | 5.220 | 5.231 | 4.5 |
| `text.disabled` on the fill (after R1-A) | 3.089 | 3.095 | 3.0 |
| Lowest 3.0 pair (`port.profile` on `surface.board`) | 4.579 | 4.585 | 3.0 |
| Focus ring on fill / hover | 6.05 / 5.62 | 6.06 / 5.63 | 3.0 |
| Error edge on page / card | 5.96 / 6.57 | 5.98 / 6.57 | 3.0 |
| Primary disabled label on its fill | 3.956 | 3.967 | 3.0 |

Every declared semantic pair of `PAIR_RULES` (text at 4.5, UI at 3.0) passes under the neutral values; none moves by more than 0.012.

### R1-B.3 What does not change

Dark mode (the dark steps `gray.600` to `gray.950` and every dark value; rendered with and without the injection, `B-board-dark-*` are byte-identical, `B-settings-dark-th` differs in 26 anti-aliased pixels by one unit, rgb(28,27,36) against rgb(27,26,35), and `B-boardplain-dark-th` in 21 pixels of one 11 by 2 px spot that carries no injected value, an animation frame); every text value in both modes (`uil-numeral-1`: ink #16151D and the slightly violet greys of `text.secondary` and `text.disabled` stay); the white card; violet, lime, red and the locked groups; Professional (slate) and Friendly (cream), which keep their own ramps; the orivilo brand's identity colours (the paper #F4F4F0 of its brand book, logo grounds and palette data). The orivilo profile restates no surface, so its Studio surfaces would follow the neutral set like the neutral profile does.

### R1-B.4 What is lost and what is gained

Lost: the warm paper of mood E (DESIGN.md section 2, "a white card on the warm canvas"), which ties the Studio to the brand's paper colour and keeps the off-white from reading as a default system grey; with neutral greys the Studio is quieter but closer to every other tool's grey. The spec's `uil-brand-1` fixes the light canvas at `gray.50` #F4F4F0, so choosing R1-B changes that rule, DESIGN.md sections 2 and 3.1, tech notes sections 1 and 4.1, and the tests that pin warm values (`contrast.test.ts`, `contrast-pairs.test.ts` lines 236 and 333 to 335, `orivilo.test.ts` line 248, `business-text.test.ts` lines 976 to 984).

Gained: customer previews and images sit on a ground that adds no colour of its own, so a customer's palette is judged on a true grey; the violet focus and selection and the lime action read cleaner against a hue-free ground; the slight mismatch between the yellowish page and the cool hairline and text greys goes. The rendered difference is small: at the same lightness the warm page reads cream only beside the neutral one (sheet band B).

## R1-C: the text field's lines (proposal, the owner decides)

Source: the owner's remark of 2026-12-02 that the input's line is too dark, without naming which line. One likely reading first: the online Storybook (orivilo-design-system.vercel.app) is built from `main`, where round 1 is not merged, so it still draws the old rest outline `border.control` `gray.500` #85838F (3.38 on the page) around every field. Round 1 already removes that line. The row shows it as a reference beside today's rest look.

### R1-C.1 The states, the option for each line, and a recommendation

<!-- prettier-ignore -->
| State | Today at f19e659 | Lighter option | Measures (neutral light; dark) | Recommendation |
| --- | --- | --- | --- | --- |
| Rest | No line (`input.border` reads `border.control`, transparent); the field is found by its fill | none needed; reference shot: the old `gray.500` outline still on the online Storybook | Fill on page 1.093; 1.182. Old outline 3.38 on page; 4.87 | Keep no line; if the dark line he saw is this one, round 1 already removes it. |
| Hover | The light hairline `border.control-hover`: `gray.300` #C6C5CC light, `gray.600` #5B5A66 dark | `input.border-hover` to `{surface.hover}`: `gray.200` #E3E2DC light, `gray.700` #2B2A36 dark | Today 1.55 on page, 1.42 on fill; 2.67, 2.26. Option 1.18 on page, 1.08 on fill; 1.28, 1.09. In Professional and Friendly light the option equals the fill (1.00), so their fields would show no hover at all | Keep today's hairline: the lighter one barely shows that the field answers the pointer, and in Professional and Friendly light it vanishes. |
| Focus | `focus.ring` 1 px line with a 3 px halo at 24 %: `violet.600` #7A22C7 light, `violet.400` #B07FEE dark | `focus.ring` to `violet.500` #9A63E0 in both modes (no semantic step exists for the field alone, so this would change focus on every control) | Today 6.61 on page, 6.05 on fill; 6.14, 5.19. Option 3.64, 3.33; 4.52, 3.82: within 3.0 | Keep today's line: focus is the one line whose job is to be seen, and the halo already softens it. |
| Invalid | `border.error`: `red.700` #B42318 light, `red.400` #F58A80 dark | `border.error` to `red.600` #CA4A3E light, `red.500` #E06B5F dark (one step quieter; changes every invalid edge). `red.500` in light fails (2.71 on the fill) | Today 5.96 on page, 5.45 on fill; 7.62, 6.44. Option 4.18, 3.82; 5.55, 4.70 | Keep today's red: an error edge must be found at once, and the lighter red moves toward the warning tone. |
| Disabled | Fill `surface.disabled`, label `text.secondary` (F1) | R1-A | R1-A.2 | Take R1-A. |

## Open for the owner

1. R1-B: keep the warm paper (mood E), or move the Studio's light side to the neutral grey of R1-B.1? Choosing neutral changes `uil-brand-1`, DESIGN.md sections 2 and 3.1, and five tests (R1-B.4).
2. R1-C: which line looked too dark? If it was on the online Storybook at rest, round 1 already removes it. If it was hover, focus or the error edge, pick the option on the sheet for that state; each is a separate choice.

## Screens to check in visual QA (after the builder lands R1-A)

- Input, Checkbox, RadioGroup, Switch, Tag, ToggleGroup, Button: Recipes and modes (all six cells), and each Disabled story, light and dark, Thai and English, at 390 and the widest container. In every cell the disabled control is quieter than its enabled neighbour and its label is readable.
- Select, Combobox, Textarea, FileUpload, Slider: Disabled stories, light and dark.
- An empty disabled Input (the new fixture field): its hint is fainter than an enabled field's hint.
- Seen while shooting, not part of this row: the Input Disabled story wraps the field in a Field that is not disabled, so its label stays ink; and the ToggleGroup Disabled story ends with a focus ring on the group after its play clicks a disabled item. Both are for the round 2 sweep.
- Examples, Base: Settings form, light and dark: no disabled control stands out.

## Proof files

All in `/private/tmp/claude-501/-Users-tawatchaipetkaew-My-Work-NOXIOUS-ORIVILO/1a700de3-9f5f-41df-9e15-cdbbfd48f205/scratchpad/orv-322-r1-design-fix/shots/` (scratch, outside the repo), served from the static build at f19e659 in headed Chrome at device scale 1.

- The owner's sheets: `ORV-322-r1-proof-light.png`, `ORV-322-r1-proof-dark.png` (bands A, B, C, Thai labels).
- R1-A: `A-{input,button,checkbox,radio-group}-matrix-{light,dark}-{th,en}-w{1680,390}-{before,after}.png`; `A-{input,button,checkbox,radio-group}-disabled-{light,dark}-{th,en}-w{1440,390}-{before,after}.png`; `A-{switch,tag,toggle-group,select,textarea,file-upload,slider,combobox}-matrix-{light,dark}-th-w1680-{before,after}.png` and `A-*-disabled-{light,dark}-th-w1440-{before,after}.png`; `A-input-empty-disabled-{light,dark}-{th,en}-{before,after}.png` (the Disabled story with its value cleared in the page, since Storybook ignored a `disabled` arg in the URL).
- R1-B: `B-{settings,bento,boardplain,board,button-states,input-states}-light-{th,en}-w{1440,390}-{warm,neutral}.png` (`board` is the board with the Positioning node opened by click, `boardplain` the board at rest); `B-{button-states,input-states}-crop-light-th-{warm,neutral}.png`; `B-{settings,board}-dark-{th,en}-w1440-{warm,neutral}.png`, `B-boardplain-dark-th-w1440-{warm,neutral}.png`.
- R1-C: `C-{rest,rest-old,hover,hover-option,focus,focus-option,invalid,invalid-option,disabled,disabled-after}-{light,dark}-{th,en}-w{1440,390}.png`.
- Injected CSS: `css.json` (A, B, C_hover, C_focus, C_invalid, C_old) beside the shots.
