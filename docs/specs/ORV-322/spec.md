---
issue: ORV-322 (https://tpetkaew.atlassian.net/browse/ORV-322)
lane: L
mode: POC mode short spec (`.claude/skills/ovl/SKILL.md`, section "POC mode")
version: 1
---

# ORV-322: the system UI takes the owner's reference look, light and dark

## Why

The owner read the Studio's components on 2026-12-02 and said they do not fit the mood board and the brand guideline and still read as made by AI. He picked two references: the first for the whole look, the second for glass. This card changes the look of ORIVILO's own UI to the principles of those references: no solid strokes, tonal layers, gradient rims, concentric radii, row tiles, a calm primary action with one emphasis card, numerals that lead, and frosted glass on top panels and floating layers, in light and in dark. It starts now, before more screens are built, so no screen is built twice (owner's words, point O9).

What a person gets: the same components, the same words and the same behaviour, in a quieter look whose layers read by tone and light rather than by lines. Nothing in a customer's palette gate changes.

Lane L. Risk flags: the semantic token contract (a new token kind, the rim; the surface ladder; the radii), the component public API (new Card variants or patterns, Table rows as tiles, six new pattern entries), and profile values (the three profile sources restate surface, border and shape values). G1 and G2 pass under the owner's POC delegation (ADR 0012 decision 4); G3 per wave PR; G5 is the owner's.

This spec is not a guard on a tool call, so the guard frame does not apply.

### The owner's words (ORV-322 description, 2026-12-02)

The card's description holds the owner's words in Thai. This spec task had no Jira tool, so the Thai is not quoted here yet: the main session pastes the Thai from the card, verbatim, above this list before G1. The list is the envelope's English account of those words, one line per point, and the ids are what the rest of this spec points to.

- **O1.** The look of the UI does not fit the mood board and the brand guideline.
- **O2.** The first reference is the look he wants.
- **O3.** Border colours are not dark, or there is no border.
- **O4.** Cards and rows carry the border gradient of the first reference.
- **O5.** Buttons may stay full round.
- **O6.** The components still read as made by AI.
- **O7.** The second reference is glass.
- **O8.** The contrast rule may be traded for the look of the system's own UI.
- **O9.** Start changing the components now, so screens are not redone.

The main session read the two references as eight principles, grouped the 68 catalog entries into six groups with a direction for each, named the new patterns, and set five defaults (ORV-322 comment 10928; the analysis page the owner read, sections 1, 3, 4 and 6). This spec turns that reading into rules and rows.

### What is real

- **Real once built:** token values, recipes and the checks that hold the rules below (Vitest tests, Storybook plays, `pnpm contrast`), in Storybook and in `apps/web` through the tokens.
- **Our reading, not the references:** the eight principles are the main session's reading of two works whose authors allow no use without permission. The repo takes principles only (`uil-copy-1`).
- **Not claimed:** the UI makes no claim of meeting the non-text contrast criterion (`uil-contrast-1`). No AI is involved in this card; nothing in the UI says so either way.
- **Sample data:** every number and name in the stories is fixture content from `src/components/fixtures.ts` or a labelled fixture project.
- **Not yet confirmed:** the primary action in ink is a default the owner has not confirmed (Q1); the checkpoint story labels it so (row 12).

## Story

As the owner of ORIVILO, I want the Studio's components to read as one calm, layered product in light and in dark, with lines only where they mean something, so that the screens we build next already have the look of the brand and nobody reads them as generated.

## Rules and bounds

Each rule below is defined here once, under its name. Rows and other sections point to the name.

### The eight principles

<!-- prettier-ignore -->
| # | Principle | What a person sees | Rules |
| --- | --- | --- | --- |
| P1 | No solid strokes | Things separate by tone, not by grey lines; a coloured line always means something | `uil-edge-1`, `uil-state-edge-1` |
| P2 | Tonal layers | Each surface inside another is a step lighter or darker than its parent | `uil-layer-1` |
| P3 | Gradient rims | A container's edge is a thin light that fades from its top | `uil-rim-1` |
| P4 | Concentric radii | Inner corners are never rounder than the corners around them | `uil-radius-1` |
| P5 | Row tiles | A list is a stack of separate tiles with gaps, not rows under divider lines | `uil-row-1` |
| P6 | A calm primary action, one emphasis card | The main button is quiet ink; strong colour is kept for state and one emphasis card | `uil-action-1`, `uil-emphasis-1` |
| P7 | Numerals that lead | A number is the largest, lightest thing in its tile; a heading may have two tones | `uil-numeral-1` |
| P8 | Frosted glass on top panels and floating layers | Top panels and floating layers are frosted; what is inside them stays solid and readable | `uil-glass-1`, `uil-translucent-1` |

### Edges and strokes

- **`uil-edge-1`** (P1). No recipe draws a border, an outline, an inset line or a divider in a neutral colour on a container, on a control, or between rows. A neutral colour is one of the six neutral border tokens of today's contract (`border.subtle`, `border.card`, `border.control`, `border.control-hover`, `border.strong`, `border.disabled`), any component token that references one of them, and any neutral line token the new contract adds. A container's edge is a rim (`uil-rim-1`); a control's edge at rest is a tonal fill with a rim. Where: every recipe in `src/recipes/recipes.css` and, through them, every component and example. Exceptions, a closed list:
  1. the focus line and halo (`focus.*`, DESIGN.md §7), unchanged;
  2. the error edge of an invalid control (`border.error`, `feedback.danger.border`);
  3. a selection edge, whatever draws it today (`canvas.selection` on a node, edge or group; `border.strong` on a selected chip or option);
  4. a state edge under `uil-state-edge-1`;
  5. the board's drawing, which is content, not an edge: `edge.stroke*`, `port.*`, `canvas.grid`;
  6. the Separator component where a page places it on purpose (Q8);
  7. the present-board node hairline (ORV-274) until wave 5 (Q7);
  8. a catalog entry still on the list of `uil-pending-1`.
- **`uil-state-edge-1`** (P1). A coloured edge means a state (running, stale, or a feedback kind on Alert or Toast), a selection, an error or focus, and nothing else; no coloured edge decorates. State edges take the existing state and feedback groups (`status.*`, `feedback.*.border`, `edge.stroke-stale`) and, for work running, the AI gradient (DESIGN.md §3.3, Motion). Brand accent never stands for a state.

### Surfaces, rims and radii

- **`uil-layer-1`** (P2). Surfaces form a ladder: the page ground (the canvas, or the tinted backdrop) holds top panels, a top panel holds nested panels, a nested panel holds tiles. A surface placed inside another takes the next step of the ladder, so it never has its parent's value: in light a white top panel on paper holds a nested panel a step darker and a tile white again; in dark each step changes tone from its parent the way the design names. Two adjacent steps differ by at least the floor the design names (open point D1), in both modes, under every set of `CONTRAST_SETS` (neutral, professional, friendly, orivilo). Hover, selected and disabled grounds are states, not ladder steps.
- **`uil-rim-1`** (P3). A container's edge is a rim: a 1 px line drawn as a gradient, lighter at the top and fading toward the bottom, in both modes, brighter on a glass layer. The rim is decoration, not a boundary: the token contract marks the rim as its own kind, and `pnpm contrast` reports each rim token as not checked under `uil-contrast-1`. Where: Card, every member of the surfaces group (`uil-groups-1`) that today draws `border.card` or `border.subtle` as its edge, the row tiles of `uil-row-1` (O4: cards and rows), and the fields of the form controls. Buttons and pills take no rim unless the design names one.
- **`uil-radius-1`** (P4). The radius of a rectangular surface is never larger than the radius of the surface it sits in. The order of levels is overlay, then top panel (container), then nested panel, then tile and media, each at most the one before it. Controls and pills keep `shape.control.radius` at 999 (full round, O5) and round shapes keep `shape.round.radius` at 999. A profile may change the values, never the order. The values are the designer's (open point D2).

### Lists, actions, emphasis and numerals

- **`uil-row-1`** (P5). A list of records draws each row as a tile: its own ground from the ladder, a radius under `uil-radius-1`, a gap to the next tile and no divider line. Where: the list and data group (`uil-groups-1`) and every list of records in an example view. A selected row takes the selection tokens (`surface.selected`, `selection.fg`); the one row that is happening now (a running job) may take the inverse ground; hover changes the ground. Exceptions: the options of a floating layer (DropdownMenu, ContextMenu, CanvasContextMenu, CommandMenu, the Select listbox, the Combobox listbox) have no tile ground at rest and no divider; a Table header row stays a header. Compact density keeps its row block (DESIGN.md §3.3, Density).
- **`uil-action-1`** (P6). The neutral profile's primary action takes ink (default, Q1): an ink fill with a white label in light, a light ink fill with a dark label in dark. A secondary action has a soft tonal fill from the ladder and no outline; a ghost action has no fill at rest. Violet stays for focus, links, selection, the brand signature and the emphasis card; lime stays the one Intent Engine button (`action.intent`); a destructive action keeps `action.destructive`. One primary action per view (DESIGN.md §6) holds. Each profile sets its own primary value (Q6).
- **`uil-emphasis-1`** (P6). A view holds at most one emphasis card, the brand-signature plane drawn as a gradient (DESIGN.md §2, "one highlight plane"), and at most one inverse card (Q4). A view is one story render, one page of `apps/web`, or one node view. The tinted backdrop is the view's one soft glow (DESIGN.md §3.3, Depth), not a second plane.
- **`uil-numeral-1`** (P7). In a stat tile or any tile that leads with a number, the numeral is the largest text in the tile and no heavier than the tile's title. Letter-spacing applies to Latin digits only, never to Thai (DESIGN.md §3.3). A heading may be two-tone: its lead part in `text.primary`, the rest in `text.secondary`, at one size and weight; Thai and Latin on one line keep one size (DESIGN.md §4).

### Glass and translucency

- **`uil-glass-1`** (P8). Frosted glass appears only on these members, a closed list:
  1. top panels: a Card placed as a top panel on the tinted backdrop, TopNavigation, Sheet;
  2. floating layers: Dialog, ConfirmDialog, Popover, DropdownMenu, ContextMenu, CanvasContextMenu, CommandMenu, Toast, NodeToolbar, CanvasControls, BlockLibrary (the shelf), TaskBar, MiniMap;
  3. the owner's earlier choices: the Note card (ORV-56) and the node header frame (ORV-59).

  Never on a tile, a nested panel, a row tile, a control's field, Tooltip, Inspector or any other surface that holds running text inside a top panel. In light the members are frosted. In dark and in dense working areas (the board's node bodies, Table, Inspector) a member new to glass takes the opaque method, the ladder and a rim (Q2); the members that are glass today (NodeToolbar, CanvasControls, CommandMenu, BlockLibrary, the Note card and the node header frame) keep their method in both modes. Under reduced transparency every member is solid (DESIGN.md §3.3). The designer may take members off the list; adding one is a spec change.

- **`uil-translucent-1`** (P8). Text on a translucent surface is checked against the worst-case backdrop: the check composites the surface at its opacity over each ground in the layer's backdrop set and keeps the lowest ratio, in both modes, under every set of `CONTRAST_SETS`. The backdrop set is every ladder step and tinted-backdrop stop the layer can sit on, as the design names them, plus black and white for a layer that can float over a preview or media (NodeToolbar, CanvasControls, MiniMap, BlockLibrary, TaskBar, CommandMenu, the Note card) (Q9). Blur is not counted: a flat ground is the worst case. Under reduced transparency the solid fallback is checked as an ordinary pair. Worked example W2 shows why the set matters.

### Contrast

- **`uil-contrast-1`**. The owner's decision (O8): the contrast rule may be traded for the look of the system's own UI. The reading this spec runs on (default, Q3): only the non-text rule for boundaries is relaxed.
  - Relaxed, with no floor: the boundary of a control or container at rest and on hover, which is `border.control`, `border.control-hover`, and each rim, tonal-fill and ladder pair the new contract adds for a resting or hovered boundary. `pnpm contrast` lists each by name as not checked under this rule.
  - Kept at 3.0: the other 19 of today's 21 semantic pairs with a floor of 3 (W3): `border.strong`, `border.error`, `action.primary`, `action.destructive`, `focus.ring`, `brand.dot-small`, `canvas.selection`, `port.text`, `port.image`, `port.palette`, `port.type`, `port.profile`, `edge.stroke`, `edge.stroke-hover`, `edge.stroke-selected`, `edge.stroke-invalid`, `edge.stroke-stale`, `ai.gradient-start`, `ai.gradient-end`; and each pair in `src/recipes/pairs.ts` at 3.0 that is not a resting or hovered boundary (the ADR states this selection; the ds-architect lists the members in the tech notes).
  - Kept as today: every text pair, at the floor it declares today.
  - Unchanged and out of this rule: the palette gate the product runs on a customer's brand (its checks E7 and E8, ORV-125 and ORV-314) is another feature.
  - The UI makes no claim of meeting WCAG 2.2 success criterion 1.4.11 (non-text contrast), in Storybook, in docs or in `apps/web`.
  - An ADR records the decision, the reading, the kept pairs and the no-claim: the next free number, 0023 at this writing.

### What stays, and what is never copied

- **`uil-brand-1`**. What stays: the light canvas is paper (`gray.50` #F4F4F0) and light text is ink (`gray.900` #16151D); violet keeps its roles (brand signature, focus, links, selection); lime stays the one `action.intent`; the faces stay Inter with Anuphan for headings and Sarabun for body, and IBM Plex Mono (DESIGN.md §4); controls stay full round; Thai takes no letter-spacing and no text-transform; no UI text holds a middot or an em dash; the colour roles of DESIGN.md §8 keep their meaning.
- **`uil-copy-1`**. Nothing of the two references enters the repo: no image, colour value, icon, illustration, layout or copy. Each new primitive value derives from ORIVILO's own ramps by the method of DESIGN.md §3.2, and the tech notes name its source. The reference images stay outside the repo. Docs may name the references by title and link as the source of a principle.

### Component groups

- **`uil-groups-1`**. The 68 catalog entries (37 base, 31 application) in six groups. W1 checks that every entry is in one group and no group holds a name the catalog lacks.

<!-- prettier-ignore -->
| Group | Count | Entries (catalog file names) | Wave |
| --- | --- | --- | --- |
| Surfaces and containers | 28 | card, dialog, sheet, popover, tooltip, toast, alert, dropdown-menu, context-menu, command-menu, shortcut-sheet, confirm-dialog, empty-state, loading-state, collapsible, top-navigation, canvas-board, canvas-node, node-group, node-toolbar, mini-map, canvas-controls, canvas-context-menu, inspector, missing-inputs-prompt, direction-studio, canvas-chat, task-bar | card in 1, the other 27 in 2 |
| Headers | 2 | page-header, section-header | 4 |
| Form controls | 16 | input, input-group, password-input, textarea, select, combobox, checkbox, radio-group, switch, slider, range-slider, field, file-upload, calendar, toggle-group, tabs | input in 1, the other 15 in 3 |
| Actions and pills | 8 | button, badge, tag, kbd, avatar, featured-icon, breadcrumb, version-badge | button in 1, the other 7 in 3 |
| List and data | 7 | table, evidence-list, evidence-span, compare-strip, block-library, progress, skeleton | 4 |
| Inherit only | 7 | logo, separator, spinner, scroll-area, resizable, canvas-edge, node-port | none: they pass in every wave (row 32) |

compare-strip and version-badge are `planned` (no code, `coverage.md`): their entries take a note that these rules apply when they are built, and they are never on the list of `uil-pending-1`.

- **`uil-pending-1`**. The test of `uil-edge-1` holds a list of catalog entries not yet migrated. An entry on the list is exempt from the checks of `uil-edge-1`, `uil-rim-1` and `uil-layer-1`. The list starts at wave 1 with every entry except Card, Button, Input, the inherit-only group and the two planned entries (W1 prints its size). Each wave removes its members; the list only shrinks, and a PR that adds a name fails review. After wave 5 the list is empty and the test runs with no exemption.

### What changes in the contract

The names, the gradient technique, the exact values and the migration of each recipe are the ds-architect's tech notes and the designer's design (open points D1 to D6). This spec fixes what changes, where, and what holds it.

- **Tokens.** Semantic: a rim kind (stops per mode), the surface ladder steps, the radius levels for nested panels and tiles, an emphasis surface and its ink, and, if the design needs it, one state edge for running work; new values for `surface.*`, `shape.*`, `type.numeral.*` and `elevation.overlay`; the neutral border tokens leave every recipe outside the exceptions of `uil-edge-1`. Primitive: new grey steps only if the ladder needs them, from ORIVILO's ramps (`uil-copy-1`). Component: re-pointed, still referencing semantic only.
- **Recipes.** `src/recipes/recipes.css` and `src/recipes/pairs.ts`.
- **Component APIs.** Wave 1 changes none. Waves 2 to 4 may add Card variants (top panel, nested panel, emphasis, inverse), a tile mode for Table rows, and six pattern entries; each wave's PR lists every public prop it adds or changes in its impact list, and changes no prop of a component ORV-321 uses without saying so (row 34).
- **DESIGN.md** (line numbers at this branch's base, 62008e2; the version line moves from v1.76):

<!-- prettier-ignore -->
| Line | Says today | Changes to | Rule |
| --- | --- | --- | --- |
| 20 | The shell passes "contrast on real pairs in every mode" | Text pairs and the kept UI pairs, in every mode | `uil-contrast-1` |
| 21 | Violet is "the same value as the one primary action" | Per the answer to Q1 | `uil-action-1` |
| 22 | Airy bento: "borderless white cards", big numerals "at weight 500", one soft glow | Rimmed cards on the ladder, numerals per the design, the tinted backdrop as the one glow | `uil-rim-1`, `uil-numeral-1`, `uil-emphasis-1` |
| 38 | `surface.raised` dark "takes the card value so a control inside keeps 3.0" | The ladder step it takes | `uil-layer-1`, `uil-contrast-1` |
| 58, 59 | `border.control`, `border.control-hover`: pair `surface.card`, floor 3 | No floor | `uil-contrast-1` |
| 60, 62, 111 | `border.subtle` and `border.card` as dividers and dark card edges | Out of recipes outside the exceptions | `uil-edge-1` |
| 65, 216, 227 | `action.primary` violet; Act and Brand presence share one value | Per the answer to Q1 | `uil-action-1` |
| 121, 122, 128 | Radius values; Depth (flat, dark `border.subtle` edges, the glass list) | The design's radii; rims; the glass list of `uil-glass-1` | `uil-radius-1`, `uil-rim-1`, `uil-glass-1` |
| 166 | The tests "fail when any text or UI pair of the semantic layer is under its floor" | Any text pair or kept UI pair | `uil-contrast-1` |
| 263 | Gate: "meets text ≥ 4.5 and UI ≥ 3.0" | Text at its floor and the kept UI pairs at 3.0, with the relaxed pairs listed as not checked | `uil-contrast-1` |

Line 201 (§7, disabled: "Reduced contrast ≥ 3.0 still") is read and stays: it holds for disabled text, which keeps its floor.

- **`.claude/rules/design-system.md` line 29** ("passes contrast checks on real pairs (text ≥ 4.5, UI ≥ 3.0)") changes to the text pairs and the kept UI pairs, pointing to the ADR.
- **The contrast check.** `packages/design-system/scripts/check-contrast.ts` and `src/tokens/contrast-pairs.test.ts` learn the relaxed set, the rim kind and `uil-translucent-1`.

## Acceptance criteria

Each row has a check a test, a play or a walk can run. A row names its wave; "every" means each wave's PR. Fixture text is `fixtures.thai` "บันทึกการเปลี่ยนแปลง", `fixtures.latin` "Save changes", `fixtures.longThai` and `fixtures.missingLabel` "ไม่มีข้อมูล" unless the row says otherwise. "Every set" means neutral, professional, friendly and orivilo (`CONTRAST_SETS`); "both modes" means light and dark.

<!-- prettier-ignore -->
| # | Given | When | User sees | Data effect | Check | Wave |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | The token sources at the wave's base | The token contract of the tech notes lands | Foundations › Semantic lists each new semantic name with its reference chain in both modes | `semantic.json`, `primitives.json`, `component.json`, the three profile sources and both generated CSS files change; DESIGN.md §3 names each new token in the same PR | `tokens.test.ts` and `profiles.test.ts` pass; `pnpm --filter @orivilo/design-system tokens` leaves no diff | 1 |
| 2 | The recipes of Card, Button and Input | The edge test runs | Nothing (the test half of rows 8 to 10) | None | `uil-edge-1` holds for every recipe whose entry is off the list of `uil-pending-1`; the list's size equals W1's `pending` | 1 |
| 3 | The ladder, every set, both modes | The ladder test runs | Nothing | None | `uil-layer-1` holds; the test fails on two adjacent steps under the floor of D1 | 1 |
| 4 | The radius tokens, every set, both modes | The radius test runs | Nothing | None | `uil-radius-1` holds | 1 |
| 5 | The contrast check | `pnpm contrast` runs | Its output lists the relaxed pairs and each rim token by name as not checked under `uil-contrast-1`, and the text pairs and kept UI pairs with their ratios; it ends with no failure | None | `contrast-pairs.test.ts` holds the 19 kept names of W3 as a fixed list and fails when one loses its floor or falls under it; it fails when a text pair loses the floor it declares at the base | 1 |
| 6 | DESIGN.md, the rules file, the ADR folder | The wave 1 PR | Nothing | The lines of "What changes in the contract" change; the ADR of `uil-contrast-1` exists and cites ORV-322 | `grep -n "UI ≥ 3.0" DESIGN.md .claude/rules/design-system.md` shows no line that still requires the relaxed pairs; the ADR names the kept pairs and the no-claim | 1 |
| 7 | Foundations › Semantic, English (Foundations pages are English only today) | A person reads the page lead | The lead adds: "Control edges and fills at rest are not held to the 3.0 non-text contrast floor, by the owner's decision of 2 December 2026. Text keeps its floor." A relaxed pair shows its ratio with no pass or fail | None | Play reads the sentence and finds no "passes 3" beside `border.control` or `border.control-hover` | 1 |
| 8 | Application/Card, every set, both modes, Thai and English, 360 px | A person opens the stories | A card with no visible grey line; its edge is a rim; a nested panel in the next ladder tone with a smaller radius; fixture text wraps or truncates and never clips | None | Play reads the computed border colour (transparent or the rim), the nested panel's ground differing from the card's, and both radii; `uil-edge-1`, `uil-rim-1`, `uil-layer-1`, `uil-radius-1`; the existing Card plays pass | 1 |
| 9 | Base/Button, every set, both modes, Thai and English | A person opens the stories and tabs through them | Primary per `uil-action-1` with the label "บันทึกการเปลี่ยนแปลง" / "Save changes"; secondary on a soft tonal fill with no outline; ghost, destructive and intent as today; full round; focus as a violet line and halo, distinct from selected; pressed, disabled and loading as today | None | Plays read the computed fill of primary and secondary, the secondary's border (none or transparent) and the radius 999; the focus play; label pairs at their floor in `pnpm contrast` | 1 |
| 10 | Base/Input, every set, both modes, Thai and English | A person types, leaves it empty, enters a wrong value | A tonal field with a rim and no grey edge; the placeholder readable; invalid shows the error edge and a message that says the fix; focus line and halo; disabled; read-only reads as text | None | Plays read the computed border and ground in each state; the placeholder on the new field ground holds its text floor in `pnpm contrast` | 1 |
| 11 | The Recipes and modes stories of the three | The test project runs | The three under every set in both modes, with no layout change between them | None | The Matrix stories pass with zero a11y addon violations | 1 |
| 12 | The checkpoint story with the three side by side | The owner opens the Storybook link the main session posts on ORV-322 | Card, Button and Input in both modes, Thai and English, with the primary action twice: under "ปุ่มหลักสีหมึก: ค่าตั้งต้น รอคุณยืนยัน" / "Primary action in ink: the default, waiting for your decision" and under "ปุ่มหลักสีม่วง: แบบในคู่มือแบรนด์ตอนนี้" / "Primary action in violet: as the brand guideline has it today" | ORV-322 holds the owner's answer to Q1 and his go or changes; wave 2 starts after it | The link comment on ORV-322; wave 2's envelope cites the owner's answer | 1 |
| 13 | A wave's built components | The designer signs the wave off | Screenshots of the built components side by side with the eight principles; each screenshot names the principles it shows (P1 to P8), the mode and the set | The sign-off lands in `docs/specs/ORV-322/design.md`, one section per wave | Each principle a wave touches is named by at least one screenshot of that wave | every |
| 14 | A wave's PR | The reviewer walks it | Nothing | None | `uil-copy-1` holds: the PR adds no image from either reference; each new primitive value has its source line in the tech notes | every |
| 15 | A wave's PR | The tests run | Nothing | None | `uil-brand-1` holds: the existing face tests of `profiles.test.ts`, the focus tests of `tokens.test.ts`, a test of the light canvas and light text values and the control radius, and the copy check | every |
| 16 | The 27 surfaces and containers other than Card (`uil-groups-1`), every set, both modes, Thai and English | A person opens each one's stories | No grey line; rims, ladder and radii; text, states and behaviour as today | The 27 leave the list of `uil-pending-1` | The edge test; each one's Matrix and existing plays pass, or are updated in the same PR with the reason | 2 |
| 17 | The members of `uil-glass-1` | A person opens each in light, in dark, and with reduced transparency | Frosted in light; members new to glass opaque in dark; solid under reduced transparency; text inside on a solid tile where it is running text | None | Plays read the computed backdrop filter and ground per mode and under reduced transparency; a test fails when a recipe outside the list reads the glass tokens | 2 |
| 18 | The glass members' text pairs | `pnpm contrast` runs | Each pair with its worst-case ratio and the backdrop that gave it | None | `uil-translucent-1` holds; W2 | 2 |
| 19 | Alert, with ORV-321 PR 264 (title and description accept a React element) | Wave 2 is built | Alert's stories, those of PR 264 included, pass | None | Alert's props are unchanged by this card; if PR 264 is not merged when wave 2 is built, Alert moves to the last PR of wave 2 | 2 |
| 20 | The overlays of the surfaces group | Opened inside a profile boundary | The overlay under the trigger's profile | None | Each `InsideProfile` story passes | 2 |
| 21 | The 15 form controls other than Input, every set, both modes, Thai and English | A person uses each, leaves it empty, enters a wrong value | Tonal fields with rims and no grey edge; an unchecked Checkbox, Radio or Switch is seen by its fill and rim; checked by its action or selection colour; invalid, focus, disabled, read-only as row 10 | The 15 leave the list of `uil-pending-1` | The edge test; plays per state; Matrix stories | 3 |
| 22 | The 7 actions and pills other than Button | A person opens each one's stories | Tonal fills with no outline; Badge and Tag keep their feedback meanings (`uil-state-edge-1`); a selected chip keeps its selection edge | The built ones leave the list of `uil-pending-1`; version-badge's entry takes the note of `uil-groups-1` | The edge test; existing plays | 3 |
| 23 | The owner's answer to Q1 | Wave 3 lands | The primary action per the answer in every story; the checkpoint captions of row 12 are gone | The token values of `action.primary` and its states per the answer | `tokens.test.ts` asserts the chosen value and, if ink, replaces the check that `brand.signature` and `action.primary` share one value | 3 |
| 24 | The 7 list and data entries, every set, both modes, Thai and English, 360 px | A person opens Table, EvidenceList, BlockLibrary, Progress and Skeleton | Rows as tiles with gaps and no divider; a selected row in the selection colours; a running row on the inverse ground; compact density holds; the long Thai name wraps or truncates; a missing cell shows "ไม่มีข้อมูล" | The built ones leave the list of `uil-pending-1`; compare-strip's entry takes the note of `uil-groups-1` | `uil-row-1`; plays read row grounds, gaps and that no row has a bottom border | 4 |
| 25 | PageHeader and SectionHeader, Thai and English | A person opens their stories | A two-tone title where the story gives one; spacing above the title as today (`header-type-1` of ORV-225 and ORV-251) | They leave the list of `uil-pending-1` | `uil-numeral-1` (the two-tone part); existing header plays | 4 |
| 26 | Six new patterns: stat tile, nested panel, row tile, emphasis card, inverse card, tinted backdrop | Each lands | Each with Thai and English stories, every state that applies, and the Recipes and modes matrix | A catalog entry and a `coverage.md` row each; the comparison table (Untitled UI, shadcn/ui, Ours, Add, Do not copy) in the design before the story | The catalog check; each story id resolves; the designer's sign-off | 4 |
| 27 | Every example story | The emphasis test renders each | Nothing | None | `uil-emphasis-1` holds in every render | 4 |
| 28 | A stat tile, Thai and English | A person reads it | The number leads its tile | None | `uil-numeral-1`; the play reads font size and weight of the numeral and the title, and letter-spacing 0 on Thai | 4 |
| 29 | The nine node view files under `packages/design-system/src/examples/` whose names end in `-view.tsx` (architecture, business-node, color, core-idea, foundation, identity-frame, logo-type, name, typography) | A person opens each node on the business board stories | Each view recomposed from the patterns of row 26, with no grey line | The list of `uil-pending-1` is empty | The edge test runs with no exemption; the board stories' plays pass | 5 |
| 30 | The present board | A person opens a present board | Nodes per the answer to Q7 | None | Play reads a node's edge on a present board | 5 |
| 31 | `apps/web` | `pnpm build` and the e2e suite run | Pages in the new look through the tokens | `apps/web` adds no visual declaration; `globals.css` stays free of visual values | `pnpm build`; e2e; a grep of the PR diff under `apps/web` for colour, radius, shadow and font values finds none | every |
| 32 | The 7 inherit-only entries | Any wave lands | Their stories as before | None | Their stories and plays pass unchanged | every |
| 33 | A wave's PR | The gate runs | Nothing | None | `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` and `pnpm contrast` pass; DESIGN.md §11 walked line by line | every |
| 34 | ORV-321's open work (PR 264, then its PR B, the change editor of competitor colours) | A wave lands while it is open | ORV-321's stories pass | None | The wave's impact list names every public prop it adds or changes; wave 1 changes none | every |

## Rows that render nothing

- Rows: 2-6, 14, 15, 27, 32-34

## Worked examples

Each is one `node -e` line run from the repo root, with its input copied from its source. None was run: this spec task had no shell.

**W1, the groups and the pending list** (`uil-groups-1`, `uil-pending-1`). Input: the group lists of `uil-groups-1` and the file names under `packages/design-system/catalog/base` and `application`. Expected output, counts as integers: `surfaces 28, headers 2, forms 16, actions 8, data 7, inherit 7 | total 68 | dup 0 | missing [] | extra [] | pending 56`.

```sh
node -e 'const fs=require("fs");const g={surfaces:["card","dialog","sheet","popover","tooltip","toast","alert","dropdown-menu","context-menu","command-menu","shortcut-sheet","confirm-dialog","empty-state","loading-state","collapsible","top-navigation","canvas-board","canvas-node","node-group","node-toolbar","mini-map","canvas-controls","canvas-context-menu","inspector","missing-inputs-prompt","direction-studio","canvas-chat","task-bar"],headers:["page-header","section-header"],forms:["input","input-group","password-input","textarea","select","combobox","checkbox","radio-group","switch","slider","range-slider","field","file-upload","calendar","toggle-group","tabs"],actions:["button","badge","tag","kbd","avatar","featured-icon","breadcrumb","version-badge"],data:["table","evidence-list","evidence-span","compare-strip","block-library","progress","skeleton"],inherit:["logo","separator","spinner","scroll-area","resizable","canvas-edge","node-port"]};const all=Object.values(g).flat();const cat=["base","application"].flatMap(d=>fs.readdirSync("packages/design-system/catalog/"+d).map(f=>f.replace(/\.yaml$/,"")));const skip=new Set(["card","button","input","compare-strip","version-badge",...g.inherit]);console.log(Object.entries(g).map(([k,v])=>k+" "+v.length).join(", "),"| total",all.length,"| dup",all.length-new Set(all).size,"| missing",cat.filter(c=>!all.includes(c)),"| extra",all.filter(a=>!cat.includes(a)),"| pending",all.filter(a=>!skip.has(a)).length)'
```

**W2, text on glass over the worst-case backdrop** (`uil-translucent-1`). Input: the glass share `--op-opacity-glass: 0.72` (`src/tokens/generated.css`), a white glass ground (`surface.card` light), black as the backdrop of a layer over a preview, and the light `text.primary` #16151D and `text.secondary` #5B5A66 (DESIGN.md §3.1). The ground is mixed in sRGB as the recipes mix it. Expected output, ratios to two decimals by `toFixed`: `9.09 3.40`. The secondary text falls under 4.5 over black, so a layer over a preview needs a higher share, the solid method, or primary ink only; the designer decides (D5).

```sh
node -e 'const lin=c=>{c/=255;return c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4};const L=([r,g,b])=>0.2126*lin(r)+0.7152*lin(g)+0.0722*lin(b);const over=(fg,a,bg)=>fg.map((v,i)=>a*v+(1-a)*bg[i]);const ratio=(x,y)=>{const[a,b]=[L(x),L(y)].sort((p,q)=>q-p);return (a+0.05)/(b+0.05)};const glass=over([255,255,255],0.72,[0,0,0]);console.log(ratio([0x16,0x15,0x1d],glass).toFixed(2),ratio([0x5b,0x5a,0x66],glass).toFixed(2))'
```

**W3, the kept UI pairs** (`uil-contrast-1`). Input: `packages/design-system/src/tokens/source/semantic.json`. The walk lists each token whose contrast floor is 3, then drops the two relaxed names. Expected output, counts as integers then names in file order: `21 19 border.strong border.error action.primary action.destructive focus.ring brand.dot-small canvas.selection port.text port.image port.palette port.type port.profile edge.stroke edge.stroke-hover edge.stroke-selected edge.stroke-invalid edge.stroke-stale ai.gradient-start ai.gradient-end`.

```sh
node -e 'const s=require("./packages/design-system/src/tokens/source/semantic.json");const out=[];const walk=(o,p)=>{for(const [k,v] of Object.entries(o)){if(k.startsWith("$")||!v||typeof v!=="object")continue;const c=v.$extensions&&v.$extensions.orivilo&&v.$extensions.orivilo.contrast;if(c&&c.floor===3)out.push(p+k);walk(v,p+k+".")}};walk(s,"");const relaxed=["border.control","border.control-hover"];const kept=out.filter(n=>!relaxed.includes(n));console.log(out.length,kept.length,kept.join(" "))'
```

## Out of scope

- The screen flow and layout of `apps/web` pages beyond what the tokens and components carry (the POC focus is function).
- The palette gate for a customer's brand (E7, E8) and anything the colour node decides for a customer.
- New features, new copy beyond the two checkpoint captions and the Foundations sentence of row 7, icons, the logo, motion.
- The marketing tier, Figma, export.
- Any image, colour, icon or layout from the two references (`uil-copy-1`).
- A claim of meeting the non-text contrast criterion (`uil-contrast-1`).
- Redesigning the brand values of the professional, friendly and orivilo profiles beyond what the rules need (Q6).

## Open questions (option, impact, default)

<!-- prettier-ignore -->
| # | Question | Options and impact | Default |
| --- | --- | --- | --- |
| Q1 | Primary action in ink or in violet | Ink: a calmer screen, violet kept for focus, links, selection and emphasis; DESIGN.md §2 and §8 change and the shared-value test is replaced. Violet: the guideline as today, more colour on every screen | Ink; the owner has not confirmed it; row 12 shows both and row 23 applies the answer |
| Q2 | Top panels frosted or opaque | Frosted needs the tinted backdrop and `uil-translucent-1`; opaque is the ladder and a rim only | Frosted in light; the opaque method in dark and dense areas, as `uil-glass-1` says |
| Q3 | Is text contrast relaxed too | Yes: lighter secondary text, no reading floor. No: text keeps its floors | No: the reading `uil-contrast-1` runs on |
| Q4 | How many emphasis cards per view | One keeps it an emphasis; more turns it into decoration | The counts `uil-emphasis-1` sets |
| Q5 | Does lime become a second action colour | Yes breaks DESIGN.md §2 "lime is spent once" | No |
| Q6 | What the professional, friendly and orivilo profiles do | Same rules with their own values; or keep their look | Same rules, own values; the relaxed contrast covers all four sets, since they share one recipe set, and nothing tells a customer their output meets the non-text criterion |
| Q7 | The present-board node hairline (ORV-274) | Keep the light hairline; or turn it into a rim | A rim, in wave 5 |
| Q8 | Separator keeps its line | Keep it as a component a page places on purpose; or retire the line | Keep it |
| Q9 | Black and white in the backdrop set of a layer over a preview | In: the honest worst case (W2); out: easier ratios that a dark image can break | In |

### Open points for the ds-architect and the designer

- **D1.** The ladder's steps per mode and the floor between adjacent steps (`uil-layer-1`); the light paper and the nested step sit close today (`gray.50` #F4F4F0, `gray.100` #F2F1EC).
- **D2.** The radius values per level (`uil-radius-1`), and whether an inner radius is the outer one less the padding.
- **D3.** The rim's token names, its stops per mode and the drawing technique (`uil-rim-1`).
- **D4.** Token names for the ladder, the emphasis surface and its ink, and the state edge, and the migration of each recipe, wave by wave.
- **D5.** Glass shares and blur per member, and the backdrop set of each (`uil-translucent-1`, W2).
- **D6.** The numeral sizes and weight and the two-tone heading (`uil-numeral-1`).

## Impact list

Counts from the main session's script over the token sources (ORV-322 comment 10928), not recounted here.

- **Tokens.** 199 primitive, 156 semantic and 689 component tokens; every component token references a semantic one. Component tokens hanging on the groups that change: surface 72 in 37 components, border 73 in 37 (`border.subtle` alone 33 in 27), shape 46 in 38, elevation 21 in 13, type 65 in 33. Glass tokens (`elevation.glass.blur`, `elevation.glass.opacity`) are read today by the toolbar, node, command and shelf recipes.
- **Recipes.** `src/recipes/recipes.css`, `src/recipes/pairs.ts`, `recipes.test.ts`.
- **Profiles.** `src/profiles/source/orivilo.json` (10 restated surface, border and shape tokens), `professional.json` (67), `friendly.json` (79), `src/profiles/generated.css`, `profiles.test.ts`.
- **Tests that assert today's look.** `tokens.test.ts` (the shared value of `brand.signature` and `action.primary`, if Q1 is ink; the focus tests stay), `contrast-pairs.test.ts`, every play that reads a computed border, ground or radius.
- **DESIGN.md** and **`.claude/rules/design-system.md`**: the lines of "What changes in the contract". **AGENTS.md line 80** (`pnpm contrast` comment, "every semantic text and UI pair") is read in the wave 1 PR and reworded if it no longer holds.
- **The contrast check.** `scripts/check-contrast.ts` and its pairs.
- **Catalog.** The 68 entries, `coverage.md`, six new pattern entries.
- **Stories.** Every story file under `packages/design-system/src` is re-read by the designer in the wave that touches it.
- **`apps/web`.** It reads tokens only and needs no edit for the look. What could still break: e2e assertions on computed styles, a page whose layout relied on a card's line to separate two blocks, and the board views until wave 5.
- **ORV-321.** PR 264 widens Alert's title and description (row 19); its PR B, the change editor of competitor colours, composes form controls that wave 3 changes through tokens only (row 34).
- **ADR.** A new ADR, 0023 at this writing (`uil-contrast-1`).

## Depends on

- ORV-322 description (the owner's words, O1 to O9) and comment 10928 (the main session's reading and defaults); the analysis page the owner read.
- ADR 0003 (our own visual layer), ADR 0012 (gates, decision 4), ADR 0021 (the colour node sets the focus ring for a customer; untouched).
- Owner decisions kept: ORV-118 (violet signature; Q1 may change its primary half), ORV-56 (the Note card is glass), ORV-59 (the node header frame), ORV-192 comment 10403 (focus takes the brand hue), ORV-274 (present board; Q7), ORV-275 (the faces).
- ORV-321 PR 264 and its PR B (rows 19 and 34).

## Changelog

- v1 (2026-12-02): first version from the owner's words of 2026-12-02 and ORV-322 comment 10928. Downstream to write: the ds-architect's tech notes and the designer's `design.md` (D1 to D6), the ADR of `uil-contrast-1`.
