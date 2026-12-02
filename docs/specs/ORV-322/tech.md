---
issue: ORV-322 (https://tpetkaew.atlassian.net/browse/ORV-322)
spec: docs/specs/ORV-322/spec.md v2.3
round: 1 of 3 (the token flip), with the shapes rounds 2 and 3 add
author: ds-architect, task ORV-322-tech-r1
adr: docs/adr/0024-system-ui-relaxes-boundary-contrast.md
---

# ORV-322 tech notes, round 1: the token flip

Round 1 changes values, not names. It adds eight primitives (two warm grey steps and the six hue-free steps of `color.neutral`), changes 19 semantic values (the 14 of section 3 and five light values that move to the neutral ramp), re-points 45 component tokens (the 32 of section 7 and the 13 of design R1-A.2, the disabled tokens of section 5), edits three profile files, one validation rule, and in `recipes.css` six lines that change name and one rule that is added (design R1-A.3), and moves 26 recipe pairs and 4 semantic pairs from a floor to a report. Every component changes at once through the tokens; no component's public API changes. Rounds 2 and 3 add the rim, glass, backdrop, emphasis and row tiles (sections 19 and 20), and nothing in round 1 has to be undone for them.

Every ratio in this file was computed from the token sources at this branch's base (62008e2) with the proposed values applied to a copy, through the package's own `TokenSet`, `Profile`, `semanticPairs` and `RECIPE_PAIRS` code. Ratios are WCAG 2.x relative luminance; a floor test uses the package's `contrastRatio` (one decimal), and a ladder step uses the exact ratio (four decimals), since one decimal hides a step of 1.07.

## 0. Contents

1. Inputs and fixed points
2. New primitives
3. Semantic values that change
4. The surface ladder
5. Controls once the neutral outline goes
6. Table, menu and toolbar after round 1, and the temporary values
7. Component token edits
8. Recipe edits
9. Radii
10. Typography
11. Actions
12. Profiles
13. Contrast: the relaxed rule, the pairs and the counts
14. DESIGN.md and the rules file
15. Survey of the tests and plays that assert an edge, a ground or a radius
16. `apps/web`
17. Determinism, conflicts and versioning
18. Build order
19. Round 2 shapes
20. Round 3 shapes
21. Points this design reads one way
22. Spec sentences the design needs
23. Impact list

## 1. Inputs and fixed points

- The owner's words (the spec's list O1 to O9): border colours are not dark, or there is no border (O3); cards and rows carry a border gradient (O4, round 2); buttons may stay full round (O5); the contrast rule may be traded for the look of the system's own UI (O8).
- The main session's defaults, approved by the owner (comments 10928 and 10929): tonal layers and gradient rims as the base, frosted glass on top panels and floating layers, primary action in ink, one emphasis card per view, the relaxed rule read as the non-text boundary rule only.
- Three rounds (comment 10930): round 1 is this file; round 2 the rim, frosted top panels and the designer's sweep; round 3 the new patterns and the board's screens.
- Fixed: the light canvas `color.neutral.50` #F4F4F4, a grey with no hue (the owner's decision of 2026-12-02, comment 10942, which replaced the warm paper `gray.50` #F4F4F0), and ink `gray.900` #16151D (the spec's rule `uil-brand-1`); violet keeps focus, links, selection and the signature; lime stays the one `action.intent`; controls stay full round; Thai takes no letter-spacing or text-transform; the colour roles of DESIGN.md §8 keep their meaning; feedback, canvas, port, edge and status stay locked groups that no profile restates.
- No new semantic name in round 1. A new primitive only where no step of the ramp fits.

## 2. New primitives

Two warm grey steps, named in the ramp's own form (between existing steps), and the six hue-free steps of `color.neutral`. The two warm steps sit between their neighbours in sRGB, the way the ramp's steps sit, and come from ORIVILO's own ramp, not from the references (the spec's rule `uil-copy-1`). The `color.neutral` steps (design R1-B.1) keep the lightness of the warm step each replaces and lose its hue: each is the grey (R = G = B) whose relative luminance is nearest to the step's own.

| Primitive           | Value   | Source                                                                                           | Why                                                                                                                                                                  |
| ------------------- | ------- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `color.gray.150`    | #EBEAE4 | Channel mean of `gray.100` #F2F1EC and `gray.200` #E3E2DC, rounded up                            | The light fill tone: 1.21 on a white card and 1.09 on paper. `gray.100` is 1.03 on paper, so a field on the page would vanish; `gray.200` is the hover step above it |
| `color.gray.750`    | #25242E | Between `gray.800` #1E1D26 and `gray.700` #2B2A36, tuned so both steps are at least 1.08 (exact) | The dark fill tone: 1.089 above the dark card and 1.085 below the dark hover. No existing step sits between card and hover                                           |
| `color.neutral.25`  | #FCFCFC | Nearest grey to `gray.25` #FCFCFA (luminance 0.9722 and 0.9734)                                  | Light `surface.raised`: menus, popovers, dialogs                                                                                                                     |
| `color.neutral.50`  | #F4F4F4 | Nearest grey to `gray.50` #F4F4F0 (0.9023 and 0.9047)                                            | Light `surface.canvas`: the page                                                                                                                                     |
| `color.neutral.100` | #F1F1F1 | Nearest grey to `gray.100` #F2F1EC (0.8784 and 0.8796)                                           | Light `surface.board`: the board's ground                                                                                                                            |
| `color.neutral.150` | #EAEAEA | Nearest grey to `gray.150` #EBEAE4 (0.8211 and 0.8228)                                           | Light `surface.sunken`: the fill of every control                                                                                                                    |
| `color.neutral.200` | #E2E2E2 | Nearest grey to `gray.200` #E3E2DC (0.7589 and 0.7605)                                           | Light `surface.hover` and `surface.disabled`                                                                                                                         |
| `color.neutral.300` | #C6C6C6 | Nearest grey to `gray.300` #C6C5CC (0.5630 and 0.5647)                                           | Light `border.control-hover` and `action.primary-disabled`                                                                                                           |

The gray ramp grows from 12 to 14 steps. JavaScript orders integer-like keys, so `150` and `750` sort into place wherever they are written in `primitives.json`. Nothing tests the step count. `color.neutral` is a new ramp of six steps, read only by the light values of eight semantic tokens (section 3); the warm gray steps keep their values, because `gray.50`, `gray.100` and `gray.200` are also read by dark values and by text, and `canvas.grid` keeps `gray.300`. `tokens.test.ts` holds the six values, the eight readers and the unchanged dark and text values.

## 3. Semantic values that change

Neutral set (`semantic.json`). "Refs" is the count of component tokens that read the token, then the recipes that read it directly.

| Token                    | Light old to new                                    | Dark old to new                            | Why (principle)                                                                                                                                                  | Refs                                                                                                                                        |
| ------------------------ | --------------------------------------------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `surface.sunken`         | `gray.100` #F2F1EC to `neutral.150` #EAEAEA         | `gray.950` #060509 to `gray.750` #25242E   | P2 tonal layers: it becomes the nested level and the fill of every control, one visible step from card and page in both modes; in dark a nested layer is lighter | 13 in badge, button, chat, kbd, minimap, node, table, tabs, tag, toggle; 1 recipe (page matte); 31 after section 7                          |
| `surface.hover`          | `gray.100` #F2F1EC to `neutral.200` #E2E2E2         | unchanged, `gray.700` #2B2A36              | P2: hover is one step beyond the fill, so a hovered secondary button and a ghost button on paper show a change once their edge is gone (paper 1.03 to 1.18)      | 7 in button, calendar, menu, nav-item, shelf, tabs; 8 after section 7                                                                       |
| `border.control`         | `gray.500` #85838F to `transparent`                 | `gray.500` #85838F to `transparent`        | P1 no solid strokes (O3): the resting outline of a control is none in the Studio; a customer palette still sets it (ADR 0024 decision 3)                         | 10 today; 3 after section 7 (`input.border`, `button.secondary.border`, `shelf.tile-border`); 1 recipe (evidence quote, moved in section 8) |
| `border.control-hover`   | `gray.600` #5B5A66 to `neutral.300` #C6C6C6         | `gray.400` #A9A7B3 to `gray.600` #5B5A66   | P1 and O3: the one neutral line left is a light hairline: on hover, and at rest where a small control or a drop zone needs one (section 5)                       | 8 today; 12 after section 7                                                                                                                 |
| `border.subtle`          | `gray.200` #E3E2DC to `transparent`                 | `gray.700` #2B2A36 to `transparent`        | P1 and P5: dividers and quiet edges go; a line that must stay moves to the fill tone (sections 6 to 8)                                                           | 33 today in 27 components; 19 after section 7; 8 recipe lines, 5 moved in section 8                                                         |
| `border.card`            | unchanged, `transparent`                            | `gray.700` #2B2A36 to `transparent`        | P1: the dark card edge goes; dark card on dark page is a 1.09 step (section 4)                                                                                   | 4 in card, chat, node, table                                                                                                                |
| `border.disabled`        | `gray.200` #E3E2DC to `transparent`                 | `gray.700` #2B2A36 to `transparent`        | P1: a disabled control has no edge either; its fill, its text and the lack of hover mark it                                                                      | 5 in button, checkbox, file-upload, input, radio                                                                                            |
| `action.primary`         | `violet.600` #7A22C7 to `gray.900` #16151D          | `violet.400` #B07FEE to `gray.100` #F2F1EC | P6 a calm primary action in ink (approved, comment 10929)                                                                                                        | 5 in button, resizable, slider; 4 after section 7 (checkbox leaves)                                                                         |
| `action.primary-hover`   | `violet.700` #6B22B0 to `gray.700` #2B2A36          | `violet.300` #C49AF2 to `white` #FFFFFF    | P6: hover moves toward the ground                                                                                                                                | 1 in button                                                                                                                                 |
| `action.primary-press`   | `violet.900` #3F1366 to `gray.950` #060509          | `violet.500` #9A63E0 to `gray.200` #E3E2DC | P6: press moves away from hover                                                                                                                                  | 1 in button                                                                                                                                 |
| `shape.media.radius`     | `radius.12` to `radius.16`                          | same                                       | P4 concentric radii (section 9)                                                                                                                                  | 10 in featured-icon, file-upload, menu, minimap, nav-item, shelf, textarea, toast, toolbar, tooltip; 3 recipe lines                         |
| `shape.container.radius` | `radius.16` to `radius.24`                          | same                                       | P4 (section 9)                                                                                                                                                   | 11 in alert, calendar, card, chat, direction, popover, prompt, table, taskbar, tile; 1 recipe line                                          |
| `type.numeral.lg`        | `fontWeight` `font.weight.500` to `font.weight.400` | same                                       | P7 numerals that lead are light (section 10)                                                                                                                     | 1 in tile                                                                                                                                   |
| `type.numeral.md`        | `fontWeight` `font.weight.500` to `font.weight.400` | same                                       | P7                                                                                                                                                               | 1 in card                                                                                                                                   |

