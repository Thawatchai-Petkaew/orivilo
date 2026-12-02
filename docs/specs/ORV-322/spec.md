---
issue: ORV-322 (https://tpetkaew.atlassian.net/browse/ORV-322)
lane: L
mode: POC mode short spec (`.claude/skills/ovl/SKILL.md`, section "POC mode")
version: 2.5
---

# ORV-322: the system UI takes the owner's reference look, light and dark

## Why

The owner read the Studio's components on 2026-12-02 and said they do not fit the mood board and the brand guideline and still read as made by AI. He picked two references: the first for the whole look, the second for glass. This card changes the look of ORIVILO's own UI to the principles of those references: no solid strokes, tonal layers, gradient rims, concentric radii, row tiles, a calm primary action with one emphasis card, numerals that lead, and frosted glass on top panels and floating layers, in light and in dark. It starts now, before more screens are built, so no screen is built twice (O9). It runs in three rounds, as the owner chose (O11, `uil-rounds-1`).

What a person gets: the same components, the same words and the same behaviour, in a quieter look whose layers read by tone and light rather than by lines. Nothing in a customer's palette gate changes.

Lane L. Risk flags: the semantic token contract (round 1 changes the values of existing tokens and adds eight grey primitives; rounds 2 and 3 add new token kinds: the rim, the backdrop, the tile radius, the emphasis surface), the profile validation rules (the shape bands of `uil-radius-1`), the component public API (rounds 2 and 3: Card variants, Table rows as tiles, six pattern entries; round 1 changes no prop), and profile values (the three profile sources restate border, shape and action values). G1 and G2 pass under the owner's POC delegation (ADR 0012 decision 4); G3 per round PR; G5 is the owner's.

This spec is not a guard on a tool call, so the guard frame does not apply.

### The owner's words (ORV-322 description, 2026-12-02)

The owner's words in Thai, quoted from the card's description, each with the points of the English account below that come from it:

1. "รู้สึกว่ายังไม่ค่อยโอเค แล้วก็ยังไม่เข้ากับ theme ที่เราทำการออกแบบไว้ใน mood board แล้วก็ guideline handbook" (O1)
2. On the first reference: "ผมรู้สึกว่าอันนี้คือสิ่งที่อยากจะให้เป็น ที่สังเกตเห็นชัดๆ เลยก็คือรูปแบบการใช้ border color ที่ไม่ต้องเข้มมาก หรือไม่ต้องมีเลยด้วยซ้ำ" (O2, O3)
3. "รวมถึง border gradient ที่ดูลงตัว ของเราจะเป็นรูปแบบ Full Round ก็ได้สำหรับ Button แต่ดูลักษณะการทำงานของ Border Gradient ทั้ง Card ทั้ง Row ต่างๆ" (O4, O5)
4. "ถ้าเทียบกับ component ที่อยู่ใน Storybook ของเรา ก็ยังดูเป็น AI อยู่ดี เมื่อเทียบกับงานที่ผมส่งเป็นลิงก์ให้" (O6)
5. On the second reference: "งานนี้ก็อีกหนึ่งงานที่ทำได้ดี ตัวนี้เหมือนเป็น Glass" (O7)
6. "บางทีกฎระเบียบเรื่อง contrast ก็ต้อง trade off กับเรื่องของภาพลักษณ์ของตัว UI ของระบบเราเอง ลดเรื่องนั้นได้เลย แล้วเอาตามที่ผมต้องการ" (O8)
7. "ผมอยากเริ่มปรับ Component แล้ว เพื่อที่จะให้งานของเราที่ออกมาไม่ต้องแก้ใหม่อีกรอบหนึ่ง" (O9)

The English account, one line per point; the ids are what the rest of this spec points to:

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

### The owner's later decisions

- **O10.** Comment 10929: "อย่างที่คุณส่งมาให้ตอนที่จะปรับ อันนี้โอเคเลย ลุยได้เลย". The owner approved the direction of the mock-ups and the plan, the primary action in ink included (`uil-action-1`).
- **O11.** Comment 10930: "ตามแผน 3 รอบ ลุยได้เลย". The work runs in three rounds (`uil-rounds-1`); the five-wave plan of version 1 and its drawings-first checkpoint are withdrawn.
- **O12.** Comment 10932: "ถ้าใกล้ ๆ กัน แล้วก็ไม่ต้องปรับก็ได้". On the text colours: they stay as they are in round 1 (`uil-numeral-1`); the open text questions wait for round 3 (Q10).
- **O13.** Comment 10942 (2026-12-02): "สีเทาเปลี่ยนได้เลย". Asked "เปลี่ยนเป็นเทาปกติดีไหม" and given the scope (the light side of the Studio only; dark values, text values, Professional, Friendly and the sample brand's identity colours unchanged), the owner moved the Studio's light side from the warm grey to a grey with no hue, design row R1-B (`uil-brand-1`). After the round 1 screenshots he added "ดูจากรูป โอเคแล้ว เหลือปรับโทนสีเทาจาก sematic": the look stands and the field's lines need no change, so design row R1-C is not taken.

### Main session decisions under the owner's POC delegation (comment 10930)

Each is defined in the rule it names; this list only points.

- Professional keeps its light card edge, since its decision `bordered` is part of that profile: `uil-edge-1`, exception 7.
- Checkbox and radio keep a light hairline until round 2 brings the rim: `uil-edge-1`, exception 8.
- The temporary line values of tech notes section 6 are accepted with the round that removes each: `uil-edge-1`, exceptions 18 and 19.
- The ink primary action gets its own ADR, 0025, written by the ds-architect in a parallel task: `uil-action-1`.
- AGENTS.md line 80 is reworded by the round 1 builder as tech notes section 14 gives it: row 6.
- The component groups of `uil-groups-1` stand where they differ from comment 10928's lists, since the counts agree.
- The hue-free ramp of O13 is named `color.neutral`, and the warm `gray` steps stay in place, since dark values read them: `uil-brand-1`.

### What is real

- **Real once built:** token values, recipes and the checks that hold the rules below (Vitest tests, Storybook plays, `pnpm contrast`), in Storybook and in `apps/web` through the tokens.
- **Round by round:** after round 1, Storybook shows the new values only: no rim, no new glass member and no new pattern until rounds 2 and 3 land (`uil-rounds-1`). Nothing in Storybook or a report says round 1 is the finished look.
- **Our reading, not the references:** the eight principles are the main session's reading of two works whose authors allow no use without permission. The repo takes principles only (`uil-copy-1`).
- **Not claimed:** the UI makes no claim of meeting the non-text contrast criterion (`uil-contrast-1`). No AI is involved in this card; nothing in the UI says so either way.
- **Sample data:** every number and name in the stories is fixture content from `src/components/fixtures.ts` or a labelled fixture project.

## Story

As the owner of ORIVILO, I want the Studio's components to read as one calm, layered product in light and in dark, with lines only where they mean something, so that the screens we build next already have the look of the brand and nobody reads them as generated.

## Rules and bounds

Each rule below is defined here once, under its name. Rows and other sections point to the name.

### The three rounds

- **`uil-rounds-1`** (O11). The work runs in three rounds, in this order, each with its own PR or PRs into `develop`:
  1. **Round 1, the token flip.** It changes the values of existing tokens, adds eight grey primitives (`gray.150`, `gray.750`, and the six hue-free steps of `uil-brand-1`), re-points component tokens, swaps six recipe names and adds one recipe rule, the disabled placeholder rule of design R1-A.3 (tech notes sections 2 to 13, design rows R1-A and R1-B), so all 68 catalog entries take the new values at once. It adds no semantic token name and changes no component prop. It is one PR built by three builder tasks (tech notes section 18) and ends with the owner's walk of the whole Storybook on a preview link (row 13).
  2. **Round 2, the rim and the glass.** It adds the gradient rim (`uil-rim-1`), the frosted top panels and floating layers with the backdrop tokens they need (`uil-glass-1`, `uil-translucent-1`), the edge test (row 15), and the fixes of a designer's sweep of every story (row 29).
  3. **Round 3, the patterns and the screens.** It adds the six new patterns (stat tile, nested panel, row tile, emphasis card, inverse card, tinted backdrop) and the row tiles (`uil-row-1`), and recomposes the board's screens from them (row 28).

  A round starts after the round before it is merged and, for round 2, after the owner's go on the walk of row 13.

### The eight principles

<!-- prettier-ignore -->
| Id | Principle | What a person sees | Rules | Lands in |
| --- | --- | --- | --- | --- |
| P1 | No solid strokes | Things separate by tone, not by grey lines; a coloured line always means something | `uil-edge-1`, `uil-state-edge-1` | Round 1 by values; round 2 the edge test |
| P2 | Tonal layers | Each surface inside another is a step lighter or darker than its parent | `uil-layer-1` | Round 1 |
| P3 | Gradient rims | A container's edge is a thin light that fades from its top | `uil-rim-1` | Round 2 |
| P4 | Concentric radii | Inner corners are never rounder than the corners around them | `uil-radius-1` | Round 1; the tile level in round 3 |
| P5 | Row tiles | A list is a stack of separate tiles with gaps, not rows under divider lines | `uil-row-1` | Round 3 |
| P6 | A calm primary action, one emphasis card | The main button is quiet ink; strong colour is kept for state and one emphasis card | `uil-action-1`, `uil-emphasis-1` | Round 1 the ink action; round 3 the emphasis card |
| P7 | Numerals that lead | A number is the largest, lightest thing in its tile; a heading may have two tones | `uil-numeral-1` | Round 1 the weight; round 3 the sizes and the two-tone heading |
| P8 | Frosted glass on top panels and floating layers | Top panels and floating layers are frosted; what is inside them stays solid and readable | `uil-glass-1`, `uil-translucent-1` | Round 2 |

### Edges and strokes

- **`uil-edge-1`** (P1). No recipe draws a border, an outline, an inset line or a divider in a neutral colour on a container, on a control, or between rows. A neutral colour is one of the six neutral border tokens of today's contract (`border.subtle`, `border.card`, `border.control`, `border.control-hover`, `border.strong`, `border.disabled`), `surface.sunken` when a recipe draws it as a line, any component token that references one of these and is drawn as a line, and any neutral line token a later round adds. A fill drawn in one of these tokens (an off switch track, a slider track) is a fill, not a line. The rim of `uil-rim-1` is not a neutral line. A container's edge is a rim from round 2 (`uil-rim-1`) and none before it; a control's edge at rest is a tonal fill, with a rim from round 2. Where: every recipe in `src/recipes/recipes.css` and, through them, every component and example; round 1 holds it by token values (row 2), round 2 adds the edge test (row 15). Exceptions, a closed list, each with the round that ends it or the word kept:
  1. the focus line and halo (`focus.*`, DESIGN.md §7): kept;
  2. the error edge of an invalid control (`border.error`, `feedback.danger.border`): kept;
  3. a selection edge, whatever draws it today (`canvas.selection` on a node, edge or group; `border.strong` on a selected chip or option; `selection.fg` on a selected tag, radio or day): kept;
  4. a state edge under `uil-state-edge-1`: kept;
  5. the board's drawing, which is content, not an edge: `edge.stroke*`, `port.*`, `canvas.grid`: kept;
  6. a line a page or a component asks for on purpose: `separator.line` (Separator, Q8) and SectionHeader with `data-divider`: kept;
  7. Professional's light `border.card` (`slate.200` light, `slate.700` dark), which its decision `bordered` needs (main session, comment 10930): kept;
  8. the light hairline at rest on checkbox and radio (`checkbox.border`, `radio.border`, reading `border.control-hover`): until round 2, which brings the rim;
  9. the hover edge of a control, a card, a node, a tag or a calendar day: the light hairline `border.control-hover` (through `card.border-hover`, `input.border-hover`, `button.secondary.border-hover`, `node.border-hover`, `tag.border-hover`, `calendar.day-hover-edge`) and, on checkbox and radio, `border.strong`: kept;
  10. the drop zone's dashed edge (`file-upload.zone-border`): kept;
  11. the empty node's dashed frame (`node.border-empty`): kept;
  12. the resizable handle (`resizable.handle`): kept;
  13. the node swatch line (`node.swatch-border`): kept;
  14. the stage's page bounds (`[data-stage] [data-art-frame]`, the light hairline `border.control-hover`, ORV-290 row 28; main session, comment 10939): kept;
  15. the present board's own hairline and its dot grid (`.ds-board[data-variant="present"]`, ORV-274 row 7): kept;
  16. the preview frame (`direction.preview-border`): kept;
  17. the evidence quote's start line (`.ds-evidence-quote__text`, `border.control-hover`): kept;
  18. the temporary line between table rows (`table.row-border` on `surface.sunken`, tech notes section 6): until round 3, whose row tiles replace it;
  19. the five temporary overlay edges (`menu.border`, `popover.border`, `dialog.border`, `command.border`, `side-sheet.border` on `surface.sunken`, tech notes section 6): until round 2, whose rim replaces them.
- **`uil-state-edge-1`** (P1). A coloured edge means a state (running, stale, or a feedback kind on Alert or Toast), a selection, an error or focus, and nothing else; no coloured edge decorates. State edges take the existing state and feedback groups (`status.*`, `feedback.*.border`, `edge.stroke-stale`) and, for work running, the AI gradient (DESIGN.md §3.3, Motion). Brand accent never stands for a state.

### Surfaces, rims and radii

- **`uil-layer-1`** (P2). Surfaces form a ladder: the page ground (the canvas, or from round 3 the tinted backdrop) holds top panels, a top panel holds nested panels, a nested panel holds tiles. A surface placed inside another takes the next step of the ladder, so it never has its parent's value: in light the page is paper, a card white, a nested panel and a control's fill one step darker (`surface.sunken`), a tile white again; in dark a card is one step lighter than the page and a nested panel or a fill one step lighter than the card. The values per level are tech notes section 4. The floor between two adjacent steps is **1.07, exact ratio** (not rounded to one decimal), in both modes, under every set of `CONTRAST_SETS` (neutral, professional, friendly, orivilo), for three pairs: card on page (`surface.card` on `surface.canvas`), nested or fill on card (`surface.sunken` on `surface.card`), and a control's fill on the page (`surface.sunken` on `surface.canvas`). In neutral and orivilo, hover on the fill (`surface.hover` on `surface.sunken`) holds the same floor. Hover, selected and disabled grounds are states, not ladder steps. A text field, a secondary button or a tag never sits directly on a nested panel until round 3's nested-panel pattern gives it the tile value. Worked example W5 shows the steps.
- **`uil-rim-1`** (P3, round 2). A container's edge is a rim: a 1 px line drawn as a gradient, lighter at the top and fading toward the bottom, in both modes, brighter on a glass layer. The rim is decoration, not a boundary: the token contract marks the rim as its own kind (the `rim` group, tech notes section 19.1), and `pnpm contrast` reports each rim token by name with no floor under `uil-contrast-1`. On focus the rim gives way to the focus line, so the two never sit side by side. Where: Card, every member of the surfaces group (`uil-groups-1`) that drew `border.card` or `border.subtle` as its edge before round 1, the fields of the form controls, the present board's nodes (Q7), and in round 3 the row tiles of `uil-row-1` (O4: cards and rows). Buttons and pills take no rim unless the design names one.
- **`uil-radius-1`** (P4). The radius of a rectangular surface is never larger than the radius of the surface it sits in. The order of levels is overlay, then container, then nested and media, then the small rectangle (check), each at most the one before it, under every set. A nested level is one level smaller than its container, not the outer radius less the padding, where the padding is larger than the step. Values from round 1, per set:

  <!-- prettier-ignore -->
  | Level | Token | Neutral and orivilo | Professional (crisp) | Friendly (soft) |
  | --- | --- | --- | --- | --- |
  | Overlay | `shape.overlay.radius` | 24 | 16 | 32 |
  | Container | `shape.container.radius` | 24 (was 16) | 12 | 32 (was 20) |
  | Nested and media | `shape.media.radius` | 16 (was 12) | 8 | 20 (was 16) |
  | Small rectangle | `shape.check.radius` | 4 | 4 | 6 |
  | Control, pill | `shape.control.radius` | 999 | 6 | 999 |
  | Round | `shape.round.radius` | 999 | 999 | 999 |

  Controls and pills stay full round (O5), except Professional's crisp 6, which its decision allows. The shape bands of `Profile.validate` move with the values: `rounded` is pill controls with a container from 16 to 24 (was 12 to 16), `soft` is pill controls with a container of at least 28 (was at least 20), `crisp` is unchanged (control at most 8, container at most 12); no decision value changes. Round 3 adds a tile level, one level under media (`shape.tile.radius`, tech notes section 20). A profile may change the values, never the order.

### Lists, actions, emphasis and numerals

- **`uil-row-1`** (P5, round 3). A list of records draws each row as a tile: its own ground from the ladder, a radius under `uil-radius-1`, a gap to the next tile and no divider line. Where: the list and data group (`uil-groups-1`) and every list of records in an example view. A selected row takes the selection tokens (`surface.selected`, `selection.fg`); the one row that is happening now (a running job) takes its own current-row ground and ink (tech notes section 20), not the inverse ground, whose dark value is paper; hover changes the ground, and a hovered row that shows a warning word lists its warning text pair before it ships (tech notes section 13.4). Exceptions: the options of a floating layer (DropdownMenu, ContextMenu, CanvasContextMenu, CommandMenu, the Select listbox, the Combobox listbox) have no tile ground at rest and no divider; a Table header row stays a header. Compact density keeps its row block (DESIGN.md §3.3, Density).
- **`uil-action-1`** (P6, O10). In the Studio (the neutral set) the primary action is ink: a `gray.900` fill with a white label in light, a `gray.100` fill with a `gray.900` label in dark, hover and press as tech notes section 3 gives them. orivilo, Professional and Friendly keep their brand's action; orivilo restates the violet trio so its brand keeps the brand spec's action. A secondary action has a soft tonal fill (`surface.sunken`) and no outline; a ghost action has no fill at rest. A checked checkbox, a checked radio and an on switch take the selection colours (`selection.*`), never the action colour. Violet stays for focus, links, selection, the brand signature and the emphasis card; under neutral `focus.ring` takes the primitive of `brand.signature`, under every other set the primitive of its `action.primary`. ADR 0025 records the ink action and the two owner ties it changes (ORV-118 comment 10336, ORV-192 row 9). Lime stays the one Intent Engine button (`action.intent`); a destructive action keeps `action.destructive`. One primary action per view (DESIGN.md §6) holds.
- **`uil-disabled-1`** (design row R1-A, the fix of findings F1 and F2 of the designer's sign-off of PR 265, comment 10941). A disabled control keeps its rest fill, drops its edge (`border.disabled`, transparent) and its hover, and takes `text.disabled` for its label, glyph, dot or thumb, at 3.0 or more on its fill, in every set and both modes; a disabled control is never louder than the same control at rest, and the placeholder of an empty disabled field takes the same disabled colour. The one exception is a control whose rest fill is the action colour (the primary, intent and destructive buttons): it keeps `action.primary-disabled` as its fill with a `text.secondary` label. Where, a closed list from design R1-A.2: Input, Textarea, the Select trigger, Combobox, InputGroup, PasswordInput, Checkbox, Radio, Switch, Tag, the toggle group item, and the secondary, ghost and link buttons. The token changes and the one recipe rule are design R1-A.2 and R1-A.3; the play of design R1-A.4 holds the rule.
- **`uil-emphasis-1`** (P6, round 3). A view holds at most one emphasis card, the brand-signature plane drawn as a gradient (DESIGN.md §2, "one highlight plane"), and at most one inverse card (Q4). A view is one story render, one page of `apps/web`, or one node view. The tinted backdrop is the view's one soft glow (DESIGN.md §3.3, Depth), not a second plane.
- **`uil-numeral-1`** (P7, O12). Text colour values do not change in round 1: every `text.*` token keeps its value in every set and both modes, `text.primary` and `text.secondary` included, and no grey step is added for text. In a stat tile or any tile that leads with a number, the numeral is the largest text in the tile and no heavier than the tile's title; from round 1 the numerals (`type.numeral.lg`, `type.numeral.md`) take weight 400 and keep their sizes, which round 3's stat tile decides. Letter-spacing applies to Latin digits only, never to Thai (DESIGN.md §3.3). A heading may be two-tone (round 3, a pattern with no token): its lead part in `text.primary`, the rest in `text.secondary`, at one size and weight; Thai and Latin on one line keep one size (DESIGN.md §4). Labels and descriptions in `text.secondary` and a third tone for large headings are open for round 3 (Q10).

### Glass and translucency

- **`uil-glass-1`** (P8, round 2). Frosted glass appears only on these members, a closed list:
  1. top panels: a Card placed as a top panel on the tinted backdrop, TopNavigation, Sheet;
  2. floating layers: Dialog, ConfirmDialog, Popover, DropdownMenu, ContextMenu, CanvasContextMenu, CommandMenu, Toast, NodeToolbar, CanvasControls, BlockLibrary (the shelf), TaskBar, MiniMap;
  3. the owner's earlier choices: the Note card (ORV-56) and the node header frame (ORV-59).

  Never on a tile, a nested panel, a row tile, a control's field, Tooltip, Inspector or any other surface that holds running text inside a top panel. In light the members are frosted. In dark and in dense working areas (the board's node bodies, Table, Inspector) a member new to glass takes the opaque method, the ladder and a rim (Q2); the members that are glass today (NodeToolbar, CanvasControls, CommandMenu, BlockLibrary, the Note card and the node header frame) keep their method in both modes, in round 1 too. Under reduced transparency every member is solid (DESIGN.md §3.3). The designer may take members off the list; adding one is a spec change.

- **`uil-translucent-1`** (P8, round 2). Text on a translucent surface is checked against the worst-case backdrop: the check composites the surface at its opacity over each ground in the layer's backdrop set and keeps the lowest ratio, in both modes, under every set of `CONTRAST_SETS`. The backdrop set is every ladder step and tinted-backdrop stop the layer can sit on, as the design names them, plus black and white for a layer that can float over a preview or media (NodeToolbar, CanvasControls, MiniMap, BlockLibrary, TaskBar, CommandMenu, the Note card) (Q9). Blur is not counted: a flat ground is the worst case. Under reduced transparency the solid fallback is checked as an ordinary pair. Worked example W2 shows why the set matters.

### Contrast

- **`uil-contrast-1`**. The owner's decision (O8): the contrast rule may be traded for the look of the system's own UI. The reading this spec runs on (Q3): only the non-text rule for boundaries is relaxed. ADR 0024 records the decision, the reading, the lists and the no-claim.
  - Relaxed, with no floor, in the four sets of `CONTRAST_SETS` (neutral, professional, friendly, orivilo): the closed lists of ADR 0024 and nothing else. Semantic: `border.control` and `border.control-hover`, each on `surface.canvas` and on `surface.card` (`BOUNDARY_RULES`, 4 pairs). Recipe: the 26 slots of `BOUNDARY_RECIPE_PAIRS` that tech notes section 13.3 lists in order. From round 2, each rim token by name. A pair a later round adds for a resting or hovered boundary enters a list by name in the PR that adds it. Each relaxed pair is still computed and printed with its ratio and no pass or fail.
  - Kept at 3.0: the 19 names of W3: `border.strong`, `border.error`, `action.primary`, `action.destructive`, `focus.ring`, `brand.dot-small`, `canvas.selection`, `port.text`, `port.image`, `port.palette`, `port.type`, `port.profile`, `edge.stroke`, `edge.stroke-hover`, `edge.stroke-selected`, `edge.stroke-invalid`, `edge.stroke-stale`, `ai.gradient-start`, `ai.gradient-end`; and every recipe pair of `RECIPE_PAIRS` with a floor of 3.0 (the recipe pairs not in `BOUNDARY_RECIPE_PAIRS`).
  - Kept as today: every text pair, at the floor it declares today.
  - A runtime profile the colour node builds for a customer's brand keeps its boundary floor at 3.0 through the unchanged palette gate (`PALETTE_PAIRS`, its checks E7 and E8, ORV-125 and ORV-314), which is another feature.
  - The UI makes no claim of meeting WCAG 2.2 success criterion 1.4.11 (non-text contrast), in Storybook, in docs, in `apps/web` or in `pnpm contrast`'s output.

### What stays, and what is never copied

- **`uil-brand-1`**. The light canvas, by the owner's decision O13 (comment 10942, 2026-12-02), is a grey with no hue, `color.neutral.50` #F4F4F4; the owner replaced mood E's warm paper (`gray.50` #F4F4F0) on 2026-12-02. Six hue-free primitives (design R1-B.1), read only by light values: `color.neutral.25` #FCFCFC (`surface.raised`), `color.neutral.50` #F4F4F4 (`surface.canvas`), `color.neutral.100` #F1F1F1 (`surface.board`), `color.neutral.150` #EAEAEA (`surface.sunken`), `color.neutral.200` #E2E2E2 (`surface.hover`, `surface.disabled`) and `color.neutral.300` #C6C6C6 (`border.control-hover`, `action.primary-disabled`). The card stays white; every dark value, every text value, Professional, Friendly, `canvas.grid` and the sample brand's own identity colours (the orivilo profile's identity tokens) stay. What stays besides: light text is ink (`gray.900` #16151D), with every text value as `uil-numeral-1` sets; violet keeps its roles (brand signature, focus, links, selection); lime stays the one `action.intent`; the faces stay Inter with Anuphan for headings and Sarabun for body, and IBM Plex Mono (DESIGN.md §4); controls stay full round; Thai takes no letter-spacing and no text-transform; no UI text holds a middot or an em dash; the colour roles of DESIGN.md §8 keep their meaning, with the primary action as `uil-action-1` sets.
- **`uil-copy-1`**. Nothing of the two references enters the repo: no image, colour value, icon, illustration, layout or copy. Each new primitive value derives from ORIVILO's own ramps by the method of DESIGN.md §3.2, and the tech notes name its source (round 1: tech notes section 2). The reference images stay outside the repo. Docs may name the references by title and link as the source of a principle.

### Component groups

- **`uil-groups-1`**. The 68 catalog entries (37 base, 31 application) in six groups. Round 1 changes every entry at once through the tokens; the last column says what rounds 2 and 3 add. W1 checks that every entry is in one group and no group holds a name the catalog lacks.

<!-- prettier-ignore -->
| Group | Count | Entries (catalog file names) | Rounds 2 and 3 add |
| --- | --- | --- | --- |
| Surfaces and containers | 28 | card, dialog, sheet, popover, tooltip, toast, alert, dropdown-menu, context-menu, command-menu, shortcut-sheet, confirm-dialog, empty-state, loading-state, collapsible, top-navigation, canvas-board, canvas-node, node-group, node-toolbar, mini-map, canvas-controls, canvas-context-menu, inspector, missing-inputs-prompt, direction-studio, canvas-chat, task-bar | Round 2: rims, glass per `uil-glass-1`, the five overlay edges end; round 3: the board's screens |
| Headers | 2 | page-header, section-header | Round 3: the two-tone title |
| Form controls | 16 | input, input-group, password-input, textarea, select, combobox, checkbox, radio-group, switch, slider, range-slider, field, file-upload, calendar, toggle-group, tabs | Round 2: rims on fields; the checkbox and radio hairline ends |
| Actions and pills | 8 | button, badge, tag, kbd, avatar, featured-icon, breadcrumb, version-badge | Round 2: the designer's sweep |
| List and data | 7 | table, evidence-list, evidence-span, compare-strip, block-library, progress, skeleton | Round 3: row tiles |
| Inherit only | 7 | logo, separator, spinner, scroll-area, resizable, canvas-edge, node-port | None: their stories pass in every round (row 33) |

compare-strip and version-badge are `planned` (no code, `coverage.md`): their entries take a note that these rules apply when they are built.

### What changes in the contract

The names, the values and the migration of each recipe are the ds-architect's tech notes (`docs/specs/ORV-322/tech.md`) and, from round 2, the designer's design. This spec fixes what changes, where, and what holds it.

- **Round 1** (tech notes sections 2 to 13, design rows R1-A and R1-B). Primitive: eight steps, the two warm grey steps `gray.150` and `gray.750` and the six hue-free steps of `uil-brand-1` (`uil-copy-1`). Semantic: 19 tokens change a value (the 14 of tech notes section 3, and the light values of `surface.canvas`, `surface.raised`, `surface.board`, `surface.disabled` and `action.primary-disabled` under `uil-brand-1`) and no name is added or removed. Component: 45 tokens re-pointed, the 32 of tech notes section 7 and the 13 disabled tokens of design R1-A.2, each still referencing a semantic token. Recipes: six lines of `src/recipes/recipes.css` change name only and one rule is added, the disabled placeholder rule of design R1-A.3; `src/recipes/pairs.ts` splits the boundary slots into `BOUNDARY_RECIPE_PAIRS`; `src/tokens/contrast-pairs.ts` gains `BOUNDARY_RULES`; `scripts/check-contrast.ts` prints the recipe pairs and the boundary lists. Profiles: the three profile sources (tech notes section 12) and the shape bands of `Profile.validate` (`uil-radius-1`). Component APIs: none change.
- **Round 2** (tech notes section 19). The `rim` group and the component tokens that read it; the backdrop tokens and, if the design needs it, a panel glass share; `TRANSLUCENT_RULES` for `uil-translucent-1`; the five temporary overlay edges back to `{border.subtle}`.
- **Round 3** (tech notes section 20). Row tile tokens, a current-row ground, `shape.tile.radius`, the emphasis surface, the stat tile's numeral sizes, a control's fill on a nested panel; Card variants (top panel, nested panel, emphasis, inverse), a tile mode for Table rows and six pattern entries. Each round's PR lists every public prop it adds or changes in its impact list, and changes no prop of a component ORV-321 uses without saying so (row 35).
- **The written contract.** DESIGN.md moves from v1.76 to v1.77 with the lines and wording of tech notes section 14; `.claude/rules/design-system.md` lines 22 and 29 change as that section gives them; AGENTS.md line 80 is reworded by the round 1 builder as that section gives it. DESIGN.md line 201 (§7, disabled: "Reduced contrast ≥ 3.0 still") stays: it holds for disabled text, which keeps its floor.

## Acceptance criteria

Each row has a check a test, a play or a walk can run. A row names its round. Fixture text is `fixtures.thai` "บันทึกการเปลี่ยนแปลง", `fixtures.latin` "Save changes", `fixtures.longThai` and `fixtures.missingLabel` "ไม่มีข้อมูล" unless the row says otherwise. "Every set" means neutral, professional, friendly and orivilo (`CONTRAST_SETS`); "both modes" means light and dark.

Rows 1 to 13 are round 1, the token flip; rows 14 to 22 round 2, the rim and the glass; rows 23 to 28 round 3, the patterns and the screens; row 29 rounds 2 and 3; rows 30 to 35 every round, as the Round column shows.

<!-- prettier-ignore -->
| # | Given | When | User sees | Data effect | Check | Round |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | The token and profile sources at the branch base, 62008e2 | Round 1's token contract lands | Foundations › Semantic shows the new values of the changed tokens in both modes | `primitives.json`, `semantic.json`, `component.json`, the three profile sources, `src/profiles/model.ts` and both generated CSS files change as tech notes sections 2, 3, 7, 9, 10 and 12 give them | `pnpm --filter @orivilo/design-system tokens` run twice, then `git diff --exit-code` on the two generated CSS files; `tokens.test.ts`, `profiles.test.ts` and `orivilo.test.ts` pass in the `checks` project | 1 |
| 2 | The flip's sources, every set, both modes | The reviewer reads the diff from 62008e2 | Nothing | `border.control`, `border.subtle` and `border.disabled` resolve to `transparent` under every set; `border.card` too, except Professional's (`uil-edge-1` exception 7); text values as `uil-numeral-1` sets; no semantic name added | `git diff 62008e2 -- packages/design-system/src/tokens/source packages/design-system/src/profiles/source` shows no changed `text.` value and no added semantic name; the reviewer reads the four border tokens in `src/tokens/generated.css` and `src/profiles/generated.css` | 1 |
| 3 | The ladder, every set, both modes | The ladder test in `contrast-pairs.test.ts` runs | Nothing | None | `uil-layer-1` holds for its three pairs and, in neutral and orivilo, for hover on the fill; a sample with `surface.sunken` light set to `color.neutral.100` #F1F1F1 fails (1.03 on the page, 1.0269 exact, is not a step) | 1 |
| 4 | The radius tokens and the shipped profiles, every set | The radius test in `profiles.test.ts` runs | Nothing | None | `uil-radius-1` holds: the order under every set, control and round 999 except Professional's crisp control, every shipped profile validates with the new bands, and `refine.test.ts` passes unchanged | 1 |
| 5 | The contrast check | `pnpm contrast` runs | Its output lists each relaxed pair by name with its ratio and no pass or fail, then the text pairs and the kept non-text pairs with their ratios, and says it makes no claim of WCAG 2.2 SC 1.4.11 | None | Its last two lines are those of tech notes section 13.5 (W4 gives their counts) with 0 under floor; `contrast-pairs.test.ts` fails when `BOUNDARY_RULES` is not its closed list, when one of the 19 kept names of W3 loses its floor of 3 or falls under it, or when a text pair falls under its floor; `recipes.test.ts` fails when `BOUNDARY_RECIPE_PAIRS` is not the 26 slots of tech notes section 13.3 in order, or holds a foreground in a kept family (tripwire: moving the slot "control, edge focus" into the list fails); `color-node-contrast.test.ts` keeps every palette profile's boundary pairs at 3.0; `pnpm --filter @orivilo/intent-engine test` passes with the palette gate unchanged | 1 |
| 6 | DESIGN.md, the rules file, AGENTS.md, the ADR folder | The round 1 PR | Nothing | DESIGN.md v1.77, `.claude/rules/design-system.md` lines 22 and 29 and AGENTS.md line 80 change as tech notes section 14 gives them; ADR 0024 and ADR 0025 exist | `grep -n "UI ≥ 3.0" DESIGN.md .claude/rules/design-system.md` shows no line that floors a relaxed pair; ADR 0024 cites ORV-322 and names the kept pairs and the no-claim; ADR 0025 records the ink action; `node scripts/check-knowledge.mjs` passes | 1 |
| 7 | Foundations › Semantic, English (Foundations pages are English only today) | A person reads the page lead | The lead adds: "Control edges and fills at rest and on hover are not held to the 3.0 non-text contrast floor, by the owner's decision of 2 December 2026 (ADR 0024). Text keeps its floor." A relaxed pair shows its ratio with no pass or fail | None | Play reads the sentence and finds no "passes 3" beside `border.control` or `border.control-hover` | 1 |
| 8 | Card and the containers of tech notes section 6, every set, both modes, Thai and English, 360 px | A person opens their stories | A card with no grey line, radius 24, set off from the page by tone; menus at radius 24 with options at 16 and a faint fill-tone edge (`uil-edge-1` exception 19); a table with its header on the fill band and a faint fill-tone line between rows (exception 18); fixture text wraps or truncates and never clips | None | The plays tech notes section 15 lists for CanvasChat (composer radius 24px), MiniMap (its ground differs from the board's) and Dialog pass; Card's plays pass unchanged | 1 |
| 9 | Button, every set, both modes, Thai and English | A person opens the stories and tabs through them | Primary per `uil-action-1` with the label "บันทึกการเปลี่ยนแปลง" / "Save changes"; secondary on a soft tonal fill with no outline; ghost, destructive and intent as today; full round; focus as a violet line and halo, distinct from selected; pressed and loading as today; disabled per `uil-disabled-1` | None | `tokens.test.ts` asserts `button.primary.bg` resolves to #16151D light and #F2F1EC dark; the label pair `text.on-action` on `action.primary` holds 4.5 in `pnpm contrast`; Button's existing plays, the focus play included, pass | 1 |
| 10 | Input and the form controls of tech notes section 5, every set, both modes, Thai and English | A person types, leaves a field empty, enters a wrong value, checks a box | A tonal field with no grey edge at rest and a light hairline on hover; the placeholder readable; invalid shows the error edge and a message that says the fix; focus line and halo; disabled per `uil-disabled-1`; read-only reads as text; checkbox and radio with a light hairline at rest (`uil-edge-1` exception 8); a checked checkbox in the selection colours, as radio and switch | None | `pnpm contrast` holds the recipe pair "control, placeholder" (`input.placeholder` on `input.bg`) at its text floor; the RadioGroup plays and the EvidenceSpan play tech notes section 15 names read the hairline; `tokens.test.ts` holds the switch reference table; the form controls' existing plays pass | 1 |
| 11 | Every control on the page and on a card, every set, both modes | The `storybook` project runs | Each control is found: by its fill, or by its hairline, track or dashed edge | None | The fill-on-page and fill-on-card pairs of `uil-layer-1` pass row 3's test; `pnpm contrast` prints a ratio for each hairline, track and dashed-edge slot of `BOUNDARY_RECIPE_PAIRS`; the Recipes and modes Matrix story of every catalog entry passes with zero a11y addon violations; `pnpm --filter @orivilo/design-system build` passes | 1 |
| 12 | The three profiles | The profile tests run, and a person picks Professional and Friendly in the Storybook toolbar | Professional keeps its light card edge, its crisp corners and its own action; Friendly takes container 32 and media 20 with no edges; orivilo renders no Storybook view (ORV-52 `orv52-scope-1`) | `orivilo.json` restates the three `action.primary` tokens in violet (13 overrides); Professional and Friendly drop their border overrides as tech notes section 12 gives them | `orivilo.test.ts` counts the ten identity tokens and the three action tokens, and its row 7 expects d-1 to d-4 and d-11 to d-13 (ORV-52 spec; d-13 is the light `surface.canvas`, see the impact list); `profiles.test.ts` passes with at least 30 overrides per hand-made direction, `focus.ring` per `uil-action-1`, and `type.numeral.*` at 400 | 1 |
| 13 | Round 1's PR with its gate green (row 34) | The main session posts the PR's Storybook preview link on ORV-322 and the owner walks it | Every catalog entry's stories in light and dark, Thai and English, under every set in the toolbar, in round 1's values | ORV-322 holds the owner's go or his changes; round 2 starts after his go | The link comment on ORV-322; round 2's first envelope cites the owner's reply | 1 |
| 14 | The 28 surfaces and containers (`uil-groups-1`), every set, both modes, Thai and English | A person opens each one's stories | No grey line; rims per `uil-rim-1`; the five overlay edges of `uil-edge-1` exception 19 gone; text, states and behaviour as today | The `rim` group lands; `menu.border`, `popover.border`, `dialog.border`, `command.border` and `side-sheet.border` read `{border.subtle}` again | Plays read the computed border-box background as the rim gradient and the focus line with no rim beside it; `pnpm contrast` lists each rim token by name with no floor; each one's Matrix and existing plays pass, or are updated in the same PR with the reason | 2 |
| 15 | Every recipe in `src/recipes/recipes.css` | The edge test runs | Nothing (the test half of rows 14 and 16) | None | `uil-edge-1` holds with no exemption beyond its closed list; a sample recipe that draws `border.subtle` as a divider fails; exceptions whose round has passed are no longer allowed | 2 |
| 16 | The 16 form controls, every set, both modes, Thai and English | A person uses each, leaves it empty, enters a wrong value | Tonal fields with rims and no grey edge; an unchecked Checkbox or Radio seen by its fill and rim (`uil-edge-1` exception 8 ends); checked in the selection colours; invalid, focus, disabled and read-only as row 10 | None | The edge test; plays per state; Matrix stories | 2 |
| 17 | The 8 actions and pills | A person opens each one's stories | Tonal fills with no outline; Badge and Tag keep their feedback meanings (`uil-state-edge-1`); a selected chip keeps its selection edge | version-badge's entry takes the note of `uil-groups-1` | The edge test; existing plays | 2 |
| 18 | The members of `uil-glass-1` | A person opens each in light, in dark, and with reduced transparency | Frosted in light; members new to glass opaque in dark; solid under reduced transparency; text inside on a solid tile where it is running text | None | Plays read the computed backdrop filter and ground per mode and under reduced transparency; a test fails when a recipe outside the list reads the glass tokens | 2 |
| 19 | The glass members' text pairs | `pnpm contrast` runs | Each pair with its worst-case ratio and the backdrop that gave it | None | `uil-translucent-1` holds; W2 | 2 |
| 20 | Alert, with ORV-321 PR 264 (title and description accept a React element) | Round 2 is built | Alert's stories, those of PR 264 included, pass | None | Alert's props are unchanged by this card; if PR 264 is not merged when round 2 is built, Alert moves to round 2's last PR | 2 |
| 21 | The overlays of the surfaces group | Opened inside a profile boundary | The overlay under the trigger's profile | None | Each `InsideProfile` story passes | 2 |
| 22 | The present board | A person opens a present board | From round 1 its nodes show no hairline, set off by their card tone on paper; from round 2 each node has a rim (Q7) | None | Play reads a node's edge on a present board: transparent after round 1, the rim after round 2 | 2 |
| 23 | The 7 list and data entries, every set, both modes, Thai and English, 360 px | A person opens Table, EvidenceList, BlockLibrary, Progress and Skeleton | Rows as tiles with gaps and no divider (`uil-edge-1` exception 18 ends); a selected row in the selection colours; the current row on its own ground; compact density holds; the long Thai name wraps or truncates; a missing cell shows "ไม่มีข้อมูล" | `table.row-border` reads `{border.subtle}` again; compare-strip's entry takes the note of `uil-groups-1` | `uil-row-1`; plays read row grounds, gaps and that no row has a bottom border | 3 |
| 24 | PageHeader and SectionHeader, Thai and English | A person opens their stories | A two-tone title where the story gives one; spacing above the title as today (`header-type-1` of ORV-225 and ORV-251) | None | `uil-numeral-1` (the two-tone part); existing header plays | 3 |
| 25 | Six new patterns: stat tile, nested panel, row tile, emphasis card, inverse card, tinted backdrop | Each lands | Each with Thai and English stories, every state that applies, and the Recipes and modes matrix | A catalog entry and a `coverage.md` row each; the comparison table (Untitled UI, shadcn/ui, Ours, Add, Do not copy) in the design before the story | The catalog check; each story id resolves; the designer's sign-off (row 29) | 3 |
| 26 | Every example story | The emphasis test renders each | Nothing | None | `uil-emphasis-1` holds in every render | 3 |
| 27 | A stat tile, Thai and English | A person reads it | The number leads its tile | None | `uil-numeral-1`; the play reads font size and weight of the numeral and the title, and letter-spacing 0 on Thai | 3 |
| 28 | The nine node view files under `packages/design-system/src/examples/` whose names end in `-view.tsx` (architecture, business-node, color, core-idea, foundation, identity-frame, logo-type, name, typography) | A person opens each node on the business board stories | Each view recomposed from the patterns of row 25, with no grey line | None | The edge test; the board stories' plays pass | 3 |
| 29 | A round's built components | The designer sweeps every story and signs the round off | Screenshots of the built components side by side with the eight principles; each screenshot names the principles it shows (P1 to P8), the mode and the set | The sign-off and the sweep's list of fixes land in `docs/specs/ORV-322/design.md`, one section per round | Each principle a round touches is named by at least one screenshot of that round | 2, 3 |
| 30 | A round's PR | The reviewer walks it | Nothing | None | `uil-copy-1` holds: the PR adds no image from either reference; each new primitive value has its source line in the tech notes | every |
| 31 | A round's PR | The tests run | Nothing | None | `uil-brand-1` holds: the existing face tests of `profiles.test.ts`, the focus tests of `tokens.test.ts`, a test of the light canvas and light text values and the control radius, and the copy check | every |
| 32 | `apps/web` | `pnpm build` and the e2e suite run | Pages in the new look through the tokens | `apps/web` adds no visual declaration; `globals.css` stays free of visual values | `pnpm build`; e2e (axe's text contrast rule on pages passes); a grep of the PR diff under `apps/web` for colour, radius, shadow and font values finds none | every |
| 33 | The 7 inherit-only entries | Any round lands | Their stories as before, in the round's values | None | Their stories and plays pass, or are updated as tech notes section 15 lists | every |
| 34 | A round's PR | The gate runs | Nothing | None | `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` and `pnpm contrast` pass; DESIGN.md §11 walked line by line | every |
| 35 | ORV-321's open work (PR 264, then its PR B, the change editor of competitor colours) | A round lands while it is open | ORV-321's stories pass | None | The round's impact list names every public prop it adds or changes; round 1 changes none | every |

## Rows that render nothing

- Rows: 2-6, 15, 19, 26, 30, 31, 33-35

## Rows per PR

- PR 265: rows 1-12, 30-35

Row 13, the owner's walk of the preview link, belongs to the main session and the owner and is not walked by qa.

## Worked examples

Each is one `node -e` line run from the repo root, with its input copied from its source. None was run: this spec task had no shell.

**W1, the groups** (`uil-groups-1`). Input: the group lists of `uil-groups-1` and the file names under `packages/design-system/catalog/base` and `application`. Expected output, counts as integers: `surfaces 28, headers 2, forms 16, actions 8, data 7, inherit 7 | total 68 | dup 0 | missing [] | extra []`.

```sh
node -e 'const fs=require("fs");const g={surfaces:["card","dialog","sheet","popover","tooltip","toast","alert","dropdown-menu","context-menu","command-menu","shortcut-sheet","confirm-dialog","empty-state","loading-state","collapsible","top-navigation","canvas-board","canvas-node","node-group","node-toolbar","mini-map","canvas-controls","canvas-context-menu","inspector","missing-inputs-prompt","direction-studio","canvas-chat","task-bar"],headers:["page-header","section-header"],forms:["input","input-group","password-input","textarea","select","combobox","checkbox","radio-group","switch","slider","range-slider","field","file-upload","calendar","toggle-group","tabs"],actions:["button","badge","tag","kbd","avatar","featured-icon","breadcrumb","version-badge"],data:["table","evidence-list","evidence-span","compare-strip","block-library","progress","skeleton"],inherit:["logo","separator","spinner","scroll-area","resizable","canvas-edge","node-port"]};const all=Object.values(g).flat();const cat=["base","application"].flatMap(d=>fs.readdirSync("packages/design-system/catalog/"+d).map(f=>f.replace(/\.yaml$/,"")));console.log(Object.entries(g).map(([k,v])=>k+" "+v.length).join(", "),"| total",all.length,"| dup",all.length-new Set(all).size,"| missing",cat.filter(c=>!all.includes(c)),"| extra",all.filter(a=>!cat.includes(a)))'
```

**W2, text on glass over the worst-case backdrop** (`uil-translucent-1`). Input: the glass share `--op-opacity-glass: 0.72` (`src/tokens/generated.css`), a white glass ground (`surface.card` light), black as the backdrop of a layer over a preview, and the light `text.primary` #16151D and `text.secondary` #5B5A66 (DESIGN.md §3.1). The ground is mixed in sRGB as the recipes mix it. Expected output, ratios to two decimals by `toFixed`: `9.09 3.40`. The secondary text falls under 4.5 over black, so a layer over a preview needs a higher share (about 0.84 or more, tech notes section 19.2), the solid method, or primary ink only; the designer decides (D5).

```sh
node -e 'const lin=c=>{c/=255;return c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4};const L=([r,g,b])=>0.2126*lin(r)+0.7152*lin(g)+0.0722*lin(b);const over=(fg,a,bg)=>fg.map((v,i)=>a*v+(1-a)*bg[i]);const ratio=(x,y)=>{const[a,b]=[L(x),L(y)].sort((p,q)=>q-p);return (a+0.05)/(b+0.05)};const glass=over([255,255,255],0.72,[0,0,0]);console.log(ratio([0x16,0x15,0x1d],glass).toFixed(2),ratio([0x5b,0x5a,0x66],glass).toFixed(2))'
```

**W3, the kept non-text pairs** (`uil-contrast-1`). Input: `packages/design-system/src/tokens/source/semantic.json` at the base, 62008e2. The walk lists each token whose contrast floor is 3, then drops the two relaxed names. Expected output, counts as integers then names in file order: `21 19 border.strong border.error action.primary action.destructive focus.ring brand.dot-small canvas.selection port.text port.image port.palette port.type port.profile edge.stroke edge.stroke-hover edge.stroke-selected edge.stroke-invalid edge.stroke-stale ai.gradient-start ai.gradient-end`. After round 1 the two relaxed names carry `floor: null`, so the walk prints `19 19` and the same names.

```sh
node -e 'const s=require("./packages/design-system/src/tokens/source/semantic.json");const out=[];const walk=(o,p)=>{for(const [k,v] of Object.entries(o)){if(k.startsWith("$")||!v||typeof v!=="object")continue;const c=v.$extensions&&v.$extensions.orivilo&&v.$extensions.orivilo.contrast;if(c&&c.floor===3)out.push(p+k);walk(v,p+k+".")}};walk(s,"");const relaxed=["border.control","border.control-hover"];const kept=out.filter(n=>!relaxed.includes(n));console.log(out.length,kept.length,kept.join(" "))'
```

**W4, the counts `pnpm contrast` prints after round 1** (`uil-contrast-1`, row 5). Input, copied from tech notes sections 13.2, 13.3 and 13.5: 108 floored semantic pairs, 334 floored recipe pairs, 4 semantic and 26 recipe boundary pairs, 4 sets, 2 modes. Expected output, integers: `864 2672 240`.

```sh
node -e 'const sets=4,modes=2,semantic=108,recipe=334,boundarySemantic=4,boundaryRecipe=26;console.log(semantic*sets*modes,recipe*sets*modes,(boundarySemantic+boundaryRecipe)*sets*modes)'
```

**W5, the ladder steps under neutral** (`uil-layer-1`). Input, the hex values of `packages/design-system/src/tokens/source/primitives.json` after round 1 (tech notes sections 2 and 4.1; the light values from design R1-B.1 under `uil-brand-1`): light `white` #FFFFFF, `color.neutral.50` #F4F4F4, `color.neutral.150` #EAEAEA, `color.neutral.200` #E2E2E2; dark `gray.900` #16151D, `gray.800` #1E1D26, `gray.750` #25242E, `gray.700` #2B2A36. Pairs in order: card on page, fill on card, fill on page, hover on fill. Expected output, exact ratios to three decimals by `toFixed`: `light 1.100 1.203 1.094 1.077 | dark 1.086 1.089 1.182 1.085`. To four decimals the light steps are 1.0999, 1.2030, 1.0938 and 1.0768. Each is at least the floor of `uil-layer-1`. The main session ran this line on 2026-12-02 and it printed the expected output.

```sh
node -e 'const lin=c=>{c/=255;return c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4};const L=h=>{const n=parseInt(h,16);return 0.2126*lin(n>>16)+0.7152*lin((n>>8)&255)+0.0722*lin(n&255)};const R=(x,y)=>{const[a,b]=[L(x),L(y)].sort((p,q)=>q-p);return ((a+0.05)/(b+0.05)).toFixed(3)};console.log("light",R("FFFFFF","F4F4F4"),R("EAEAEA","FFFFFF"),R("EAEAEA","F4F4F4"),R("E2E2E2","EAEAEA"),"| dark",R("1E1D26","16151D"),R("25242E","1E1D26"),R("25242E","16151D"),R("2B2A36","25242E"))'
```

## Out of scope

- The screen flow and layout of `apps/web` pages beyond what the tokens and components carry (the POC focus is function).
- The palette gate for a customer's brand (E7, E8) and anything the colour node decides for a customer.
- New features, new copy beyond the Foundations sentence of row 7, icons, the logo, motion.
- The marketing tier, Figma, export.
- Any image, colour, icon or layout from the two references (`uil-copy-1`).
- A claim of meeting the non-text contrast criterion (`uil-contrast-1`).
- Redesigning the brand values of the professional, friendly and orivilo profiles beyond what the rules need (Q6).
- A version on the token sources that pins an approved snapshot to a look: a snapshot approved before round 1 renders in the new look (tech notes section 17); pinning is a separate card if the owner wants it.

## Open questions (option, impact, default)

<!-- prettier-ignore -->
| Id | Question | Options and impact | Default or answer |
| --- | --- | --- | --- |
| Q1 | Primary action in ink or in violet | Ink: a calmer screen, violet kept for focus, links, selection and emphasis; DESIGN.md §2 and §8 change and the shared-value test is replaced. Violet: the guideline as today | Answered: ink in the Studio (O10, comment 10929), in round 1; ADR 0025 |
| Q2 | Top panels frosted or opaque | Frosted needs the tinted backdrop and `uil-translucent-1`; opaque is the ladder and a rim only | Frosted in light; the opaque method in dark and dense areas, as `uil-glass-1` says |
| Q3 | Is text contrast relaxed too | Yes: lighter secondary text, no reading floor. No: text keeps its floors | No: the reading `uil-contrast-1` runs on; ADR 0024 |
| Q4 | How many emphasis cards per view | One keeps it an emphasis; more turns it into decoration | The counts `uil-emphasis-1` sets |
| Q5 | Does lime become a second action colour | Yes breaks DESIGN.md §2 "lime is spent once" | No |
| Q6 | What the professional, friendly and orivilo profiles do | Same rules with their own values; or keep their look | Same rules, own values (tech notes section 12): the relaxed contrast covers all four sets, since they share one recipe set; Professional and Friendly keep their surfaces and their own action, orivilo its violet action; nothing tells a customer their output meets the non-text criterion |
| Q7 | The present-board node hairline (ORV-274) | Keep the light hairline; or turn it into a rim | Answered: the hairline goes in round 1, since `border.subtle` is transparent; the rim comes in round 2 (row 22) |
| Q8 | Separator keeps its line | Keep it as a component a page places on purpose; or retire the line | Keep it, in the fill tone from round 1 |
| Q9 | Black and white in the backdrop set of a layer over a preview | In: the honest worst case (W2); out: easier ratios that a dark image can break | In |
| Q10 | Labels and descriptions in `text.secondary`, and a third tone for large headings (O12) | Yes: a quieter hierarchy, more text at the secondary tone; no: text as today | Open for round 3, judged by the owner on the board's real screens; no change until then (`uil-numeral-1`) |

### Open points for the ds-architect and the designer

- **D1.** Answered in round 1 (tech notes section 4): the ladder's values per level and mode; the floor is the one `uil-layer-1` defines.
- **D2.** Answered in round 1 (tech notes section 9): the radius values and bands of `uil-radius-1`; the tile radius is round 3's.
- **D3.** Round 2: the rim's stops and shares per mode; the token shapes and the drawing technique are tech notes section 19.1.
- **D4.** Round 1 adds no semantic name. Rounds 2 and 3: token names for the backdrop, the current row, the tile, the emphasis surface and its ink, and the state edge, as tech notes sections 19 and 20 shape them.
- **D5.** Round 2: glass shares and blur per member, and the backdrop set of each (`uil-translucent-1`, W2); a layer over a preview needs a share of about 0.84 or more for secondary text, the solid method, or primary ink only.
- **D6.** Numeral weight answered in round 1 (`uil-numeral-1`); the numeral sizes and the two-tone heading are round 3's.

## Impact list

Counts from tech notes section 23 for round 1; rounds 2 and 3 list their own.

- **Tokens.** Primitives 207 (was 199: `gray.150`, `gray.750` and the six `color.neutral` steps 25, 50, 100, 150, 200 and 300 of `uil-brand-1` added); semantic 156, 19 values change (14 from tech notes section 3, 5 light values from design R1-B), 0 names added or removed, two contrast floors to `null`; component 689, 45 re-pointed (the 32 of tech notes section 7 and the 13 of design R1-A.2), 0 added; every component token still references a semantic one. Glass tokens (`elevation.glass.blur`, `elevation.glass.opacity`) are read today by the toolbar, node, command and shelf recipes; round 2 widens their readers to the list of `uil-glass-1`.
- **Recipes.** `src/recipes/recipes.css` (in round 1, six lines change name and one rule is added, the disabled placeholder rule of design R1-A.3), `src/recipes/pairs.ts` (334 floored and 26 boundary pairs), `src/tokens/contrast-pairs.ts`, `recipes.test.ts`.
- **Profiles.** `src/profiles/source/orivilo.json` (the 10 identity tokens; round 1 adds the three `action.primary` tokens: 13 overrides), `professional.json` (64 entries, was 67), `friendly.json` (75, was 79), `src/profiles/generated.css`, `src/profiles/model.ts` (the shape bands), `profiles.test.ts`, `orivilo.test.ts`.
- **Tests that assert today's look.** `tokens.test.ts` (the shared value of `brand.signature` and `action.primary` is replaced; the focus tests stay), `profiles.test.ts` (the `focus.ring` tie, the numeral weights), `contrast-pairs.test.ts`, `color-node-contrast.test.ts`, and the plays tech notes section 15 lists.
- **DESIGN.md**, **`.claude/rules/design-system.md`** and **AGENTS.md line 80**: the lines of tech notes section 14.
- **The contrast check.** `scripts/check-contrast.ts` and its output.
- **Catalog.** The 68 entries change through tokens in round 1; `coverage.md` and six new pattern entries in round 3.
- **Stories.** Every story file under `packages/design-system/src` is re-read by the designer in round 2's sweep (row 29).
- **`apps/web`.** It reads tokens only and needs no edit for the look. What could still break: e2e assertions on computed styles, a page whose layout relied on a card's line to separate two blocks, and the board views until round 3.
- **ORV-52 spec.** Its diff table gains d-11, d-12 and d-13 and its row d-9 reads the new radii (row 12). d-13: the orivilo profile restates no surface, so its light `surface.canvas` renders the Studio's hue-free #F4F4F4 where the brand spec's paper is #F4F4F0; the profile's Studio surfaces follow the Studio, and the brand book's own paper colour is data and does not change (main session under the owner's POC delegation, comment 10942). On 2026-12-02 ORV-323 withdrew d-13 (`book-paper-1`, ORV-323 spec v1.2; ORV-52 spec v1.5).
- **ORV-321.** PR 264 widens Alert's title and description (row 20); its PR B, the change editor of competitor colours, composes form controls that round 1 changes through tokens only (row 35).
- **ADRs.** ADR 0024 (proposed, `uil-contrast-1`), ADR 0025 (the ink action, `uil-action-1`); ADR 0015's Status line points to ADR 0024.

## Depends on

- ORV-322 description (the owner's words, O1 to O9), comment 10928 (the main session's reading and defaults), comment 10929 (O10), comment 10930 (O11 and the main session's decisions), comment 10932 (O12), comment 10941 (the designer's sign-off of PR 265, findings F1 and F2), comment 10942 (O13); the analysis page the owner read.
- `docs/specs/ORV-322/tech.md` (round 1's design, the shapes of rounds 2 and 3); `docs/specs/ORV-322/design.md` (rows R1-A and R1-B).
- ADR 0003 (our own visual layer), ADR 0012 (gates, decision 4), ADR 0015 (standards; its WCAG row amended by ADR 0024), ADR 0021 (the colour node sets the focus ring for a customer; untouched), ADR 0024 (`docs/adr/0024-system-ui-relaxes-boundary-contrast.md`, the relaxed boundary contrast), ADR 0025 (`docs/adr/0025-studio-primary-action-in-ink.md`, the ink primary action).
- Owner decisions kept: ORV-118 (the violet signature; its shared value with the action changes by ADR 0025), ORV-56 (the Note card is glass), ORV-59 (the node header frame), ORV-192 comment 10403 (focus takes the brand hue), ORV-274 (present board; Q7), ORV-275 (the faces), ORV-290 row 28 (the stage's page bounds).
- ORV-52 spec (the orivilo profile's diff against the brand spec).
- ORV-321 PR 264 and its PR B (rows 20 and 35).

## Changelog

- v1 (2026-12-02): first version from the owner's words of 2026-12-02 and ORV-322 comment 10928. Downstream to write: the ds-architect's tech notes and the designer's `design.md` (D1 to D6), the ADR of `uil-contrast-1`.
- v2 (2026-12-02): three rounds in place of five waves (O11, comment 10930); the owner's seven Thai sentences quoted, and his later decisions O10 to O12 added; the ink primary action approved (Q1, comment 10929) and its ADR named, 0025; text colour values unchanged in round 1 (O12, `uil-numeral-1`) and Q10 added; ADR 0024 named in place of "0023 at this writing"; new rule `uil-rounds-1`; `uil-edge-1` counts `surface.sunken` drawn as a line as neutral and holds a closed list of 19 exceptions from tech notes section 22 and section 8, each with its end round or kept; `uil-layer-1` sets D1's floor and adds the fill-on-page pair; `uil-radius-1` sets D2's values and the shape bands; `uil-contrast-1` names the closed lists of ADR 0024 and the customer palette's kept floor; Q6 and Q7 answered; W4 and W5 added, W1 loses its pending count. Removed: rule `uil-pending-1` (round 1 moves all 68 entries at once, so no entry waits, and the lines that stay are exceptions of `uil-edge-1` with their end round), with `uil-edge-1`'s old exception 8 that pointed to it and the old exception 7 (the present-board node hairline, now gone in round 1); v1 row 23 (the primary action applied in wave 3: ink lands in round 1, rows 1 and 9); the checkpoint story and its two captions (v1 row 12 becomes the owner's walk, row 13). Row map, v1 to v2: 1 to 1, 2 to 15, 3 to 3, 4 to 4, 5 to 5, 6 to 6, 7 to 7, 8 to 8, 9 to 9, 10 to 10, 11 to 11, 12 to 13, 13 to 29, 14 to 30, 15 to 31, 16 to 14, 17 to 18, 18 to 19, 19 to 20, 20 to 21, 21 to 16, 22 to 17, 23 removed, 24 to 23, 25 to 24, 26 to 25, 27 to 26, 28 to 27, 29 to 28, 30 to 22, 31 to 32, 32 to 33, 33 to 34, 34 to 35; rows 2 and 12 are new. Review downstream: `docs/specs/ORV-322/tech.md` (front matter names spec v1; section 13.6's ladder test gains the fill-on-page pair; section 22 is now applied), `docs/adr/0024-system-ui-relaxes-boundary-contrast.md` and `docs/adr/0025-studio-primary-action-in-ink.md` (their Status lines name spec v1), the round 1 builder envelopes (rows 1 to 13), and `docs/specs/ORV-52/spec.md` (edited in the same task).
- v2.1 (2026-12-02): bookkeeping, no new requirement; no row, rule, count, worked example or open question changes. New section `## Rows per PR` with the line for round 1's PR 265 (rows 1 to 12 and 30 to 35), so the qa result recorder walks only those; row 13, the owner's walk of the preview link, stays with the main session and the owner. `uil-edge-1` exception 14 names the token the stage's page bounds take, the light hairline `border.control-hover` in place of `surface.sunken`, which is the stage's own ground so the line could not be seen (main session under the owner's POC delegation, ORV-322 comment 10939; built in 597b079, tech notes section 8 rows 1528 and 1535); the exception stays kept. The main session's other decisions on the round 1 build, recorded in ORV-322 comment 10938 and not restated as rules here: a text port may share its value with the ink action (`canvas.test.ts`), and `pnpm contrast` prints one line per relaxed pair, 30 lines, with the count 240 in its last line. Review downstream: the qa envelope of PR 265 (the recorder reads the new `## Rows per PR` line).
- v2.2 (2026-12-02): two decisions, no row added, removed or renumbered. (1) The owner's decision O13 (ORV-322 comment 10942, "สีเทาเปลี่ยนได้เลย"): the Studio's light side moves from the warm grey to a grey with no hue, design row R1-B; `uil-brand-1` now defines the six `color.neutral` primitives and the eight light values that read them, and records that the owner replaced mood E's warm paper; round 1 adds eight primitives (was two; 207, was 201) and changes 19 semantic values (was 14); row 3's failing sample becomes `color.neutral.100` #F1F1F1 (1.0269 on the page); W5 takes the neutral inputs and the output the main session ran, `light 1.100 1.203 1.094 1.077 | dark 1.086 1.089 1.182 1.085`; the ramp's name `color.neutral` is a main session decision under the owner's POC delegation; design row R1-C is not taken. (2) New rule `uil-disabled-1`, the disabled look of design row R1-A, the fix of findings F1 and F2 of the designer's sign-off of PR 265 (comment 10941); rows 9 and 10 point to it in place of "disabled as today" and "disabled". Review downstream: `docs/specs/ORV-322/tech.md` (sections 1, 2, 3, 4.1, 5 and 14), DESIGN.md sections 2 and 3.1, the builder envelope of the fix, and the qa envelope of PR 265.
- v2.3 (2026-12-02): bookkeeping that follows v2.2, no row added, removed or renumbered and no new requirement. Row 12's check and the impact list's ORV-52 line name a new diff d-13 beside d-11 and d-12: the orivilo profile restates no surface, so its light `surface.canvas` renders the Studio's hue-free #F4F4F4 where the brand spec's paper is #F4F4F0 (main session under the owner's POC delegation, comment 10942: the profile's Studio surfaces follow the Studio; the brand book's own paper colour is data and does not change). The round 1 token summary and the impact list's token line count 45 re-pointed component tokens (was 32): the 32 of tech notes section 7 and the 13 disabled tokens of design R1-A.2. The round 1 recipes sentences (`uil-rounds-1`, the round 1 contract summary and the impact list) add one recipe rule, the disabled placeholder rule of design R1-A.3, beside the six name changes. Review downstream: `packages/design-system/src/profiles/orivilo.test.ts` (its diff list gains d-13), `docs/specs/ORV-52/spec.md` (edited in the same task, v1.4), and the qa envelope of PR 265.
- v2.4 (2026-12-02): a change of form only, so the qa result recorder can read the acceptance table; no requirement, rule, row text, row number, count, worked example or open question changes. The table of the eight principles and the open questions table take the header cell "Id" in place of "#", so the acceptance table is the only table whose header starts with "#". The four acceptance tables (round 1, round 2, round 3, and rounds 2 and 3 with every round) become one table, rows 1 to 35 on consecutive lines; their four headings go, and one sentence above the table says which rows belong to which round, as the Round column shows. Review downstream: the qa envelope of PR 265 (the recorder reads rows 1 to 35 from the one table).
- v2.5 (2026-12-02): a pointer only, no row, rule, count or open question changes. On 2026-12-02 ORV-323 withdrew ORV-52's d-13 (`book-paper-1`, ORV-323 spec v1.2; ORV-52 spec v1.5): the orivilo profile restates the eight light surface tokens with their warm steps, so its light `surface.canvas` renders #F4F4F0; the impact list's ORV-52 line says so. Row 12 and the impact list's Profiles line still read 13 overrides and d-11 to d-13, unedited. Review downstream: none in this spec; ORV-323 spec v1.2 lists the files.
