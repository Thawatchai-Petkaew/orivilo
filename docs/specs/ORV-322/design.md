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

---

# ORV-322 design, round 2 part: the rim, the glass, the sweep, the end of the temporary edges

Spec v2.4, rows 14 to 22 and 29 (round 2), rules `uil-rim-1`, `uil-glass-1`, `uil-translucent-1`, `uil-state-edge-1`, `uil-edge-1` (exceptions 8 and 19 end), decisions D3, D4 (round 2) and D5. Base: `develop` at 64f897f with round 1 merged (PR 265), branch `feature/ORV-322-ui-look-r2`. Task `ORV-322-r2-design`, designer, 2026-12-02. The round 1 part above is not changed.

Evidence: the static Storybook built in this worktree at 64f897f with `pnpm --filter @orivilo/design-system build` (exit 0), served from a scratch folder on port 6422, shot in headed Google Chrome (channel chrome, `--window-position=2000,100`, a temporary profile, device scale 1). Every proposed value was injected as CSS custom properties on the profile boundary (`[data-design-profile]`, `[data-design-profile][data-mode="dark"]`) and, for the rim and glass, as the proposed rule on the recipe's host class (`page.addStyleTag`); no source file was edited. Reduced transparency was emulated through the DevTools protocol (`prefers-reduced-transparency: reduce`). Ratios are exact WCAG ratios from the token values, the glass ones by the spec's W2 method.

## Round 2 at a glance