Five more light values move to the neutral ramp of section 2 and nothing else about them changes (their dark values stay): `surface.canvas` `gray.50` #F4F4F0 to `neutral.50` #F4F4F4, `surface.raised` `gray.25` #FCFCFA to `neutral.25` #FCFCFC, `surface.board` `gray.100` #F2F1EC to `neutral.100` #F1F1F1, `surface.disabled` `gray.200` #E3E2DC to `neutral.200` #E2E2E2, and `action.primary-disabled` `gray.300` #C6C5CC to `neutral.300` #C6C6C6 (design R1-B, the owner's decision of 2026-12-02). Professional and Friendly restate no `surface.board` (a Studio chrome token, never inside a customer boundary), so their light board follows to #F1F1F1; every other value of theirs is as it was.

Unchanged on purpose: `surface.card`, `surface.selected`, `surface.inverse`, every `text.*`, `border.strong`, `border.error`, `action.intent*`, `action.destructive*`, `selection.*`, `focus.*`, `brand.*`, every locked group, `elevation.*` (shadows wait for the rim in round 2), `shape.control.radius`, `shape.overlay.radius`, `shape.check.radius`, `shape.round.radius`.

Description edits in `semantic.json`, same PR: `surface.sunken` ("The nested level inside a card and the fill of every control: inputs, secondary buttons, checks, tags, tracks, wells and headers. Light is one step darker than paper, dark one step lighter than the card (ORV-322)"), `surface.hover`, `surface.raised` (drop "so a control inside keeps 3.0"; say "a control's fill reads one step lighter in dark"), `border.control` ("The resting outline of a control: none in the Studio sets (ADR 0024); a customer palette sets it and its palette gate keeps it at 3.0"), `border.control-hover` ("The light hairline: a control or card on hover, and at rest on a checkbox, a radio, an off switch track, a slider track and a drop zone"), `border.subtle`, `border.card`, `border.disabled` ("none since ORV-322"), `surface.disabled` ("A disabled ground one step beyond the fill. No recipe reads it: a disabled control keeps its rest fill, surface.sunken (ORV-322, uil-disabled-1)"), `action.primary` ("The one primary action per view: ink in the Studio, the brand's action in a profile"), and `focus.ring` (its tie moves, section 11).

`$extensions.orivilo.contrast`: `border.control` and `border.control-hover` keep `against: surface.card` and take `floor: null` (as `action.intent` does), so the declared-pair path of `semanticPairs` stops adding them; `BOUNDARY_RULES` names them instead (section 13).

## 4. The surface ladder

### 4.1 Values, neutral and orivilo (orivilo restates no surface)

| Level            | Token              | Light                 | Dark               | Sits on            | Step to what it sits on (exact)                |
| ---------------- | ------------------ | --------------------- | ------------------ | ------------------ | ---------------------------------------------- |
| Board            | `surface.board`    | `neutral.100` #F1F1F1 | `gray.950` #060509 | the window         | n/a                                            |
| L0 page          | `surface.canvas`   | `neutral.50` #F4F4F4  | `gray.900` #16151D | the window         | n/a                                            |
| L1 card          | `surface.card`     | `white` #FFFFFF       | `gray.800` #1E1D26 | L0                 | 1.100 light, 1.086 dark                        |
| L1 node          | `surface.card`     | as card               | as card            | the board          | 1.129 light, 1.218 dark                        |
| L2 nested, fill  | `surface.sunken`   | `neutral.150` #EAEAEA | `gray.750` #25242E | L1                 | 1.203 light, 1.089 dark                        |
| L2 fill on page  | `surface.sunken`   | same                  | same               | L0                 | 1.094 light, 1.182 dark                        |
| L3 tile          | `surface.card`     | `white` #FFFFFF       | `gray.800` #1E1D26 | L2                 | 1.203 light, 1.089 dark                        |
| Overlay          | `surface.raised`   | `neutral.25` #FCFCFC  | `gray.800` #1E1D26 | anything, shadowed | 1.03 on a card in light, 1.00 in dark          |
| Fill in overlay  | `surface.sunken`   | same                  | same               | overlay            | 1.17 light, 1.089 dark                         |
| Hover (state)    | `surface.hover`    | `neutral.200` #E2E2E2 | `gray.700` #2B2A36 | L1, L0, L2         | on L2: 1.077 light, 1.085 dark                 |
| Disabled (state) | `surface.disabled` | `neutral.200` #E2E2E2 | `gray.700` #2B2A36 | any                | read by no recipe: a disabled control keeps L2 |
| Selected (state) | `surface.selected` | `violet.50`           | `violet.950`       | L1                 | unchanged                                      |

