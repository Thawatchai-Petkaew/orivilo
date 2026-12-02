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
- **The glass.** The closed list of `uil-glass-1` has 18 members. 8 are glass in round 2 (the 6 glass today, NodeToolbar, CanvasControls, CommandMenu, BlockLibrary, the Note card and the node header frame, plus TaskBar and MiniMap in light), 1 is designed here and built with round 3's Card variant (the Card top panel on the tinted backdrop), and 9 are taken off with a reason each. The floating glass share rises from 0.72 to 0.93 in light and 0.88 in dark, because secondary and disabled text on it must read over a black or white picture (W2).
- **The sweep.** 74 "Recipes and modes" stories (66 built entries) in six cells each, plus 20 state, width and screen stories, read by script and by eye: 17 rows, 12 of them a change in round 2, 5 a recorded decision of no change; 5 more items listed for round 3.
- **The temporary edges.** 7 tokens end their temporary value: the five overlay edges of exception 19 and the checkbox and radio hairline of exception 8.
- **What a person sees.** Cards, tables, fields and floating layers get an edge of light instead of a line: in light the top merges into the white card and a faint shade sits low on the sides; in dark the top catches light and fades. Overlays in dark stop melting into the cards under them. Board toolbars, the shelf, the task bar, the mini map and notes are frosted in light; the top panel on a soft violet and lime ground shows the glass the owner picked. Text inside stays solid and readable at 4.5 or more over the worst ground. Nothing reads harder than in round 1: every finding of that kind in the first renders was fixed before this was written (R2-A.1, `check` in Professional and Friendly dark).

Figures corrected after the token design measured the pairs unrounded (tech notes sections 34.2 to 34.4 and 41): Professional and Friendly restate the dark glass share at 0.98, not 0.97, because their dark placeholder over white needs 0.9715 and 0.9720, which moves the dark primary on the glass from 9.31 to 9.60 and the lowest dark disabled from 3.04 to 3.11 (neutral); the dark glow end share is 0.07, not 0.08, so the dark lime stop is #151610, not #171811, and the opaque card on it measures 1.092, not 1.071; the floored recipe pairs are 336, not 335, because C11 adds the "current on hover" pair beside C14's; TaskBar and MiniMap take their light-only glass through the dock share token, not a mode selector; the placeholder on the glass is read as `text.placeholder`, not as `text.secondary`, and `pnpm contrast` reports the 22 rim report pairs of `RIM_RULES`, not each rim token by name (R2-B.1, R2-B.2 row 4 and R2-A.5, tech notes sections 34.2 and 34.1); and the node header frame reads the blur and the saturate, not the blur only.

## Rows

<!-- prettier-ignore -->
| # | What is drawn | Token-level change | Measures | Proof |
| --- | --- | --- | --- | --- |
| R2-A | The gradient rim on 30 entries, five kinds, both modes, every set | New `rim` group (per kind: start colour, start share, end colour, end share, both modes), component `*.rim-*` per host; recipe rule of R2-A.2 on 18 hosts | R2-A.1 (reported, no floor, `uil-contrast-1`) | `A-*-{before,after,alt,rimbtn}.png`, `A-*-matrix-after.png`, `A-*-states-*`, `cs-zoom-*.png`; sheets band 1 |
| R2-B | Frosted glass on 8 members in round 2, the top panel for round 3, the tinted backdrop | `elevation.glass.opacity` 0.72 to 0.93 light and 0.88 dark (Professional and Friendly restate dark 0.98), `elevation.glass.blur` 14 to 20 px, new glass saturate 1.4, new panel share 0.64 and panel blur 24 px, new backdrop group; `minimap.bg` to `{surface.card}` | R2-B.1 and R2-B.2: every text pair at its floor over its worst ground | `B-*-{before,after,solid}.png`, `D-board-*`, `D-command-*`; sheets band 2 |
| R2-C | 17 sweep rows (12 changes, 5 decisions) | R2-C.2 | per row | `C-*`, `D-*`, `rm-*` (the round 1 sweep shots); sheets band 3 |
| R2-D | The end of the 7 temporary edges | `menu.border`, `popover.border`, `dialog.border`, `command.border`, `side-sheet.border` to `{border.subtle}`; `checkbox.border`, `radio.border` to `{border.control}` | the rim carries each edge | `A-menu-*`, `A-dialog-*`, `A-checkbox-*`, `A-radio-*`, `D-popover-*`, `D-sheet-*`, `D-ddopen-*` |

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
| 4 | CommandMenu (`.ds-command`) | glass / glass (glass today); it opens over the scrim, where 0.72 showed a grey wash and 0.93 reads clean (`D-command-*`) | as 1 | page canvas, card, board, the scrimmed board, black, white | primary 13.81 / 9.60; group heading secondary and placeholder 4.57 light (Professional), secondary 4.88 dark (neutral, white), placeholder 4.62 dark (Friendly, white); disabled option 3.03 / 3.11 | the active option on `surface.hover` |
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

So 8 members are glass in round 2 (6 already glass, TaskBar and MiniMap new), 1 is designed here and built with round 3's Card variant (the top panel), and 9 are off.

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