- **The rim.** 30 of the 68 catalog entries show a rim (19 of the 28 surfaces, 9 of the 16 form controls, 2 of the 7 list and data entries), drawn by 18 recipe hosts in five kinds of layer: `container`, `control`, `check`, `float`, and `panel` (the last for round 3's top panel). 38 entries take none: the 8 actions and pills, the 2 headers, the 7 inherit-only entries, 9 surfaces, 7 form controls, 5 list and data entries (the two planned ones included).
- **The glass.** The closed list of `uil-glass-1` has 18 members. 7 are glass in round 2 (5 of the 6 glass in round 1, NodeToolbar, CanvasControls, BlockLibrary, the Note card and the node header frame, plus TaskBar and MiniMap in light), 1 is designed here and built with round 3's Card variant (the Card top panel on the tinted backdrop), and 10 are taken off with a reason each. The floating glass share rises from 0.72 to 0.93 in light and 0.88 in dark, because secondary and disabled text on it must read over a black or white picture (W2). After the fix of F1 (R2-A.2a, R2-B.4a, R2-B.5) the glass renders at those shares, and CommandMenu, glass in round 1, leaves the list (row G1: over its scrim the true glass is a grey wash).
- **The sweep.** 74 "Recipes and modes" stories (66 built entries) in six cells each, plus 20 state, width and screen stories, read by script and by eye: 17 rows, 12 of them a change in round 2, 5 a recorded decision of no change; 5 more items listed for round 3.
- **The temporary edges.** 7 tokens end their temporary value: the five overlay edges of exception 19 and the checkbox and radio hairline of exception 8.
- **What a person sees.** Cards, tables, fields and floating layers get an edge of light instead of a line: in light the top merges into the white card and a faint shade sits low on the sides; in dark the top catches light and fades. Overlays in dark stop melting into the cards under them. Board toolbars, the shelf, the task bar, the mini map and notes are frosted in light; the top panel on a soft violet and lime ground shows the glass the owner picked. Text inside stays solid and readable at 4.5 or more over the worst ground. Nothing reads harder than in round 1: every finding of that kind in the first renders was fixed before this was written (R2-A.1, `check` in Professional and Friendly dark).

Figures corrected after the token design measured the pairs unrounded (tech notes sections 34.2 to 34.4 and 41): Professional and Friendly restate the dark glass share at 0.98, not 0.97, because their dark placeholder over white needs 0.9715 and 0.9720, which moves the dark primary on the glass from 9.31 to 9.60 and the lowest dark disabled from 3.04 to 3.11 (neutral); the dark glow end share is 0.07, not 0.08, so the dark lime stop is #151610, not #171811, and the opaque card on it measures 1.092, not 1.071; the floored recipe pairs are 336, not 335, because C11 adds the "current on hover" pair beside C14's; TaskBar and MiniMap take their light-only glass through the dock share token, not a mode selector; the placeholder on the glass is read as `text.placeholder`, not as `text.secondary`, and `pnpm contrast` reports the 22 rim report pairs of `RIM_RULES`, not each rim token by name (R2-B.1, R2-B.2 row 4 and R2-A.5, tech notes sections 34.2 and 34.1); and the node header frame reads the blur and the saturate, not the blur only.

## Rows

<!-- prettier-ignore -->
| # | What is drawn | Token-level change | Measures | Proof |
| --- | --- | --- | --- | --- |
| R2-A | The gradient rim on 30 entries, five kinds, both modes, every set | New `rim` group (per kind: start colour, start share, end colour, end share, both modes), component `*.rim-*` per host; recipe rule of R2-A.2 on 18 hosts | R2-A.1 (reported, no floor, `uil-contrast-1`) | `A-*-{before,after,alt,rimbtn}.png`, `A-*-matrix-after.png`, `A-*-states-*`, `cs-zoom-*.png`; sheets band 1 |
| R2-B | Frosted glass on 7 members in round 2, the top panel for round 3, the tinted backdrop | `elevation.glass.opacity` 0.72 to 0.93 light and 0.88 dark (Professional and Friendly restate dark 0.98), `elevation.glass.blur` 14 to 20 px, new glass saturate 1.4, new panel share 0.64 and panel blur 24 px, new backdrop group; `minimap.bg` to `{surface.card}` | R2-B.1 and R2-B.2: every text pair at its floor over its worst ground | `B-*-{before,after,solid}.png`, `D-board-*`, `D-command-*`; sheets band 2 |
| R2-C | 17 sweep rows (12 changes, 5 decisions) | R2-C.2 | per row | `C-*`, `D-*`, `rm-*` (the round 1 sweep shots); sheets band 3 |
| R2-D | The end of the 7 temporary edges | `menu.border`, `popover.border`, `dialog.border`, `command.border`, `side-sheet.border` to `{border.subtle}`; `checkbox.border`, `radio.border` to `{border.control}` | the rim carries each edge | `A-menu-*`, `A-dialog-*`, `A-checkbox-*`, `A-radio-*`, `D-popover-*`, `D-sheet-*`, `D-ddopen-*` |
| R2-F1 | The rim on a translucent ground, and the glass at its share (fix of review finding F1) | No token change. Recipe: the rim rule reads `--_rim-box` (`border-box`), the five glass hosts set `border-box border-area` under `@supports (background-clip: border-area)`, their no-blur fallback also covers a browser without it (R2-A.2a); CommandMenu solid (R2-B.5 row G1) | R2-B.4a: 378 ground reads within 1 of the share, 252 rim reads within 2; before off by 15 to 24 | `ZS-*.png`, `S-*.png`, `F-*.png`, `L-*.png`, `U-*.png` in `orv-324-r2-design-fix/shots/`; the play of R2-A.5's last bullet |

## R2-A: the gradient rim (decision D3)

Source: `uil-rim-1`, the owner's words O3 and O4 ("border gradient ... ทั้ง Card ทั้ง Row"), the approved mock-ups (a light rim from white to a faint ink shade, a dark rim from 11 to 2 percent white), and how the light falls in the first reference, studied for principle only: in dark the top edge of a container catches a little light and the sides fade; in light the white card's top edge is the card itself against the grey page and the only line is a faint shade low on the sides. A rim is never a ring of even weight: that is the second outline the owner rejected.

### R2-A.1 The rim per kind of layer

Each stop is a share of white or of ink (`gray.900` #16151D) mixed into the layer's own ground, so a rim is the ground's own edge lit from above, never a colour of its own. Direction: top to bottom (`to bottom`). Width 1 px.

<!-- prettier-ignore -->
| Kind | Where | Light: start, end | Dark: start, end | Neutral result (top, bottom) and ratio on its parent, reported, no floor |
| --- | --- | --- | --- | --- |
| `container` | Card, Table frame, Inspector, CanvasChat, MissingInputsPrompt, Calendar inline, every node on the board, the present board's nodes | white 1.00, ink 0.08 | white 0.10, white 0.03 | Light card on page: top #FFFFFF (the card itself, 1.10), bottom #ECECED (1.07). Dark: top #34343C (1.46), bottom #25242D (1.18). Node on the dark board: 1.64 top, 1.32 bottom |
| `control` | the field of Input, Textarea, the Select trigger, Combobox, InputGroup, PasswordInput | ink 0.06, ink 0 | white 0.07, white 0 | Light field: top #DDDDDE (1.23 on the page, 1.35 on a card), bottom the field itself. Dark: top #34333D (1.35 on a card), bottom the field |
| `check` | Checkbox and Radio at rest (exception 8 ends) | ink 0.12, ink 0.20 | white 0.20, white 0.10; Professional and Friendly restate white 0.42, white 0.26 (their box is a well darker than the page) | Light box on a card: top #D1D0D1 (1.53), bottom #C0BFC1 (1.83); on the page 1.39 and 1.66 (the round 1 hairline #C6C6C6 was 1.55 and 1.71 even). Dark: top #515058 (2.09), bottom #3B3A43 (1.48). Professional dark well #06070A: top #6F6F71 (3.33 on the page, 2.43 on a card; the round 1 hairline was 3.05 and 2.22), bottom #47474A (1.81, 1.32); Friendly dark 3.37 and 1.84. At neutral's dark shares the Professional top would be #38393B (1.35 on the page) and the box nearly vanishes, which a first render showed; 0.36 and 0.20 gave 2.67 and 1.44, still under round 1, so the restatement is 0.42 and 0.26 |
| `float` | every floating layer: menus and listboxes, Popover, Dialog, ConfirmDialog, ShortcutSheet, Sheet (its open edge), CommandMenu, NodeToolbar, CanvasControls, the shelf, TaskBar, MiniMap, the Note card | white 1.00, ink 0.12 | white 0.16, white 0.04 | Light menu over a card: top #FFFFFF (1.00, the shadow carries it), bottom #E0E0E1 (1.32). Dark menu over a card: top #424149 (1.66), bottom #27262F (1.12) |
| `panel` | the Card top panel on the tinted backdrop (built in round 3) | white 0.90, white 0.30 | as `float` (the dark panel is opaque) | a bright edge on the glass, as the approved glass mock |

Where the light and dark values come from: the mock-ups the owner approved (light white to ink 0.07, dark white 0.11 to 0.02), raised a little where the build showed less than the mock (the dark container top 0.10 reads at 1.46, the floating top 0.16 at 1.66 so F3's flat overlays separate), and set to zero where a rim would only repeat a step (the bottom of a field). The `check` kind is the only one with weight at both ends: a 16 px box on a step of 1.09 needs its whole edge found, as the round 1 hairline did; it is a gradient of the hairline, not a new line.

Rendered alternative, rejected: a light container rim of ink at both ends (0.04 to 0.10, `RIM_ALT`) draws an even grey ring round every card, a second outline (`A-card-*-alt.png`, `A-menu-*-alt.png`, `A-node-*-alt.png`).

### R2-A.2 How it is drawn: a masked border

The recipe keeps its 1 px border, transparent at rest (it already is: the rest token reads `border.subtle`, `border.card`, `border.control` or, after R2-D, the same), and draws two backgrounds:

```css
/* --_g is the host's ground; a state that changes the ground sets --_g, never background */
background:
  linear-gradient(var(--_g), var(--_g)) padding-box,
  linear-gradient(
      to bottom,
      color-mix(
        in srgb,
        var(--cmp-card-rim-start) calc(var(--cmp-card-rim-start-opacity) * 100%),
        var(--_g)
      ),
      color-mix(
        in srgb,
        var(--cmp-card-rim-end) calc(var(--cmp-card-rim-end-opacity) * 100%),
        var(--_g)
      )
    )
    border-box;
```

Why this and not the other two:

- **A masked border** (chosen). The rim lives in the border area, which `overflow: hidden` clips children out of, so a table's header band, a node's media, a chat's composer or a dialog's footer can never cover it. It follows any `border-radius` exactly (the background takes the outer curve). And every state that sets `border-color` paints over it, so the focus line, the error edge, the selection edge and the hover hairline replace the rim with no extra rule: one line per edge by construction. Cost: hosts whose state rules set `background` (card selected, checkbox checked, radio checked, the glass hosts) set `--_g` instead; listed in R2-A.4.
- **A pseudo-element with a mask** (`::before` with `mask-composite: exclude`). It needs `position: relative` and a free `::before` on every host (radio, node, chat and several others use theirs), it sits inside the padding box when the host clips (`overflow: hidden` hides a pseudo at `inset: -1px`), so children with a fill paint under or over it unpredictably, and it paints over the focus line unless each state hides it.
- **An inset shadow pair** (`inset 0 1px 0`, `inset 0 0 0 1px`). It is drawn inside the border, so the table header band, node media and the chat composer cover it; it is not a gradient down the sides; and it competes with the focus halo and `elevation.overlay` in the same `box-shadow` list.

Radii: shown at 999 (field, radio), 24 (card, table, menu, dialog, chat), 16 (Professional's overlay radius: its menu and dialog), 6 (Professional's crisp field) and 4 (checkbox) in `cs-zoom-*.png` at 4x. The curve holds at each radius with no seam; at 999 the start colour reaches round the whole top half of the pill, which is why the `control` kind ends at zero (the bottom half shows no line). Forced colours: the transparent border becomes a system line, the fallback we want, as tech notes 19.1 says.

#### R2-A.2a On a translucent ground: the rim clipped to the border area

Fix of finding F1 of the code review of PR 269 (task `ORV-324-r2-review-1`, head 7435fb4), task `ORV-324-r2-design-fix`, 2026-12-03. The reasons above were written for opaque grounds; this subsection answers the translucent case and changes nothing for an opaque host.

**What went wrong.** The masked border's second layer, the rim gradient on the border box, also covers the padding box. Under an opaque ground nothing of it shows. Under a glass ground it is a near-opaque coat under the glass (the `float` start is white at 1.00 mixed into the ground), so every glass host rendered almost solid: white glass at 0.93 over black read 252 to 255 where its share gives 237 (CommandMenu, a #FCFCFC ground: 249 to 252 for 234), and neutral dark glass at 0.88 over white read 33 to 37 (red) where it gives 57 (R2-B.4a, "before"). The sign-off's glass shots were of that form.

**The chosen form.** The rim layer keeps its gradient and its two stops and changes only its box. On a glass host the layer's origin stays the border box (the gradient still runs the whole edge, top to bottom) and its clip becomes the border area (`background-clip: border-area`): the 1 px ring under the border, bounded by the border's outer and inner curves, so nothing but the ground paints under the padding box. The box is one more local, so the rule is still written once:

```css
/* The rim rule, on its 21 selectors (tech notes 31.1): every host reads the box of the rim layer */
--_rim-box: border-box;
--_rim:
  linear-gradient(var(--_g), var(--_g)) padding-box,
  linear-gradient(
      to bottom,
      color-mix(in srgb, var(--_rim-start) calc(var(--_rim-start-opacity) * 100%), var(--_g)),
      color-mix(in srgb, var(--_rim-end) calc(var(--_rim-end-opacity) * 100%), var(--_g))
    )
    var(--_rim-box);
background: var(--_rim);

/* Right after the rule: the glass hosts, where the browser can clip to the border area */
@supports (background-clip: border-area) {
  .ds-toolbar,
  .ds-board .react-flow__panel.ds-shelf,
  .ds-taskbar,
  .ds-board .react-flow__minimap.ds-minimap,
  .ds-node[data-kind="note"] {
    --_rim-box: border-box border-area;
  }
}

/* Each of the five: its no-blur block widens its condition (the toolbar shown, the others alike) */
@supports not ((backdrop-filter: blur(1px)) and (background-clip: border-area)) {
  .ds-toolbar {
    --_glass: var(--cmp-toolbar-bg);
  }
}
```

The locals it reads: `--_g` (the ground), `--_rim-start`, `--_rim-start-opacity`, `--_rim-end`, `--_rim-end-opacity` (as today) and `--_rim-box`. No raw value: `border-box` and `border-area` are keywords. Rules for the builder:

- **The closed list** is the five glass selectors, by name: NodeToolbar and CanvasControls (`.ds-toolbar`), the shelf, TaskBar, MiniMap and the Note card (CommandMenu is solid, R2-B.5 row G1). Their ground is `--_glass`. TaskBar and MiniMap are opaque in dark (share 1) and stay on the list: on an opaque ground the border-area form renders the same pixels as the masked border (R2-B.4a, dark rows, before equals after). The rim rule's other 17 selectors keep the masked border unchanged, and so does `.ds-node` on every kind but the note.
- **Both boxes are written.** `border-box border-area` sets the origin and the clip. The build's Chromium reads a lone `border-area` as both (computed origin `border-box` for either form, read by `t9-origin.mjs`), but the form must not rest on how a browser reads the shorthand: with the origin at the padding box the gradient tile would start 1 px inside the edge.
- **`--_rim-box: border-box` on every host** keeps a nested host on its own box: a custom property inherits, and a field inside a glass host (the shelf's search field) must not take its parent's clip (read: `.ds-control` in the shelf computes `padding-box, border-box`).
- **The fallback.** Where the browser cannot clip to the border area or cannot blur, the widened block gives the host its solid ground, and the rim layer stays the masked border on that solid ground: the look the sign-off approved, and never a near-opaque coat under a share. Reduced transparency is unchanged (solid ground, no filter, rim kept, `U-shelf-neutral-*-rt-after.png`, `L-command-neutral-light-th-rt-after.png`).

What each state does on a glass host, the same as on an opaque one because the border still paints over the background:

<!-- prettier-ignore -->
| State | What the edge does | Proof |
| --- | --- | --- |
| Rest | the ring is the rim colour over the blurred backdrop; the padding box is the ground at its share over the blurred backdrop | R2-B.4a |
| Hover (the Note card) | the hover hairline (`border-color`) paints over the ring | `ZS-states-{light,dark}.png`, `S-note-hover-*-chosen-tl.png` |
| Selected, connect candidate, error (the Note card) | the selection line and its inset outline, or the error line, paint over the ring; one line | `S-note-selected-*-chosen-tl.png` |
| Focus (CommandMenu panel) | the focus line over the ring, the halo in `box-shadow` unchanged | `S-command-focus-*-chosen-{tl,bl}.png` |
| Running (a Note with a status) | `background: var(--_g)` drops the rim as today; the running ring of `::before` shows | unchanged rule |
| Hovered or pressed child (a tool, a tile, an option) | the child's own fill inside the padding box, over the translucent ground | `S-controls-{hover,pressed}-*-chosen.png` |
| Reduced transparency, no blur, no border area | solid ground, the rim as the masked border | as above |
| Forced colours | the system line round the panel over the ring, the same as before the fix | `F-{controls,command}-forced-{before,chosen}.png` |

Radius: the ring follows 16 (toolbar), 24 (shelf, CommandMenu, TaskBar) and 999 (the toolbar made a pill for the check) with no seam and no gap: at the 45 degree point of the curve the ring reads the rim colour (dark shelf 49,48,54 between a ground of 26 and a backdrop of 0), the same as the masked border's ring (`ZS-radius-{light,dark}.png`, `ZS-overflow-{light,dark}.png`, read by `crops.mjs`).

Why the other forms lose (each rendered on the built stories, `css.json` keys `PSEUDO`, `STRIPS`, `CONIC`, `BORDER_IMAGE`):

- **A pseudo-element ring** (`::after`, `inset: -1px`, `padding: 1px`, a mask with `exclude`). It keeps the radius and the share where it shows, but three of the six hosts clip it away: CommandMenu, TaskBar and MiniMap carry `overflow: hidden`, which clips the ring to the padding box, so they lose the rim entirely (`ZS-overflow-*.png`, row "pseudo"). A positioned pseudo paints over the host's own border, so the Note's hover hairline and selection line go under the rim's white top unless each state hides it (`S-note-hover-light-pseudo-tl.png`, `S-note-selected-*-pseudo-tl.png`: a white lip over the violet line). The Note already spends `::before` on the running ring.
- **Edge strips** (four 1 px gradient layers at the edges, transparent under the padding box). Straight strips cannot follow a curve: at the 45 degree point the ring is missing (the backdrop shows: 4,4,6 on the dark shelf, 39 on the light one) on every corner, at 16, 24 and 999.
- **A conic rim.** A conic gradient fills its whole box, so with the border-box clip it repeats today's defect (ground 255 over black in light); it can follow the radius only with a border-area clip, where a top-to-bottom linear gradient is the simpler image.
- **A gradient border image.** `border-image` ignores `border-radius` (square corners round a rounded ground, `ZS-radius-*.png` last row), and it replaces the border's own painting, so the hover, focus, selection and error lines would never show.

### R2-A.3 Where the rim appears, and where it does not

30 of the 68 catalog entries show a rim: 19 of the 28 surfaces (card, dialog, sheet, popover, dropdown-menu, context-menu, command-menu, shortcut-sheet, confirm-dialog, canvas-node, node-toolbar, mini-map, canvas-controls, canvas-context-menu, inspector, missing-inputs-prompt, direction-studio through Card, canvas-chat, task-bar), 9 of the 16 form controls (input, input-group, password-input, textarea, select, combobox, checkbox, radio-group, calendar) and 2 of the 7 list and data entries (table, block-library). They are drawn by 18 recipe hosts: `.ds-card`, `.ds-table__frame`, `.ds-prompt`, `.ds-inspector`, `.ds-chat`, `.ds-calendar`, `.ds-node`, `.ds-menu`, `.ds-popover`, `.ds-dialog`, `.ds-side-sheet`, `.ds-command`, `.ds-toolbar`, `.ds-shelf`, `.ds-taskbar`, `.ds-minimap`, `.ds-control` with `.ds-input-group`, `.ds-checkbox__box` with `.ds-radio__control` (the last two pairs count as one host each). Three hosts gain a 1 px transparent border they do not have today (`.ds-inspector`, `.ds-calendar`) or trade an outline for a border (`.ds-chat`, whose edge is `outline: 1px solid var(--cmp-chat-border)`); each grows by 2 px in both directions, which the builder checks in their stories at 360 px.

No rim, on purpose: buttons of every variant, badges, tags, kbd, avatars, featured icons, tabs, the toggle group track, switch and slider tracks (fills, not containers; O5: buttons stay full round and read by their fill; the secondary button with the `control` rim, `A-secbtn-*-rimbtn.png`, gains a dark lip that makes a pill look pressed in), Tooltip and Toast (inverse surfaces, 15 or more from the page), Alert (its feedback edge is a state edge, `uil-state-edge-1`), the file upload zone (its dashed edge, exception 10), the node group frame (dashed), the board itself, Separator, the present board's own hairline (exception 15), TopNavigation (no ground), the node header frame (its own glass edge), and nested panels, tiles and row tiles until round 3 gives them patterns. A Calendar inside a Popover takes none: the popover's rim is its edge.

### R2-A.4 States

<!-- prettier-ignore -->
| State | What the edge does | How |
| --- | --- | --- |
| Rest | the rim | border transparent, rim layers |
| Hover (card interactive, field, node, tag, calendar day) | the light hairline replaces the rim (exception 9) | the existing `border-color` hover rule paints over the rim |
| Focus | the focus line and its halo replace the rim; no rim beside the line | the existing `border-color: var(--ds-focus-ring)` rule; halo unchanged |
| Selected, state edge, error | the selection, state or error line replaces the rim | the existing `border-color` rules |
| Checked checkbox, checked radio | the selection fill and its edge | `--_g` takes the checked ground; the checked `border-color` paints over the rim |
| Disabled | no rim (a disabled control drops its edge, `uil-disabled-1`) | the rim rule carries `:not(:disabled):not([data-disabled])` |
| Read-only | no rim, no ground (reads as text, as today) | `:not([readonly])` |
| Pressed (a button) | n/a, buttons take no rim | |
| Professional | cards, table, nodes on the board and the inspector keep `border.card` (exception 7): the solid line paints over the rim, so Professional shows its line and no rim there; its floating layers, fields and checks take the rim | none: it falls out of the rule |
| Friendly | the rim on its own grounds (cream), same shares | none |

Hosts whose state rules set `background` today and must set `--_g`: `.ds-card[data-selected]`, `.ds-checkbox__box[data-state=checked|indeterminate]`, `.ds-checkbox__box[data-disabled]`, `.ds-radio__control[data-state=checked]`, `.ds-control:disabled`, every glass host's `--_glass` (already a variable).

### R2-A.5 The plays that prove it

- Card, Table, Dialog, DropdownMenu (open), the field of Input, Checkbox, Radio, MiniMap and a present-board node: the computed `background-image` of the host holds two layers and the second is a `linear-gradient` whose first stop is not its last (the rim), and `border-top-color` is `rgba(0, 0, 0, 0)` at rest.
- Card Interactive and Input under keyboard focus: `border-top-color` equals `--ds-focus-ring` and the halo is in `box-shadow` (the rim is under the line, not beside it).
- Input Disabled and ReadOnly: one background layer (no rim).
- `pnpm contrast` reports the 22 rim report pairs of `RIM_RULES` (two stops on each parent of each rule, tech notes section 34.1), each with its ratio and no pass or fail (`uil-contrast-1`).
- **The glass as it renders** (R2-A.2a; the play that would have caught F1, since `expectGlass` reads only the first layer's computed colour). On NodeToolbar (Visible) and the shelf (BlockLibrary Default), in light and in dark: the play hides every other element of the story (`visibility: hidden`, the member `visible` and `position-visibility: always`, since the shelf is anchored to the controls), sets the page ground to a dark token and then a light one (`--ds-text-primary` and `--ds-surface-canvas`: ink and paper in light, the reverse in dark), takes an element screenshot of the member at device scale 1 and reads the pixel at the middle of the padding box (3 px under the top border, half height, 4 px over the bottom border). Each must equal the solid token at the share (`expectGlass`'s share) over the page ground after `saturate(<member>-saturate)`, within 2 per channel. Today's build fails it in both modes (over black 252 to 255 where 237 is due in light; over white 33 to 37 where 57 is due in dark); the fixed build passes (R2-B.4a, within 1). Beside it, a computed read on every member of the closed list: `background-clip` is `padding-box, border-area` where `CSS.supports("background-clip", "border-area")`, and `padding-box, border-box` on every other rim host.

## R2-B: frosted glass (decision D5)

Source: `uil-glass-1`, `uil-translucent-1`, W2, Q2 and Q9 of the spec; the owner's words O7; the approved glass mock-up (a frosted panel over a soft violet and lime ground, tiles inside solid). Principle read from the second reference: glass sits on top panels whose ground is a soft coloured backdrop; what is inside a glass panel (numbers, rows, running text) sits on solid tiles; nothing in the reference puts small text on glass over a photograph.

### R2-B.1 What the honest backdrop set does to the share

The worst case of `uil-translucent-1` is a flat ground: blur is not counted. Members that can float over a preview or media carry black and white in their backdrop set (Q9, answered In). Computed with the spec's own method (W2: the surface at its share mixed over each ground in sRGB, exact WCAG ratio, lowest kept), the share each text needs over the worst ground:

<!-- prettier-ignore -->
| Text on the glass | Floor | Neutral light (white or raised over black) | Neutral dark (gray.800 over white) | Professional and Friendly light | Professional and Friendly dark |
| --- | --- | --- | --- | --- | --- |
| `text.primary` | 4.5 | 0.50 | 0.64 | 0.53 | 0.74 |
| `text.secondary` (also `text.placeholder`, except Professional and Friendly dark, where the placeholder over white needs 0.9715 and 0.9720) | 4.5 | 0.83 (raised 0.835) | 0.86 | 0.92 | 0.87 |
| `text.disabled` (a disabled icon or option) | 3.0 | 0.90 (raised 0.915) | 0.87 | 0.925 | 0.965 |
| status and feedback ink (TaskBar) | 4.5 | 0.86 | 0.86 | 0.86 | 0.96 |

So today's 0.72 holds primary ink only (W2: secondary 3.40 over black). Of the three ways D5 names, primary ink only does not fit, because every board layer shows secondary or disabled text (module labels on the shelf, group headings and option meta in the palette, the zoom value and disabled undo and redo in the controls, the note's kind, the task rows); the solid method is what the off-list members and the dark mode of new members take; the higher share is what the board's floating layers take.

### R2-B.2 Each member of the closed list

Blur `elevation.glass.blur` 14 to 20 px for every floating member, with `saturate(1.4)` so the colour under a layer is not greyed by the blur (the node header frame already uses 1.4). Tint: the member's own ground token (no new tint colour). Rim: kind `float` of R2-A on every floating member, kind `panel` on the top panel. Reduced transparency and no backdrop-filter support: the member's solid ground (the share token is ignored), no blur; the rim stays. "Light / dark" gives the method per mode. Worst ratios are the lowest over the four sets of `CONTRAST_SETS` (orivilo equals neutral) with the ground that gave it; neutral's own value follows in brackets where it differs.

<!-- prettier-ignore -->
| # | Member (recipe) | Round 2 form, light / dark | Share light / dark | Backdrop set | Text on the glass, worst ratio (ground) | Solid inside |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | NodeToolbar (`.ds-toolbar`) | glass / glass (glass today) | 0.93 / 0.88 (Professional, Friendly 0.98) | board, card, sunken, `canvas.selection`, black, white | primary 14.25 light (black), 9.60 dark (white); disabled icon 3.12 light, 3.11 dark | the pressed tool on its tile ground |
| 2 | CanvasControls (`.ds-toolbar`) | glass / glass (glass today) | as 1 | as 1 | primary 14.25 / 9.60; secondary 4.69 light (Professional, black; neutral 5.80), 4.88 dark (neutral, white); disabled 3.12 / 3.11 | the mode toggle's track and pressed item |
| 3 | BlockLibrary, the shelf (`.ds-shelf`) | glass / glass (glass today) | as 1 | as 1 | primary 14.25 / 9.60; module label secondary 4.69 / 4.88 | search field and every block tile (`shelf.tile-bg`, sunken) |
| 4 | CommandMenu (`.ds-command`) | solid / solid after R2-B.5 row G1 (glass today); it opens over the scrim, where 0.72 showed a grey wash, and so does the true 0.93 (#F3F3F3); "0.93 reads clean" (`D-command-*`) was read on the near-opaque render of F1 and is withdrawn | as 1 | page canvas, card, board, the scrimmed board, black, white | primary 13.81 / 9.60; group heading secondary and placeholder 4.57 light (Professional), secondary 4.88 dark (neutral, white), placeholder 4.62 dark (Friendly, white); disabled option 3.03 / 3.11 | the active option on `surface.hover` |
| 5 | TaskBar (`.ds-taskbar`) | glass / opaque (new to glass, Q2) | 0.93 / 1 | light: as 1 | primary 14.25; muted secondary 4.69; running 6.19; done 5.35; failed 5.62 (all light, black). Dark opaque: lowest pair 5.13 (failed ink on Professional's card) | the retry button and the rows' own state chips |
| 6 | MiniMap (`.ds-minimap`) | glass / opaque (new to glass) | 0.93 / 1 | light: as 1 | no text; the node marks are its content. Its ground moves from `surface.sunken` to the card value (R2-C row C9) | none |
| 7 | The Note card (`.ds-node[data-kind="note"]`) | glass / glass (ORV-56, glass today) | as 1 | board, card (a node under it), node header, black, white | note text primary 14.25 / 9.60; kind secondary 4.69 / 4.88 | none: the note is its own text |
| 8 | The node header frame (`.ds-node__header`) | glass tint / glass tint (ORV-59, as today) | unchanged: a 10 to 4 percent tint of `node.glass-tint` over the node's own card | the node's card only (it never floats) | proven on `node.header-bg` as today | n/a |
| 9 | Card as a top panel on the tinted backdrop | glass / opaque (new to glass) | 0.64 / 1 (`glass.panel-opacity`, new) | the backdrop's three stops: base, violet stop, lime stop (R2-B.3); no media sits under a top panel | primary 14.17, secondary 4.67 (Friendly and Professional, violet stop); neutral 15.41 and 5.76 | every tile, nested panel and row inside it (round 3 patterns) |
| 10 | TopNavigation | off in round 2 | n/a | n/a | n/a | n/a |
| 11 | Sheet | off | | | | |
| 12 | Dialog | off | | | | |
| 13 | ConfirmDialog | off | | | | |
| 14 | Popover | off | | | | |
| 15 | DropdownMenu | off | | | | |
| 16 | ContextMenu | off | | | | |
| 17 | CanvasContextMenu | off | | | | |
| 18 | Toast | off | | | | |

Why each member is off (the designer may take members off the list, `uil-glass-1`):

- **Dialog, ConfirmDialog, Sheet.** They open over the scrim (`surface.scrim` at 0.48). Glass over a scrim shows only a grey wash of the dimmed page: the raised ground at 0.93 over the scrimmed canvas (#7F7F7F) is #F3F3F3 in place of #FCFCFC, a dirtier panel with no colour coming through. They hold forms and running text. They take the solid overlay ground and the `float` rim.
- **DropdownMenu, ContextMenu, CanvasContextMenu, Popover.** The three menus share `.ds-menu` with the Select and Combobox listboxes, which are not on the list (adding them is a spec change); making only some `.ds-menu` glass would give one product two menu materials side by side. At the share their secondary and disabled text needs (0.93), a menu over a white page is indistinguishable from solid; the glass would show only over colour, and a menu is read in a second. Popover is the menu's sibling (same overlay radius, same trigger behaviour) and stays with it. They take the solid raised ground and the `float` rim, which is what fixes F3 in dark. Open for the owner, item 1.
- **Toast.** It is the inverse surface (ink in light, paper in dark) whose job is to be read at once over anything, previews included; inverse glass over a light page turns grey and its message is running text. It keeps its solid inverse ground and its state edge (`uil-state-edge-1`); its action button changes in R2-C row C7.
- **TopNavigation.** It has no ground today (its row sits on the page). Giving it a bar ground is a composition change; it belongs with round 3's screens, which place it on the tinted backdrop or not.

So 7 members are glass in round 2 (5 of the 6 glass in round 1, since R2-B.5 row G1 takes CommandMenu off, and TaskBar and MiniMap new), 1 is designed here and built with round 3's Card variant (the top panel), and 10 are off (the 9 above and CommandMenu).

### R2-B.3 The tinted backdrop

The view's one soft glow (`uil-emphasis-1`), drawn behind top panels only, never inside a customer preview (Studio-scoped like `action.intent`). Made of tokens:

<!-- prettier-ignore -->
| Role | Light | Dark | Read as |
| --- | --- | --- | --- |
| Backdrop ground | `color.neutral.150` #EAEAEA | `gray.950` #060509 | the flat ground under the glows |
| Glow start colour | `violet.600` #7A22C7 (the `brand.signature` primitive) | same | radial, 70 % by 90 % at 8 % 0 % (top start), fading to nothing at 62 % |
| Glow start share | 0.18 | 0.40 | the colour's share at the glow's centre |
| Glow end colour | `lime.300` #D9F66F | same | radial, 60 % by 80 % at 100 % 100 % (bottom end), fading at 62 % |
| Glow end share | 0.40 | 0.07 | |
| Panel glass share | 0.64 | none (opaque card) | the Card top panel's share over the backdrop |
| Panel blur | 24 px, saturate 1.4 | none | |

Flat stops for the check (the backdrop set of the top panel): light base #EAEAEA, violet stop #D6C6E4, lime stop #E3EFB9; dark base #060509, violet stop #341155, lime stop #151610. The dark top panel is the opaque card: on the stops 1.218, 1.078, 1.092 in neutral (1.268 and up in Professional and Friendly), each at or above the ladder floor 1.07. The light solid fallback (reduced transparency) is the white card on #EAEAEA, 1.203.

The two glow positions follow the owner's approved mock-up (our own mock, not the reference). In the recipe: two `radial-gradient` layers whose colour stop is `color-mix(in srgb, var(glow colour) calc(var(glow share) * 100%), transparent)`, over the backdrop ground; no raw value.

### R2-B.4 The glass rule in the recipe

One shape for every member: `--_glass: color-mix(in srgb, var(ground) calc(var(share) * 100%), transparent)`, the rim layers of R2-A with `--_glass` as the ground and the rim layer clipped to the border area (R2-A.2a: `--_rim-box: border-box border-area` under `@supports (background-clip: border-area)`), `backdrop-filter: blur(var(blur)) saturate(var(saturate))`, and under `prefers-reduced-transparency: reduce` and `@supports not ((backdrop-filter: blur(1px)) and (background-clip: border-area))` the solid ground and no filter, the rim kept. TaskBar and MiniMap take it only in light, through their share token `elevation.glass.dock-opacity`, which is 1 in dark (was a mode selector, `:not([data-mode="dark"])` of their boundary). The test of spec row 18 lists the recipes allowed to read `elevation.glass.*` (and the panel share): `.ds-toolbar`, `.ds-shelf`, `.ds-command`, `.ds-node[data-kind="note"]`, `.ds-node__header` (blur and saturate), `.ds-taskbar`, `.ds-minimap`, and in round 3 the Card top-panel variant; any other recipe that reads them fails. After row G1 of R2-B.5, `.ds-command` leaves that readers list.

### R2-B.4a The glass measured as it renders

Method: the static build at 7435fb4 in headed Google Chrome 158 at device scale 1. Each member alone in its story (every other element `visibility: hidden`, the member visible), the page ground flat black, flat white, then flat violet (`violet.600` #7A22C7), backdrop filter on. The host is set to whole pixels (its height and translate rounded) so its rim rows are not split. Read at the middle column of the padding box: 3 px under the top border, half height, 4 px over the bottom border; the rim at the top and bottom border rows. "Share gives" is the solid token at the share over the backdrop after `saturate(1.4)` (#7A22C7 becomes 145,22,253, which the bare ring of the plain ground reads back), rounded. "Before" is the build as it is; "after" is R2-A.2a injected (`css.json` key `CHOSEN`). One number where the three channels are equal; three reads are top / middle / bottom when they differ. Neutral below; script `t3-measure.mjs`, data `measure.json`, table `mktable2.py`.

<!-- prettier-ignore -->
| Member | Mode, share | Over black: share gives; before; after | Over white: share gives; before; after | Over violet: share gives; before; after | Rim top, bottom over black: expected; after (before) |
| --- | --- | --- | --- | --- | --- |
| NodeToolbar | light 0.93 | 237; 255 / 253 / 252; 237 | 255; 255 / 254 / 253; 255 | 247,239,255; 255 / 254,253,254 / 253,252,253; 247,239,255 | 255, 211,211,212; 254, 212,212,213 (254, 212,212,213) |
| NodeToolbar | dark 0.88 | 26,26,33; 34,33,42 / 33,32,40 / 31,30,39; 27,26,34 / 27,26,34 / 26,26,33 | 57,56,64; 37,36,45 / 36,35,43 / 34,33,42; 58,57,65 / 58,57,65 / 57,57,64 | 44,28,64; 36,33,45 / 35,32,43 / 33,30,42; 45,29,65 / 45,29,65 / 44,29,64 | 63,62,69, 36,35,42; 63,62,68, 36,35,43 (63,62,68, 36,35,43) |
| CanvasControls | light 0.93 | 237; 255 / 253 / 252; 237 | 255; 255 / 254 / 253; 255 | 247,239,255; 255 / 254,253,254 / 253,252,253; 247,239,255 | 255, 211,211,212; 254, 212,212,213 (254, 212,212,213) |
| CanvasControls | dark 0.88 | 26,26,33; 34,33,42 / 33,32,40 / 31,30,39; 27,26,34 / 27,26,34 / 26,26,33 | 57,56,64; 37,36,45 / 36,35,43 / 34,33,42; 58,57,65 / 58,57,65 / 57,57,64 | 44,28,64; 36,33,45 / 35,32,43 / 33,30,42; 45,29,65 / 45,29,65 / 44,29,64 | 63,62,69, 36,35,42; 63,62,68, 36,35,43 (63,62,68, 36,35,43) |
| BlockLibrary shelf | light 0.93 | 237; 255 / 253,253,254 / 252; 237 | 255; 255 / 254,254,255 / 253; 255 | 247,239,255; 255 / 254,253,255 / 253,252,253; 247,239,255 | 255, 211,211,212; 254, 211,211,212 (254, 211,211,212) |
| BlockLibrary shelf | dark 0.88 | 26,26,33; 34,33,42 / 32,31,40 / 31,30,39; 27,26,34 / 26,26,34 / 27,26,34 | 57,56,64; 37,36,45 / 35,34,43 / 34,33,42; 58,57,65 / 57,57,65 / 58,57,65 | 44,28,64; 36,33,45 / 34,31,43 / 33,30,42; 45,29,65 / 44,29,65 / 45,29,65 | 63,62,69, 36,35,42; 62,62,68, 35,34,42 (62,62,68, 35,34,42) |
| CommandMenu | light 0.93 | 234; 252 / 250 / 249; 235 / 234 / 234 | 252; 252 / 251 / 250; 253 / 252 / 252 | 245,236,252; 252 / 251,250,251 / 250,249,250; 245,237,253 / 244,236,252 / 244,236,252 | 255, 209,209,210; 255, 209,209,210 (255, 209,209,210) |
| CommandMenu | dark 0.88 | 26,26,33; 34,33,42 / 32,31,40 / 30,29,38; 27,26,34 / 26,25,33 / 26,25,33 | 57,56,64; 37,36,45 / 35,34,43 / 33,32,41; 58,57,65 / 57,56,64 / 57,56,64 | 44,28,64; 36,33,45 / 34,31,43 / 32,29,41; 45,29,65 / 44,28,64 / 44,28,64 | 63,62,69, 36,35,42; 63,62,68, 36,35,43 (63,62,68, 36,35,43) |
| Note card | light 0.93 | 237; 255 / 253,253,254 / 252; 237 | 255; 255 / 254,254,255 / 253; 255 | 247,239,255; 255 / 254,253,255 / 253,252,253; 247,239,255 | 255, 211,211,212; 254, 211,211,212 (254, 211,211,212) |
| Note card | dark 0.88 | 26,26,33; 34,33,42 / 32,31,40 / 31,30,39; 27,26,34 / 26,26,33 / 27,26,34 | 57,56,64; 37,36,45 / 35,34,43 / 34,33,42; 58,57,65 / 57,57,64 / 58,57,65 | 44,28,64; 36,33,45 / 34,31,43 / 33,30,42; 45,29,65 / 44,29,64 / 45,29,65 | 63,62,69, 36,35,42; 62,62,68, 35,34,42 (62,62,68, 35,34,42) |
| TaskBar | light 0.93 | 237; 255 / 253,253,254 / 252; 237 | 255; 255 / 254,254,255 / 253; 255 | 247,239,255; 255 / 254,253,255 / 253,252,253; 247,239,255 | 255, 211,211,212; 255, 211,211,212 (255, 211,211,212) |
| TaskBar | dark 1.00 | 30,29,38; 30,29,38; 30,29,38 | 30,29,38; 30,29,38; 30,29,38 | 30,29,38; 30,29,38; 30,29,38 | 66,65,73, 39,38,47; 66,65,72, 39,38,46 (66,65,72, 39,38,46) |
| MiniMap | light 0.93 | 237; 255 / 253 / 252; 237 | 255; 255 / 254 / 253; 255 | 247,239,255; 255 / 254,253,254 / 253,252,253; 247,239,255 | 255, 211,211,212; 255, 212,212,213 (255, 212,212,213) |
| MiniMap | dark 1.00 | 30,29,38; 30,29,38; 30,29,38 | 30,29,38; 30,29,38; 30,29,38 | 30,29,38; 30,29,38; 30,29,38 | 66,65,73, 39,38,47; 66,65,72, 40,39,47 (66,65,72, 40,39,47) |

What the numbers say:

- **After agrees with the share.** 126 member, mode, set and backdrop cases (7 members, neutral, Professional and Friendly, light and dark, three backdrops), 378 ground reads: every one within 1 per channel of the value the share gives. The rim reads (252) are within 2 of their stop over the backdrop and equal to the before build's within 1: the ring did not move, only the coat under the padding box went.
- **Before did not.** The near-opaque coat put the light glass 15 to 18 over its due value over black and the dark glass 20 to 24 under it over white; over violet the light glass let 0 to 1 percent of the colour through where 7 percent is due. Professional and Friendly read the same way (worst before error 18; their dark glass at 0.98 over white gives 52,58,65 and 66,56,40, reads after 52,58,65 and 66,56,41).
- **TaskBar and MiniMap in dark** (share 1) read the same before and after: the border-area clip on an opaque ground changes no pixel.

### R2-B.5 The glass as it really renders, judged

Shots with R2-A.2a injected, light and dark, neutral, Professional and Friendly, Thai and English, 1280 and 360, and with reduced transparency (`L-*`, `U-*`; `U-*` pans the board's nodes under the shelf, the controls and the task bar, `translate` on `.react-flow__viewport`, so the glass has content to show).

- **The board's layers read as R2-B intends.** Text on the toolbar, the controls, the shelf, the task bar, the mini map and the Note stays solid and readable in every shot. In dark the glass is visibly frosted: the shelf over the board's nodes shows their soft shapes (the empty band of the shelf reads 35 to 36 before, 29 to 33 after, `U-shelf-neutral-dark-th-w1280-{before,after}.png`). In light, over the light board the 0.93 glass is the same as solid (254 before and after on the shelf's empty band, `U-shelf-neutral-light-th-w1280-*`); the frost shows only as faint shapes where a node passes under. That is all 0.93 can show over a near-white ground, and R2-B.1 is why the share is 0.93: a note for round 3 below, not a defect. The Note over a card in dark lets the card's edge through softly (`L-note-neutral-dark-th-after.png`), which is the intent.

<!-- prettier-ignore -->
| # | What is drawn | Change | Measures | Proof |
| --- | --- | --- | --- | --- |
| G1 | CommandMenu, over its scrim, light (and dark, for one material) | Off the glass list of `uil-glass-1`: solid `command.bg` in both modes with the `float` rim, as Dialog, ConfirmDialog and Sheet (R2-B.2). `.ds-command` sets `--_g: var(--cmp-command-bg)` and drops `--_glass`, its `backdrop-filter`, and its reduced-transparency and no-blur blocks; it leaves R2-A.2a's closed list with the glass list (no pixel changes on an opaque ground either way; tech notes 31.1); it leaves the readers list of R2-B.4. Its text pairs on `command.bg` are already floored in `RECIPE_PAIRS` (`pairs.ts` lines 972 to 989) | Rendered at the true 0.93 over the scrimmed board the palette's ground reads 243 to 244 (#F3F3F3), the near-opaque build 251 to 252 (region 300 by 16 under the field, `pxdiff.mjs`): #F3F3F3 is the value R2-B.2 names when it takes Dialog off ("a dirtier panel with no colour coming through"), and blurred blobs of the board's colour float under the options. R2-B.2 row 4's "0.93 reads clean" was read on the near-opaque render and is withdrawn | `L-command-neutral-light-th-{before,after}.png`, `L-command-{professional,friendly}-light-th-after.png` (the wash, with the blobs in Friendly), `L-command-neutral-light-th-rt-after.png` (the solid form G1 gives) |

Notes for round 3 (wishes, not defects): a frost that shows in light over the light board needs a lower share, which the secondary and disabled text forbid (R2-B.1) unless that text sits on solid tiles, as the top panel's does; the BlockLibrary Narrow story passes a Thai status string in every locale (`BlockLibrary.stories.tsx` line 299, seen in `U-shelf-neutral-dark-en-w360-after.png`).

## R2-C: the sweep of round 1's build

### R2-C.1 How it was swept

Every "Recipes and modes" story of the catalog in the round 1 build: 74 stories (66 built entries; eight entries have a second matrix: Canvas board empty, loading and present, Canvas controls present, Canvas edge present, Canvas node present, Node port present, Task bar empty, Dropdown menu checkable), each with its six cells (neutral, Professional, Friendly; light and dark), Thai. A script read every element of every cell: each border side drawn in a colour with less than 24 of hue spread (a neutral line) with its ratio on its parent, and each surface with children whose ground is under 1.07 from its parent with no edge and no shadow (a surface whose bounds vanish). The 74 shots were read on contact sheets, with state stories opened where a matrix shows the closed form (DropdownMenu open, Popover open, CommandMenu open, Sheet open, the Note glass, TaskBar on the board, the present node, Card bento, ToggleGroup disabled, Top navigation parent current). Thai and English: no round 2 change touches copy, so English is checked on Card and the overlays only.

What the script found besides the kept exceptions of `uil-edge-1` (5, 7, 13, 15, 17 and the temporary 18 and 19): the toast's action outline (C7), the disabled tag's edge drawn in its own fill (C12), the file upload zone's solid hairline (C8), the faint Calendar panel (C1) and MiniMap (C9), and the board ground of Professional and Friendly (C10). Two script hits are not findings: shelf tiles and the mode toggle read 1.009 to 1.065 against the board only because the script skipped the translucent glass between them (the tile sits on the glass at 1.18 and more).

### R2-C.2 Rows

<!-- prettier-ignore -->
| # | Story | What a person sees today | Change (token: old to new, or the recipe line) | Round |
| --- | --- | --- | --- | --- |
| C1 | Calendar, Recipes and modes; Default (F5) | The inline calendar panel nearly vanishes: `surface.raised` on the page 1.072 neutral, 1.045 Professional, 1.044 Friendly light, no edge, no shadow; the day grid floats | The calendar takes the `container` rim (R2-A, a transparent 1 px border plus the rim layers on `calendar.bg`); inside a Popover it takes none (the popover's rim is its edge). New component tokens `calendar.rim-*` read the semantic rim | 2 |
| C2 | DropdownMenu, Select open, Popover, Dialog, ConfirmDialog, Sheet, CommandMenu (F3) | In dark the floating layers equal the card (1.00 over a card), held apart by the shadow and the 1.09 temporary fill-tone edge: the flattest part of the dark UI | The five temporary edges end (R2-D) and every floating layer takes the `float` rim: in dark a lit top edge #424149 on #1E1D26 (1.66), fading to 1.12 | 2 |
| C3 | Canvas node present; Canvas board present (F4, Q7, row 22) | Present-board nodes in dark sit 1.086 from the page with no edge; at fit zoom they read as faint blocks | `:where(.ds-board[data-variant="present"]) .ds-node` takes the `container` rim on `node.bg`; the line that reads `border.subtle` stays transparent | 2 |
| C4 | Button, Recipes and modes; interaction states (F6) | The ink primary's press fill #060509 is 1.12 from rest #16151D | No change. A pointer reaches press from hover (#2B2A36), and hover to press is 1.44; a keyboard press shows the focus line. Recorded as a decision | none |
| C5 | Input, Select, Textarea, Checkbox, Tag under Professional and Friendly dark (F7) | Their fields are wells darker than the page (slate.950, cream.950), neutral's are a step lighter | No change: tech notes 4.3 (a lighter dark fill breaks locked pairs those sets cannot restate). The `control` rim lights the well's top lip (white 0.07), so a well reads as a recess with a lit edge rather than a hole; shown in `A-field-professional-dark-after.png` | none |
| C6 | Switch, Disabled and Recipes and modes (S1) | A disabled switch's thumb (`text.disabled`, 3.095 on its track) is its strongest part; disabled on and off differ by position only | No change. The thumb's 3.0 floor is `uil-disabled-1`'s rule; position is the switch's own state signal and the faint label says disabled. Tried and rejected: a disabled on-track in `surface.selected`, which differs from the off track by 1.06 light and 1.014 dark, too little to read (`C-switch-matrix-after.png`) | none |
| C7 | Toast, every story | The action button ("เลิกทำ", "Undo") is an outline: a paper line at 16.0 on the ink toast, the outlined-button look of O3, on a control | `.ds-toast__action`: border transparent; ground `color-mix(in srgb, var(--cmp-toast-fg) calc(var(--cmp-toast-action-fill-opacity) * 100%), transparent)` with a new component number `toast.action-fill-opacity` 0.14 (hover 0.22, `toast.action-fill-opacity-hover`). Label on the fill 10.93 light, 12.30 dark; the fill on the toast 1.47 and 1.34. `.ds-toast__close:hover` takes the same fill in place of its `currentColor` line | 2 |
| C8 | FileUpload, Recipes and modes; Empty | The drop zone draws a solid light hairline box at rest, which reads as an outlined container; the spec's exception 10 names a dashed edge | `.ds-file-upload__zone`: `border-style: dashed` (token unchanged, `file-upload.zone-border` the light hairline); the zone now reads as a drop target | 2 |
| C9 | MiniMap, Recipes and modes; Shown | Its ground is `surface.sunken` on the board: 1.065 neutral light, 1.009 Professional dark, 1.018 Friendly dark, so in the two dark sets only the node marks show | `minimap.bg`: `{surface.sunken}` to `{surface.card}` (on the board 1.129 light, 1.218 dark, 1.665 Professional dark); in light it is glass over it (R2-B row 6), with the `float` rim | 2 |
| C10 | Every board story under Professional and Friendly light | Their board ground follows the neutral board #F1F1F1 (1.052 and 1.048 from their own pages), a hue-free ground under a slate or cream page | Professional restates `surface.board` light `slate.100` #E8EBEF (node on it 1.196, board on page 1.114); Friendly `cream.100` #F2ECE3 (1.174, 1.090). Dark stays `gray.950`. The builder runs `pnpm contrast` for the 3.0 pairs on the board (ports and edges); if one falls under, that set keeps #F1F1F1 | 2 |
| C11 | Top navigation, parent current, Professional dark, hover (the pair at 4.4810, on develop before this card) | The active ink of an open marked group on hover is `nav-item.fg-active` navy.300 on `nav-item.bg-hover` slate.700: 4.481 | New component token `nav-item.fg-active-hover` `{text.link-hover}` and one recipe line, the active ink under the pointer reads it: Professional dark navy.200 on slate.700 5.83, neutral light 10.83, neutral dark 7.94. The pair "active ink on hover" in `pairs.ts` reads the new token | 2 |
| C12 | Tag, Disabled and Recipes and modes | The disabled tag draws its edge in `surface.sunken`, its own fill: invisible, but a neutral line by the definition of `uil-edge-1`, so the edge test of row 15 would fail on it | The disabled tag's border reads `tag.border` (`border.subtle`, transparent) | 2 |
| C13 | ToggleGroup, Disabled (S3) | After the story's play clicks a disabled item, the group root shows the focus halo | No change. Measured in the static build (R2-C.3): a keyboard user cannot reach a group whose items are all disabled, and a real mouse click on a disabled item focuses the group root without `:focus-visible`, so no halo shows; the halo in the static shot is the play's programmatic focus | none |
| C14 | Tag recipe pairs (code review S3) | `pnpm contrast` holds no pair for a disabled tag's label (it was 2.236 under 3.0 before R1-A) | `RECIPE_PAIRS` gains `{ recipe: "tag", slot: "disabled", fg: "tag.fg-disabled", bg: "tag.bg-disabled", floor: UI }` (3.046 and up today); the floored recipe count goes from 334 to 336 | 2 |
| C15 | Catalog notes (code review S4) | Ten notes name the old token: canvas-node.yaml 47, canvas-board.yaml 28, evidence-span.yaml 23, section-header.yaml 27, tag.yaml 21, avatar.yaml 22, progress.yaml 20, skeleton.yaml 20, separator.yaml 22, node-port.yaml 21 | Each names what it reads after round 2: the rim (canvas-node, canvas-board), `border.control-hover` (evidence-span), `surface.sunken` (section-header divider, avatar, progress, skeleton, separator), no edge (tag), and the present port label as today (node-port) | 2 |
| C16 | Input, Disabled (round 1 design, screens to check) | The story wraps the disabled field in a Field that is not disabled, so the label stays ink beside a quiet field | Story only: the Field takes `disabled` too, as a person would build it | 2 |
| C17 | Card, Interactive and Interaction states | Hover replaces the rim with the light hairline, focus with the violet line and halo, selected with the selection line: one line per edge in every state | none (the rule of R2-A.4) | 2 |

### R2-C.3 The ToggleGroup focus (S3), measured

In `base-toggle-group--disabled` (both items disabled): pressing Tab from the page leaves focus on `BODY` (`C-toggle-disabled-tab`, `measures-jobs-c.json`: `{"tag":"BODY","fv":false,"items":[true,true]}`); a raw mouse click at the first item's centre focuses `div.ds-toggle` with `:focus-visible` false (`C-toggle-disabled-click`: `{"tag":"DIV","cls":"ds-toggle","fv":false}`). No person meets the halo; the story's play is the only route to it. The play may blur after its click so the static shot shows the resting group; that is a story edit, not a look change.

### R2-C.4 Seen in the sweep, round 3 (listed, not designed)

- Palette swatches close to the page colour (S2): a swatch needs its own bounds; round 3's colour views.
- Table rows as tiles (exception 18 ends) and the table header's select-all box, which sits on the header band (L2): with the `check` rim it reads 1.28 at the top and 1.52 at the bottom on the band; round 3's row tiles move it.
- TopNavigation's ground and its place on the tinted backdrop (R2-B, off in round 2).
- The Card top-panel variant and the tinted backdrop pattern entry (tokens and values in R2-B.3).
- Nested panels and tiles take no rim until their round 3 patterns exist (a nested panel's rim would be the `control` kind's inset shade).

## R2-D: the end of the temporary edges

Two exceptions of `uil-edge-1` end in round 2: exception 19 (the five overlay edges, tech notes section 6) and exception 8 (the checkbox and radio hairline at rest). Exception 18 (the table row line) stays until round 3.

<!-- prettier-ignore -->
| Token | Round 1 (temporary) | Round 2 | What draws the edge after | Proof |
| --- | --- | --- | --- | --- |
| `menu.border` | `{surface.sunken}` | `{border.subtle}` (transparent in every set) | the `float` rim on `.ds-menu` (DropdownMenu, ContextMenu, CanvasContextMenu, Select and Combobox listboxes, one recipe) | `A-menu-*-{before,after}.png`; `D-ddopen-dark-after.png` shows the open menu under keyboard focus: the focus line replaces the rim |
| `popover.border` | `{surface.sunken}` | `{border.subtle}` | the `float` rim on `.ds-popover` | `D-popover-{light,dark}-{before,after}.png` (the lit top edge on the open popover) |
| `dialog.border` | `{surface.sunken}` | `{border.subtle}` | the `float` rim on `.ds-dialog` (Dialog, ConfirmDialog, ShortcutSheet) | `A-dialog-*` |
| `command.border` | `{surface.sunken}` | `{border.subtle}` | the `float` rim on the CommandMenu glass | `D-command-{light,dark}-{before,after}.png` |
| `side-sheet.border` | `{surface.sunken}` | `{border.subtle}` | the `float` rim on the Sheet's open edge (the one side that has a width) | `D-sheet-{light,dark}-{before,after}.png` |
| `checkbox.border` | `{border.control-hover}` | `{border.control}` (transparent in the Studio sets; a customer palette keeps its outline, ADR 0024 decision 3) | the `check` rim | `A-checkbox-*`, `A-checkbox-states-*` |
| `radio.border` | `{border.control-hover}` | `{border.control}` | the `check` rim | `A-radio-*` |

Hover on checkbox and radio stays `border.strong` (ink), now over a rim rather than over a hairline: the change at hover is from a soft gradient to an ink line, larger than round 1's hairline-to-ink step. The table header's select-all box keeps the `check` rim on the header band (1.28 top, 1.52 bottom), lighter than round 1's even 1.42 hairline at the top and stronger at the bottom; round 3's row tiles move the box off the band.

The edge test of spec row 15 removes exceptions 8 and 19 from its allowed list in the same PR: after round 2 a recipe that draws `checkbox.border`, `radio.border` or one of the five overlay tokens as a visible neutral line fails. Tech notes section 6's "temporary value" paragraph for menus and DESIGN.md §3.3 Depth (the sentence on overlay edges) change with it.

## What the proofs show (each opened and read)

- **`ORV-322-r2-proof-light.png`** (2400 by 9970). Band 1: the card's bottom gains a faint shade and its top stays the card itself; at 5x the bottom-left corner shows one 1 px grey curve that follows the 24 px radius with no seam. The open menu loses its even grey ring: its top merges into the white and its lower sides take the shade, the shadow below unchanged. The field shows a faint darker lip at the top at rest, the light hairline on hover and the violet line with its halo on focus, one line each. The checkbox at 4x reads as before at rest (a soft gradient in place of the even hairline), ink on hover, violet on focus. The table and the whole settings page change only at their edges. Band 2: the business board with its shelf and controls, the note over a card (slightly more solid), the bento cards as glass panels on the soft violet (top left) and lime (bottom right) ground, with the same panels solid when the user asks for less transparency, the command palette over the scrim (grey wash before, clean after, a faint lime blur still under it; "clean after" was the near-opaque render of F1, R2-B.5 row G1), the task bar on the board. Band 3: the calendar panel now has bounds in all three sets, the toast's undo is a soft pill instead of an outline, the drop zone's line is dashed.
- **`ORV-322-r2-proof-dark.png`** (2400 by 11260). Band 1: the card's top edge catches light (#34343C on #1E1D26) and fades down the sides; at 5x the top-left corner shows the lit curve. The menu, the dialog and the table separate from the page by a lit top edge where before they relied on the 1.09 fill-tone ring. The checkbox keeps its findability. The present board's nodes, which melted into the dark board (F4), now each show a thin lit top. Band 2: board, note, the bento cards opaque with rims over the dark violet glow, the mini map in Professional and Friendly dark now a visible tile (before: only its node marks showed), the palette, the task bar opaque. Band 3 as light.
- **`cs-zoom-*.png`** (designer's 4x sheets, six cells each): the rim follows radius 999 (field, radio), 24 (card, table, menu, dialog, chat), Professional's 16 (menu, dialog) and 6 (field) and the 4 px checkbox with no seam or doubled pixel; Professional light and dark keep their slate card line over the rim on card, table and chat (exception 7). `cs-zoom-checkbox.png` is the second render, after the Professional and Friendly dark restatement.
- **`A-card-*-alt.png`**, **`A-menu-*-alt.png`**, **`A-node-*-alt.png`**: the rejected ink ring reads as a grey outline round every card in light. **`A-secbtn-*-rimbtn.png`**: a rim on the secondary pill adds a dark lip that makes it look pressed in; buttons keep none.
- **`C-switch-matrix-after.png`**: the rejected disabled-on tint is barely distinguishable from the disabled-off track in light and invisible in dark (1.06, 1.014), so C6 keeps round 1's switch.

## For the ds-architect

The tokens the design needs, by role and value. The names are yours (tech notes 19.1 and 19.2 sketch them); the roles and values are fixed here. Every colour references a primitive, every share is a number.

**The rim group** (semantic, both modes, a contract kind of its own, reported by name in `pnpm contrast` with no floor). Per kind, four tokens: start colour, start share, end colour, end share. White is `white`, ink is `gray.900`.

<!-- prettier-ignore -->
| Kind | Light start | Light end | Dark start | Dark end | Profile restatements |
| --- | --- | --- | --- | --- | --- |
| container | white, 1.00 | ink, 0.08 | white, 0.10 | white, 0.03 | none |
| control | ink, 0.06 | ink, 0 | white, 0.07 | white, 0 | none |
| check | ink, 0.12 | ink, 0.20 | white, 0.20 | white, 0.10 | Professional and Friendly dark: white 0.42, white 0.26 |
| float | white, 1.00 | ink, 0.12 | white, 0.16 | white, 0.04 | none |
| panel | white, 0.90 | white, 0.30 | white, 0.16 | white, 0.04 | none (round 3 reads it) |

Component tokens per host read the kind: `card`, `table`, `prompt`, `inspector`, `chat`, `calendar`, `node` (container); `input` (control, read by `.ds-control` and `.ds-input-group`); `checkbox`, `radio` (check); `menu`, `popover`, `dialog`, `side-sheet`, `command`, `toolbar`, `shelf`, `taskbar`, `minimap`, `node` note (float). A customer palette profile (runtime) inherits them; its outline still wins where it sets `border.control`.

**Glass.** `elevation.glass.opacity`: light 0.93, dark 0.88 (was 0.72 in both); Professional and Friendly restate dark 0.98. `elevation.glass.blur`: 20 px (was 14). New: a glass saturate number, 1.4, both modes. New: a panel glass share, light 0.64 (dark: the panel is opaque, so the value is not read), and a panel blur, 24 px. Readers: the closed list of R2-B.4.

**The backdrop** (Studio-scoped, so no profile restates it and a customer preview never shows it): ground light `color.neutral.150`, dark `gray.950`; glow start colour `violet.600`, glow end colour `lime.300`; glow start share light 0.18, dark 0.40; glow end share light 0.40, dark 0.07. The geometry of the two radials (70 % by 90 % at 8 % 0 %, 60 % by 80 % at 100 % 100 %, fade at 62 %) is recipe layout, not a token.

**Component tokens the sweep changes:** `menu.border`, `popover.border`, `dialog.border`, `command.border`, `side-sheet.border` to `{border.subtle}`; `checkbox.border`, `radio.border` to `{border.control}`; `minimap.bg` to `{surface.card}`; new `toast.action-fill-opacity` 0.14 and `toast.action-fill-opacity-hover` 0.22 (numbers, both modes); new `nav-item.fg-active-hover` `{text.link-hover}`; Professional `surface.board` light `slate.100`, Friendly `surface.board` light `cream.100`.

**Contrast lists.** `TRANSLUCENT_RULES` holds one entry per glass member of R2-B.2 rows 1 to 3, 5 to 7 and 9: `{ fg, surface, opacity, backdrops }` with the foregrounds and the backdrop set of that row (board ladder steps, `canvas.selection`, black and white for rows 1 to 3 and 5 to 7; the backdrop's three flat stops for row 9), under every set of `CONTRAST_SETS`. `RECIPE_PAIRS` gains the tag disabled pair (C14) and reads `nav-item.fg-active-hover` in the slot "active ink on hover" (C11). The rim tokens join the boundary report by name.

## For the builder

Order, one PR (round 2), each step green before the next:

1. **Tokens.** The rim group, glass, backdrop and the component edits above; the profile restatements; `pnpm --filter @orivilo/design-system tokens` twice and the generated CSS committed; `TRANSLUCENT_RULES` and the two recipe pair edits; `pnpm contrast` (expect 336 floored recipe pairs per set and mode, C14).
2. **Recipes.** The rim rule of R2-A.2 on the 18 hosts, states moved from `background` to `--_g` (R2-A.4), the 1 px transparent border on `.ds-inspector` and `.ds-calendar`, `.ds-chat` from outline to border; no rim on a disabled or read-only control or on a Calendar inside a Popover. The glass shape of R2-B.4 on TaskBar and MiniMap (light only) and the new blur and saturate on the four glass hosts. The rim on a translucent ground of R2-A.2a: `--_rim-box` in the rim rule (`border-box` on every host), the `@supports (background-clip: border-area)` block on its five named hosts right after the rule, and each of the five hosts' no-blur block widened to `@supports not ((backdrop-filter: blur(1px)) and (background-clip: border-area))`; then R2-B.5 row G1 (CommandMenu solid, out of the readers list of R2-B.4) once spec row 18 names it off the list. The sweep lines: toast action fill, dashed upload zone, disabled tag border, the nav active ink on hover. The edge test of spec row 15 without exceptions 8 and 19, and the glass reader test of row 18.
3. **Plays, stories, words.** The plays of R2-A.5 (the rendered-pixel play of the glass and the `background-clip` read among them) and spec rows 14, 16, 18 and 22; the Input Disabled story's Field (C16); the ten catalog notes (C15); DESIGN.md §3.3 Depth (the overlay edge sentence and the glass sentence: which layers are glass, the shares, the backdrop) and tech notes section 6's temporary paragraph.

Screens to check in visual QA, light and dark, Thai and English, at 360 px and the widest container:

- Card (Recipes and modes, Interactive, Interaction states, Long content at 360): the rim at rest, the hairline on hover, the violet line and halo on focus, the selection line when selected, never two lines.
- Input, Textarea, Select, Combobox, InputGroup, PasswordInput (Recipes and modes, Interaction states, Invalid, Disabled, ReadOnly): a faint inset lip at rest, none when disabled or read-only.
- Checkbox and RadioGroup under Professional and Friendly dark: the box is found at least as easily as in round 1 (`cs-zoom-checkbox.png`).
- Table, Inspector, CanvasChat, MissingInputsPrompt, Calendar (inline and inside a Popover).
- DropdownMenu, ContextMenu, Select and Combobox open, Popover, Dialog, ConfirmDialog, ShortcutSheet, Sheet, in dark over a card: the lit top edge, no fill-tone ring.
- The board: Canvas board, NodeToolbar, CanvasControls, BlockLibrary, TaskBar on the board, MiniMap, the Note glass, CommandMenu open, the present board and the business board example, light, dark and with reduced transparency.
- The glass as it renders (R2-A.2a): each glass member over a node or the card under it, light and dark, against `U-shelf-*`, `L-note-*` and `L-toolbar-*` of `orv-324-r2-design-fix/shots/`: dark glass shows the soft shapes under it, light glass over the light board reads solid; CommandMenu solid after G1 (`L-command-neutral-light-th-rt-after.png` is its look); the ring at 4x on a 16, 24 and pill corner against `ZS-radius-*.png`.
- Toast (the action as a soft pill), FileUpload (the dashed zone), the board under Professional and Friendly light.
- Examples: Settings form and Business list, to see the rim at the scale of a page.
- Board plays that click the centre of `.react-flow__pane`: under the injected glass rules Playwright's click on the pane timed out in the CommandMenu Open story (the hit-test found no actionable pane at the centre; with the rim or sweep rules alone it passed, `measures-jobs-p4.json`). A real click at an empty spot worked. If a play times out the same way after the build, it clicks an empty spot of the board, as a person does.

## Open for the owner

1. **Menus and popovers: solid with the edge of light, or glass?** At the share their grey text needs over a dark picture (0.93), a glass menu looks solid over a white page and shows colour only over colour, and making them glass also needs the Select and Combobox lists to be glass (a spec change) or the product shows two kinds of menu. Recommendation: keep them solid with the edge of light (R2-B.2); glass stays on the board's floating layers and the top panel, where it can be seen.

## Proof files

All in `/private/tmp/claude-501/-Users-tawatchaipetkaew-My-Work-NOXIOUS-ORIVILO/1a700de3-9f5f-41df-9e15-cdbbfd48f205/scratchpad/orv-322-r2-design/shots/` (scratch, outside the repo), from the static build at 64f897f.

- The owner's sheets: `ORV-322-r2-proof-light.png`, `ORV-322-r2-proof-dark.png` (bands 1 rim, 2 glass, 3 sweep fixes; Thai labels "ตอนนี้" and "เสนอ").
- R2-A: `A-{card,field,secbtn,checkbox,radio,table,menu,dialog,node,prompt,calendar,chat}-{neutral,professional,friendly}-{light,dark}-{before,after}.png`, with `-alt` (the ink ring, rejected) for card, menu and node and `-rimbtn` (a rim on the secondary button, rejected) for secbtn; `A-*-matrix-after.png`; `A-{card,input,checkbox}-states-{light,dark}-{before,after}.png`; `A-card-en-*`, `A-card-360-*`, `A-input-360-*`; the 4x zoom sheets `cs-zoom-{card,field,secbtn,checkbox,radio,table,menu,dialog,node,prompt,calendar,chat}.png`.
- R2-B: `B-{shelf,taskbar,minimap,note,command,toolbar,controls}-{light,dark}-{before,after}.png` and `-light-solid.png` (reduced transparency); `B-panel-{bento,card}-{light,dark}-{before,after}.png` and `-light-solid.png`; `D-board-*`, `D-command-*`.
- R2-C: the round 1 sweep shots `rm-*.png` and their contact sheets `cs-rm-00.png` to `cs-rm-24.png`, the script's findings `sweep-lines.txt` (scratch folder); `C-{calendar,toast,fileupload,switch,board,minimap}-matrix-{before,after}.png`; `C-nav-pro-dark-*`, `C-toggle-disabled-{tab,click}.png` with `measures-jobs-c.json`.
- R2-D and screens: `D-{settings}-{light,dark}-{th,en}-w{1440,390}-{before,after}.png`, `D-{list,ddopen,popover,sheet}-{light,dark}-{before,after}.png` (`D-select-*` caught the Select after its play closed the list, so the listbox's proof is the DropdownMenu, same recipe).
- Injected CSS: `css.json` (RIM, RIM_ALT, RIM_BUTTON, GLASS, BACKDROP, SWEEP), written by `mkcss.py`; the glass arithmetic `glass.py` and `glass-table.json` (scratch folder).

Fix of F1 (R2-A.2a, R2-B.4a, R2-B.5), from the static build at 7435fb4, all in `/private/tmp/claude-501/-Users-tawatchaipetkaew-My-Work-NOXIOUS-ORIVILO/1a700de3-9f5f-41df-9e15-cdbbfd48f205/scratchpad/orv-324-r2-design-fix/shots/`:

- The ring and the candidates at 3x and 4x: `ZS-radius-{light,dark}.png` (toolbar 16, toolbar as a pill, shelf 24; rows before, chosen, chosen without the origin, pseudo-element, strips, conic, border image), `ZS-overflow-{light,dark}.png` (CommandMenu and TaskBar, where the pseudo-element ring is clipped), `ZS-states-{light,dark}.png` (Note selected and hovered, CommandMenu focused, chosen against pseudo-element), and their crops `Z-*.png`, `S-note-*.png`, `S-command-focus-*.png`.
- Children and forced colours: `S-controls-{hover,pressed}-{light,dark}-chosen.png`, `F-{controls,command}-forced-{before,chosen}.png`.
- The look: `L-{shelf,minimap,toolbar,note,command,board}-neutral-{light,dark}-th-after.png`, `-light-th-before.png`, `-light-th-rt-after.png`, `L-note-neutral-dark-th-before.png`, `L-shelf-neutral-dark-th-{before,rt-after}.png`, `L-shelf-neutral-light-en-after.png`, `L-{shelf,command}-{professional,friendly}-{light,dark}-th-after.png`; nodes under the glass: `U-shelf-neutral-{light,dark}-th-w1280-{before,after}.png`, `U-shelf-{professional,friendly}-{light,dark}-th-w1280-after.png`, `U-shelf-neutral-{light,dark}-th-w1280-rt-after.png`, `U-shelf-neutral-light-en-w1280-after.png`, `U-shelf-neutral-light-th-w360-after.png`, `U-shelf-neutral-dark-en-w360-after.png`.
- Injected CSS: `css.json` (CHOSEN, AREA_NO_ORIGIN, PSEUDO, STRIPS, CONIC, BORDER_IMAGE, PLAIN, FALLBACK_SIM, PILL), written by `mkcss.py` one folder up; the reads `measure.json` (`t3-measure.mjs`), `table2.md` (`mktable2.py`), `crops.mjs`, `pxdiff.mjs`.

# ORV-322 design, round 3 part: the patterns, the row tiles, the top panel and the node views

Spec v2.10, rows 23 to 28 and 29 (round 3), rules `uil-row-1`, `uil-emphasis-1`, `uil-numeral-1`, `uil-radius-1` (the tile level), `uil-glass-1` (the Card top panel and the tinted backdrop), `uil-rim-1` (row tiles and the `panel` kind), `uil-layer-1`, open points D4 (round 3), D6 and question Q10. Base: `develop` at 0513f69 (round 2 merged, PR 269), branch `feature/ORV-325-ui-look-r3`, slice card ORV-325. Task `ORV-325-r3-design`, designer, 2026-12-03. The round 1 and round 2 parts above are not changed: no round 2 line says "round 3 decides", so no pointer sentence was added; R2-C.4's five listed items are answered here (R3-G).

Evidence: the static Storybook built at 1ceb5e8 (the code of 0513f69), served from a scratch folder on port 6432, shot in headed Google Chrome (channel chrome, `--window-position=2000,100`, a temporary profile, device scale 1). The proposed tokens were injected as custom properties on the profile boundary and the proposed rules as style tags (`page.addStyleTag`); the node views and headers also took small DOM edits (`page.evaluate`: a two-tone span, a numeral span, an emphasis marker), and the six patterns were drawn on a scratch page that loads the build's own CSS bundle (`/assets/iframe-C41vQW0-.css`) and the same injected tokens. No source file was edited. Ratios are exact WCAG ratios from the token values (the spec's W2 method for anything translucent); "rendered" values are pixels read back from the PNGs.

## Round 3 at a glance

- **What a person sees.** Lists stop being rows under lines: every record is its own soft tile with a 4 or 8 px gap, the row that is running now is a dark ink tile (a lighter grey step in dark), a selected row is the lilac tile with one violet line. Numbers lead their tiles at weight 400. A view's one decided statement or name sits on one violet plane. On the Studio's overview pages a soft violet and lime glow lies behind frosted top panels in light; in dark the panels are solid with a lit top edge. The node views stop being a long column of text: each field is a quiet grey panel, the lists in them are white tiles, the personality levels are numerals. Titles may carry a quieter second part. Nothing a view or a tile shows is new content: every word, label, state and control is the one the view shows today.
- **Patterns: 6.** Stat tile, nested panel, row tile, emphasis card, inverse card, tinted backdrop (R3-A). Forms: 4 new components (`StatTile`, `Panel`, `RowList` with `Row`, `Backdrop`), 3 new Card variants (`emphasis`, `inverse`, and `panel`, the top panel the backdrop holds), one shared row recipe and one scoped fill rule.
- **Components that change: 9.** Card (the three variants), Table, EvidenceList, BlockLibrary (its block tiles), TaskBar, ShortcutSheet, PageHeader and SectionHeader (the two-tone title), TopNavigation (its ground on the backdrop); besides them, the control fills inside a sunken tile (one scoped rule that reaches Input, Textarea, Select, Combobox, InputGroup, PasswordInput, the secondary Button, Checkbox, Tag, Badge, Kbd, Progress's track and Skeleton's shapes, R3-B.7). The floating layers' options keep no tile at rest (`uil-row-1` exception).
- **Node views: 9.** The shared head of `foundation-view` and the eight views under it, plus `business-node-view` (R3-F). Three views gain the emphasis card (name, core idea, positioning); none gains an inverse card.
- **Round 2 follow-ups: 7 items**, each a row or a recorded decision (R3-G). **The sweep:** the eight principles against round 3's scope, with 4 findings that are fixed in this design (R3-H).
- **Values that change:** the panel share 0.64 to 0.60 (the white tile on the frosted panel needs its ladder step, R3-D.2); every other value is new (tile radius, current row, emphasis plane, panel tile, scoped fills). Numeral sizes stay 40 and 32 (D6, R3-C.2). Q10: labels of read values go to `text.secondary`, no third tone (R3-C.3).

Settled by the token design, and changed in place below: the emphasis plane is Studio-scoped, so inside a profile boundary it renders as the profile's `brand.signature` with `brand.ink` (tech notes section 46, ADR 0027), and three semantic names join the eight roles (section 46); five component tokens no recipe reads any more are removed, `table.header-bg` among them (section 48); the panel tile over the violet and lime stops reads 1.1982 and 1.0802 unrounded (section 55); the Table panel takes Table's `surface` prop (section 56.7); the board's page header keeps one tone in round 3 (section 65 point 20); and orivilo restates the light panel share at 1 with its own panel tile and fill, so a Card panel is opaque inside every profile boundary (section 47).

Added after the build (task `ORV-325-r3-design-gap`, designer, 2026-12-03, at bfcab67): R3-B.4a, how an action on the current row looks (with its row in R3-A.3's states table and its tokens in the ds-architect's list), and four pointer lines brought in line with the token design: the swatch edge has no pair (R3-G row G5 and the contrast lists), the panel share under orivilo, and the six catalog entry names.

Added after the build (task `ORV-325-r3-design-narrow`, designer, 2026-12-03, at 81be4d4): R3-F.3, the fields at 360. Below a 480 window the viewer fills the window, so the colour view's Panels give their lines 282 and their Alerts 204 at 360 and the three narrow plays' phrase floor holds; the `px-0!` on the two Collapsibles in Panels moves to the recipe, scoped to a Collapsible that is a Panel's child. The Panel, Alert, Row and grid do not change.

Added after the sign-off (task `ORV-325-r3-design-fix`, designer, 2026-12-04, at 6f0e585): R3-I, one builder row for each Important finding F1 to F5 of `ORV-325-r3-signoff`, with rendered proof. F1 to F3 restate what the design already said as a rule with its selector and value; F4 and F5 are design decisions (the personality tiles go one up below a 17 rem track and their labels lay out as two phrases; the viewer's region shows its focus on the viewer's own edge with the halo inside). R3-A.1, R3-F.1 and R3-F.2 are corrected where they prescribed the defect.

## Rows

<!-- prettier-ignore -->
| # | What is drawn | Token-level change | Measures | Proof |
| --- | --- | --- | --- | --- |
| R3-A | The six patterns, every state that applies, three sets, both modes, Thai and English, 360 | New: tile radius, current row ground and two inks, emphasis start and end and its ink, panel tile ground, scoped fill token; Card variants `panel`, `emphasis`, `inverse` | R3-A.1 to R3-A.6 | `P-*.png` |
| R3-B | Lists of records as row tiles: Table (header band goes, select-all box on the card), EvidenceList, BlockLibrary tiles, TaskBar, ShortcutSheet, Progress and Skeleton on tiles; floating options unchanged | `table.row-border` back to `{border.subtle}`; `table.header-bg` removed (tech notes section 48.3); row ground and rim per R3-A.3; the scoped fill rule | R3-B.9 | `T-*.png`, `L-*.png` |
| R3-C | Two-tone title on PageHeader and SectionHeader; numeral sizes; Q10 | No token for the two-tone (pattern); `type.numeral.*` unchanged; Q10 changes no token, the view's field label reads `text.secondary` | R3-C | `H-*.png`, `V-*-after.png` |
| R3-D | The Card top panel on the tinted backdrop on two real screens, TopNavigation's ground | `elevation.glass.panel-opacity` light 0.64 to 0.60; Professional and Friendly restate it light 1; TopNavigation reads the panel ground on the backdrop | R3-D.2 (rendered pixels) | `S-*.png`, `PX-panel-*.png` |
| R3-E | The emphasis rule, with the sample that breaks it | none | n/a | `P-*` section "ผิดกฎ" |
| R3-F | The nine node views recomposed | none beyond R3-A | per view, R3-F.2 | `V-*.png` |
| R3-G | The round 2 follow-ups (S1 to S4 of the sign-off, the swatches, the ShortcutSheet's rows, the nested rim) | new `swatch.edge` share (R3-G row G5, the swatch edge) | per row | `F-*.png` |
| R3-H | The sweep of round 3 against P1 to P8 | 4 fixes inside the rows above | R3-H | as listed |

## R3-A: the six patterns

Source: `uil-layer-1`, `uil-row-1`, `uil-emphasis-1`, `uil-numeral-1`, `uil-radius-1`, `uil-glass-1`, the owner's words O2 to O7 and the mock-ups he approved before round 1 (classes `new-l`, `new-d` of the analysis page: stat tiles, a nested panel with white tiles, row tiles with an ink current row, a violet emphasis card, a glass panel over a violet and lime ground; our own drawings, not the references). Principles only from the two references (`uil-copy-1`): tone steps in place of lines, a lit edge, numbers that lead, one strong plane per view, glass only on the top panel with solid tiles inside.

### R3-A.0 The ladder the patterns share, and the form of each

Every pattern takes its ground from where it sits, so no page picks a grey. The parent sets the ground of the tiles inside it (a local the builder names; here "the child ground"):

<!-- prettier-ignore -->
| Parent | Its own ground | The child ground (tiles, row tiles, stat tiles inside it) | Step, neutral light / dark |
| --- | --- | --- | --- |
| The page (`surface.canvas`) | canvas | `surface.card` | 1.100 / 1.086 |
| A Card, Dialog, Sheet, the Table frame | `surface.card` (`surface.raised` for overlays) | `surface.sunken` | 1.203 / 1.089 (1.173 on the dialog's raised ground) |
| A nested panel | `surface.sunken` | `surface.card` | 1.203 / 1.089 |
| A Card top panel on the backdrop | glass at the panel share in light, the card in dark | `surface.panel-tile` (new): white in light, `surface.sunken` in dark | 1.075 minimum over the three stops (R3-D.2) / 1.089 |

The ladder never goes deeper than page, top panel, nested panel, tile. A nested panel never holds a nested panel, and a Card top panel holds tiles and row tiles directly, never a nested panel: on the frosted panel over the violet stop the sunken grey measures 1.023 (under the floor), where a white tile measures 1.198.

<!-- prettier-ignore -->
| Pattern | Form | Why this is the smallest form |
| --- | --- | --- |
| Stat tile | New component `StatTile` (application tier) | Its anatomy carries a rule a play must hold (the numeral is the largest text, no heavier than its label, digits only, the missing value in words); a recipe alone would let each page rebuild the anatomy. A Card variant cannot do it: a card never sits inside a card, and stat tiles live inside cards and panels |
| Nested panel | New component `Panel` | It sets the child ground and the control fills of everything inside it; a page must not set a ground itself (rules file: pages use components and layout only) |
| Row tile | New components `RowList` and `Row`, over one recipe that Table, EvidenceList, TaskBar, ShortcutSheet and the shelf also read | The views and pages need a list of records they can compose; the existing list components keep their own markup and read the same recipe, so the tile is written once |
| Emphasis card | Card `variant="emphasis"` | It is a card on the page with one different ground; a variant adds no slot and no new layout |
| Inverse card | Card `variant="inverse"` | As the emphasis card |
| Tinted backdrop | New component `Backdrop` (application tier, Studio only), with Card `variant="panel"` for the top panels it holds | The backdrop is a page ground with two glows; a page cannot draw it (no raw values in pages), and the top panel is a card on a different ground, so a variant |

### R3-A.1 Stat tile

<!-- prettier-ignore -->
| Item | Detail |
| --- | --- |
| Untitled UI | Metrics, https://www.untitledui.com/react/components/metrics (read as its `.md` page, 2026-12-03): nine cards, `MetricsSimple`, `MetricsIcon01` to `04`, `MetricsChart01` to `04`; a change indicator with three types (`simple`, `trend`, `modern`) and a `trend` direction; an `icon` slot (featured icon); a small area chart with `chartData`; a dots actions menu (`actions={false}` on some); a `footer` slot drawn under a divider. States: none listed beyond the content. |
| shadcn/ui | No metric component; Card, https://ui.shadcn.com/docs/components/card (2026-12-03): `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardAction`, `CardContent`, `CardFooter`, `size="sm"`, a `--card-spacing` variable. A stat is composed from these by hand. |
| Ours | Card `Bento` story: three Cards on the page, each with `CardTitle` and `CardValue` (`type.numeral.md`), a foot line, a Badge on one. No tile, no missing or loading state. |
| Add | `StatTile`: `label` (ReactNode), `value` (string or number, or `null` for missing), `unit` (ReactNode, optional), `foot` (ReactNode, optional), `size` (`md` default, `lg`), `loading` with `loadingLabel`, `as` (`div` or `li`). Thai and English stories, Missing, Loading, Long label at 360, the Recipes and modes matrix. |
| Do not copy | The change indicator, trend arrows and the chart: no screen of round 3 holds a time series or a change from data, and a trend arrow without data is fake evidence (DESIGN.md §9 item 11). The featured icon slot: icons on every tile are the card-kit tell. The footer divider: a line (P1). The actions menu: no stat in our screens has its own actions. |

- **Anatomy.** Label at the top (`type.label.md` size, weight 400, `text.secondary`), then the value row pinned to the bottom of the tile (`margin-top: auto`): the numeral (`type.numeral.md`, 32 / 1, weight 400, `font.letter-spacing.tight` on its Latin digits only, tabular figures) with an optional unit after it (`type.body.md`, `text.secondary`, baseline aligned, it may wrap under the numeral), then an optional foot line (`type.body.sm`, `text.secondary`). Padding `space.inset.md` (16), gap `space.stack.sm` (8). The label wraps at its phrase boundaries: a label made of phrases (the personality legends, "จาก {low} ถึง {high}") is laid out as those phrases, each an inline block no wider than the line, and a grid of such tiles takes a track at least as wide as its longest phrase (R3-I.4); `overflow-wrap: anywhere` is the last resort for one run with no space that is wider than the tile (a long name), never the way a phrase label breaks (corrected after the sign-off, F4: "Thai breaks anywhere" split ขี้เล่น and เป็นกันเอง at 360); because the value row is pinned to the bottom, tiles in one row keep one height and their numerals share one line at every label line count (`P-*` stat card: a five-line Thai label beside one-line labels).
- **Variants and sizes.** `md` (32) everywhere a tile sits in a grid; `lg` (40) for one lead stat on a top panel. No other size: no round 3 screen needs one.
- **Rule for a row of tiles.** Either every tile of a row carries a foot line or none does; a foot under one numeral only lifts that numeral off its siblings' line (seen in the first render, `P-neutral-light-th-w1280.png`, the first tile).
- **States.** Rest. Loading: the value row holds a Skeleton block one numeral high (`role="status"` with `loadingLabel`); the Skeleton takes the tile's opposite step (R3-B.7), since `skeleton.bg` is `surface.sunken` and vanished on a sunken tile in the first render. Missing: `value={null}` shows `fixtures.missingLabel` "ไม่มีข้อมูล" / "No data" in `type.body.md`, `text.secondary`, in a box one numeral high, so the tile keeps its height. Hover, focus, selected, disabled, error: none, the tile is not interactive (a stat that opens something sits inside an interactive Card).
- **Tokens.** Ground: the child ground of its parent (R3-A.0). Radius: the tile level (`shape.tile.radius`, new: 12 neutral and orivilo, 6 Professional, 16 Friendly; order media ≥ tile ≥ check holds: 16 ≥ 12 ≥ 4, 8 ≥ 6 ≥ 4, 20 ≥ 16 ≥ 6). Rim: the `container` kind (a white top merging into a white tile in light, a faint shade low; a lit top in dark). Text: `text.primary` numeral, `text.secondary` label, unit and foot (pairs on the sunken tile 15.06 and 5.63 light, 13.55 and 6.47 dark; on the white tile 18.12 and 6.78; already floored pairs of the fill and card).
- **Content.** The numeral holds digits only (DESIGN.md §4) and comes from the story fixture, labelled as sample data; no badge, rating, trend or success word unless the fixture holds it.
- **Thai and English, 360.** `P-neutral-*-th-w1280`, `P-neutral-light-en-w1280`, `P-neutral-*-th-w360`: at 360 the grid goes two up (`minmax(min(100%, 9.5rem), 1fr)`), "1,043" fits a 120 px tile at 32 px, an odd tile stands alone at half width.

### R3-A.2 Nested panel

<!-- prettier-ignore -->
| Item | Detail |
| --- | --- |
| Untitled UI | No nested-panel component on its public index; read instead the metrics and tables pages above, whose cards hold sections separated by divider lines (`footer` under a divider, table header bars). |
| shadcn/ui | No nested panel; Card's `CardContent` (Card page above) and Item's `variant="muted"` (Item, https://ui.shadcn.com/docs/components/item, 2026-12-03) are the nearest: a muted ground for a block. |
| Ours | None. Today a block inside a card is a Tailwind `div` with `border border-border-subtle` (the colour view's checks frame) or nothing. |
| Add | `Panel`: `title` (ReactNode, optional), `meta` (ReactNode, optional, the quiet part of the head, e.g. a count), children, `as` (`div` or `section`, with `aria-labelledby` on its title when it is a section). |
| Do not copy | A divider between sections (P1). A muted look that is a tint of the brand (DESIGN.md §2, violet is never a wash). |

- **Anatomy.** Head (optional): `title` in `type.label.md` 500 `text.primary`, `meta` after it in 400 `text.secondary`, on one baseline, wrapping under each other at 360. Body: tiles, row tiles, controls or text, gap `space.stack.sm`. Padding `space.inset.md` (16). Radius the media level (16 neutral, 8 Professional, 20 Friendly), one level under its card (24), not 24 less the padding (`uil-radius-1`).
- **Ground and edge.** `surface.sunken`, one ladder step under its card (1.203 light, 1.089 dark, 1.196 and 1.651 Professional, 1.174 and 1.636 Friendly). No rim: a nested panel is a recess, and the `control` kind's inset shade on it read as a field (R2-C.4); its tone step is its edge.
- **What it sets inside.** The child ground `surface.card` for tiles and row tiles, and the scoped fill rule (R3-B.7): a control on it takes the card value as its fill, so a text field, a secondary button, a tag or a kbd keeps its step (white on the panel 1.203 in light, the card value 1.089 in dark). This lifts the placement rule of tech notes section 5 inside a `Panel` only.
- **States.** Rest. Empty: the body holds one line in `text.secondary` that says what to do (`P-*` "ยังไม่มีโหนดที่ตกลง เปิดกระดานเพื่อเริ่ม"); no illustration. The panel itself is never interactive, focused or selected; what is inside it has its own states.
- **Content, Thai and English, 360.** The long Thai name without spaces in a field inside the panel (`P-*`, the shop name field) holds one line and scrolls inside the field as any Input; at 360 the head wraps title over meta.

### R3-A.3 Row tile

<!-- prettier-ignore -->
| Item | Detail |
| --- | --- |
| Untitled UI | Tables, https://www.untitledui.com/react/components/tables (its `.md` page, 2026-12-03): sizes `sm` and `md`; eight example layouts in two looks, "Divider line" and "Alternating fills"; `selectionMode="multiple"` inserts a checkbox column with a select-all box in the header; sortable heads (`allowsSorting`), a head tooltip; `TableCard.Header` with title, description, badge and trailing content; empty and error examples; a row actions menu; horizontal scroll on narrow screens. |
| shadcn/ui | Item, https://ui.shadcn.com/docs/components/item (2026-12-03): `ItemGroup`, `Item` with `ItemHeader`, `ItemMedia` (`icon`, `avatar`, `image`), `ItemContent` with `ItemTitle` and `ItemDescription`, `ItemActions`, `ItemFooter`, `ItemSeparator`; variants `default`, `outline`, `muted`; sizes default, `sm`, `xs`; rendered as a link. Table, https://ui.shadcn.com/docs/components/table: plain rows with a border between them. |
| Ours | Table rows under a 1 px fill-tone line (exception 18), EvidenceList items with a quote line, TaskBar rows under `taskbar.divider`, ShortcutSheet rows under `dialog.border` (transparent since round 2: no edge at all), the shelf's block tiles. No list component for the views. |
| Add | `RowList` (`density` `comfortable` or `compact`, `as` `ul`, `ol` or `div`) and `Row` (`lead`, `title`, `meta`, `end` slots; `selected`, `current`, `disabled`; a `Row` with `href` is a link and with `onClick` a button). The row recipe (ground, radius, rim, states) is shared with the five list components of R3-B. |
| Do not copy | Divider lines and alternating fills (P1, P5: a tile is set off by its gap, not by a line or a stripe); the outline variant (a ring of even weight, the second outline the owner rejected, R2-A.1); `ItemSeparator`; horizontal scroll on narrow screens (our Table turns rows into blocks under 480, E2-7). |

- **Anatomy.** `lead` (a checkbox, an avatar, a mark, a swatch; optional), the main column (`title` in `text.primary`, `meta` under it in `text.secondary`, `type.body.sm` 14 / 1.7), `end` (a badge, a value, a kbd, an action; optional, never shrinks). Padding block `space.row-block.comfortable` (12), or `compact` (8); inline `space.inset.md` (16). Gap between tiles: 8 (`space.stack.sm`) in a list, 4 (`space.inline.sm`) in a Table, a compact list, the TaskBar and the ShortcutSheet. Radius: the tile level.
- **Ground.** The child ground of its parent (R3-A.0): sunken on a card or dialog, white on a nested panel, white on the page, the panel tile on a top panel.
- **Rim.** The `container` kind, on every row tile at rest (spec `uil-rim-1`, O4 "ทั้ง Card ทั้ง Row"). In light the white top merges with the white card above it and a faint shade sits low; in dark the top is lit. A state line replaces it, never sits beside it (R2-A.4).

States, drawn in `P-*` (the row tile card) and on Table (`T-*`):

<!-- prettier-ignore -->
| State | Ground | Edge | Ink | Notes |
| --- | --- | --- | --- | --- |
| Rest | child ground | rim | primary, secondary meta | |
| Hover (a row that can be acted on) | unchanged | the light hairline `border.control-hover` replaces the rim (`uil-edge-1` exception 9) | unchanged | An edge change, not a tint (DESIGN.md §7). Because the ground does not change, no text pair is added on a hover ground, and the warning word of tech notes 13.4 never sits on `surface.hover`; Professional and Friendly, whose light hover equals their fill, still show the hairline |
| Focus (a link or button row) | unchanged | the focus line in `focus.ring` with its 3 px halo, inside the list's clip | unchanged | Distinct from selected: a line and halo, never the lilac ground |
| Selected | `surface.selected` | the selection line `selection.fg`, 1 px all round, replaces the rim (exception 3) | primary | Table's 2 px start edge goes: inside a rounded tile it read as a stripe on one side; the tile's whole line is the selection edge, as Card selected |
| Current (the one row happening now) | `surface.row-current` (new) | none | `text.on-row-current`, meta in `text.on-row-current-secondary` | Light: ink #16151D with paper #F2F1EC and gray.400 #A9A7B3 (16.02, 7.65); dark: gray.600 #5B5A66 with paper and gray.200 #E3E2DC (5.99, 5.22). Professional light slate.900 / slate.100 / slate.400 (13.98, 6.73), dark slate.700 / slate.50 / slate.200 (7.58, 5.85); Friendly light cream.900 / cream.100 / cream.400 (14.19, 6.70), dark cream.700 / cream.50 / cream.200 (7.57, 5.85). Step on its neighbours: 15.06 light, 2.26 dark (neutral). The dark slate.600 and cream.600 first tried hold the primary but put the secondary at 3.94 and 3.97, so the dark step is .700 in those two sets |
| An action in a current row (a ghost Button in the `end` slot, the TaskBar's Go to node) | the current ground; the action's hover and press fills are `text.on-inverse` at 0.14 and 0.22 over it | the action's focus line and its 3 px halo in `text.on-row-current` | the action's word and icon in `text.on-row-current` | R3-B.4a: the row recipe's rule on both hosts' current state; lowest word on its hover fill 6.97, focus line on the ground 5.99; a secondary Button does not sit on a current row |
| Warns (a row whose record needs a look) | unchanged | rim | unchanged | The warning or danger word sits in a Badge of its feedback kind (its own fill), never as feedback ink on the tile; a TaskBar failed word in `feedback.danger.fg` on the sunken tile is 5.46 light, 6.44 dark, and no state moves it onto another ground |
| Disabled | unchanged | rim kept | `text.disabled` for title and meta | 3.09 on the sunken tile light, 4.12 dark; no hover, no pointer |
| Loading | n/a | n/a | n/a | The list shows Skeleton rows of the same tile shape (R3-B.6) |
| Empty | n/a | n/a | n/a | The list's empty line or EmptyState, never an empty tile |
| Error | n/a | n/a | n/a | The list's error state (Table's error row), never a red tile |

- **Content, Thai and English, 360.** The long Thai name without spaces wraps inside the main column (`overflow-wrap: anywhere`); the end slot stays on the first line's row (`P-*` selected row: three Thai lines, the badge centred). A missing value is "ไม่มีข้อมูล" in `text.tertiary`. At 360 the end slot keeps its place and the title wraps.

### R3-A.4 Emphasis card

<!-- prettier-ignore -->
| Item | Detail |
| --- | --- |
| Untitled UI | No emphasis or highlight card on its public index; its cards page (`/react/components/cards`) returned 404 on 2026-12-03. Read instead: the metrics page (cards with a featured icon and a chart, no coloured plane). |
| shadcn/ui | None; Card (page above) has no variant prop beyond `size`. |
| Ours | None. DESIGN.md §2 allows "one highlight plane" in `brand.signature`; no component draws it. |
| Add | Card `variant="emphasis"`: static (no `interactive`, no `selected`), children: a label, one value (a statement in `type.heading.md`, or a numeral in `type.numeral.lg`), at most one sentence. |
| Do not copy | A gradient for its own sake on several cards (the card-kit tell, DESIGN.md §9 item 3); a coloured border; a chart or icon on it. |

- **Made of.** A radial gradient from the top start (`120% 140% at 0% 0%`, geometry in the recipe) from `surface.emphasis-start` to `surface.emphasis-end` (new), with `text.on-emphasis` (new). The three are Studio-scoped (tech notes section 46, ADR 0027): inside a profile boundary the stops render as the profile's `brand.signature` and the ink as its `brand.ink`, so the gradient below is the Studio's (neutral) and every profile renders a flat plane in its signature. Values as designed: neutral and orivilo light violet.600 #7A22C7 to violet.800 #551A8A, dark violet.600 to violet.900 #3F1366, ink white (7.29 and 11.05 light, 7.29 and 14.03 dark); Professional navy.600 #4066B0 to navy.800 #19315E, dark to navy.900, white (5.61, 12.79, 16.02); Friendly coral.600 #C14530 to coral.800 #6C1F12, dark to coral.900, white (5.05, 11.40, 15.46). The lighter start was tried at violet.500 #9A63E0, the mock's highlight: white on it is 4.01, under the text floor, so the plane starts at the signature itself. As rendered through the remap (`brand.ink` on `brand.signature`): Professional navy.700 #254582 with white 9.32 light, navy.400 #7CA4EE with slate.900 6.69 dark; Friendly coral.400 #FC826B with cream.900 6.78 in both modes; orivilo violet.600 with white 7.29 light, violet.400 #B07FEE with gray.900 6.14 dark.
- **Radius, rim, padding.** Container radius, no rim (a plane has no lit edge; a white rim on violet drew a second line), padding `space.inset.lg` (24), no shadow.
- **What may be inside.** Text only: the label (`type.label.md`), the value, one sentence (`type.body.sm`), all in `text.on-emphasis`. No control, no badge, no link (the focus ring is the same violet and would vanish on it; Toast's way of taking the ground's ink is kept for the inverse card, where a control is allowed). Not interactive.
- **States.** Rest only. When the value is missing there is no emphasis card: the view shows its waiting line instead (no empty violet plane).
- **One per view.** `uil-emphasis-1`, R3-E.
- **Thai and English, 360.** A long Thai name without spaces in the sentence wraps inside the card (`P-*`); at 360 the statement in `type.heading.md` wraps to three or four lines and the card grows (`V-core-neutral-*-th-w360-after.png`).

### R3-A.5 Inverse card

<!-- prettier-ignore -->
| Item | Detail |
| --- | --- |
| Untitled UI | No inverse card on its public index (cards page 404, as above). |
| shadcn/ui | None. |
| Ours | `surface.inverse` exists for Tooltip and Toast; Toast's action on it is a soft pill of the toast's own ink (round 2, C7). |
| Add | Card `variant="inverse"`: static, children: a title (`type.body.md` 500, `text.on-inverse`), one or two sentences (`text.on-inverse-secondary`), at most one action, which takes the inverse fill of Toast (`opacity.inverse-fill` 0.14, hover 0.22) and the ground's ink for its focus line and halo. |
| Do not copy | A dark promo banner with a gradient or an image. |

- **Values.** `surface.inverse` with `text.on-inverse` and `text.on-inverse-secondary`, no new token: light ink #16151D with 16.02 and 7.65, dark paper #F4F4F0 with 16.43 and 6.15; the action's label on its fill 10.90 light, 12.32 dark. Container radius, no rim, padding 24.
- **States.** Rest; the action's hover (fill 0.22) and focus (a 1 px line and halo in `text.on-inverse`, `P-*` "โฟกัส").
- **Where it is used.** In the pattern's stories only, in round 3. In dark the inverse card is paper, the brightest plane on the screen (`P-neutral-dark-th-w1280.png`); beside an emphasis card it makes two loud planes, which `uil-emphasis-1` allows (one of each) and the calm look does not need. None of the nine views gains one; a later screen that has one message a person must not miss (not a state, which is an Alert) may take it.

### R3-A.6 Tinted backdrop and the Card top panel

<!-- prettier-ignore -->
| Item | Detail |
| --- | --- |
| Untitled UI | No backdrop or glass panel component on its public index. |
| shadcn/ui | None. |
| Ours | The tokens of round 2 (`backdrop.*`, `elevation.glass.panel-*`, the `panel` rim kind), read by no recipe. |
| Add | `Backdrop` (children: the page's top panels and TopNavigation; Studio only), Card `variant="panel"` (may be `interactive`, may be `selected`). |
| Do not copy | A photograph or busy picture under glass; small text on glass (the second reference puts text on solid tiles, `uil-glass-1`). |

- **Backdrop.** The ground and the two radial glows of R2-B.3 (`backdrop.ground`, `backdrop.glow-start` at its share at 8 % 0 %, `backdrop.glow-end` at 100 % 100 %, fade at 62 %), fixed to the viewport so a long page does not stretch the glows. Inside any profile boundary the three colours map to the canvas (tech notes section 27), so under Professional and Friendly the backdrop is flat (`S-*-professional-*`, `S-*-friendly-*`).
- **Card top panel.** Light: `surface.card` at the panel share over the backdrop, `backdrop-filter: blur(elevation.glass.panel-blur) saturate(elevation.glass.saturate)`, the `panel` rim on the border area (R2-A.2a), the container radius, no shadow. Dark: the panel share is 1, so the opaque card with the `panel` rim (whose dark stops are the `float` stops). Under reduced transparency, or without the backdrop filter or the border-area clip: the card ground, no blur, the rim kept. Inside: tiles and row tiles on `surface.panel-tile`, text on them; the panel's own text is its title and a description only.
- **States of the panel.** Rest; hover (interactive) the light hairline replaces the rim; focus the focus line and halo; selected `surface.selected` and the selection line (opaque in both modes: a selected glass panel would be a lilac wash).
- **The share.** 0.60, was 0.64 (R3-D.2).

## R3-B: lists of records as row tiles (spec row 23, `uil-row-1`)

One rule for every list of records: each record is a row tile of R3-A.3 (ground from its parent, tile radius, `container` rim, a gap and no divider), hover is the hairline, selected is the lilac tile with the selection line, the running row is the current row, a warning sits in a Badge. What each list does with it:

### R3-B.1 Table

- **Frame.** The card with its `container` rim stays (round 2), gains an inset of `space.inset.sm` (8) on its sides and bottom so the tiles sit inside the frame's 24 px corners (24 less 8 is 16; the tile's 12 sits inside it).
- **Header.** The fill band goes (`table.header-bg` removed, tech notes section 48.3): the column names sit on the card in `text.secondary` (`type.label.sm`), 8 px above the first tile, aligned to the cells' text edge. A header row stays a header (`uil-row-1` exception). The select-all box now sits on the white card, where its `check` rim reads 1.54 at the top (it read 1.28 on the band, R2-C.4 L2); its fill is the card value.
- **Body rows.** `border-collapse: separate` with `border-spacing: 0 4px` (a 4 px gap, `space.inline.sm`; compact keeps the same gap and its own row block, DESIGN.md §3.3 Density). Each row draws one tile across its cells: the ground `surface.sunken`, the end cells carry the tile radius on their outer corners and the side edges of the rim, every cell carries the rim's top and bottom stop as its own top and bottom border colour (one pixel holds one stop, so the middle cells need no gradient). Two seams the first render showed are closed in the design: a middle cell drawn with the two-layer rim showed a lighter 1 px column line at every column edge (the rim layer under its antialiased edge, 40 against 37 in dark, `T-*`, read by `px.html`), so the middle cells take solid stop colours; and two cells' antialiased edges let the card through, so every cell but the last carries its ground 1 px into the next (`box-shadow: 1px 0 0 <ground>`). After both, the read across the two column edges of row 4 in dark is 37,36,46 on every pixel (`measures-t3.json`).
- **`table.row-border`** reads `{border.subtle}` again (transparent): exception 18 of `uil-edge-1` ends.
- **States.** Hover on a selectable table: the hairline on the row's outer edge, no ground change (it was `table.row-hover`, a ground change only; `T-table-neutral-light-th-hover-after.png`). Selected: `surface.selected` with the selection line round the tile, the 2 px start edge goes. Loading, empty and error: the status row sits on the card with no line (`table.status` border top goes) and keeps its words and action.
- **Under 480 px.** Rows become blocks: each block is one tile (8 px apart) holding the label and value pairs; the selected block takes the selection line all round (`T-table360-*`). The long Thai name wraps in its value column; the missing owner reads "ไม่มีข้อมูล" in `text.tertiary`.
- **A control on a row tile** (the row's checkbox, a secondary button in a cell) takes the card value as its fill (R3-B.7): the unchecked box on the sunken tile was barely there in the first render.

### R3-B.2 EvidenceList

The items become row tiles 8 px apart, padding 12 by 16, the quote in `type.body.md` primary, its meta under it in `text.secondary`. The quote's start line (exception 17, `border.control-hover`) goes: inside a tile it is a second edge beside the tile's own; the tile is the quote's bounds. Exception 17 ends. `L-evid-*`. Collapsed and zero states unchanged.

### R3-B.3 BlockLibrary (the shelf's block tiles)

The tiles were already tiles: they take the tile radius (was the media radius, 16), and a tile not yet on the board (`data-state="absent"`) takes the `container` rim on its ground. A tile on the board keeps its AI-gradient ring (a state edge). Hover on an absent tile was a ground change only (`shelf.tile-bg-hover`), a tint, which DESIGN.md §7 rules out: it now also shows the hairline in place of the rim (`L-shelf-neutral-light-th-hover-after.png`). The dashed edge of an absent tile in the recipe (`border-style: dashed` on a transparent border) draws nothing and goes. Focus, disabled as today.

### R3-B.4 TaskBar

The rows become row tiles 4 px apart on the glass (solid tiles: the text on the task bar now sits on a solid ground, `uil-glass-1`), padding as today. The divider (`taskbar.divider`) goes. The running row is the current row: its ground and inks of R3-A.3, its mark, status word and progress value in the secondary current ink, its progress track a 0.24 share of the current ink and its fill the current ink (`L-task-*`). The task bar runs one task at a time in every fixture (the others are queued), so a list has one current row; if a later story runs two, each running row takes it. Failed rows keep the danger word in `feedback.danger.fg` on the sunken tile (5.46 light, 6.44 dark); the retry button is the secondary button on the card value. Under Professional and Friendly the same (`L-task-professional-*`, `L-task-friendly-*`). An action on the running row (Go to node) is R3-B.4a.

### R3-B.4a An action on the current row

**The gap.** The running row shows Go to node, a ghost Button (an icon and a word), whenever the job's node is on the board. The current row re-points only its progress tokens, so the ghost keeps `button.ghost.fg` (`text.primary`) and its hover and press fills (`surface.hover`, `surface.sunken`) on the current ground. As built, in light under all four sets the word and icon are ink on ink, 1.00, so the action is not there at rest; on hover a light grey pill flashes onto the ink plane (13.99 step); the focus line in `focus.ring` reads 2.49 on the ground under neutral and orivilo and 1.31 under Professional (navy on slate.900). In dark the word reads (5.99 lowest) but the focus line is 2.30 under neutral, and under Professional and Friendly the hover fill equals the ground (1.00), so hover shows nothing (`TB-running-action-before-{light,dark}.png`).

**The decision.** The current row treats an action as the inverse card treats its action (R3-A.5) and the toast its own (round 2, C7): the ground's own ink for the word, the line and the halo, and a fill that is a share of a tone over the plane. Only the tone differs: on the light current row (ink) the fill lightens with the paper ink, as the inverse card's does; on the dark current row (a mid grey, where the paper ink has 5.99 to spend) a lighter fill would take the word under 4.5 (0.14 of the paper ink: 4.37 under neutral), so the fill darkens instead. The one existing token that is paper in light and ink in dark is `text.on-inverse`; it is the tone.

<!-- prettier-ignore -->
| State | Fill | Word and icon | Edge | Measured, lowest over neutral, Professional, Friendly, orivilo (orivilo reads neutral's values) |
| --- | --- | --- | --- | --- |
| Rest | none (ghost) | `text.on-row-current` | none | Word on the ground 16.02 / 5.99 neutral, 13.98 / 7.58 Professional, 14.19 / 7.57 Friendly (light / dark); lowest 5.99 |
| Hover | `text.on-inverse` at `opacity.inverse-fill` (0.14) over the current ground | unchanged | none (`button.ghost.border-hover` re-pointed to transparent, so a set that restates `border.subtle` draws no line on the plane) | Fill on the ground 1.466 / 1.163, 1.479 / 1.116, 1.485 / 1.115; word on the fill 10.93 / 6.97, 9.45 / 8.46, 9.56 / 8.44; lowest word 6.97 (neutral dark) |
| Pressed | the same tone at `opacity.inverse-fill-hover` (0.22) | unchanged | none | Fill on the ground 1.919 / 1.269, 1.911 / 1.187, 1.922 / 1.186; word on the fill 8.35 / 7.61, 7.31 / 9.01, 7.38 / 8.98; lowest word 7.31 (Professional light) |
| Focus-visible | unchanged (none, or the hover fill under the pointer) | unchanged | The button's 1 px border in `text.on-row-current` with a 3 px halo of it at `focus.halo-opacity` (0.24), touching, no gap; a line and halo, never a fill, so it never reads as selection | Line on the ground: the word's ratios above, lowest 5.99 (was `focus.ring`, lowest 1.31); halo on the ground 2.06 / 1.69, 2.04 / 1.83, 2.05 / 1.83; line on its halo, lowest 3.54 (neutral dark) |
| Disabled | none | `text.on-row-current-secondary` | none | 7.65 / 5.22, 6.73 / 5.85, 6.70 / 5.85; lowest 5.22. Not reached by the TaskBar (Go to node is shown or absent, never disabled) |
| Loading | none | the spinner takes the word's ink (`currentColor`) | none | as rest |

The running row's own programmatic focus (`.ds-taskbar__row:focus-visible`, an inset line and halo after a focused button unmounts) lies on the current ground too, so it takes the same ink: the inset line in `text.on-row-current` and the inset halo of it at 0.24.

Read back from the rendered pixels of the proof (device scale 2, the hover and press pills sampled clear of the glyphs): hover step 1.470 light, 1.169 dark, word on it 10.90 and 7.00 (neutral); Professional dark 1.114 and 8.45, Friendly dark 1.119 and 8.47; pressed 1.909 and 1.266 (neutral), word 8.39 and 7.59. They agree with the token values to the second decimal.

**Whose rule.** The row recipe's, not the TaskBar's: the rule sits on the current state of both hosts, `.ds-row[data-current]` and `.ds-taskbar__row[data-state="running"]`, written once beside the rule that re-points the track, because the ground it answers to is the current row's and R3-A.3 allows an action in a Row's `end` slot. What it covers:

- **The ghost Button**: the only action form on a current row. Its five tokens are re-pointed inside the current row: `button.ghost.fg` to the current ink, `button.ghost.fg-disabled` to the secondary current ink, `button.ghost.bg-hover` and `button.ghost.bg-press` to the tone at the two shares, `button.ghost.border-hover` to transparent. No control gains a prop.
- **The focus line of any button in a current row** (border and halo in the current ink), and the TaskBar running row's own inset focus.
- **Not covered:** a secondary Button does not sit on a current row (the row-list and task-bar catalog entries say so). A filled control would put a second plane on the one plane that marks "now", and its rest fill at the inverse share is 1.115 on the dark ground under Friendly, too weak to hold its shape. The TaskBar's Retry is on failed rows only, so nothing moves. A Badge, Kbd or Tag in a current row's end slot keeps its own fill (R3-B.7) and its own ink on that fill; its text never sits on the current ground, so no new pair. A link or button Row (`href`, `onClick`) holds no control (R3-A.3), and its own focus line sits on its outer edge against the list's ground, as today.

**Tokens.** No new semantic name. Two new component tokens in the row group, by role (names are the ds-architect's): the current row's action tone, reading `{text.on-inverse}` (neutral and orivilo paper gray.100 #F2F1EC light, ink gray.900 #16151D dark; Professional #E8EBEF / #1B1E23; Friendly #F2ECE3 / #241D13), and its two shares, reading `{opacity.inverse-fill}` (0.14, hover) and `{opacity.inverse-fill-hover}` (0.22, pressed), as `card.inverse-fill-opacity` and `-hover` do. The ink, the secondary ink and the halo share are read through the existing `row.fg-current`, `row.meta-fg-current` and `focus.halo-opacity`.

**What the builder changes.**

1. `recipes.css`, beside `.ds-row[data-current]` and the running row: one block on both selectors that re-points the five ghost tokens (the hover and press fills as `color-mix(in srgb, <tone> calc(<share> * 100%), transparent)`, the form the inverse card uses) and names a local halo of the current ink at `focus.halo-opacity`; one rule `.ds-row[data-current] .ds-button:focus-visible, .ds-taskbar__row[data-state="running"] .ds-button:focus-visible` with the border in the current ink and that halo at 3 px; one rule on `.ds-taskbar__row[data-state="running"]:focus-visible` with the outline colour in the current ink and the inset halo of it. The CSS injected for the proof is `proposed.css` in the proof folder below.
2. Tokens: the three component tokens above, `pnpm --filter @orivilo/design-system tokens` twice.
3. Contrast: `RECIPE_PAIRS` lists plain pairs, so the word on the hover and press fills (a share over the current ground) is held by a unit test that computes each with `mixOver` and `exactRatio` under the four sets and both modes at 4.5, and fails a sample tone of `text.on-row-current` in dark (4.37 under neutral). The current ink on its ground is already listed (R3-A.3), which also covers the focus line.
4. Story and play: no story today shows a running job with a node on the board (Go to node shows only inside a `CanvasBoard`; Running and Mixed have no board). Add a running job with `nodeId: "logo"` to the On Board jobs, or a story "Running on board". Its play reads, on the running row's Go to node: `color` equals `--cmp-row-fg-current` at rest; after hover the `background-color` is the tone at the hover share (an alpha of 0.14); after keyboard focus the `border-top-color` equals `--cmp-row-fg-current`.
5. Catalog: `row-list.yaml` and `task-bar.yaml` gain one line each: "An action on a current row is a ghost Button; its word, line and halo take the current row's ink".

**Proof** (`TB-running-action-*`, from the static build at bfcab67; the real Go to node button read from On Board, placed in the Running story's first running row, Thai, neutral, then Professional and Friendly in both modes): `TB-running-action-before-light.png` (rest: no word; hover: the grey pill; focus: a faint violet ring round nothing), `TB-running-action-after-light.png` (the paper word at rest, a soft lighter pill on hover, a firmer one pressed, the paper line and halo on focus), `TB-running-action-before-dark.png`, `TB-running-action-after-dark.png` (a soft darker pill on hover, the paper line on focus), and the contact sheet `TB-running-action-contact.png` with all eight rows. The Thai word "ไปที่โหนด" keeps its marks whole in every state.

### R3-B.5 ShortcutSheet

The rows become compact row tiles 4 px apart (padding 4 by 12), on the dialog's raised ground: sunken tiles at 1.173. The heading of each section drops its `text-transform: uppercase` (a tracked caps eyebrow on Latin, DESIGN.md §9 item 4; Thai already ignored it). The Kbd chips take the card value (R3-B.7); on the sunken tile their own sunken fill had vanished in the first render (`L-sheet-*`). The row line of round 1, which ended with exception 19, is now replaced by the tile, as R2-D promised.

### R3-B.6 Progress and Skeleton

Neither is a list: they change only where they sit on a tile. Progress's track (`progress.track`, `surface.sunken`) on a sunken tile takes the card value (R3-B.7); on the current row it is the current ink at 0.24. Skeleton's shapes (`skeleton.bg`, `surface.sunken`) take the opposite step of their tile: the card value on a sunken tile, the sunken value on a white tile, so a loading row of tiles shows its bars. A loading list is a stack of Skeleton row tiles of the list's own density.

### R3-B.7 The scoped fill rule (a control on a sunken ground)

Inside a nested panel and inside a row tile whose ground is `surface.sunken`, every control whose rest fill is `surface.sunken` takes `surface.card` instead: the field of Input, Textarea, the Select trigger, Combobox, InputGroup and PasswordInput, the secondary Button, the Checkbox box, Tag, the neutral Badge, Kbd, the ToggleGroup track, Progress's track; and Skeleton's shapes take the opposite step. One recipe rule per container re-points the controls' fill token to a new component token (the "nested control fill", reading `{surface.card}`); no control gains a prop. Hover on those controls stays `surface.hover` (on white 1.29 light), disabled keeps the new rest fill (`uil-disabled-1`: a disabled control keeps its rest fill), focus and error unchanged. This lifts the placement rule of tech notes section 5 inside those containers only.

### R3-B.8 Floating layers' options (unchanged, recorded)

The options of DropdownMenu, ContextMenu, CanvasContextMenu, CommandMenu and the Select and Combobox listboxes keep no tile at rest and no divider (`uil-row-1` exception): a menu is read in a second, and a tile per option would make a stack of grey bars on the menu's raised ground. Their hover and active option keep `surface.hover` at the media radius. No change.

### R3-B.9 Measures, every set and mode

Ladder steps (exact): a row tile on a card 1.203 / 1.089 (neutral light / dark), 1.196 / 1.651 Professional, 1.174 / 1.636 Friendly; on the dialog's raised ground 1.173 light; on the page 1.094; a white tile on a nested panel the same pairs. Text on the sunken tile (neutral light / dark): primary 15.06 / 13.55, secondary 5.63 / 6.47, disabled 3.09 / 4.12, link 7.04 / 6.75, selection 7.04 / 5.19, danger 5.46 / 6.44, warning 4.51 / 7.23, success 5.20 / 7.54, info 6.01 / 7.06; Professional light primary 13.98, secondary 4.59, warning 4.54; Friendly light 14.19, 4.72, 4.62; Professional dark primary 16.84, secondary 11.19, warning 9.50; Friendly dark 17.00, 11.05, 9.41. Every text pair on a row tile holds its floor; the closest is warning on the neutral light tile at 4.502 exact, which is why a warning word sits in its Badge and never on the tile (no state moves it onto `surface.hover`, where it was 4.19, tech notes 13.4). The current row's pairs are in R3-A.3.

## R3-C: typography (spec rows 24 and 27, `uil-numeral-1`, D6, Q10)

### R3-C.1 The two-tone title

- **Rule.** A title may have two parts: the lead (what the page or block is: a name, a project, a thing) in `text.primary`, the rest (what part of it you are looking at: a qualifier, a count) in `text.secondary`, at one size and one weight, on one line where it fits, wrapping as one run of text. Thai and Latin on one line keep one size (DESIGN.md §4); no letter-spacing, no text-transform. A title with one part stays one tone. It is not "one accented word" (DESIGN.md §9 item 5): the second part is quieter, never a colour, and it is never a single word picked out of a sentence.
- **Where the split falls in Thai.** At a word boundary the content gives, never computed: the caller passes the two parts as two strings (two message keys), and the component joins them with one space. Thai has no spaces between words, so a split computed at a space would fall inside a phrase ("ทีมออกแบบ Brand Canvas" splits where the Latin starts, not where the meaning does); the message file decides. A Thai lead may be a long name with no spaces: it wraps with `overflow-wrap: anywhere` and the rest follows on the same run (`H-phlong-*`: five Thai lines then the rest; the tallest stack ฟี้ปั้ปิ๊ฟี้ is not clipped at 360).
- **Form.** PageHeader and SectionHeader each gain an optional `titleRest` (ReactNode): it renders inside the heading as a `span` after a space, in `text.secondary`, so the heading's accessible name stays one string. No token: the two inks exist. Spacing above the title as today (`header-type-1`).
- **Where it is used in round 3.** The stories give one (Default and Long title, Thai and English), and the screens where a title already has two parts: the workspace header (`H-*`, `S-work-*`). The board's page header (the project name, then the board) takes no two-tone title in round 3: the board's plays read its H1 as the project name alone and no shot shows the second part's copy, so a later card adds it with its message keys (tech notes section 65 point 20). New copy needs its message keys in Thai and English (rules file).
- **Contrast.** The rest in `text.secondary` on the page 6.16 light (on #F4F4F4), 7.65 dark; on the backdrop's violet stop 4.21, which is why a header on the backdrop sits on a top panel or keeps one tone (R3-D.3).

### R3-C.2 Numeral sizes (D6)

No change: `type.numeral.lg` 40 / 1 and `type.numeral.md` 32 / 1, weight 400, the tight spacing on Latin digits only. Rendered in the stat tile at 1280 and 360: 32 holds four digits and a separator ("1,043") in a two-up tile at 360 (a 120 px value box); 40 is kept for the one lead stat on a top panel. Larger values were not needed by any screen: a numeral is the largest text in its tile at 32 against a 14 px label (2.3 times), and the label is 400 like the numeral, so "no heavier than its label" holds. The stat play reads font size and weight of the numeral and the label and `letter-spacing` 0 on any Thai in the tile (spec row 27).

### R3-C.3 Q10: labels in `text.secondary`, and a third tone

- **Recommendation: labels of read values go to `text.secondary` at weight 400; form labels stay as they are.** In a view that shows decided values (a field label over its value: "กลุ่มสีประจำแบรนด์" over "เขียวมะนาว"), the label is the quiet part and the value leads (P7); in a form the label is the instruction a person reads before typing, and stays `text.primary` 500 (Field). Rendered on two real screens: the colour view and the brand personality view (`V-color-*-after.png`, `V-ident-*-after.png`), light and dark. Pairs: `text.secondary` on the field panel (sunken) 5.63 light, 6.47 dark; on the dialog's raised ground 6.60 light; Professional 4.59 and 11.19, Friendly 4.72 and 11.05 on their panels. No token changes: the view's label takes the existing ink.
- **Third tone: no.** A tone lighter than `text.secondary` for large headings sits under the text floor: gray.500 #85838F is 3.39 on the page (`H-ph-neutral-light-th-w1280-third.png`, the rest of the title in it), and the two-tone title already gives a heading its quieter half. Text values stay as `uil-numeral-1` set them (O12).

## R3-D: the top panel on the tinted backdrop, and TopNavigation

### R3-D.1 Where it is used

The tinted backdrop is the ground of the Studio's overview pages, where a person reads rather than operates (DESIGN.md §2, "airy bento"): the business list and the workspace page in round 3's stories (`S-list-*`, `S-work-*`). Working surfaces (the board, the inspector, a dialog, the node views in the viewer) keep the plain ground: their density and their own glass layers would fight a glow. Every card placed directly on the backdrop is the Card top panel; the Table frame on the backdrop is a top panel too (Table `surface="panel"`, tech notes section 56.7), its rows white tiles on the glass in light (`S-work-neutral-light-*`). Under Professional and Friendly the backdrop is flat and the panel opaque (their panel share is 1, R3-D.2), so they look as today with their own ladder (`S-*-professional-*`, `S-*-friendly-*`).

### R3-D.2 The panel share and the rendered pixels

At the panel share of round 2 (0.64) the white tile on the frosted panel over the base stop is 1.0672 exact (white on #F7F7F7.4), under the floor of `uil-layer-1`; over the lime stop 1.0718. At 0.60 the three steps are 1.0751, 1.1982 and 1.0802 (the violet and lime stops mixed unrounded, as the spec's W2 does; read with the stops rounded to hex first they were 1.1979, 1.0797 and, at 0.64, 1.0714; tech notes section 55.8), and every text pair still holds: so the panel share moves to 0.60 (primitive `opacity.glass-panel` 0.64 to 0.60). Professional and Friendly restate the light share at 1: their backdrop is the flat canvas, and a white panel at a share over it gave a white tile at about 1.02.

Measured in headed Google Chrome on `panel.html` (the panel alone, 160 by 120, on each flat stop, the build's CSS and the injected tokens, device scale 1), read at the middle of the padding box and on the top and bottom border rows (`measures-s.json`, keys `m-*`):

<!-- prettier-ignore -->
| Mode, share | Over the base stop: ground; rim top, bottom | Over the violet stop | Over the lime stop |
| --- | --- | --- | --- |
| Light 0.60 | 247,247,247; 253, 249 | 240,231,248; 253,252,253, 245,239,250 | 243,250,219; 253,253,251, 247,251,230 |
| Light 0.64 (round 2) | 247,247,247; 253, 250 | 242,234,249; 253,252,253, 246,240,251 | 244,250,223; 253,254,251, 247,252,233 |
| Dark 1 (opaque) | 30,29,38; 65,65,72, 39,38,47 | the same | the same |
| Professional light 1 | 255 (the card) | 255 | 255 |

The flat composite at 0.60 gives 246.6 over the base, so the rendered 247 is the share; over violet and lime the ground reads more saturated than the flat composite (240,231,248 against 238.6,232.2,244.2) because of `saturate(1.4)`, which is the intent. On the rendered pixels (neutral light, the worst of the three stops): primary 15.09, secondary 5.64, disabled 3.10, link 7.05, danger 5.48, warning 4.52, success 5.21, info 6.02, all on the violet stop; the white tile on the rendered panel 1.0713 (base), 1.2006 (violet), 1.0765 (lime). The rendered base reads 247 at both shares (8-bit rounding), so the move to 0.60 shows in the exact check the ladder test runs, not in that one pixel. Dark: the opaque card on the dark stops 1.218, 1.078, 1.091, as R2-B.3. Under reduced transparency the panel is the white card, the glows stay (`S-list-neutral-light-th-w1280-rt.png`, `P-neutral-light-th-w1280-rt.png`).

### R3-D.3 TopNavigation

TopNavigation has no ground today. On the backdrop it cannot stay bare: its items' `text.secondary` on the violet stop at the top start, exactly where it sits, measures 4.21. So on the backdrop it takes the Card top panel's ground and rim, inset `space.inset.sm` (8) from the page's edges, container radius, full width (`S-nav-*`); on the plain page it keeps no ground, as today. This puts TopNavigation, already a member of `uil-glass-1`'s list, back on the glass in light (off in round 2 "until round 3's screens"); its readers selector joins the glass reader test (`.ds-backdrop .ds-top-nav`, a spec change to the readers list of `uil-glass-1`, which the main session records). Its current item, hover and focus are as today, on the panel ground: the current item's ink on the panel over violet 7.05 (link), secondary 5.64.

## R3-E: the emphasis rule (spec row 26, `uil-emphasis-1`)

A view (one story render, one page of `apps/web`, one node view) holds at most one Card `variant="emphasis"` and at most one Card `variant="inverse"`. The backdrop's glow is not a plane. How a view keeps to it: the emphasis card holds the view's one decided statement, name or lead number, so there is only one candidate; a view that has none shows none. The test renders every example story and counts both variants; the sample that breaks it is the patterns page's last section ("ผิดกฎ: สองการ์ดเน้นในมุมมองเดียว", two emphasis cards inside one card, `P-*`): the test's fixture is that markup, two `[data-variant="emphasis"]` cards in one render, and the test must fail on it.

## R3-F: the nine node views (spec row 28)

### R3-F.1 How they are recomposed

The views are reading surfaces in the viewer dialog (a raised ground) or on the page in their own stories. One composition for all of them, from the patterns:

- **The head** (`foundation-view`: the state line with `role="status"`, the mark lines, the ask) stays as it is, on the dialog's ground, plain text. It is the shared part of all eight foundation views.
- **Each field** (`[data-field]`: its label, value, description, rule line and its own controls) becomes a nested panel (sunken, media radius, padding 16, no rim). Fields sit in a grid, two up where the view is wider than two 17 rem columns, one up at 360; a field that holds a list (the line-up, the faces, the checks, the personality scales, the positioning options) spans the row.
- **The label** of a read value is quiet (`text.secondary` 400, Q10), the value leads in `text.primary`.
- **Lists inside a field** become row tiles on the panel (white in light, the card value in dark): the colour view's checks and its competitor line-up (compact, name at the start and hex at the end), the typography view's faces, the positioning options.
- **Numbers** that the node holds become stat tiles: the personality scales of `identity-frame-view` ("ระดับ 4 จาก 5" becomes the numeral 4 with the sentence kept beside it, so no word is lost; the numeral is `aria-hidden`, the sentence is read).
- **The one decided statement or name** becomes the view's emphasis card, spanning the row: the working name (`name-view`), the core idea (`core-idea-view`), the positioning statement (`business-node-view`). A view whose value is missing shows no emphasis card (its waiting line stays).
- **The labels block** (`[data-labels]`, "คำนวณด้วยกฎที่กำหนดไว้ ไม่ได้ตัดสินโดย AI" and the like) and the decision foot stay plain text under the panels: they are the view's honesty lines, read after the values (AGENTS.md rule 4).
- **Controls** stay where they are in each field, on the card value of R3-B.7 (the colour view's "ระบุสีที่คุณเลือกเอง" and "แก้ไขสีของคู่แข่ง" lost their fill on the sunken panel in the first render, fixed by the rule).
- **The gate Alert** of the colour view stays (a state edge).
- **The viewer's focus.** The viewer moves focus to its scroll region on open, and the Panels and the emphasis card now sit flush on that region's edge, so the region cannot draw its own mark there (the `V-core-*` and `V-biz-*` proofs show the mark cut into pieces behind them and the state line on its corner; corrected after the sign-off, F5). The region's focus shows on the viewer's own edge instead, one line with its halo inside, 13 px clear of every Panel and line of text at every width (R3-I.5).

### R3-F.2 Per view: what moves and what stays

<!-- prettier-ignore -->
| View | Moves | Stays | Proof (before, after; light, dark; 1280, 360) |
| --- | --- | --- | --- |
| `foundation-view` (the head of every foundation view) | nothing | the state line, mark lines, ask, the dispatch to the eight views | in every `V-*` below |
| `color-view` | the checks frame (a Tailwind border box) to a nested panel with each check a row tile, the failing check keeps its danger Badge and its detail lines; the three decided fields (signature, neutral, canvas) to nested panels two up; the competitor line-up to compact row tiles; labels to `text.secondary` | the gate Alert, every check name and result, every value, rule line and button, the labels block | `V-color-neutral-{light,dark}-th-{w1280,w360}-{before,after}.png`, `V-color-neutral-light-en-w1280-after.png` |
| `identity-frame-view` | the two given fields to nested panels two up; the personality field to a panel holding five stat tiles (numeral and the full sentence), two up where a track is 17 rem or wider and one up below it, each axis label laid out as its two phrases (R3-I.4, after the sign-off's F4) | the hypothesis line, every axis label and level sentence | `V-ident-*`, `V-ident-{professional,friendly}-*`, `V-ident-neutral-light-en-w1280-after.png` |
| `architecture-view` | the two fields to nested panels two up | every value and its reason | `V-arch-*` |
| `name-view` | the working name to the emphasis card | the name, its description, the give and edit controls in their row | `V-name-*`, `V-name-{professional,friendly}-*` |
| `core-idea-view` | the core idea to the emphasis card spanning the row; "what to remember" to a nested panel | both texts, their source lines, the write and skip controls | `V-core-*` (in the viewer, opened from the board) |
| `logo-type-view` | the two fields to nested panels two up | every value, the name length line, the rule line, the labels block | `V-logo-*` |
| `typography-view` | the scripts field to a panel; each face field to a panel holding its faces as row tiles | every face name, its classification, licence and note, the decision foot and labels | `V-type-*` |
| `business-node-view` (Positioning) | the agreed statement to the emphasis card; the reading fields to nested panels | every reading, quote, option, its controls, the AI line | `V-biz-*` (in the viewer) |

**No content lost: how it was checked.** The recomposition was injected as CSS on the views' own elements and three DOM edits that add, never remove (a span round the numeral with the sentence kept, a marker attribute for the emphasis card, the two-tone span); no element was hidden, so every text node, label, state line and control of the before render is in the after render. Each before and after pair was opened side by side and read for the same words in the same order (the contact sheets `G-views.png`, `G-views2.png`, `G-heads.png`). The views' plays (which find controls by role and name) are unaffected: no role, name or order changes.

**Honest content.** Nothing new is claimed: the numerals are the levels the fixture holds, the emphasis card shows the statement the person wrote or the name they gave ("คุณเขียนเอง" stays under it), and the rule-based and sample labels stay visible.

**At the narrowest width.** The viewer at 360: one column, the emphasis card wraps the statement to four lines (`V-core-neutral-light-th-w360-after.png`), the personality tiles go one up, each axis label on one line or broken between its two phrases (R3-I.4, `SF-F4-personality-360-after-*.png`; the two-up tiles of `V-ident-neutral-dark-th-w360-after.png` split "พิเศษ / เฉพาะ" inside a word, and that proof is withdrawn), the line-up rows keep name and hex on one line (`V-color-neutral-light-th-w360-after.png`).

### R3-F.3 The fields at 360: below 480 the viewer fills the window

Task `ORV-325-r3-design-narrow`, designer, 2026-12-03, at 81be4d4. Source: the owner's Thai line rule (a line is broken by hand at phrase boundaries, a phrase part never wraps inside itself; A20 and B7 of ORV-314 and ORV-321, the play's floor `expectPhraseLines`, unchanged), and R3-A.0 and R3-A.2 (the ladder, the Panel's 16 px inset, the 12 px grid), which stay as they are.

**What broke.** At 360 the viewer gives the view a 282 px column: the window less the gutter (16), the panel's border (1) and padding (16) at the start, and the same plus the scroll room (12) at the end. Round 3 put each field in a Panel with 16 px of inset on each side, so a line in a Panel has 250 px, an Alert's text in a Panel 172 (250 less the Alert's border 2, padding 32, icon 32 and gap 12) and a check name in a row tile 216 (250 less the row's 34). Three plays fail the floor: the caution narrow, light and dark, and the both-crowded narrow.

**Decision.** Below a 480 px window the viewer fills the window: no gutter, no radius, no rim and no shadow, since the window's edge is now its edge. Its 1 px border stays, transparent, so the border form of focus keeps its place; its padding stays 16, its gap 8, the scroll room 12. The column at 360 becomes 314, so a Panel's line is 282 (the column the view had before round 3), an Alert's text in a Panel 204 (B7's narrowest text column) and a check name in a row 248. Nothing in the Panel, the Alert, the Row or the grid changes: the ladder, the media radius of the Panel, the tile radius and the 12 px grid read at 360 as at 1280. 480 is the width where the Dialog's footer already switches (`.ds-dialog__footer`), and the shadcn and Untitled UI pattern for a reading surface on a phone is a full sheet, not a card with 16 px of board showing round it. A media query, not a container query: the viewer is sized by the window.

Why not a smaller step inside the Panel (measured at 360, the line part needs 257.3 and the Alert part 181.9, and CI's Linux Chromium lays text about 5 percent wider than this Mac, so a part needs about 270.2 and 191.0 there):

<!-- prettier-ignore -->
| Option | Panel line | Alert text | Verdict |
| --- | --- | --- | --- |
| Today (Panel inset 16 in the 282 column) | 250 (minus 7.3) | 172 (minus 9.9) | fails on this Mac |
| Panel inset 12 below a container width | 258 (plus 0.7, 0.3 percent) | 180 (minus 1.9) | fails |
| Panel inset 8 | 266 (plus 8.7, 3.4 percent) | 188 (plus 6.1, 3.4 percent) | under the CI margin, and an 8 px inset under a 16 px corner reads cramped |
| The Alert's icon above its text below 16rem | 250 (unchanged) | 216 (plus 34.1) | fixes one case of two |
| The Panel's ground hanging into the viewer's padding | 282 | 204 | the Panel leaves the state line's edge, and its ground comes within 0 to 8 px of the viewer's border |
| Viewer gutter 8 and padding 12 | 274 (plus 16.7, 6.5 percent) | 196 (plus 14.1, 7.8 percent) | passes thinly, and keeps an 8 px sliver of board as noise |
| **The viewer fills the window below 480 (chosen)** | **282 (plus 24.7, 9.6 percent)** | **204 (plus 22.1, 12.1 percent)** | one rule, no part of the view changes |

**Measured before and after at 360** (the static build at 81be4d4, the proposed CSS injected; the probe takes every `Phrases` part, lays it with `white-space: nowrap`, and compares it with the content width of its block; "slack" is line less part):

<!-- prettier-ignore -->
| Case | Part (Thai) | Part width | Line before | Slack before | Line after | Slack after |
| --- | --- | --- | --- | --- | --- | --- |
| Caution, source line (`.ds-alert__description`) | ความมั่นใจ 0.7 มาจากสองแหล่ง | 181.9 | 172 | minus 9.9, wraps | 204 | 22.1 (12.1 percent) |
| Caution, political title | เป็นสัญลักษณ์ของกลุ่มการเมือง | 178.6 | 172 | minus 6.6, wraps | 204 | 25.4 (14.2 percent) |
| Caution, title | บางคนอาจมองแบรนด์ของคุณ | 171.7 | 172 | 0.3 (0.2 percent) | 204 | 32.3 (18.8 percent) |
| Both crowded, `[data-both-crowded-next]` | และแสดงให้เห็นว่ากลุ่มสีนั้นซ้ำกับคู่แข่งหรือไม่ | 257.3 | 250 | minus 7.3, wraps | 282 | 24.7 (9.6 percent), the tightest part the floor reads |
| E8 check name (the part `px-0!` was added for) | ขอบและรูปทรงต่างจากพื้นตั้งแต่ | 182.3 | 216 (182 without `px-0!`) | 33.7 (minus 0.3 without) | 248 (214 without) | 65.7 (31.7 without) |
| E3 check name | ทุกการตัดสินและทุกสีระบุกฎและเหตุผล | 224.0 | 216 | minus 8.0, wraps | 248 | 24.0 (10.7 percent) |
| E5 check name | สีประจำแบรนด์ไม่อยู่ในกลุ่มสีแจ้งเตือน | 216.9 | 216 | minus 0.9, wraps | 248 | 31.1 (14.4 percent) |
| E1 check name | กลุ่มของสีประจำแบรนด์ไม่ซ้ำกับคู่แข่งที่คุณระบุ | 265.3 | 216 | minus 49.3, wraps | 248 | minus 17.3, wraps |

All 23 narrow stories of the colour view (Thai and English, 360, 390 and 414) were probed: after the rule every part fits its line with at least 9.6 percent to spare except E1. English parts keep at least 50.3 percent ("confidence 0.7, from", 135.7 in 204). E1 is a run of 47 Thai characters with no space, wider than a row's line at any width under about 520; it is outside the floor's list (A20 point 4: E1 to E5 keep their parts; the plays read E7 and E8 only), it wrapped before round 3 too (A10's checks frame gave 246), and after the rule the browser breaks it at "คู่แข่งที่ / คุณระบุ" where it broke at "คู่แข่ง / ที่คุณระบุ". Its fix is a hand break in the catalog, which this task does not make (the words stay); it is listed for the owner. Above the floor's list, the E3 and E5 names stop wrapping inside a part.

**The other eight views at 360**, the same probe (none of them renders `Phrases`, so it reads every space-separated run of their catalog text against its block): identity frame, architecture and name, core idea, positioning (the last four in the real viewer at a 360 by 1200 window) have no run within 5 percent of its line before or after. Logo type and typography hold Thai runs longer than any phone line, broken by the browser at word boundaries and outside the floor (A20's S3 follow-up): before, `ชื่อที่ยาวเป็นเหตุผลให้มีสัญลักษณ์ไว้ใช้แทนชื่อ` 258 in a 250 Panel line (the colour case's twin), after 282 (24.0, 9.3 percent); still longer than their line after the rule: the typography labels `เวอร์ชันนี้มีชุดตัวอักษรเพียงชุดเดียวต่อบทบาทและอักษร` 316 in 314, its decision foot 309.3 in 314 (1.5 percent) and `ชุดตัวอักษรเหล่านี้ไม่ได้เลือกตามบุคลิกของแบรนด์คุณ` 300.2 in 314 (4.6 percent), two face notes of 362.9 and 397.4 in a 248 row, and the logo type ask of 409.5 in 282. No run gets less room than before anywhere.

**At 361 to 479 and on desktop.** From 361 to 479 the viewer fills the window too; its column is the window less 46 (344 at 390, 368 at 414, 433 at 479), so B7's caution at 390 and 414 gets 234 and 258 of Alert text (was 202 and 226) and its lines move up a line or two; the field grid stays one column (two up needs 556). From 480 up nothing moves: the gutter, the 24 radius, the rim and the shadow are today's.

**The Collapsible inside a Panel (`px-0!` in the view).** The look is right: with no inline padding of its own, the content's row tiles sit on the trigger's box edge and their text on the trigger's label edge (16 plus 1 on both), the way every other line of a Panel sits on the Panel's content edge (`CV-narrow-checks-*`); with the recipe's 17 px the tiles would sit inside the trigger's box and their text 34 px in. It is not a per-view fact, so it moves to the recipe, scoped to a Collapsible that is a Panel's child: inside a Panel the Panel already insets the content. Not to every Collapsible holding tiles: EvidenceList's tiles would then move at every width, which this round does not design. After the viewer rule the override is no longer needed to fit (E8's part keeps 31.7 without it), so the rule is kept for the look alone.

**What the builder changes** (one task; the three failing plays then pass with their floor unchanged):

<!-- prettier-ignore -->
| # | File | Change |
| --- | --- | --- |
| N1 | `src/recipes/recipes.css`, after the `.ds-dialog[data-size="viewer"]` rules | `@media (max-width: 479.98px) { .ds-dialog[data-size="viewer"] { inline-size: 100%; block-size: 100%; border-radius: 0; border-color: transparent; --_rim-start-opacity: 0; --_rim-end-opacity: 0; } .ds-dialog[data-size="viewer"]:not(:focus-visible) { box-shadow: none; } }`. The border width, padding, gap, the `[data-stage]` radius (it reads `--cmp-dialog-radius`, so it stays 8) and the board's `pe-3` scroll room do not change. On focus the panel keeps `--_focus-shadow-border` and its ring-coloured border, now on the window's edge |
| N2 | `src/recipes/recipes.css`, after `.ds-collapsible__content` | `.ds-panel > .ds-collapsible > .ds-collapsible__content { padding-inline: 0; }` with a comment naming R3-F.3 |
| N3 | `src/examples/color-view.tsx` lines 886 and 984 | drop `px-0!` from the two `CollapsibleContent` class lists (keep `pb-2`, `@container pb-3`) |
| N4 | `expression.stories.tsx` line 217, `foundation.stories.tsx` lines 146 and 1789 | the story hosts draw the new viewer column: `ps-[33px] pe-[45px]` becomes `ps-[17px] pe-[29px]` at every phone frame; the comments that say 282 px and 33 px (expression lines 133, 2129, 2468, 2746 with B7's widths 204, 234, 258 of Alert text, 3566; foundation 69 and 1050; core-idea 723) say 314 and 17 |
| N5 | `src/components/dialog/Dialog.stories.tsx`, `checkViewer` | under a 480 window the panel is at 0, 0 with the window's width and height and `border-top-left-radius` `0px`; at 480 and up the 16 px gutter and the radius as today (one play at a 480 window proves the edge) |
| N6 | `catalog/application/dialog.yaml` and DESIGN.md change log (v1.80's round) | the viewer rule's "(328 wide at 360)" becomes "the window less space.gutter on each side from 480; below 480 it fills the window with no radius, rim or shadow, its 1 px border transparent for the border form of focus (360 wide at 360)" |

Plays that prove it: "Colour with a Thai culture caution, narrow" and its dark, and "Colour when both candidates are crowded, narrow" pass `expectPhraseLines` unchanged; `expectOneStartEdge` holds (every edge moves by the same 16); the board's "Viewer at 360" reads the dialog box 0, 0, 360 by 760 (measured: before 16, 16, 328 by 728, radius 24px; after 0, 0, 360 by 760, radius 0px; the colour view's `[data-fields]` 282 before and 314 after); a computed-style read on `.ds-panel[data-checks] .ds-collapsible__content` gives `padding-inline-start` `0px` with no `px-0!` in the class list.

Proof (opened and read, each the name it says): `CV-narrow-{caution,crowded,checks}-{before,after}-{light,dark}.png`, `CV-narrow-viewer-{color,name}-{before,after}-light.png` and the contact sheet `CV-narrow-contact.png`, listed under Proof files. In them: the caution's source line goes from eight lines with "ORIVILO" and "(K-0040)" alone and "มาจาก / สองแหล่ง" split to B7's five lines, and "เป็นสัญลักษณ์ของกลุ่มการเมือง" is whole; the crowded line ends "...ซ้ำกับคู่แข่งหรือไม่" on one line where it ended "คู่แข่ง / หรือไม่"; the checks' E3, E5, E7 and E8 names lose a line each; the real viewer fills the window, and the board no longer shows round it.

## R3-G: the round 2 follow-ups

<!-- prettier-ignore -->
| # | Item (source) | Decision | Proof |
| --- | --- | --- | --- |
| G1 | S1: the Disabled stories of Textarea, Select, Combobox and PasswordInput keep an ink label beside a quiet field | Story change: each Disabled story passes `disabled` to its Field, as C16 did for Input; the label then reads `text.disabled` like the field | the sign-off's shot, `.orivilo/runs/ORV-324/ORV-324-r2-signoff/screenshots/` |
| G2 | S2: the stories named Open of DropdownMenu, ContextMenu, Select, Combobox and ShortcutSheet end closed after their plays | Story change: each Open story's play ends with the layer open; the close by Escape moves to its own story ("Closes on Escape") so the check is kept. Seen again here: `base-select--open` and `application-shortcut-sheet--open` rendered closed (the Select listbox shot timed out on a closed list; the sheet had to be opened by the shot's own keys) | `L-sheet-*` (opened by the shot), `f.log` |
| G3 | S3: NodeToolbar Visible at 360 cuts its first button | The toolbar keeps 8 px inside the board's start and end edges: its x is clamped to the board box (behaviour of the toolbar's placement, not a token). At 360 the whole toolbar (duplicate, lock, collapse, open, delete) shows | `F-toolbar-neutral-{light,dark}-th-w360-{before,after}.png` |
| G4 | S4: with the shelf open, the mini map opens under the shelf | The mini map sits 8 px above the shelf's top edge when the shelf is open, as it sits above the task bar; at 360 it then covers part of the board, which a person dismisses with Shift+M as today | `F-minimap-neutral-{light,dark}-th-{w1280,w360}-{before,after}.png` |
| G5 | The ink swatch on dark nodes, and palette swatches close to the page colour | Every data swatch (`.ds-node__swatch`, the shelf's swatches, the colour view's `Swatch`) draws its own edge: a 1 px inset of the ground's `text.primary` at 0.16 over the swatch colour (new component share `node.swatch-edge-opacity`, reading `opacity.swatch-edge` 0.16; no contrast pair, since its ground is the user's colour, data; it is named in the header of `pairs.ts`). Today the colour view's swatch edge reads `border.control`, transparent since round 1, and the node swatch's reads `surface.sunken`, which an ink swatch on the dark card hides. The white swatch on white and the ink swatch on the dark card now keep their shape; exception 13 (`node.swatch-border`) ends, the inset is not a line round a container | `F-swatch-palette-*`, `F-swatch-shelf-*` |
| G6 | The ShortcutSheet's rows have no line until row tiles | Answered by R3-B.5 | `L-sheet-*` |
| G7 | Nested panels and tiles take no rim until their round 3 patterns (R2-C.4) | Nested panels take none (a recess, R3-A.2); stat tiles and row tiles take the `container` rim; the Card top panel the `panel` rim | `P-*` |

Also answered from R2-C.4: Table rows as tiles and the select-all box (R3-B.1), TopNavigation's ground (R3-D.3), the Card top panel and the backdrop entry (R3-A.6).

## R3-H: the sweep of round 3 against the eight principles (spec row 29)

<!-- prettier-ignore -->
| Principle | What round 3 does | Holds? Finding and where it is fixed |
| --- | --- | --- |
| P1 No solid strokes | Exceptions 17 (the quote line) and 18 (the table row line) end; 13 (the node swatch line) ends for the inset of G5; the table header band and the checks frame's border go | Holds. Finding H1: the ShortcutSheet section heading carried `text-transform: uppercase`, a template tell, fixed in R3-B.5 |
| P2 Tonal layers | One ladder for every pattern (R3-A.0), never deeper than four levels | Holds after two findings fixed in the design: H2, controls, Kbd, Progress tracks and Skeleton shapes on a sunken tile lost their step (R3-B.7); H3, the white tile on the frosted panel over the base stop was 1.0672 at the round 2 share (R3-D.2) |
| P3 Gradient rims | Row tiles, stat tiles and the shelf's absent tiles take the `container` rim; the top panel the `panel` rim on the border area; Table rows draw the rim's stops as border colours | Holds; the seams of the first Table render are fixed (R3-B.1) |
| P4 Concentric radii | The tile level 12 / 6 / 16 under media 16 / 8 / 20; the Table frame's 8 px inset; the nested panel one level under its card | Holds |
| P5 Row tiles | Table, EvidenceList, TaskBar, ShortcutSheet, the shelf, every list in the views | Holds. Finding H4: the shelf tile's hover was a tint only (DESIGN.md §7), fixed in R3-B.3 |
| P6 A calm action, one emphasis card | One emphasis card in three views, none elsewhere, no inverse card in the views; the primary action stays ink | Holds; R3-E holds the count |
| P7 Numerals that lead | Stat tiles (40 / 32 at 400), the personality levels as numerals, the two-tone title, labels of read values in `text.secondary` | Holds |
| P8 Glass on top panels and floating layers | The Card top panel and TopNavigation on the backdrop, glass in light, opaque in dark; text on solid tiles | Holds; TopNavigation needed its ground (R3-D.3) |

Judged against DESIGN.md §9 as a whole: the views stop being one column of same-weight text, but they do not turn into a card kit, since the levels differ in tone and radius (24 card, 16 panel, 12 tile) and only one plane per view is coloured; no eyebrow in tracked caps, no numbered markers, no gradient but the one emphasis plane and the one backdrop glow; the first render's stat tile with a foot under one numeral only (siblings out of line) is ruled out in R3-A.1.

## R3-I: fixes after the sign-off (spec row 29, `ORV-325-r3-signoff` F1 to F5)

Task `ORV-325-r3-design-fix`, designer, 2026-12-04, at 6f0e585. Source: the five Important findings of the sign-off `ORV-325-r3-signoff` (`.orivilo/runs/ORV-325/ORV-325-r3-signoff/result.json`), R3-A.1, R3-A.2, R3-A.3, R3-A.6, R3-F.1, R3-F.3, the owner's Thai line rule (a line breaks by hand at phrase boundaries, a phrase part never wraps inside itself, the words do not change) and DESIGN.md §7 (focus keeps its own shape, a line with a halo, and never reads as selection).

Evidence: the static Storybook the sign-off built at 6f0e585, served from a scratch folder on port 6587, shot in headed Google Chrome (channel chrome, `--window-position=2000,100`, a temporary profile, device scale 2). Each rule below was injected as a style tag (`page.addStyleTag`); F4 also took a DOM edit that wraps the two phrases of each personality label in spans and checks that the label's text is the same string after it, and F3 set the `data-page` attribute on the page shell. No source file was edited. Ratios are read from the rendered pixels of the PNGs.

What does not move: the desktop layouts of the nine views (the identity view at 1280 keeps its tiles at x 32 and 358, y 385, 497.9 and 610.9 before and after), the 12 px grid, the ladder of R3-A.0, the Panel's 16 px inset and media radius, the tile radius, the viewer's padding and scroll room of R3-F.3, and every word of every view.

<!-- prettier-ignore -->
| # | Finding | What a person sees today | Decision | Measure after | Proof |
| --- | --- | --- | --- | --- | --- |
| R3-I.1 | F1 | In one list, the rows that open something are set larger (16 on 27.2, 80.4 high) than their static siblings (14 on 23.8, 73.6 high) | The row type holds for every row: delete `font: inherit` from the interactive row | every row 14 on 23.8 and 73.6 high, light and dark | `SF-F1-rows-*` |
| R3-I.2 | F2 | In a row of two Panels, the shorter one spreads its lines down: its value floats into the middle, 75.6 from its top against its sibling's 47.8 (logo type 131.2 against 47.8) | The Panel packs its lines at its head; a stretched Panel's extra height stays empty at its foot | both values at 47.8 from their Panel's top | `SF-F2-panels-*` |
| R3-I.3 | F3 | On the business list and the workspace the tinted ground stops under the content and the plain canvas fills the rest of the window, a hard edge across the page (step 1.09 light, 1.12 dark) | A page shell that holds a Backdrop lays out as a column and the Backdrop takes the rest of its height | the backdrop reaches the window's foot (900 of 900), no step across the old edge (1.00), no extra scroll | `SF-F3-backdrop-*` |
| R3-I.4 | F4 | At 360 the personality tiles go two up, 101 px of line, and their Thai labels break inside words ("ขี้ / เล่น", "เป็น / กันเอง", "พิเศษ / เฉพาะ") | One tile per row below a 17 rem track, and each label laid out as its two phrases | at 360, 390 and 414 every phrase part whole, the tightest English part 12.2 percent of slack, the tightest Thai part 69.3 percent | `SF-F4-personality-360-*` |
| R3-I.5 | F5 | On opening a node, the focus mark of the viewer's scroll region is cut into pieces by the Panels and the emphasis card that sit on its edge, and the state line sits on its corner | The region's focus shows on the viewer's own edge: the 1 px border in `focus.ring` with its 3 px halo inside, at every width | one line with a halo along all four edges, 13 px clear of every Panel and line of text, at 1280 and 360, light and dark | `SF-F5-viewer-focus-*` |

### R3-I.1 A Row that is a link or a button keeps the row type (F1)

- **Today.** Row list "States": the two button rows "แนวคิดหลัก" and "กลุ่มสีประจำแบรนด์" compute 16px on 27.2px and stand 80.4 high; the five static rows compute 14px on 23.8px and stand 73.6 high. The same in dark and in English. The cause is `.ds-row[data-interactive] { font: inherit; }`, which outweighs the `.ds-row` type tokens and resets the size to the page's 16.
- **Rule.** `src/recipes/recipes.css`, `.ds-row[data-interactive]` (after `.ds-row`): delete the declaration `font: inherit;`. Keep `inline-size`, `appearance`, `cursor` and `text-decoration`. The `.ds-row` rule's five longhands (`--cmp-row-type-font-family`, `-font-size`, `-line-height`, `-font-weight`, `-letter-spacing`, that is `type.body.sm`, 14 / 1.7) then set a link or button row as they set a static one, and they replace the browser's button font by weight. No token, no other recipe changes.
- **Measure after** (the five longhands injected, which is what the deletion leaves in force): all seven rows 14px on 23.8px, every row 73.6 high, light and dark.
- **Play.** Row list "States", "Links" and "Buttons": every `.ds-row` computes the same `font-size` (14px) and `line-height` (23.8px); rows with one title line and one meta line share one height (within 0.5).
- **Proof.** `SF-F1-rows-{before,after}-{light,dark}.png` (the list cropped, Thai, 1280): before, the second and third tiles read larger and taller; after, the seven tiles share one type and one height.

### R3-I.2 A stretched Panel keeps its value under its label (F2)

- **Today.** Architecture "derived": two Panels in one grid row, both 146.6 high (the grid stretches the shorter to its sibling). The first Panel's value "ไม่ใช่ แบรนด์นี้อยู่เดี่ยว ๆ" starts 75.6 below its Panel's top, its sibling's value "แบรนด์เดียว หน่วยเดียว" 47.8. Logo type "wordmark": 131.2 against 47.8 (both Panels 257.8). The cause is `.ds-panel` being a wrapping flex box with `align-content: normal`, which shares the extra height out between its lines.
- **Rule.** `src/recipes/recipes.css`, `.ds-panel` (the rule with `display: flex; flex-wrap: wrap`): add `align-content: flex-start;`. The Panel's lines pack at its head; the extra height of a stretched Panel stays empty at its foot. One rule for every Panel; no view changes.
- **Measure after.** Architecture: the first Panel's children at 16 and 47.8 from its top (were 16 and 75.6), the sibling's at 16, 47.8 and 83 (unchanged); logo type: 16 and 47.8 (were 16 and 131.2). Panel heights unchanged (146.6, 257.8), so the row keeps its one height. Light and dark the same.
- **Play.** Architecture "derived" and Logo type "wordmark": for the Panels of one grid row, the top offset of each Panel's second child from its Panel's top is the same (within 0.5).
- **Proof.** `SF-F2-panels-{before,after}-{light,dark}.png` (the architecture view, Thai, 1280): before, the dark value sits low in the left Panel; after, both values sit on one line under their labels and the left Panel's foot is empty.

### R3-I.3 The backdrop reaches the window's foot (F3)

- **Today.** Business list, a 1280 by 900 window: the backdrop box runs from 55.8 to 597.8; below it the canvas, 244 under 234 in light (a step of 1.09) and 22,21,29 under 6,5,9 in dark (1.12), a hard edge across the page. Workspace: the backdrop ends at 721.3. Backdrop "Default": at 550. The cause is `min-block-size: 100%` against a shell whose height is only a minimum (`min-h-dvh`), so the percentage resolves to nothing.
- **Decision.** The page shell lays out as a column when a Backdrop is its direct child, and the Backdrop grows to the rest of the shell's height. Content the shell holds above the Backdrop (the story's sample-data line) stays on the canvas as it does today. Considered and rejected: `min-block-size: 100dvh` on the Backdrop (with the 56 px sample line above it the page scrolls 56 px, and every Backdrop in a Recipes and modes cell or a component demo would be a window tall); the shell painting the backdrop image itself (no edge anywhere, but the sample line, and in the app the layout's header, then sit on the glow, where `text.secondary` measured 4.31 against the violet stop in light, and R3-A.6 keeps text off the backdrop).
- **Rule.** `src/recipes/recipes.css`, the `.ds-backdrop` rule: replace `min-block-size: 100%;` with `flex: 1 0 auto;` (it grows in a column shell, keeps its content height on a long page, and is inert in any other parent). Add after it: `[data-page]:has(> .ds-backdrop) { display: flex; flex-direction: column; }`. Markup: the attribute `data-page` on the three page shells, the `min-h-dvh` div of `.storybook/preview.tsx` (the decorator, line 56), of `Under` in `src/components/matrix.tsx` (line 86) and of `apps/web/app/layout.tsx` (line 29). `background-attachment: fixed` and the gradient do not change, so the glows stay at 8 % 0 % and 100 % 100 % of the viewport. No token. A matrix cell is not a page shell, so its Backdrop keeps its content height.
- **Measure after.** Business list: the backdrop runs 55.8 to 900, the document is 900 high (no extra scroll); across the old edge (y 595 and 600) the pixels read 234 and 234 in light, 6,5,9 and 6,5,9 in dark (1.00); the lime glow now shows in the window's lower end corner (232,235,224 at y 880). Workspace: 0 to 900, light 233,234,228 on both sides of the old edge, dark 7,6,9 and 7,7,9. Backdrop "Default": 0 to 900. The sample line keeps its canvas ground (244 light, 22,21,29 dark).
- **Left as it is.** The edge under the story's sample line at the top of the business list story; it is a line of the story frame above the page. In the app the layout's header sits above any page today; the Studio overview page that first renders a Backdrop decides that header (R3-A.6 puts TopNavigation inside the Backdrop).
- **Play.** Backdrop "Default", Business list "List" and Workspace "Default" at a 1280 by 900 window: the `.ds-backdrop` box's bottom equals `window.innerHeight` (within 0.5) and `document.documentElement.scrollHeight` equals `window.innerHeight`; Backdrop "Scrolled 360" keeps a backdrop taller than the window; Backdrop "Recipes and modes" cells keep their content height.
- **Proof.** `SF-F3-backdrop-{before,after}-{light,dark}.png` (Business list "List", Thai, the 1280 by 900 window): before, the violet and lime ground stops under the cards with flat grey below; after, it fills the window and the lime glow shows in the lower end corner.

### R3-I.4 The personality tiles at 360: one up, each label in its two phrases (F4)

- **Today.** At 360 the viewer gives the personality Panel 282 of content, so the grid's two tracks are 135 wide and a label has 101 of line. Thai labels break inside words: "จาก จริงจัง ถึง ขี้ / เล่น", "จาก สุขุม วางตัว / ถึง อบอุ่น เป็น / กันเอง", "จาก ใช้ได้ทุกวัน / เข้าถึงง่าย ถึง / หรูหรา พิเศษ / เฉพาะ" (dark). The level sentence "ระดับ 4 จาก 5" (95.3) does not fit beside the numeral (72.9 of room) and drops under it with 5.7 to spare (6.0 percent).
- **Decision.** Both a hand break and one tile per row. Each label is its two phrases, "<from> {low}" and "<to> {high}", each kept whole; the tiles go one up wherever a track would be under 17 rem, so the longest phrase in either language has room. The hand break alone does not fit two up at 360: "ถึง เป็นระเบียบ แม่นยำ" is 129.9 and "จาก ใช้ได้ทุกวัน เข้าถึงง่าย" 146.5 in a 101 line. One up alone leaves the browser free to break "อบอุ่น เป็นกันเอง" wherever its dictionary splits, the same fault at a narrower width.
- **Rule A, the phrases** (`src/examples/identity-frame-view.tsx`, the `label` of the personality `StatTile`): render the legend as two spans with the classes `inline-block max-w-full`, joined by one space, so the `dt`'s text is the same string as today and the words snapshot holds. The two halves come from the catalog template `business.identity.axisLegend` split at the last space before the word that leads `{high}` (Thai "จาก {low}" and "ถึง {high}", English "From {low}" and "to {high}"), each filled as today. No catalog string changes; the label reads the same to a screen reader.
- **Rule B, the grid** (same file, the `dl` of the personality Panel, now `grid grid-cols-2 gap-3`): a constant beside `FIELD_GRID` in `src/examples/foundation-parts.tsx`, `PAIR_GRID = "grid grid-cols-[repeat(auto-fit,minmax(max(min(100%,17rem),calc((100%_-_0.75rem)/2)),1fr))] gap-3"`. At most two tracks (a track is never under half the row less the 12 px gap), one track when half the row would be under 17 rem. 17 rem is the field grid's own minimum, so the views keep one breakpoint number. Two up returns at 556 of Panel content; the desktop stories and the 1280 viewer give 640 and more, so desktop does not move.
- **Why 17 rem.** A two-up tile's line is its track less 34 (16 of padding and 1 of border on each side): 238 at 17 rem. The longest phrase is English "From Everyday and easy to reach" at 221.0: 17.0 of slack, 7.7 percent, over the 5 percent CI's Linux Chromium needs. The longest Thai phrase, "จาก ใช้ได้ทุกวัน เข้าถึงง่าย" at 146.5, keeps 91.5.

Measured after (the probe lays each phrase with `white-space: nowrap` in the label's own font and compares it with the label's content width; "slack" is line less part, the percent is of the part):

<!-- prettier-ignore -->
| Width (viewer column) | Layout | Label line | Tightest Thai part | Tightest English part | Level sentence beside the numeral | Label lines, Thai / English |
| --- | --- | --- | --- | --- | --- | --- |
| 360 (314), before | two up, tiles 135 | 101 | "จาก ใช้ได้ทุกวัน เข้าถึงง่าย" 146.5, minus 45.5, wraps | "to Premium and exclusive" 169.1, minus 68.1, wraps | 95.3 in 72.9, drops under the numeral | 2, 2, 3, 3, 4 / 2, 2, 4, 4, 5 |
| 360 (314) | one up, tiles 282 | 248 | 146.5, plus 101.5 (69.3 percent) | "From Everyday and easy to reach" 221.0, plus 27.0 (12.2 percent) | 95.3 in 219.9, plus 124.6 | 1, 1, 1, 1, 2 / 1, 1, 2, 2, 2 |
| 390 (344) | one up, tiles 312 | 278 | plus 131.5 (89.8 percent) | plus 57.0 (25.8 percent) | in 249.9 | 1, 1, 1, 1, 2 / 1, 1, 2, 2, 2 |
| 414 (368) | one up, tiles 336 | 302 | plus 155.5 (106.1 percent) | plus 81.0 (36.7 percent) | in 273.9 | 1, 1, 1, 1, 1 / 1, 1, 1, 1, 2 |
| 1280, the given story | two up, tiles 314, unchanged | 280 | plus 133.5 (91.1 percent) | plus 59.0 (26.7 percent) | in 251.9 | 1, 1, 1, 1, 1 / 1, 1, 2, 2, 2 |

In every case after the rule each phrase lies on one line (`phraseLines` 1 for all ten phrases of the five labels, Thai and English); where a label takes two lines it breaks between its two phrases, never inside one. The level sentences ("ระดับ n จาก 5", "n of 5") sit beside their numeral at every width. The 390 and 414 rows were measured by widening the story's 360 frame to the viewer's column at that window (R3-F.3: the window less 46).

- **Play.** Identity "narrow", its dark and its English: each personality `dt` holds two spans and passes the phrase floor (`expectPhraseLines` of `expression.stories.tsx`, moved to a shared helper if the identity stories need it); the five tiles share one left edge (one up). Identity "given" at 1280: the first two tiles share one top (two up). The words snapshot does not change.
- **Proof.** `SF-F4-personality-360-{before,after}-{light,dark}.png` (the personality Panel, Thai, 360): before, two-up tiles with "ขี้ / เล่น", "เป็น / กันเอง" and "พิเศษ / เฉพาะ" split; after, five tiles one up, four labels on one line, the fifth broken after "เข้าถึงง่าย", the level sentence beside each numeral. English at 360 for the record: `look/SF-F4-personality-360-after-light-en.png` one folder up from the shots.

### R3-I.5 The viewer's region shows its focus on the viewer's edge (F5)

- **Today.** The board opens a node's viewer and moves focus to its scroll region (`business-board.tsx`, so arrows scroll the view); after a keyboard open the region matches `:focus-visible`. Its mark is the global 1 px outline at offset 0 (clipped by `.ds-scroll`'s `overflow: hidden`) and the inset 4 px halo of `.ds-scroll__viewport:focus-visible`. The view's content starts on the region's own edge (x 33 at 1280, x 17 at 360), so the first Panel and the emphasis card paint over the halo, the mark shows only between them, and the state line "เห็นชอบแล้ว" starts on the region's top start corner (33, 102.2).
- **Decision.** The region's focus shows on the viewer's own edge: the viewer's 1 px border turns `focus.ring` and a 3 px halo of it lies inside the border, along all four edges, at every width. The region itself draws no mark, only a transparent 1 px line that forced colours turn visible. The viewer's own focus (when it holds focus itself) takes the same form. The mark lies in the viewer's 16 px padding, where no content ever sits, so it is one whole line with a halo whatever a view puts on the region's edge, for every node view.
- **Why this and not another.** The region's own mark bled into the viewer's padding has 8 px between the header and the region to live in; a 4 px mark there leaves 4 px to share between the description's line box and the state line. A positive outline offset is clipped by `.ds-scroll` and by the viewer body's `overflow: hidden`, which bleeds only 4 px. The Dialog's outer halo (`--_focus-shadow-border`) at 1280 lies on the scrim at 1.27 in light and 1.24 in dark against it, and below 480 it falls outside the window (R3-F.3 N1 kept it there, so the full-window viewer's own focus showed no halo). The halo inside the border reads the same at 1280 and 360, on the viewer's own ground.
- **Rule.** `src/tokens/orivilo.css`, beside the other focus locals of `:root, [data-design-profile]`: `--_focus-shadow-inset-border: inset 0 0 0 3px var(--_focus-halo);` (a recipe local like its siblings, not a token). `src/recipes/recipes.css`, after the viewer rules of R3-F.3:
  - `.ds-dialog[data-size="viewer"] .ds-scroll__viewport:focus-visible { outline: 1px solid transparent; outline-offset: -1px; box-shadow: none; }`
  - `.ds-dialog[data-size="viewer"]:focus-visible, .ds-dialog[data-size="viewer"]:has(.ds-scroll__viewport:focus-visible) { border-color: var(--ds-focus-ring); box-shadow: var(--cmp-dialog-shadow), var(--_focus-shadow-inset-border); }`
  - inside `@media (max-width: 479.98px)`, the same two selectors: `box-shadow: var(--_focus-shadow-inset-border);` (no elevation on a full-window viewer, as N1).

  N1's focused case (the ring border with `--_focus-shadow-border` outside it) is replaced by these; N1's `:not(:focus-visible)` rule stays, and the `:has()` selector outweighs it (0,4,0 against 0,3,0). Any other ScrollArea keeps its inset mark. The border form is the Dialog's own (DESIGN.md §7: a panel with a border turns that border), with the halo moved inside; nothing in it changes a ground, so it never reads as the lilac selection.

- **Measure after** (rendered, read from the PNGs; the same at 1280 and at 360):

<!-- prettier-ignore -->
| Mode | Line on the viewer ground | Halo against the viewer ground | Line against its halo | Mark to the nearest Panel, card, state line and title |
| --- | --- | --- | --- | --- |
| Light | 122,34,199 on 252,252,252: 7.10 | 221,200,239: 1.51 | 4.71 | 13 px (the mark is the outer 4 px; content starts 17 px in) |
| Dark | 176,127,238 on 30,29,38: 5.65 | 65,53,86: 1.48 | 3.81 | 13 px |

Computed after: the region's `outline` 1px solid transparent at offset -1px and `box-shadow` none; the viewer's `border-top-color` the ring (rgb(122, 34, 199) light, rgb(176, 127, 238) dark) and its `box-shadow` the dialog shadow plus the inset 3 px halo at 1280, the inset halo alone at 360. The viewer's box does not move (16, 16 to 1264, 884 at 1280; 0, 0 to 360, 760 at 360), nor the region (33 and 17) or the first Panel.

- **Play.** The board's viewer plays that open a node by Enter, at 1280 and at 360: the region has focus; the viewer's computed `border-top-color` equals `focus.ring` and its `box-shadow` holds an inset layer of 3px; the region's `box-shadow` is `none`; the first `.ds-panel` starts at least 16 px inside the viewer's border. Spec and catalog follow-through: the Dialog catalog entry and DESIGN.md §7's focus row gain one clause, "the viewer shows its scroll region's focus on its own border, with the halo inside".
- **Proof.** `SF-F5-viewer-focus-{w1280,w360}-{before,after}-{light,dark}.png` (Core idea "agreed", the viewer opened by Enter, Thai): before, a faint violet frame inside the viewer, broken behind the grey Panel and the violet card, the state line on its corner; after, the viewer's own edge is one violet line with a soft halo inside it on all four sides, at 1280 and at 360, and nothing touches it.

### R3-I.6 Screens to check in visual QA after the build

Light and dark, Thai and English, at 360 and the widest container: Row list "States", "Links", "Buttons" (one type and one height); Architecture "derived" and Logo type "wordmark" (values on one line under their labels); Backdrop "Default", Business list "List", Workspace "Default" and their dark at a 1280 by 900 window (ground to the window's foot), Backdrop "Scrolled 360" and "Recipes and modes" (unchanged); Identity "narrow", its dark and English at 360, 390 and 414 (one up, phrases whole), Identity "given" at 1280 (two up, unchanged); the board's viewer opened by Enter on Core idea, Positioning, Colour and Identity at 1280 and 360 (one line with a halo on the viewer's edge, clear of the content).

## What the proofs show (each opened and read)

- **`ORV-322-r3-proof-light.png`** and **`ORV-322-r3-proof-dark.png`** (2400 by 16297 each, Thai labels "ตอนนี้" and "เสนอ"). Band 1, the six patterns on one page: stat tiles whose numerals share a line beside a five-line Thai label, the nested panel with white tiles and a white field and button on it, the row tiles in every state (the ink current row, the hairline on hover, the violet line and halo on focus, the lilac selected tile, the warning Badge, the faint disabled row), two violet emphasis cards, two inverse cards (paper in dark, the loudest plane on the screen), the frosted panel on the violet and lime glow, and the sample that breaks the emphasis rule; under Professional (navy plane, slate tiles) and Friendly (coral plane, cream tiles); at 360 in Thai and English. Band 2: the Table with no header band and its rows as tiles, the selected rows lilac with one violet line, the 360 blocks as tiles; the task bar with its running row in ink (light) or grey (dark) and the retry buttons on white; the quotes in tiles with no start line; the shortcut sheet's rows as tiles with white kbd chips and a heading in sentence case. Band 3: the business list and the workspace on the glow, the cards and the Table frame frosted in light, solid with a lit top in dark; TopNavigation on its own panel. Band 4: the two-tone title, Thai with no clipped mark at 360. Band 5: the colour, personality, core idea and typography views recomposed, the same words in the same order. Band 6: the white swatch with its edge, the whole toolbar at 360, the mini map above the shelf.
- **`G-*.png`** (the designer's contact sheets): `G-table.png` (the first Table render and the seams), `G-lists.png`, `G-views.png`, `G-views2.png`, `G-screens.png` (the screens on the glow), `G-heads.png`, `G-follow.png`, `G-rest.png` (Professional and Friendly patterns, reduced transparency, the shelf hover, the architecture and logo views, the task bar under Professional dark, the name view under Friendly).
- Seen in the shots and not caused by this design, recorded for the builder: the viewer's scroll region shows its focus line after a pointer opens a node (`V-core-*`, `V-biz-*`: the dialog moves focus to the region on open); the architecture and logo stories show a focus box left by their plays (`V-arch-*`, `V-logo-*`). The second is not a look change of round 3; the first is (round 3's Panels cover the region's mark), corrected in R3-F.1 and fixed in R3-I.5.

## For the ds-architect

The tokens the design needs, by role and value. The names are yours (tech notes section 20 sketches them); roles and values are fixed here. Every colour references a primitive.

**Semantic, new.**

<!-- prettier-ignore -->
| Role | Neutral and orivilo, light / dark | Professional, light / dark | Friendly, light / dark | Scope | Why |
| --- | --- | --- | --- | --- | --- |
| Tile radius | 12 (`radius.12`) | 6 (`radius.6`) | 16 (`radius.16`) | shape (profiles restate) | `uil-radius-1` tile level, media ≥ tile ≥ check |
| Current row ground | gray.900 / gray.600 | slate.900 / slate.700 | cream.900 / cream.700 | none, restated by both profiles | R3-A.3 |
| Ink on the current row | gray.100 / gray.100 | slate.100 / slate.50 | cream.100 / cream.50 | as above | 16.02 / 5.99; 13.98 / 7.58; 14.19 / 7.57 |
| Secondary ink on the current row | gray.400 / gray.200 | slate.400 / slate.200 | cream.400 / cream.200 | as above | 7.65 / 5.22; 6.73 / 5.85; 6.70 / 5.85 |
| Emphasis start | violet.600 / violet.600 | navy.600 / navy.600 | coral.600 / coral.600 | Studio, remaps to `brand.signature` inside a profile boundary (tech notes section 46, ADR 0027) | R3-A.4 |
| Emphasis end | violet.800 / violet.900 | navy.800 / navy.900 | coral.800 / coral.900 | Studio, remaps to `brand.signature` | |
| Ink on emphasis | white / white | white / white | white / white | Studio, remaps to `brand.ink` | lowest over both stops 7.29; 5.61; 5.05 (as rendered through the remap, R3-A.4: 9.32 / 6.69; 6.78) |
| Panel tile ground | white / gray.750 | slate.100 / slate.950 | cream.100 / cream.950 | none (Professional and Friendly restate) | R3-A.0, R3-D.2 |

Three semantic names beyond the eight roles, named by tech notes section 46 for the values above: `surface.panel-tile-fill` (a control's fill on a panel tile, the step opposite the tile: neutral.150 / gray.800, Professional and Friendly white / their card step), `opacity.row-current-track` (the running row's track share, 0.24, R3-B.4) and `opacity.swatch-edge` (the swatch edge share, 0.16, R3-G row G5).

**Semantic, value change.** `elevation.glass.panel-opacity` light 0.64 to 0.60 (primitive `opacity.glass-panel` 0.60); Professional and Friendly restate light 1 (`opacity.100`); dark stays 1.

**Component, new.** Per host, reading the semantic ones above: the row recipe's ground, radius, gap (`space.inline.sm` in Table, TaskBar, ShortcutSheet and compact lists; `space.stack.sm` in lists), rim (the `container` kind); the parent-set child ground (card, dialog and Table frame read `surface.sunken`; nested panel and page read `surface.card`; the top panel reads the panel tile ground); the nested control fill `{surface.card}` read by the scoped rule of R3-B.7; `swatch.edge-opacity` 0.16 (a share of `text.primary`, both modes; no contrast pair, its ground is data, named in the header of `pairs.ts`); the Card variants' grounds (`card.bg-emphasis-start`, `-end`, `card.fg-emphasis`, `card.bg-inverse` `{surface.inverse}`, `card.fg-inverse`, the panel's glass); the stat tile's label, numeral (`type.numeral.md`, `lg`), unit and foot; the backdrop recipe reads the round 2 backdrop group; the current row's action tone `{text.on-inverse}` and its hover and press shares `{opacity.inverse-fill}` and `{opacity.inverse-fill-hover}` (R3-B.4a, no new semantic name).

**Component, re-pointed.** `table.row-border` to `{border.subtle}` (exception 18 ends), `shelf.tile-radius` to the tile radius. Removed (tech notes section 48.3): `table.header-bg` (the band goes), `table.row-hover` (hover is the hairline), `taskbar.divider`, `taskbar.running-fg` (the running row takes the current row's inks) and `node.swatch-border` (G5; exception 13 ends).

**Unchanged on purpose.** `type.numeral.*` sizes (D6), every `text.*` value (O12, Q10), the rim group's values, the backdrop group.

**Contrast lists.** `RECIPE_PAIRS` gains the current row's two inks on its ground, the ink on emphasis over each stop, the inverse card's pairs (already the toast's tokens), and the stat tile's label and numeral on both tile grounds; `TRANSLUCENT_RULES` gains TopNavigation's text on the panel (the backdrop's three flat stops, as the Card top panel's entry, at 0.60); the ladder test of `uil-layer-1` gains the white tile on the panel over the three stops (1.0751, 1.1982, 1.0802 at 0.60, unrounded; a sample at 0.64 fails at 1.0672) and the current row on its neighbours; `RIM_RULES` gains the row tile's `container` rim on a sunken and a white ground; the swatch edge has no pair (its ground is data) and is named in the header of `pairs.ts`. `uil-contrast-1` names the new boundary pairs by name in the PR that adds them.

**Spec sentences the main session updates.** `uil-edge-1` exceptions 13, 17 and 18 end in round 3; `uil-glass-1`'s readers list adds TopNavigation on the backdrop, the Card `panel` variant and the Table panel (`surface="panel"`); `uil-translucent-1`'s panel share reads 0.60 in light under neutral, and 1 in light under Professional, Friendly and orivilo (orivilo restates its light panel share, its light panel tile and its panel tile fill, tech notes section 47); `uil-rim-1`'s list of hosts adds the row recipe and the stat tile, and records that nested panels take none.

## For the builder

Order, one PR (round 3), each step green before the next:

1. **Tokens.** The table above; `pnpm --filter @orivilo/design-system tokens` twice; the profile restatements; the contrast lists.
2. **Recipes and components.** The row recipe (R3-A.3) and the five lists that read it (R3-B.1 to R3-B.5), with Table's cell rim as solid stop colours on the middle cells and the 1 px ground carry (R3-B.1, read the seams at 4x in dark); the scoped fill rule (R3-B.7); `StatTile`, `Panel`, `RowList` and `Row`, `Backdrop`; the Card variants `panel`, `emphasis`, `inverse`; Table's `surface` (`"panel"` on the backdrop); `titleRest` on PageHeader and SectionHeader; TopNavigation's ground inside `Backdrop`; the swatch edge (G5); the toolbar clamp (G3) and the mini map lift (G4). Six catalog entries and their `coverage.md` rows (stat-tile, panel, row-list, emphasis-card, inverse-card, backdrop), each with its Thai and English stories, every state of R3-A, and the Recipes and modes matrix.
3. **Views and stories.** The nine views of R3-F, composed from the components (no recipe class in a view); the story changes G1 and G2; the emphasis test of R3-E with its failing sample; the edge test without exceptions 13, 17 and 18; the plays: a row tile's computed ground, gap and no bottom border (spec row 23), the stat tile's numeral size and weight and Thai letter-spacing 0 (row 27), the two-tone title's two colours (row 24), the panel's ground alpha per mode.

Screens to check in visual QA, light and dark, Thai and English, at 360 and the widest container, under neutral, Professional and Friendly:

- The six pattern stories against `P-*` (the numerals on one line beside a long Thai label; the current row; the inverse card in dark; the broken-rule sample is a test fixture, not a story).
- Table (Selectable, Compact, Long content at 360, Loading, Empty, Error, English): no seam at a column edge at 4x, the select-all box on the card, the selected tile's one line, the hairline on hover.
- EvidenceList open, TaskBar Mixed and Running, ShortcutSheet open, BlockLibrary Default (hover an absent tile).
- The business list and the workspace on `Backdrop`, with TopNavigation, and with reduced transparency; the 360 pages scrolled (the glows stay with the viewport).
- PageHeader and SectionHeader Default and Long title with `titleRest`.
- The nine views in the viewer, opened from the business board, against `V-*`: the same words in the same order as before.
- NodeToolbar Visible at 360, the board with the shelf and the mini map shown at 1280 and 360, the colour palette's swatches.

## Open for the owner

Nothing. Every choice in this part has one look that holds the rules better than the other, so each is decided here and passes at G2 under the owner's delegation (comment 10979). Q10 has a recommendation in force (R3-C.3: labels of read values quiet, no third tone), shown on two real screens; it changes no token, so it is easy to undo if the owner reads it otherwise.

## Proof files

All in `/private/tmp/claude-501/-Users-tawatchaipetkaew-My-Work-NOXIOUS-ORIVILO/1a700de3-9f5f-41df-9e15-cdbbfd48f205/scratchpad/orv-325-r3-design/shots/` (scratch, outside the repo), from the static build at 1ceb5e8.

- The owner's sheets: `ORV-322-r3-proof-light.png`, `ORV-322-r3-proof-dark.png` (built by `sheet.py`).
- R3-A: `P-{neutral,professional,friendly}-{light,dark}-th-w1280.png`, `P-neutral-{light,dark}-th-w360.png`, `P-neutral-light-en-{w1280,w360}.png`, `P-neutral-light-th-w1280-rt.png` (reduced transparency), drawn by `patterns.html`.
- R3-B: `T-{table,table360}-neutral-{light,dark}-th-{before,after}.png`, `T-table-neutral-{light,dark}-th-hover-after.png`, `T-table-{professional,friendly}-{light,dark}-th-after.png`, `T-compact-*`, `T-english-*`, `T-empty-*`, `T-loading-*`; `L-{evid,task,sheet,shelf}-neutral-{light,dark}-th-{before,after}.png`, `L-evid360-*`, `L-task360-*`, `L-task-{professional,friendly}-*`, `L-shelf-neutral-light-th-hover-after.png`, `L-evid-neutral-light-en-after.png`; the seam reads `measures-t3.json`.
- R3-C: `H-{ph,phlong,sh}-neutral-{light,dark}-{th,en}-{w1280,w360}-{before,after}.png`, `H-ph-neutral-light-th-w1280-third.png`.
- R3-D: `S-{list,work,nav}-neutral-{light,dark}-th-{w1280,w360}-{before,after}.png`, `S-*-{professional,friendly}-light-th-w1280-after.png`, `S-*-neutral-light-th-w1280-rt.png`, `S-list-neutral-light-th-w1280-{hover,focus}-after.png`, `S-work-neutral-light-en-w1280-after.png`; `PX-panel-{light,dark,light064,light-pro}.png` with the reads in `measures-s.json` (keys `m-*`), drawn by `panel.html`.
- R3-F: `V-{color,ident,arch,name,core,type,logo,biz}-neutral-{light,dark}-th-{w1280,w360}-{before,after}.png`, `V-{ident,name}-{professional,friendly}-{light,dark}-th-w1280-after.png`, `V-{color,ident}-neutral-light-en-w1280-after.png`.
- R3-G: `F-swatch-{palette,shelf}-neutral-{light,dark}-th-{before,after}.png`, `F-toolbar-neutral-{light,dark}-th-w360-{before,after}.png`, `F-minimap-neutral-{light,dark}-th-{w1280,w360}-{before,after}.png`.
- R3-B.4a, in `/private/tmp/claude-501/-Users-tawatchaipetkaew-My-Work-NOXIOUS-ORIVILO/1a700de3-9f5f-41df-9e15-cdbbfd48f205/scratchpad/orv-325-r3-design-gap/shots/`, from the static build at bfcab67: `TB-running-action-{before,after}-{light,dark}.png` (each the rest, hover, pressed and focus crops), `TB-running-action-contact.png`, the single crops `TB-running-action-{before,after}-{light,dark}-{rest,hover,press,focus}.png` and `TB-running-action-after-{professional,friendly}-{light,dark}-{rest,hover,press,focus}.png`; one folder up the injected `proposed.css`, the shooter `shoot.mjs`, the computed styles `reads.json`, the token ratios `measure.json` and the pixel reads `px.json` (`px.mjs`).
- R3-F.3, in `/private/tmp/claude-501/-Users-tawatchaipetkaew-My-Work-NOXIOUS-ORIVILO/1a700de3-9f5f-41df-9e15-cdbbfd48f205/scratchpad/orv-325-r3-design-narrow/shots/`, from the static build at 81be4d4 (device scale 2): `CV-narrow-{caution,crowded,checks}-{before,after}-{light,dark}.png` (the stories "Colour with a Thai culture caution, narrow", "Colour when both candidates are crowded, narrow" and "Colour palette, narrow", and their dark, cropped to the caution, the signature field and the checks Panel), `CV-narrow-viewer-{color,name}-{before,after}-light.png` (the real viewer at a 360 by 760 window), the contact sheet `CV-narrow-contact.png`; one folder up the injected `proposed.css`, the probe `probe.mjs` with its reads `colour-{before,after}.json`, `other-{before,after}.json` and `viewer-{before,after}.json`, and the shooters `shoot.mjs`, `viewershot.mjs` and `contact.mjs`.
- R3-I, in `/private/tmp/claude-501/-Users-tawatchaipetkaew-My-Work-NOXIOUS-ORIVILO/1a700de3-9f5f-41df-9e15-cdbbfd48f205/scratchpad/orv-325-r3-design-fix/shots/`, from the static build at 6f0e585 (device scale 2): `SF-F1-rows-{before,after}-{light,dark}.png`, `SF-F2-panels-{before,after}-{light,dark}.png`, `SF-F3-backdrop-{before,after}-{light,dark}.png`, `SF-F4-personality-360-{before,after}-{light,dark}.png`, `SF-F5-viewer-focus-{w1280,w360}-{before,after}-{light,dark}.png` and the contact sheet `SF-contact.png`; one folder up the injected `proposed.css` (F1, F2, F4), `f3.css`, `f5-b.css` and the F4 phrase split `f4-split.js`, the rejected options `look/f3-shell-paints.css` with its shots and `f5-r.css`, the reads `f4-measure.json`, `f123-reads.json`, `f5-reads-b.json`, `px-f3-out.json`, `px-f3p-out.json`, `px-f5-out.json`, and the shooters `f4probe.mjs`, `f4shoot.mjs`, `f123shoot.mjs`, `f5shoot.mjs`, `px.mjs`, `contact.mjs`.
- Contact sheets `G-*.png`; injected CSS in `css/` (`r3-tokens`, `r3-patterns`, `r3-table`, `r3-lists`, `r3-views`, `r3-screens`, `r3-twotone`, `r3-swatch`) and DOM edits in `js/`; the shooter `shoot.mjs`, the pixel reader `px.html`, the contrast helper `cr.py`.