The floor between two adjacent ladder steps (the spec's open point D1) is **1.07, exact ratio**. It holds for card on page and fill on card under every set in both modes; the lowest is Professional's light card on page, 1.074, where its light `border.card` also marks the card. Hover, disabled and selected are states, not steps (the spec's rule `uil-layer-1`); in the Studio sets the hover step on the fill is held at the same 1.07 so a hovered secondary button shows.

### 4.2 Which level a component sits on

- L0 page: Studio pages, ghost buttons, nav items, breadcrumbs, page and section headers, the present board's ground.
- L1 card: Card, Table, Inspector, CanvasChat, Alert, EmptyState, prompt, TaskBar, TopNavigation's bar, the node body. A card never sits inside a card; a block inside a card is L2.
- L2 nested and fill: the table header row, the node header, the chat question bubble, the minimap, wells, and the fill of every control (input, textarea, select and combobox triggers, input group, password input, secondary button, checkbox, radio, tag, badge, kbd, toggle-group track, tabs count). A control sits on L0, L1 or an overlay, never directly on L2 (the placement rule of section 5).
- L3 tile: the card value on L2. Today: the pressed item of a toggle group, the hovered remove button of a tag. Round 3 adds the number tile.
- Overlay: menus, the Select and Combobox listboxes, Popover, Dialog, ConfirmDialog, Sheet, CommandMenu, Calendar, the node group frame. It keeps the card value and is separated by `elevation.overlay` and, until round 2's rim, a fill-tone edge (section 6).

### 4.3 The three hand-made profiles

| Set          | Light: page, card, fill, hover        | Dark: page, card, fill, hover              | card/page L, D | fill/card L, D | hover/fill L, D |
| ------------ | ------------------------------------- | ------------------------------------------ | -------------- | -------------- | --------------- |
| professional | slate.50, white, slate.100, slate.100 | slate.900, slate.800, slate.950, slate.700 | 1.074, 1.369   | 1.196, 1.651   | 1.00, 2.47      |
| friendly     | cream.50, white, cream.100, cream.100 | cream.900, cream.800, cream.950, cream.700 | 1.077, 1.366   | 1.174, 1.636   | 1.00, 2.45      |
| orivilo      | as neutral                            | as neutral                                 | as neutral     | as neutral     | as neutral      |

The two hand-made directions keep their surface values: a darker light hover breaks their own pairs (Professional `text.secondary` on `slate.200` 3.9, Friendly `focus.ring` on any darker cream 2.9), and a lighter dark fill breaks locked pairs they cannot restate (`status.locked` gray.400 on a lighter slate 4.2, `feedback.danger.fg` on it 4.2). So in their light mode hover equals the fill, and the hover cue on a filled control is the hairline (section 5); in dark the fill stays a well. That is their own values under the same rule, as section 21 point 6 records.

## 5. Controls once the neutral outline goes

Ratios are neutral; a dash means "same as the row above". "On nested" is a control placed directly on L2, which the placement rule below rules out; the column shows what happens if it happens anyway.

| Control                                                                   | What separates it from its ground                                | On page L, D        | On card L, D        | On nested L, D      |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------- | ------------------- | ------------------- |
| Input, textarea, select and combobox trigger, input group, password input | Fill `surface.sunken` (`input.bg`); no edge (`input.border`)     | 1.09, 1.18          | 1.21, 1.09          | 1.00: label only    |
| Secondary button                                                          | Fill `surface.sunken` (`button.secondary.bg`); no edge           | -                   | -                   | 1.00: label only    |
| Checkbox                                                                  | Fill `surface.sunken` plus hairline `border.control-hover`       | hairline 1.55, 2.67 | hairline 1.71, 2.46 | hairline 1.42, 2.26 |
| Radio                                                                     | -                                                                | -                   | -                   | -                   |
| Switch (off)                                                              | Track filled `border.control-hover`, thumb `surface.card`        | track 1.55, 2.67    | track 1.71, 2.46    | track 1.42, 2.26    |
| Slider                                                                    | Track filled `border.control-hover`; range and thumb edge in ink | -                   | -                   | -                   |
| File upload zone                                                          | Dashed edge `border.control-hover`                               | 1.55, 2.67          | 1.71, 2.46          | 1.42, 2.26          |
| Tag                                                                       | Fill `surface.sunken`; no edge                                   | 1.09, 1.18          | 1.21, 1.09          | 1.00: text only     |
| Node                                                                      | `surface.card` on `surface.board`; no edge                       | n/a                 | n/a                 | board: 1.13, 1.22   |

States, as tokens (neutral values; profiles use their own):

| Control          | Hover                                               | Focus (unchanged)                     | Error (unchanged)                       | Selected or on                                                          | Disabled                                                        |
| ---------------- | --------------------------------------------------- | ------------------------------------- | --------------------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------- |
| Input family     | hairline `border.control-hover` appears             | edge `focus.ring` 1 px plus 3 px halo | edge `border.error`, kept while focused | n/a                                                                     | fill `surface.sunken`, edge none, text and hint `text.disabled` |
| Secondary button | fill `surface.hover`, hairline appears              | same                                  | n/a                                     | press: fill `surface.hover`                                             | fill as rest, edge none, text `text.disabled`                   |
| Checkbox         | edge `border.strong` (ink)                          | same                                  | edge `border.error`                     | fill `selection.fg`, glyph `selection.bg` (violet, as radio and switch) | fill `surface.sunken`, edge none, glyph `text.disabled`         |
| Radio            | edge `border.strong`                                | same, inner line when checked         | edge `border.error`                     | fill `surface.selected`, edge and dot `selection.fg` (unchanged)        | fill `surface.sunken`, edge none, dot `text.disabled`           |
| Switch           | off track `border.strong`; on: edge `border.strong` | same                                  | edge `border.error`                     | track `selection.fg`, thumb `selection.bg` (unchanged)                  | track `surface.sunken`, thumb `text.disabled`                   |
| Slider           | unchanged                                           | ring on the thumb                     | n/a                                     | range `action.primary` (ink)                                            | unchanged                                                       |
| File upload      | unchanged                                           | the Choose button's own focus         | edge `border.error` (dashed)            | n/a                                                                     | edge none (`border.disabled`), text and button say it           |
| Tag              | hairline `border.control-hover`                     | the remove button's ring              | n/a                                     | fill `surface.selected`, edge `selection.fg` (unchanged)                | fill `surface.sunken`, text `text.disabled`                     |
| Node             | hairline `border.control-hover`                     | unchanged                             | edge `border.error`                     | `canvas.selection` edge and inner line (unchanged)                      | n/a                                                             |

**Disabled** (`uil-disabled-1`, design R1-A): a disabled control keeps its rest fill, drops its edge and its hover, and takes `text.disabled` for its label, glyph, dot or thumb at 3.0 or more on that fill (3.095 under neutral, 3.046 Professional and 3.116 Friendly in light; 4.116 and above in dark). The ghost and link buttons and the toggle item follow with `text.disabled` as well; the primary, intent and destructive buttons keep `action.primary-disabled` with a `text.secondary` label, since `text.disabled` there is under 3.0. The 13 tokens that change are listed in design R1-A.2 and held by `tokens.test.ts`.

**Placement.** A text field, a secondary button or a tag never sits directly on L2 in round 1. Round 3's nested-panel pattern gives a control on a nested panel the tile value. Known places today that hold a control on L2: none in the components' own stories; the table header's select-all checkbox sits on the header band and keeps its hairline. The designer's round 2 sweep lists any other case it finds.

The checked checkbox moves from the action colour to the selection colour: with `action.primary` in ink, a checked checkbox would be ink while a checked radio and an on switch are violet. The selection pair (`selection.fg` with `selection.bg` on it) is 7.45 light and 5.12 dark, and the checked box on the page is 7.68 light and 6.14 dark.

## 6. Table, menu and toolbar after round 1, and the temporary values

- **Table.** A white card (dark `gray.800`) with radius 24 and no outer edge; the header row on the fill band (`table.header-bg`, `surface.sunken`); rows on the card with a 1 px line in the fill tone between them; hover on the fill tone; a selected row in `surface.selected` with its `selection.fg` text. Without a line, a wide compact table loses its row track, and row tiles do not exist until round 3, so `table.row-border` takes `surface.sunken` (1.21 on white, 1.09 dark) as a **temporary value**. Round 3's row tiles set it to `{border.subtle}` and add the row ground and gap.
- **Menu** (DropdownMenu, ContextMenu, CanvasContextMenu, the Select and Combobox listboxes, CommandMenu). The overlay ground with radius 24, options radius 16 (24 less the 8 px padding, exactly concentric), `elevation.overlay` under it, separators as space only (the 12 px above and below stay). In dark the menu has the card's value, so over a card only the shadow would separate it; `menu.border`, `popover.border`, `dialog.border`, `command.border` and `side-sheet.border` take `surface.sunken` as a **temporary value**: a fill-tone edge (1.17 on white, 1.09 on the dark card). Round 2's rim replaces all five and sets them to `{border.subtle}`.
- **Toolbar** (NodeToolbar, CanvasControls, TaskBar, BlockLibrary's shelf). The card value on the board or a preview, glass as today, radius 16, shadow `elevation.overlay`, no edge: on the board the step is 1.13 light and 1.22 dark, so no temporary value is needed. Its separators go to space.

Permanent fill-tone lines (not temporary; each keeps a line because its job is the line): `separator.line` (the spec's exception 6 of `uil-edge-1`, open question Q8), `resizable.handle` (a handle must be found), `node.swatch-border` (a white swatch on a white node), `direction.preview-border` (the frame where a customer preview starts), and in recipes the present board's own hairline and its dot grid (section 8). The stage's page bounds (ORV-290 row 28) are a permanent line too, but in the light hairline `border.control-hover`, not the fill tone: `surface.sunken` is the stage's own ground, so the line could not be seen (ORV-322 comment 10939).

## 7. Component token edits

Each edit is where the semantic change is wrong for that component. All still reference a semantic token.

| #   | Component token             | Old                      | New                      | Why                                                                                                                     |
| --- | --------------------------- | ------------------------ | ------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| 1   | `input.bg`                  | `{surface.card}`         | `{surface.sunken}`       | The field is found by its fill once its edge is none; on a card the card value would hide it                            |
| 2   | `button.secondary.bg`       | `{surface.card}`         | `{surface.sunken}`       | Same; the spec's rule `uil-action-1`: a soft tonal fill, no outline                                                     |
| 3   | `button.secondary.bg-press` | `{surface.sunken}`       | `{surface.hover}`        | The rest fill is now `surface.sunken`; press keeps a visible change. Light press equalled hover before too              |
| 4   | `checkbox.bg`               | `{surface.card}`         | `{surface.sunken}`       | As 1                                                                                                                    |
| 5   | `checkbox.border`           | `{border.control}`       | `{border.control-hover}` | A 16 px box on a 1.08 fill step is hard to find; the light hairline stands in for the rim until round 2 (section 21, 3) |
| 6   | `checkbox.border-hover`     | `{border.control-hover}` | `{border.strong}`        | Hover needs a change from the hairline; ink is what `radio.border-checked-hover` already uses                           |
| 7   | `checkbox.bg-checked`       | `{action.primary}`       | `{selection.fg}`         | Checked is a selection, as on radio and switch; with ink actions the action colour would split the three                |
| 8   | `checkbox.fg-checked`       | `{text.on-action}`       | `{selection.bg}`         | The glyph on the selection fill; the pair is the 4.5 selection pair                                                     |
| 9   | `radio.bg`                  | `{surface.card}`         | `{surface.sunken}`       | As 1                                                                                                                    |
| 10  | `radio.border`              | `{border.control}`       | `{border.control-hover}` | As 5                                                                                                                    |
| 11  | `radio.border-hover`        | `{border.control-hover}` | `{border.strong}`        | As 6                                                                                                                    |
| 12  | `switch.track`              | `{border.control}`       | `{border.control-hover}` | The off track is a filled shape; `border.control` is none in the Studio, and the hairline tone is the light grey track  |
| 13  | `switch.track-hover`        | `{border.control-hover}` | `{border.strong}`        | Hover must differ from the new rest; the thumb stays at 17.0 on it                                                      |
| 14  | `slider.track`              | `{border.control}`       | `{border.control-hover}` | As 12; a customer palette keeps its track at 3.0 through its own hairline role                                          |
| 15  | `file-upload.zone-border`   | `{border.control}`       | `{border.control-hover}` | The dashed edge is the zone's shape; it stays, light                                                                    |
| 16  | `node.border-empty`         | `{border.control}`       | `{border.control-hover}` | The dashed frame of an empty node is its shape on the board                                                             |
| 17  | `tag.border-hover`          | `{border.control}`       | `{border.control-hover}` | A mid grey hover edge would be the dark line O3 rules out                                                               |
| 18  | `shelf.tile-bg`             | `{surface.card}`         | `{surface.sunken}`       | A block tile on the shelf (card value) loses its edge; the fill finds it                                                |
| 19  | `table.row-border`          | `{border.subtle}`        | `{surface.sunken}`       | Temporary until round 3 (section 6)                                                                                     |
| 20  | `menu.border`               | `{border.subtle}`        | `{surface.sunken}`       | Temporary until round 2's rim (section 6)                                                                               |
| 21  | `popover.border`            | `{border.subtle}`        | `{surface.sunken}`       | Temporary until round 2's rim (section 6)                                                                               |
| 22  | `dialog.border`             | `{border.subtle}`        | `{surface.sunken}`       | Temporary until round 2's rim (section 6)                                                                               |
| 23  | `command.border`            | `{border.subtle}`        | `{surface.sunken}`       | Temporary until round 2's rim (section 6)                                                                               |
| 24  | `side-sheet.border`         | `{border.subtle}`        | `{surface.sunken}`       | Temporary until round 2's rim (section 6)                                                                               |
| 25  | `skeleton.bg`               | `{border.subtle}`        | `{surface.sunken}`       | A fill that borrowed a border token; a fill reads a surface                                                             |
| 26  | `avatar.bg`                 | `{border.subtle}`        | `{surface.sunken}`       | A fill that borrowed a border token; a fill reads a surface                                                             |
| 27  | `progress.track`            | `{border.subtle}`        | `{surface.sunken}`       | A fill that borrowed a border token; a fill reads a surface                                                             |
| 28  | `featured-icon.neutral.bg`  | `{border.subtle}`        | `{surface.sunken}`       | A fill that borrowed a border token; a fill reads a surface                                                             |
| 29  | `separator.line`            | `{border.subtle}`        | `{surface.sunken}`       | A line that must stay (section 6)                                                                                       |
| 30  | `resizable.handle`          | `{border.subtle}`        | `{surface.sunken}`       | A line that must stay (section 6)                                                                                       |
| 31  | `node.swatch-border`        | `{border.subtle}`        | `{surface.sunken}`       | A line that must stay (section 6)                                                                                       |
| 32  | `direction.preview-border`  | `{border.subtle}`        | `{surface.sunken}`       | A line that must stay (section 6)                                                                                       |

32 component tokens. Nothing else in `component.json` changes; `input.border`, `button.secondary.border` and `shelf.tile-border` keep `{border.control}` on purpose, so a customer palette keeps their outline (ADR 0024 decision 3). `card.border-hover`, `input.border-hover`, `button.secondary.border-hover`, `node.border-hover` and `calendar.day-hover-edge` keep `{border.control-hover}` and become the light hairline by the semantic change.

Component descriptions that state the old look change with the value: `progress.track`, `skeleton.bg`, `separator.line`, `switch.*` (the table of `control-tokens-1`), `chat.border`, `card.border`.

## 8. Recipe edits

Six lines in `src/recipes/recipes.css` read a semantic name directly and change name only (no raw value):

| Line at base | Rule                                                                | Today                      | Round 1                          | Why                                                                                                                                                                                            |
| ------------ | ------------------------------------------------------------------- | -------------------------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1528         | `[data-stage] [data-art-frame]::after`                              | `var(--ds-border-subtle)`  | `var(--ds-border-control-hover)` | The page bounds on the stage stay (ORV-290 row 28: a near white page on a near white stage); `surface.sunken` is the stage's own ground, so the line could not be seen (ORV-322 comment 10939) |
| 1535         | `[data-stage] [data-art-frame]` `--_page-line-colour`               | `var(--ds-border-subtle)`  | `var(--ds-border-control-hover)` | Same, for pages of rounded tiles; `surface.sunken` is the stage's own ground, so the line could not be seen (ORV-322 comment 10939)                                                            |
| 2229         | `.ds-board[data-variant="present"]` border                          | `var(--ds-border-subtle)`  | `var(--ds-surface-sunken)`       | The present board's own hairline on a paper page (ORV-274 row 7)                                                                                                                               |
| 2233         | `.ds-board[data-variant="present"]` `--xy-background-pattern-color` | `var(--ds-border-subtle)`  | `var(--ds-surface-sunken)`       | The dot grid would vanish; dots are decoration, the fill tone keeps them faint                                                                                                                 |
| 6295         | `.ds-evidence-quote__text` start line                               | `var(--ds-border-control)` | `var(--ds-border-control-hover)` | The quote mark stays, light                                                                                                                                                                    |
| 6603         | `.ds-section-header[data-divider]`                                  | `var(--ds-border-subtle)`  | `var(--ds-surface-sunken)`       | `data-divider` asks for a line on purpose, like Separator                                                                                                                                      |

Left on `var(--ds-border-subtle)`, so transparent from round 1: the present-board node hairline (line 2869; the node keeps its card tone on paper, 1.10 light, 1.09 dark), the node source chip (2849; it has a shadow) and the present port label (3026; a card chip on paper). Section 21 point 8 records the node hairline.

One rule is added in round 1, the placeholder of a disabled field (design R1-A.3: `.ds-control:disabled::placeholder`, `.ds-control[data-disabled] [data-placeholder]` and `.ds-input-group[data-disabled] .ds-input-group__input::placeholder` read `--cmp-input-fg-disabled`, after the disabled control block); no other recipe gains a selector, a state or a property. The read-only control rule (transparent edge and ground) stays and still reads as text.

## 9. Radii

| Level            | Token                    | Neutral and orivilo | Professional (crisp, unchanged) | Friendly (soft) |
| ---------------- | ------------------------ | ------------------- | ------------------------------- | --------------- |
| Overlay          | `shape.overlay.radius`   | 24 (unchanged)      | 16                              | 32 (unchanged)  |
| Container        | `shape.container.radius` | 16 to **24**        | 12                              | 20 to **32**    |
| Nested and media | `shape.media.radius`     | 12 to **16**        | 8                               | 16 to **20**    |
| Small rectangle  | `shape.check.radius`     | 4 (unchanged)       | 4                               | 6 (unchanged)   |
| Control, pill    | `shape.control.radius`   | 999 (unchanged)     | 6                               | 999 (unchanged) |
| Round            | `shape.round.radius`     | 999 (unchanged)     | 999                             | 999             |

- Order (the spec's rule `uil-radius-1`): overlay ≥ container ≥ media ≥ check, under every set; controls 999 except Professional's crisp 6, which `Profile.validate` allows for `crisp`.
- Concentric: a menu at 24 with 8 px padding holds options at 16 (exact); a toolbar at 16 with 8 px padding holds pill buttons. A nested panel inside a card's 24 px padding takes 16, one level down rather than 24 less 24; the rule is "one level smaller", not "outer less inset", where the inset is larger than the step.
- Tile level (round 3): no token yet; round 3 adds `shape.tile.radius` (section 20).
- Which tokens take which: container is card, tile (bento), table, popover, prompt, direction sample and preview, taskbar, chat composer, alert, calendar. Overlay is dialog, menu, node, group, command, shelf, chat, chat question. Media is toolbar, toast, tooltip, nav-item row, menu option, textarea, minimap, shelf tile, file upload, featured icon.
- `Profile.validate` (`src/profiles/model.ts`) checks the bands of the shape decision. The base container moves to 24, and orivilo (decision `rounded`, no shape override) inherits it, so the bands move: `rounded` is pill controls and container **16 to 24** (was 12 to 16); `soft` is pill controls and container **at least 28** (was at least 20); `crisp` is unchanged (control at most 8, container at most 12). Friendly takes container 32 and media 20 so `soft` stays rounder than `rounded`. This is a contract rule change; no decision value, vocabulary or fingerprint changes (section 17).

## 10. Typography

- `type.numeral.lg` (40 / 1) and `type.numeral.md` (32 / 1) go from weight 500 to 400 (P7, the mock's numerals at 400). Inter and Sarabun carry 400 (`WEIGHTS_BY_FAMILY` in `profiles.test.ts`). Sizes stay until round 3's stat tile decides them.
- Headings stay 500 in every set; the two-tone heading is a pattern (round 3), with no token: lead part `text.primary`, rest `text.secondary`, same size and weight.
- Thai: `type.numeral.*` keeps `font.letter-spacing.tight` (-0.02em), which the recipes apply to Latin digits only (DESIGN.md §3.3); no token in round 1 adds letter-spacing or text-transform, and the face tests of `profiles.test.ts` stay.

## 11. Actions

- Neutral (the Studio): primary in ink. Light `gray.900` fill with `text.on-action` white (18.1 rest, 14.1 hover on `gray.700`, 20.3 press on `gray.950`); dark `gray.100` fill with `text.on-action` `gray.900` (16.0 rest, 18.1 hover on white, 14.0 press on `gray.200`). Against the page and the card: 16.4 and 18.1 light, 16.0 and 14.7 dark. Disabled stays `gray.300` / `gray.700`.
- `action.intent` (lime, Studio-scoped) and `text.on-intent` do not change: lime is still the one Intent Engine button; inside a profile boundary it still renders as the profile's primary action (`STUDIO_REMAP`).
- Violet stays for `text.link`, `text.brand`, `focus.ring`, `selection.*`, `brand.signature`, `brand.dot-small`, and round 3's emphasis surface.
- `focus.ring` keeps its values (violet.600 / violet.400). Two ties the ink action breaks, both owner decisions, both test-enforced:
  - ORV-118 (comment 10336, DESIGN.md §2 and §8): `brand.signature` and `action.primary` share one value under neutral (`tokens.test.ts`, "the violet signature"). New statement: the signature stays violet and reaches its primitive directly; the neutral action is ink; no component reads both.
  - ORV-192 row 9 (comment 10403): `focus.ring` is the primitive of `action.primary` in every set (`profiles.test.ts`). New statement: `focus.ring` is the profile's brand hue: under neutral the primitive of `brand.signature`; under every profile and brand profile the primitive of its `action.primary`. The customer palette rule that `focus.ring` takes the set's `action.primary` (ADR 0021, `color-palette.ts`) is unchanged.
- The owner approved the ink action (comment 10929), so these two statements change with round 1. ADR 0024 records only the contrast rule; ADR 0025 (`docs/adr/0025-studio-primary-action-in-ink.md`) records the ink action and the two owner rules it replaces.
- One primary action per view (DESIGN.md §6) holds. Dark mode keeps lime at one button and the primary light, so it does not become near black with an acid accent (DESIGN.md §9 item 1).

## 12. Profiles

Rule for all three: restate only what the set's own ramp must express under the same principles; inherit the rest. Customer palettes are not hand-made profiles and are not edited (ADR 0024 decision 3).

### 12.1 orivilo (`src/profiles/source/orivilo.json`)

| Token                  | Today                                       | Round 1                                                       | Why                                                                                                                                 |
| ---------------------- | ------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `action.primary`       | inherited                                   | restate `violet.600` / `violet.400`                           | ORIVILO's brand as a customer would get it keeps the brand spec's violet action (brand spec 1.1 §5); the ink action is the Studio's |
| `action.primary-hover` | inherited                                   | restate `violet.700` / `violet.300`                           | same                                                                                                                                |
| `action.primary-press` | inherited                                   | restate `violet.900` / `violet.500`                           | same                                                                                                                                |
| everything else        | 10 identity tokens restated, rest inherited | unchanged: borders, surfaces, radii, numerals follow the base | ORIVILO's own UI principles                                                                                                         |

13 overrides (was 10). `orivilo.test.ts` row 1 "overrides exactly the ten identity tokens" becomes "the ten identity tokens and the three action tokens". Row 7 (where orivilo departs from the brand spec) gains three colour rows: `border.control/light` (brand spec #85838F, now transparent) as d-11, `border.subtle/light` (brand spec #E3E2DC, now transparent) as d-12 and `surface.canvas/light` (brand spec #F4F4F0, now the Studio's #F4F4F4, since orivilo restates no surface) as d-13, since d-5 to d-10 already exist there for type, shape and space; `action.*` keep matching. The ORV-52 spec's diff table, which the test's `COLOUR_DIFFS` mirrors, needs the same three rows, and its row d-9 (radius) now renders media 16 and container 24 (section 22).

### 12.2 professional (`src/profiles/source/professional.json`, decisions crisp, bordered)

| Token                  | Today                     | Round 1                         | Why                                                                                                                                                                             |
| ---------------------- | ------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `border.control`       | `slate.500` / `slate.500` | drop the override (transparent) | Same principle as the base                                                                                                                                                      |
| `border.control-hover` | `slate.600` / `slate.400` | `slate.300` / `slate.600`       | The light hairline in its own ramp, as `gray.300` / `gray.600` in the base                                                                                                      |
| `border.subtle`        | `slate.200` / `slate.700` | drop the override (transparent) | Dividers go                                                                                                                                                                     |
| `border.disabled`      | `slate.200` / `slate.700` | drop the override (transparent) | As the base                                                                                                                                                                     |
| `border.card`          | `slate.200` / `slate.700` | **kept**                        | Its decision `bordered` needs a visible light `border.card` (`Profile.validate`); `slate.200` is light, not dark (O3). Conflicts with the spec's rule `uil-edge-1` (section 22) |
| surfaces, shapes       | as today                  | unchanged                       | Section 4.3: no darker light hover and no lighter dark fill fits its own and the locked pairs                                                                                   |

40 semantic overrides (was 43) plus 24 own primitives: 64 (was 67).

### 12.3 friendly (`src/profiles/source/friendly.json`, decisions soft, flat)

| Token                    | Today                     | Round 1                         | Why                                                 |
| ------------------------ | ------------------------- | ------------------------------- | --------------------------------------------------- |
| `border.control`         | `cream.500` / `cream.500` | drop the override (transparent) | As the base                                         |
| `border.control-hover`   | `cream.600` / `cream.400` | `cream.300` / `cream.600`       | Light hairline in its own ramp                      |
| `border.subtle`          | `cream.200` / `cream.700` | drop the override               | As the base                                         |
| `border.card`            | transparent / `cream.700` | drop the override               | As the base; `flat` still holds (light transparent) |
| `border.disabled`        | `cream.200` / `cream.700` | drop the override               | As the base                                         |
| `shape.media.radius`     | `radius.16`               | `radius.20`                     | Section 9: soft stays rounder than rounded          |
| `shape.container.radius` | `radius.20`               | `radius.32`                     | Section 9, and the new `soft` band (at least 28)    |
| surfaces                 | as today                  | unchanged                       | Section 4.3                                         |

39 semantic overrides (was 43) plus 36 own primitives: 75 (was 79). Refining Professional to `soft` borrows Friendly's new shape group and passes the new band (`refine.test.ts` unchanged).

### 12.4 What the profile tests assert after the change

- `profiles.test.ts`: every shipped profile validates (with the new bands); at least 30 overrides (40 and 39); locked groups untouched; `shape.round.radius` not overridden; action, canvas and control radius still differ; `focus.ring` per the new statement of section 11; type weights with `type.numeral.*` in the 400 list; the face tests unchanged; profile CSS matches its source.
- `orivilo.test.ts`: as section 12.1; row 2 (every pair meets its floor under orivilo) passes with the boundary pairs reported; row 3 unchanged; rows 4 to 6 unchanged (decisions unchanged).
- `contrast-pairs.test.ts` and `recipes.test.ts`: every floored pair passes under all four sets in both modes (simulated: 0 failures); the lowest floored semantic pair stays `focus.ring` on `surface.sunken`, Friendly light, 3.1.
- A new ladder test (section 13.6) and radius-order test.

## 13. Contrast: the relaxed rule, the pairs and the counts

### 13.1 The rule

ADR 0024. Relaxed, no floor, in the four Studio sets: the resting and hovered boundary of a control or container. Kept: every text pair at 4.5; focus; the error edge; the selection edge; every other non-text pair that carries meaning. A runtime customer palette keeps its boundary floor through the unchanged palette gate.

### 13.2 Semantic pairs (`contrast-pairs.ts`)

| Rule today                                                                                        | Round 1                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `border.control`, `border.control-hover`, `border.strong`, `border.error` on canvas and card at 3 | Split: `border.strong`, `border.error` on canvas and card stay at 3; `border.control`, `border.control-hover` on canvas and card move to `BOUNDARY_RULES` |
| Every other rule                                                                                  | Unchanged                                                                                                                                                 |

- `BOUNDARY_RULES` is new: `[{ fg: ["border.control", "border.control-hover"], on: ["surface.canvas", "surface.card"] }]`, 4 pairs. `checkContrast(sets, { boundary })` takes `"report"` for `CONTRAST_SETS` and `"floor"` (3.0) for a palette profile; `unexplainedColours` counts a boundary pair as covered.
- `EXEMPT` reasons for `border.subtle`, `border.card`, `border.disabled` change to "none in the Studio sets since ORV-322" wording; no entry is added or removed.
- No text pair is added to `PAIR_RULES`: adding `text.placeholder` on `surface.sunken` would add two pairs whose sides are both palette roles, which would change `PALETTE_PAIRS`, the customer gate. The placeholder on the new fill is held by the recipe pair `control | placeholder` (`input.placeholder` on `input.bg`), which section 13.5 puts into `pnpm contrast`.
- Coupling to the customer gate: `color-node-contrast.test.ts` "the node's roles and pairs match the contract" compares `PALETTE_PAIRS` with `semanticPairs(tokens)` limited to roles. It changes to `semanticPairs` plus `BOUNDARY_RULES` at floor 3. `PALETTE_PAIRS` (29 at 4.5, 15 at 3) and `color-palette.ts` do not change.

### 13.3 Recipe pairs (`pairs.ts`): the 26 boundary slots

`RECIPE_PAIRS` keeps 334 floored pairs (209 text, 125 non-text); a new export `BOUNDARY_RECIPE_PAIRS` holds these 26, each with no floor. Where the old foreground is now transparent, the slot is rewritten to what draws the boundary now, so its printed ratio means something.

| #   | Recipe and slot (new name where it changes) | Round 1 pair                                            | Was                                          |
| --- | ------------------------------------------- | ------------------------------------------------------- | -------------------------------------------- |
| 1   | button, secondary fill on card              | `button.secondary.bg` on `ds:surface.card`              | secondary edge: border on bg                 |
| 2   | control, fill on card                       | `input.bg` on `ds:surface.card`                         | edge: `input.border` on `input.bg`           |
| 3   | control, fill on canvas                     | `input.bg` on `ds:surface.canvas`                       | edge on canvas                               |
| 4   | control, edge hover                         | `input.border-hover` on `input.bg`                      | same                                         |
| 5   | popover, control in popover                 | `input.bg` on `popover.bg`                              | `input.border` on `popover.bg`               |
| 6   | dialog, control in dialog                   | `input.bg` on `dialog.bg`                               | `ds:border.control` on `dialog.bg`           |
| 7   | checkbox, edge                              | `checkbox.border` on `checkbox.bg`                      | same                                         |
| 8   | checkbox, edge on canvas                    | `checkbox.border` on `ds:surface.canvas`                | same                                         |
| 9   | radio, edge                                 | `radio.border` on `radio.bg`                            | same                                         |
| 10  | radio, edge on canvas                       | `radio.border` on `ds:surface.canvas`                   | same                                         |
| 11  | switch, track on canvas                     | `switch.track` on `ds:surface.canvas`                   | same                                         |
| 12  | switch, track on card                       | `switch.track` on `ds:surface.card`                     | same                                         |
| 13  | switch, thumb                               | `switch.thumb` on `switch.track`                        | same                                         |
| 14  | card, hover edge                            | `card.border-hover` on `card.bg`                        | same                                         |
| 15  | table, checkbox on hover row                | `checkbox.border` on `table.row-hover`                  | `ds:border.control` on `table.row-hover`     |
| 16  | table, checkbox on selected row             | `checkbox.border` on `table.row-selected`               | `ds:border.control` on `table.row-selected`  |
| 17  | slider, track                               | `slider.track` on `ds:surface.card`                     | same                                         |
| 18  | shelf, tile fill                            | `shelf.tile-bg` on `shelf.bg`                           | tile edge: `shelf.tile-border` on `shelf.bg` |
| 19  | tag, hover edge                             | `tag.border-hover` on `ds:surface.card`                 | same                                         |
| 20  | chat, composer fill                         | `input.bg` on `chat.bg`                                 | composer edge: `input.border` on `chat.bg`   |
| 21  | file-upload, zone edge                      | `file-upload.zone-border` on `ds:surface.canvas`        | same                                         |
| 22  | file-upload, zone edge on card              | `file-upload.zone-border` on `ds:surface.card`          | same                                         |
| 23  | node, empty frame                           | `node.border-empty` on `board.bg`                       | same                                         |
| 24  | calendar, hover edge                        | `calendar.day-hover-edge` on `calendar.bg`              | same                                         |
| 25  | calendar, hover edge on hover               | `calendar.day-hover-edge` on `calendar.day-hover-bg`    | same                                         |
| 26  | calendar, hover edge on selected            | `calendar.day-hover-edge` on `calendar.day-selected-bg` | same                                         |

Every foreground of the 26 resolves through `surface.sunken`, `surface.card` or `border.control-hover`, which the guard of ADR 0024 decision 5 checks. Kept at their floor, among others: control focus, error, icon, placeholder and disabled text; checkbox glyph, filled on canvas and error; radio checked edges, dot and lines on checked; switch on track, on thumb, thumb on hover and press, error edges and ring; slider range and thumb edge; every port, edge, status and focus pair; file upload invalid edges; tag selected edge and remove focus; calendar selected edges and focus.

### 13.4 Worst-case text on the surfaces that change (neutral; profiles keep their surfaces)

| Text                                        | On `neutral.150` (light fill) | On `neutral.200` (light hover) | On `gray.750` (dark fill) |
| ------------------------------------------- | ----------------------------- | ------------------------------ | ------------------------- |
| `text.primary`                              | 15.06                         | 13.98                          | 13.55                     |
| `text.secondary`, `tertiary`, `placeholder` | 5.63                          | 5.23                           | 6.47                      |
| `text.link`, `selection.fg`                 | 7.04                          | 6.53                           | 6.75 link, 5.19 selection |
| `focus.ring` (non-text, 3.0)                | 6.06                          | 5.63                           | 5.19                      |
| `feedback.danger.fg`                        | 5.46                          | 5.08                           | 6.44                      |
| `feedback.warning.fg`                       | **4.51**                      | **4.19**                       | 7.23                      |
| `feedback.success.fg`                       | 5.20                          | 4.83                           | 7.54                      |
| `feedback.info.fg`                          | 6.01                          | 5.58                           | 7.06                      |

No contract pair falls under its floor. Two findings, solved in values or placement rather than by relaxing text: (a) `feedback.warning.fg` on the light fill is 4.502, right at the floor; no recipe puts warning text on a fill today, and none may without a pair. (b) Warning text on the light hover is 4.18; no recipe puts it there today. A hovered row that shows a warning word needs a pair before it ships; round 3's row tiles decide the row's hover ground with that pair listed.

### 13.5 What `pnpm contrast` prints

`scripts/check-contrast.ts` gains the recipe pairs and the two boundary lists, so the placeholder on the fill (the spec's row 10) and every relaxed slot (row 5) appear by name. Its last lines become:

```text
108 semantic pairs x 4 sets x 2 modes = 864 checks; 334 recipe pairs x 4 x 2 = 2672 checks; 0 under floor, 0 unexplained; lowest 3.1 (focus.ring on surface.sunken, friendly light)
4 semantic and 26 recipe boundary pairs x 4 x 2 = 240 reported with no floor (ADR 0024); no claim of WCAG 2.2 SC 1.4.11
```

Today it prints `112 pairs x 4 sets x 2 modes = 896 checks`. `recipes.test.ts` runs 2,672 floored checks (was 2,880) and resolves the 208 recipe boundary pairs without a floor; `contrast-pairs.test.ts` runs 864 (was 896) and resolves 32.

### 13.6 New and changed tests that hold the rule

- `contrast-pairs.test.ts`: `BOUNDARY_RULES` is exactly the two names on the two grounds (closed list); the 19 kept names of the spec's W3 keep floor 3 in `semantic.json` and appear in `semanticPairs` at 3 or more; every `PAIR_RULES` floor is 4.5 or 3; a broken value still fails (the two existing "the check" tests); the boundary line prints the ADR.
- `recipes.test.ts`: `BOUNDARY_RECIPE_PAIRS` is the closed list of section 13.3, in order; no foreground of it resolves through `focus.*`, `border.error`, `selection.*`, `feedback.*`, `action.*`, `brand.*`, `status.*`, `port.*`, `edge.*` or `canvas.selection` (a tripwire with one failing sample: moving `control | edge focus` into the list must fail); every token in both lists is read by a recipe.
- Ladder (`contrast-pairs.test.ts`): card on page and `surface.sunken` on card at least 1.07 exact under every set and mode; in neutral and orivilo, `surface.hover` on `surface.sunken` at least 1.07; a sample with `surface.sunken` light set to `color.neutral.100` #F1F1F1 fails (1.0269 on paper is not a step).
- Radius order (`profiles.test.ts`): overlay ≥ container ≥ media ≥ check under every set; control and round 999 except Professional's crisp control.
- `color-node-contrast.test.ts`: the coupling of section 13.2; the palette loop checks boundary pairs at 3.0.

## 14. DESIGN.md and the rules file

Line numbers at this branch's base (62008e2). The round 1 PR moves DESIGN.md from v1.76 to v1.77 with one change log line.

| File and line                       | Says today                                                                                                     | Changes to                                                                                                                                  |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| DESIGN.md 1                         | v1.76                                                                                                          | v1.77                                                                                                                                       |
| DESIGN.md 20                        | the shell must pass "contrast on real pairs in every mode"                                                     | text pairs and the kept non-text pairs in every mode; resting and hovered boundaries are reported, not floored (ADR 0024)                   |
| DESIGN.md 21                        | violet is "the same value as the one primary action (`action.primary`) in the base set"                        | violet is the signature, links, focus and selection; the primary action is ink in the Studio and the brand's action in a profile; lime once |
| DESIGN.md 22                        | "borderless white cards", "big numerals set in the body face at weight 500", "a white card on the warm canvas" | borderless cards on a tonal ladder, numerals at weight 400, a white card on the neutral canvas (grey with no hue)                           |
| DESIGN.md 38, 39, 40                | `surface.raised`, `surface.sunken`, `surface.hover` rows                                                       | section 3 values and descriptions                                                                                                           |
| DESIGN.md 58, 59, 60, 62, 63        | `border.control` and `-hover` with "surface.card, 3"; `border.subtle`, `border.card`, `border.disabled` rows   | section 3 values; pair column "surface.card, report (ADR 0024)" for the two control rows                                                    |
| DESIGN.md 65, 66, 67                | `action.primary` trio in violet, "Orbit violet"                                                                | section 3 values; "One primary action per view, ink"                                                                                        |
| DESIGN.md 77                        | `focus.ring` "the primitive of action.primary in every profile"                                                | the statement of section 11                                                                                                                 |
| DESIGN.md 111                       | "`border.card` ... takes `border.subtle` in dark where card on canvas is only 1.1"                             | no card edge in either mode; the ladder steps of section 4                                                                                  |
| DESIGN.md 115                       | "seven colour ramps of twelve steps"                                                                           | gray has fourteen steps (`gray.150`, `gray.750`), neutral six (`neutral.25` to `300`); eight ramps                                          |
| DESIGN.md 121                       | Radius row: media 12, container 16                                                                             | media 16, container 24, overlay 24                                                                                                          |
| DESIGN.md 122                       | Depth row: dark `border.subtle` card edges; present-board node hairline                                        | tonal steps, no edges; temporary fill-tone overlay edges until the rim                                                                      |
| DESIGN.md 128                       | "media 12 inside a container 16 inside an overlay 24"; numerals at weight 500                                  | "media 16 inside a container 24; an overlay 24"; weight 400                                                                                 |
| DESIGN.md 166                       | the tests fail "when any text or UI pair of the semantic layer is under its floor"                             | any text pair or kept non-text pair                                                                                                         |
| DESIGN.md 216                       | Act: `action.primary` (violet)                                                                                 | `action.primary` (ink in the Studio, the brand's action in a profile)                                                                       |
| DESIGN.md 227                       | Brand presence and Act share one value in neutral; `tokens.test.ts` fails when they drift                      | they are separate values in neutral; `tokens.test.ts` keeps the signature on violet and the action on ink                                   |
| DESIGN.md 235                       | §9 item 1: "Mood E keeps violet actions and one lime button"                                                   | ink actions and one lime button                                                                                                             |
| DESIGN.md 263                       | Gate: "meets text ≥ 4.5 and UI ≥ 3.0"                                                                          | text ≥ 4.5 and the kept non-text pairs ≥ 3.0; the boundary pairs are listed as reported (ADR 0024)                                          |
| DESIGN.md 306                       | Contrast check row: "97 pairs under neutral, Professional and Friendly"                                        | the counts of section 13.5, four sets, recipe pairs included, boundary pairs reported                                                       |
| `.claude/rules/design-system.md` 22 | `recipes.test.ts` "checks each under every profile in both modes"                                              | adds: the boundary pairs of `BOUNDARY_RECIPE_PAIRS` are reported, not floored (ADR 0024)                                                    |
| `.claude/rules/design-system.md` 29 | "passes contrast checks on real pairs (text ≥ 4.5, UI ≥ 3.0)"                                                  | text ≥ 4.5 and the kept non-text pairs ≥ 3.0; resting and hovered boundaries are reported, never claimed (ADR 0024)                         |

Line 201 (§7, disabled) states the disabled look of `uil-disabled-1` in place of "Reduced contrast ≥ 3.0 still". AGENTS.md line 80 (`pnpm contrast` comment) is read in the PR and reworded to "text and kept non-text pairs, boundary pairs reported".

## 15. Survey of the tests and plays that assert an edge, a ground or a radius

Counts are `expect` lines that name a border, edge, hairline, subtle, a `--cmp-*-bg`, a `--ds-surface-*` or a radius, less focus and error lines, from a grep at the base. "Follows" means the assertion reads the colour from the token, so it passes unchanged.

| File                                                                                                                   | Count       | Needs                                                                                                                                                                                                                    |
| ---------------------------------------------------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/tokens/tokens.test.ts`                                                                                            | 3           | Rewrite: `button.primary.bg` resolves to #16151D through `gray.900` (dark #F2F1EC); the switch reference table (`track`, `track-hover`); "the violet signature" per section 11                                           |
| `src/profiles/profiles.test.ts`                                                                                        | 5           | Rewrite the `focus.ring` tie (section 11) and the numeral weights; add radius order; bands make the shipped profiles valid                                                                                               |
| `src/profiles/orivilo.test.ts`                                                                                         | 4           | 13 overrides; d-11 to d-13 in row 7                                                                                                                                                                                      |
| `src/tokens/contrast-pairs.test.ts`                                                                                    | 1           | `border.control` on `surface.card` moves to the boundary test; new tests of 13.6                                                                                                                                         |
| `src/tokens/color-node-contrast.test.ts`                                                                               | 2           | The coupling of 13.2; the judged count (`18 * semanticPairs(tokens).length * MODES.length`) counts the boundary pairs it floors                                                                                          |
| `src/recipes/recipes.test.ts`                                                                                          | 5           | `separator.line` reads `{surface.sunken}`; the section header divider body; calendar "four at 4.5 and nine at 3" becomes six at 3 and three boundary; switch pairs list; file upload pairs list; boundary tests          |
| `src/components/canvas-node/CanvasNode.stories.tsx`                                                                    | 14          | Line 958 `expectEdgeInk(k2, top and bottom, 1)` becomes 0; lines 782, 961 read transparent (follow, but say so); the rest follow                                                                                         |
| `src/components/canvas-board/CanvasBoard.stories.tsx`                                                                  | 10          | 939 to 940 the present ground's line reads `--ds-surface-sunken`; 944 `expectEdgeInk(region, top, 1)` becomes `expectEdgeColour` (the fill-tone line on paper is a 31 RGB gap, under the 48 ink threshold); 1854 follows |
| `src/components/canvas-edge/CanvasEdge.stories.tsx`                                                                    | 1           | 1227 the ground hairline in six boundaries: `expectEdgeColour` with `--ds-surface-sunken`                                                                                                                                |
| `src/components/separator/Separator.stories.tsx`                                                                       | 5           | 98 and 127 `expectEdgeInk` become `expectEdgeColour` (same threshold); 260 to 261 follow                                                                                                                                 |
| `src/components/section-header/SectionHeader.stories.tsx`                                                              | 2           | 414 becomes `expectEdgeColour`; 415 stays 0                                                                                                                                                                              |
| `src/components/canvas-chat/CanvasChat.stories.tsx`                                                                    | 13          | 269 composer radius "16px" becomes "24px"; 237, 238, 578 stay 24; edges follow                                                                                                                                           |
| `src/components/mini-map/MiniMap.stories.tsx`                                                                          | 1           | 43 "border is not transparent" becomes: the minimap's ground differs from the board's                                                                                                                                    |
| `src/components/progress/Progress.stories.tsx`                                                                         | 2           | 186 to 193 the probe reads `--cmp-progress-track` instead of `--ds-border-subtle`                                                                                                                                        |
| `src/testing/visual-asserts.stories.tsx`                                                                               | 4           | The `expectEdgeColour` fixture (969 to 978) draws its line in `--ds-surface-sunken`                                                                                                                                      |
| `src/examples/orivilo-canvas.stories.tsx`                                                                              | 12          | 2254 `colour` reads `--ds-border-control-hover` (page bounds); 1405, 1428 widths follow; focus lines follow                                                                                                              |
| `src/components/radio-group/RadioGroup.stories.tsx`                                                                    | 13          | 295 and 615 read a 1 px hairline at rest: `gray.300` on the fill is a 98 RGB gap, ink, so they should pass; run and confirm                                                                                              |
| `src/components/evidence-span/EvidenceSpan.stories.tsx`                                                                | 2           | 92 the 2 px quote line in `gray.300`: a 166 gap on white, ink; confirm                                                                                                                                                   |
| `src/components/switch/Switch.stories.tsx`                                                                             | 7           | Colours follow; the visual story of the off track changes look only                                                                                                                                                      |
| `src/components/calendar/Calendar.stories.tsx`                                                                         | 6           | Follow                                                                                                                                                                                                                   |
| `src/components/tag/Tag.stories.tsx`                                                                                   | 5           | Widths stay; colours follow                                                                                                                                                                                              |
| `src/examples/expression.stories.tsx`, `business-board.stories.tsx`, `foundation.stories.tsx`, `guidebook.stories.tsx` | 14, 8, 6, 2 | Focus forms only; follow. `expression.stories.tsx` 1500 compares two computed colours; follows                                                                                                                           |
| `src/examples/knowledge-palettes.test.ts` and `.stories.tsx`                                                           | 114, 67     | Customer palette roles, not base values; unaffected                                                                                                                                                                      |
| `src/examples/orivilo-canvas.test.ts`                                                                                  | 3           | Source-text matches; unaffected                                                                                                                                                                                          |
| `src/foundations/profiles.stories.tsx`                                                                                 | 1           | Line 373 is the runtime probe's own tie; unaffected                                                                                                                                                                      |
| `tokens/generated.css`, `profiles/generated.css`                                                                       | n/a         | Regenerated by `pnpm --filter @orivilo/design-system tokens`; the staleness tests fail until then                                                                                                                        |

Follow with no change (1 to 6 matching lines each; hover differs from rest, widths stay, radii read from tokens or are relative; Dialog's "radius > 16" holds at 24): `button/Button.stories.tsx`, `card/Card.stories.tsx`, `input/Input.stories.tsx`, `textarea/Textarea.stories.tsx`, `input-group/InputGroup.stories.tsx`, `select/Select.stories.tsx`, `dialog/Dialog.stories.tsx`, `skeleton/Skeleton.stories.tsx`, `kbd/Kbd.stories.tsx`, `breadcrumb/Breadcrumb.stories.tsx`, `toggle-group/ToggleGroup.stories.tsx`, `top-navigation/TopNavigation.stories.tsx`, `direction-studio/DirectionStudio.stories.tsx`, `block-library/BlockLibrary.stories.tsx` and `node-port/NodePort.stories.tsx`, all under `src/components/`.

Also read in the PR: the Foundations › Semantic page (the spec's row 7 sentence, and a boundary pair's ratio with no pass or fail), `Card.tsx`'s doc comment on the dark edge, and the descriptions of section 7. The `checks` project covers the unit tests; the `storybook` project the plays.

## 16. `apps/web`

`apps/web` reads one token directly: `i18n/LocaleSwitch.tsx` line 13 uses `--cmp-button-padding-x-sm` in a layout calc; it does not change. No hex in a page or a style outside test fixtures. The e2e suite asserts layout and fonts (`header.spec.ts`, `fonts.spec.ts`) and runs axe's `color-contrast`, a text rule, on pages (`pages.a11y.spec.ts`); text values do not fall under 4.5, so none should change. A page that relied on a card's dark edge to split two blocks shows the split by tone; the walk at the end of round 1 is where a person sees it.

## 17. Determinism, conflicts and versioning

- Pure and deterministic: every change is a value in a JSON source; the generated CSS is a function of the sources (the staleness tests of `tokens.test.ts` and `profiles.test.ts`). No runtime computation is added.
- The resolver: decisions, the vocabulary and `CURATED_PROFILES` do not change, so every resolution and fingerprint is the same (`orivilo.test.ts` row 6, `resolver.test.ts`). The shape bands are validation, not resolution.
- Conflicts: a profile whose tokens contradict its decision still fails `Profile.validate` (the `crisp` sample in `orivilo.test.ts` and `profiles.test.ts`). A boundary list that grows past its closed list, or takes a kept family, fails (section 13.6).
- Approved snapshots: a snapshot stores decisions, a profile id and a fingerprint, not token values. A snapshot approved before round 1 keeps its fingerprint and renders after it in the new look. The token sources carry no version of their own; section 21 point 14 asks whether they should.

## 18. Build order

One PR for round 1 (`feature/ORV-322-ui-look` into `develop`). The diff is mostly JSON values, two generated CSS files and test edits; it does not need two. Three builder tasks, run one after another in this worktree. Tasks 1 and 2 could be one, but task 1 must be green on the unit tests before the plays are read, so they stay apart.

### Task R1-1: the flip and its contract (one deliverable: the token contract of round 1, green on the `checks` project and `pnpm contrast`)

- Files: `src/tokens/source/primitives.json`, `semantic.json`, `component.json`; `src/profiles/source/orivilo.json`, `professional.json`, `friendly.json`; `src/profiles/model.ts` (bands); `src/tokens/contrast-pairs.ts`; `src/recipes/pairs.ts`; `src/recipes/recipes.css` (section 8 only); `scripts/check-contrast.ts`; `src/tokens/generated.css`, `src/profiles/generated.css` (regenerated); tests: `tokens.test.ts`, `profiles.test.ts`, `orivilo.test.ts`, `contrast-pairs.test.ts`, `color-node-contrast.test.ts`, `recipes.test.ts`.
- Context pointers (8): this file sections 2, 3, 7, 8, 9, 10, 12, 13; `semantic.json`; `component.json`; `src/profiles/source/`; `src/profiles/model.ts`; `src/tokens/contrast-pairs.ts`; `src/recipes/pairs.ts`; `docs/adr/0024-system-ui-relaxes-boundary-contrast.md`.
- Checks: `pnpm --filter @orivilo/design-system tokens` then `git diff --exit-code` on the generated files after a second run; `pnpm --filter @orivilo/design-system exec vitest run --project checks`; `pnpm contrast` prints the two lines of 13.5; `pnpm --filter @orivilo/intent-engine test` (the palette gate unchanged); `pnpm format:check && pnpm lint && pnpm typecheck`.

### Task R1-2: the plays and the Foundations page (one deliverable: the `storybook` project green under the flip)

- Files: the stories of section 15 that need a change, `src/foundations/` (the Semantic page lead and boundary display), `src/components/card/Card.tsx` (doc comment only).
- Context pointers (5): this file sections 5, 6, 8, 15; `src/testing/visual-asserts.ts`; `docs/specs/ORV-322/spec.md` (rows 7 to 11); `.claude/rules/design-system.md`; `packages/design-system/src/i18n` (no copy change expected; the Foundations sentence is English-only, as the page is).
- Checks: `pnpm --filter @orivilo/design-system exec vitest run --project storybook`; `pnpm --filter @orivilo/design-system build`; `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test`.

### Task R1-3: the written contract (one deliverable: DESIGN.md, the rules file and AGENTS.md agree with the tokens)

- Files: `DESIGN.md` (section 14 rows and the v1.77 change log line), `.claude/rules/design-system.md` (lines 22 and 29), `AGENTS.md` line 80 if it no longer holds.
- Context pointers (4): this file sections 3, 9, 11, 13, 14; `DESIGN.md`; `.claude/rules/design-system.md`; `docs/adr/0024-system-ui-relaxes-boundary-contrast.md`.
- Checks: `grep -n "UI ≥ 3.0" DESIGN.md .claude/rules/design-system.md` returns no line that floors a relaxed pair (the spec's row 6); `pnpm format:check`; `node scripts/check-knowledge.mjs`; the copy check (`pnpm test`).

Then the full gate (`pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm contrast`), and the owner's Storybook walk that ends round 1.

## 19. Round 2 shapes (no values)

### 19.1 The gradient rim

- The semantic group `edge` is taken by the graph's edges, so the rim is its own group: `rim.start`, `rim.end` (colour, both modes) and `rim.start-opacity`, `rim.end-opacity` (number, both modes), plus `rim.glass-start-opacity` for a glass layer. Colours reference primitives (white or ink); the shares are opacity primitives, as `focus.halo-opacity` is.
- A recipe draws it with no raw value: a transparent 1 px border and two backgrounds, the ground on `padding-box` and `linear-gradient(to bottom, color-mix(in srgb, var(--ds-rim-start) calc(var(--ds-rim-start-opacity) * 100%), transparent), color-mix(...end...))` on `border-box`. The 180 degree direction is the keyword `to bottom`. The radius follows the box. Under `forced-colors` the transparent border shows as a system line, which is the fallback we want.
- Focus keeps its form: on focus the recipe sets `border-color` to `focus.ring` and the gradient background to the ground only, so the rim never sits beside the focus line.
- Component tokens per surface (`card.rim-start`, and so on) read the semantic rim. The five temporary overlay edges of section 6 go back to `{border.subtle}`; the checkbox and radio hairline (section 7 rows 5 and 10) is the designer's call: rim or hairline.
- Contrast: `rim.*` are listed in `EXEMPT` with "decoration, the ground and the content identify the surface" and printed in the boundary report by name (the spec's rule `uil-rim-1`).

### 19.2 The frosted panel and the tinted backdrop

- Glass reuses `elevation.glass.blur` (14 px) and `elevation.glass.opacity` (0.72); round 2 may add `elevation.glass.panel-opacity` if a top panel needs a different share from a floating layer. Every glass recipe keeps its solid fallback under reduced transparency (`recipes.test.ts` already checks it).
- The backdrop: `surface.backdrop` (the paper value in light, a dark value in dark) and `backdrop.glow-start` and `backdrop.glow-end` (violet and lime primitives) with `backdrop.glow-opacity` per mode, drawn as two radial gradients with `color-mix` in the recipe, like today's signature glow (`elevation.glow.opacity`). It is the view's one glow (the spec's rule `uil-emphasis-1`). `backdrop.*` is Studio-scoped like `action.intent`, so a customer preview never shows it.
- Text on a translucent surface (the spec's rule `uil-translucent-1`): `contrast-pairs.ts` gains `TRANSLUCENT_RULES`, each `{ fg, surface, opacity, backdrops }`. The check composites the surface over each backdrop at its opacity in sRGB, as `color-mix(in srgb)` does, and keeps the lowest ratio. Backdrops: every ladder step the layer can sit on, both glow stops at full share, and black and white for a layer over a preview. The arithmetic in numbers: white glass at 0.72 over black gives `text.secondary` 3.40 (the spec's W2); `text.secondary` reaches 4.5 over black only from a white share of about 0.84. So a layer over a preview takes a share of at least 0.84, primary ink only, or the solid method; the designer chooses, and the rule holds the number.

### 19.3 What round 2 does not change

Names and values of round 1, except the five temporary edges and, if the designer chooses, the checkbox and radio hairline.

## 20. Round 3 shapes (no values)

- **Row tiles.** Component tokens `table.row-bg` (the ladder step under the card), `table.row-gap` (a space token), `table.row-radius` (`shape.media.radius` or the tile radius), and `table.row-border` back to `{border.subtle}` (the end of the section 6 temporary value). Lists of records in examples take the same three. The current row, the one happening now, takes `surface.row-current` and `text.on-row-current` (new semantic, both modes; light ink, dark a lighter step, not `surface.inverse`, whose dark value is paper).
- **Tile radius and ground.** `shape.tile.radius` (new semantic, one level under media) and, only if the designer keeps the darker dark tile, `surface.tile` (light white, dark under the card); otherwise the tile stays `surface.card`, as round 1 has it.
- **The emphasis surface.** `surface.emphasis-start` and `surface.emphasis-end` (identity scope, so every profile restates them, as `brand.signature`) and `text.on-emphasis`; a recipe draws a radial gradient with `color-mix`. Its contrast rule checks `text.on-emphasis` against both stops and keeps the lower; at most one per view (the spec's rule `uil-emphasis-1`).
- **The inverse card.** Existing `surface.inverse`, `text.on-inverse` and `text.on-inverse-secondary`; no new token.
- **The stat tile's numeral.** `type.numeral.*` sizes, if the designer moves them, and the rule that the numeral is the largest text in its tile.
- **A control on a nested panel.** The nested-panel pattern sets its controls' fill to the tile value through a component token per control (`input.bg-on-nested` and the like), or a scoped recipe rule; the designer picks one, and the placement rule of section 5 lifts.

## 21. Points this design reads one way

1. **All four hand-made sets are relaxed; a customer palette is not.** The spec's Q6 default covers neutral, orivilo, Professional and Friendly. A runtime palette keeps its outline at 3.0, because the outline reads `border.control` and the palette sets it. The other reading (Professional and Friendly floored too) is two restatements per file away.
2. **Professional keeps a light card edge.** Its decision `bordered` needs a visible `border.card`; `slate.200` is light, not dark. This is outside the spec's rule `uil-edge-1`, which needs an exception (section 22).
3. **Checkbox and radio keep a light hairline at rest.** A 16 px box on a fill step of 1.08 to 1.21 is hard to find, and in Friendly light the row hover equals the fill. The hairline stands in for the rim until round 2.
4. **Ink is the Studio's action only.** orivilo, Professional and Friendly keep their brand's action. Neutral's `focus.ring` stays violet and ties to `brand.signature`, not `action.primary`. ADR 0025, beside ADR 0024, records the ink action and replaces two owner rules, ORV-118 and ORV-192 row 9, both recorded in DESIGN.md and tests (comment 10930).
5. **Dark paper stays `gray.900`.** The mock's darker page (#0F0E14) would need a third new primitive for the same 1.09 step; the owner sees the dark mode at the end of round 1, and round 2's sweep can deepen it with one primitive.
6. **The two directions keep their surfaces.** Their ramps have no step that keeps their own pairs and the locked feedback and status pairs while moving the hover or the dark fill (section 4.3). In their light mode hover equals the fill; in dark their fill stays a well.
7. **`surface.raised` keeps the card value.** An overlay lighter than the card would hide every hover inside it in dark; overlays separate by shadow and the temporary fill-tone edge until the rim.
8. **The present-board node hairline goes in round 1**, not in wave 5 as the spec's Q7 default has it: `border.subtle` is transparent, and the node keeps its card tone on paper (1.10 light, 1.09 dark). The rim of round 2 brings an edge back.
9. **Lines that stay take the fill tone through `surface.sunken`.** A surface token as a line colour is a stand-in, chosen so round 1 adds no semantic name. Five are temporary (named rounds), the rest permanent (section 6).
10. **An off switch's hover is ink**, the same as its press.
11. **Numerals change weight only.** Sizes wait for the stat tile.
12. **The shape bands change.** `rounded` 16 to 24, `soft` at least 28. No decision value changes.
13. **`pnpm contrast` gains the recipe pairs**, so the spec's rows 5 and 10 read in its output; the semantic layer gains no text pair, so the customer gate does not move.
14. **Approved snapshots render in the new look.** No token-set version exists; adding one is a separate card if the owner wants a snapshot pinned to a look.
15. **The ADR is 0024.** The spec says 0023 at its writing; the envelope names 0024.

## 22. Spec sentences the design needs

For the main session's revision of `docs/specs/ORV-322/spec.md`:

- Three rounds, not five waves: round 1 flips the values for all 68 entries and ends with the owner's Storybook walk; round 2 the rim, frosted top panels and the designer's sweep; round 3 the patterns and the board's screens. The spec's waves, rows and `uil-pending-1` list map onto these.
- `uil-edge-1`, exceptions to add: Professional's light `border.card` (decision `bordered`); the checkbox and radio hairline at rest (until round 2 decides); the drop zone's dashed edge; the empty node's dashed frame; the resizable handle; the node swatch line; the stage's page bounds (ORV-290 row 28); the present board's own hairline and dot grid; the preview frame; and the temporary fill-tone lines with the round that removes each (table rows in round 3, five overlay edges in round 2).
- `uil-edge-1`, the definition of a neutral colour: include `surface.sunken` when drawn as a line, so the exceptions above are the only ones.
- `uil-contrast-1`: the relaxed pairs are the closed lists of ADR 0024 (2 semantic names on 2 grounds, 26 recipe slots); the four sets are relaxed; a runtime palette keeps its boundary floor through the unchanged gate; the ADR number is 0024.
- Q1 is answered (comment 10929): ink in the Studio. Row 12's two captions and row 23's wave can fold into round 1.
- Q7: the present-board node loses its hairline in round 1 and gains the rim in round 2.
- `uil-layer-1`: D1's floor is 1.07, exact ratio, for card on page and nested on card in every set; hover is a state.
- `uil-radius-1`: D2's values (section 9) and the new shape bands.
- `uil-numeral-1`: weight 400 in round 1; sizes in round 3.
- The Impact list's line "orivilo.json (10 restated surface, border and shape tokens)": orivilo restates 10 identity tokens, none of them surface, border or shape; round 1 adds the three action tokens.
- `docs/specs/ORV-52/spec.md`, the diff against the brand spec: new colour rows d-11 (`border.control`, light), d-12 (`border.subtle`, light) and d-13 (`surface.canvas`, light), to match `orivilo.test.ts` row 7, whose expected list becomes d-1 to d-4 and d-11 to d-13; row d-9's renders cell (line 71) becomes media 16, container 24.

## 23. Impact list

- **Primitives:** 8 added (`color.gray.150`, `color.gray.750` and the six `color.neutral` steps 25, 50, 100, 150, 200 and 300): 207 (was 199).
- **Semantic:** 19 values change (the 14 of section 3 and the five light values of the neutral ramp), 0 names added or removed: 156. Descriptions of 11; two contrast floors to `null`.
- **Component:** 45 tokens re-pointed (the 32 of section 7 and the 13 of design R1-A.2, the disabled tokens of section 5), 0 added: 689.
- **Profiles:** orivilo 13 overrides (was 10); Professional 64 entries (was 67); Friendly 75 (was 79); `src/profiles/generated.css`; `Profile.validate` shape bands.
- **Recipes:** in `recipes.css` six lines change name and one rule is added (the disabled placeholder, design R1-A.3); `pairs.ts` split into 334 floored and 26 boundary pairs; `contrast-pairs.ts` `BOUNDARY_RULES`; `scripts/check-contrast.ts` output.
- **Components (all 68 through tokens; no public API changes):** every control of section 5; every container of section 6; Separator, Resizable, Skeleton, Avatar, Progress, FeaturedIcon, MiniMap, CanvasBoard (present), CanvasNode, EvidenceSpan, SectionHeader, DirectionStudio, BlockLibrary, Calendar, Tag, Badge, Kbd, ToggleGroup, Tabs, CanvasChat (fills, edges and radii); Card and the bento tile (numerals and radius).
- **Screens:** every Studio page in `apps/web` through the tokens, both modes; the board's node views and the brand guidebook examples in Storybook; customer previews under Professional and Friendly (relaxed look); customer palette previews (outlines kept).
- **Tests and plays:** section 15.
- **Docs:** DESIGN.md (section 14), `.claude/rules/design-system.md`, AGENTS.md line 80, ADR 0024 (new), ADR 0015's Status line (a pointer to ADR 0024), the spec (section 22), the ORV-52 spec's diff table.
- **Unchanged:** `packages/intent-engine` (the palette gate, `PALETTE_PAIRS`, `PALETTE_ROLES`, the resolver and its fingerprints), every locked group, every text token, the faces.

## Changelog

- 2026-12-02, task `ORV-322-adr-ink`: section 11 and section 21 point 4 name ADR 0025 (the ink action) in place of the open question; no value, table or task changes.
- 2026-12-02, task `ORV-322-r1-3-contract`: the stage's page bounds take `border.control-hover` in place of `surface.sunken` (ORV-322 comment 10939): section 6 permanent lines, section 8 rows 1528 and 1535, the section 15 row of `orivilo-canvas.stories.tsx`; no other value, table or task changes.
- 2026-12-02, task `ORV-322-r1-rework-1`: the written contract follows spec v2.2 and design rows R1-A and R1-B: six `color.neutral` primitives and five more light values (sections 1 to 4, 13.4, 23), the disabled look and the 13 disabled tokens (section 5), the disabled placeholder rule (section 8), the ladder test sample, the ORV-52 diff row d-13 and the DESIGN.md impact rows; ratios under neutral light recomputed from the built tokens.
- 2026-12-02, task `ORV-322-r1-rework-2`: the header names spec v2.3; the 45 re-pointed component tokens read as the 32 of section 7 and the 13 of design R1-A.2, and the recipe lines read as six that change name and one rule added (the opening paragraph and section 23); the ORV-52 diff rows already read d-11 to d-13 in sections 12, 15 and 22, no value, table or task changes.