One shape for every member: `--_glass: color-mix(in srgb, var(ground) calc(var(share) * 100%), transparent)`, the rim layers of R2-A with `--_glass` as the ground, `backdrop-filter: blur(var(blur)) saturate(var(saturate))`, and under `prefers-reduced-transparency: reduce` and `@supports not (backdrop-filter: blur(1px))` the ground alone and no filter. TaskBar and MiniMap take it only in light, through their share token `elevation.glass.dock-opacity`, which is 1 in dark (was a mode selector, `:not([data-mode="dark"])` of their boundary). The test of spec row 18 lists the recipes allowed to read `elevation.glass.*` (and the panel share): `.ds-toolbar`, `.ds-shelf`, `.ds-command`, `.ds-node[data-kind="note"]`, `.ds-node__header` (blur and saturate), `.ds-taskbar`, `.ds-minimap`, and in round 3 the Card top-panel variant; any other recipe that reads them fails.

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

- **`ORV-322-r2-proof-light.png`** (2400 by 9970). Band 1: the card's bottom gains a faint shade and its top stays the card itself; at 5x the bottom-left corner shows one 1 px grey curve that follows the 24 px radius with no seam. The open menu loses its even grey ring: its top merges into the white and its lower sides take the shade, the shadow below unchanged. The field shows a faint darker lip at the top at rest, the light hairline on hover and the violet line with its halo on focus, one line each. The checkbox at 4x reads as before at rest (a soft gradient in place of the even hairline), ink on hover, violet on focus. The table and the whole settings page change only at their edges. Band 2: the business board with its shelf and controls, the note over a card (slightly more solid), the bento cards as glass panels on the soft violet (top left) and lime (bottom right) ground, with the same panels solid when the user asks for less transparency, the command palette over the scrim (grey wash before, clean after, a faint lime blur still under it), the task bar on the board. Band 3: the calendar panel now has bounds in all three sets, the toast's undo is a soft pill instead of an outline, the drop zone's line is dashed.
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

**Contrast lists.** `TRANSLUCENT_RULES` holds one entry per glass member of R2-B.2 rows 1 to 7 and 9: `{ fg, surface, opacity, backdrops }` with the foregrounds and the backdrop set of that row (board ladder steps, `canvas.selection`, black and white for rows 1 to 7; the backdrop's three flat stops for row 9), under every set of `CONTRAST_SETS`. `RECIPE_PAIRS` gains the tag disabled pair (C14) and reads `nav-item.fg-active-hover` in the slot "active ink on hover" (C11). The rim tokens join the boundary report by name.

## For the builder

Order, one PR (round 2), each step green before the next:

1. **Tokens.** The rim group, glass, backdrop and the component edits above; the profile restatements; `pnpm --filter @orivilo/design-system tokens` twice and the generated CSS committed; `TRANSLUCENT_RULES` and the two recipe pair edits; `pnpm contrast` (expect 336 floored recipe pairs per set and mode, C14).
2. **Recipes.** The rim rule of R2-A.2 on the 18 hosts, states moved from `background` to `--_g` (R2-A.4), the 1 px transparent border on `.ds-inspector` and `.ds-calendar`, `.ds-chat` from outline to border; no rim on a disabled or read-only control or on a Calendar inside a Popover. The glass shape of R2-B.4 on TaskBar and MiniMap (light only) and the new blur and saturate on the four glass hosts. The sweep lines: toast action fill, dashed upload zone, disabled tag border, the nav active ink on hover. The edge test of spec row 15 without exceptions 8 and 19, and the glass reader test of row 18.
3. **Plays, stories, words.** The plays of R2-A.5 and spec rows 14, 16, 18 and 22; the Input Disabled story's Field (C16); the ten catalog notes (C15); DESIGN.md §3.3 Depth (the overlay edge sentence and the glass sentence: which layers are glass, the shares, the backdrop) and tech notes section 6's temporary paragraph.

Screens to check in visual QA, light and dark, Thai and English, at 360 px and the widest container:

- Card (Recipes and modes, Interactive, Interaction states, Long content at 360): the rim at rest, the hairline on hover, the violet line and halo on focus, the selection line when selected, never two lines.
- Input, Textarea, Select, Combobox, InputGroup, PasswordInput (Recipes and modes, Interaction states, Invalid, Disabled, ReadOnly): a faint inset lip at rest, none when disabled or read-only.
- Checkbox and RadioGroup under Professional and Friendly dark: the box is found at least as easily as in round 1 (`cs-zoom-checkbox.png`).
- Table, Inspector, CanvasChat, MissingInputsPrompt, Calendar (inline and inside a Popover).
- DropdownMenu, ContextMenu, Select and Combobox open, Popover, Dialog, ConfirmDialog, ShortcutSheet, Sheet, in dark over a card: the lit top edge, no fill-tone ring.
- The board: Canvas board, NodeToolbar, CanvasControls, BlockLibrary, TaskBar on the board, MiniMap, the Note glass, CommandMenu open, the present board and the business board example, light, dark and with reduced transparency.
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
