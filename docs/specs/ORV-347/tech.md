---
issue: ORV-347 (https://tpetkaew.atlassian.net/browse/ORV-347)
spec: docs/specs/ORV-347/spec.md v1.5
design: docs/specs/ORV-347/design.md round 7
task: ORV-347-tech
author: ds-architect
date: 2026-12-09
base: b6d3c4d (feature/ORV-347-sign-in-page, develop merged in at ac402ea)
---

# ORV-347 tech notes: the sign-in screen, its stage and its glass, and the build order

These notes say how the account screen of the spec and the design is built: every contract that changes, the impact list, the test that proves each acceptance row, and the build order as clauses C1 to C19 in three PRs. They were checked against the sources on the base commit: `packages/design-system/src/recipes/recipes.css`, `src/recipes/pairs.ts`, `src/recipes/recipes.test.ts`, `src/tokens/contrast-pairs.ts` and its test, `src/tokens/source/*.json`, `src/tokens/tokens.test.ts`, `src/profiles/model.ts`, `src/profiles/index.ts`, `src/profiles/profiles.test.ts`, `src/components/backdrop/Backdrop.tsx`, `src/components/canvas-board/CanvasBoard.tsx`, `src/components/card/Card.tsx`, `src/i18n/LocaleProvider.tsx`, `src/examples/orivilo-canvas.tsx` and `orivilo-canvas.data.ts`, `src/testing/window.ts` and `visual-asserts.ts`, the catalog entries `backdrop.yaml`, `canvas-board.yaml` and `coverage.md`; in the app `app/layout.tsx`, `app/layout.test.tsx`, `app/not-found.tsx`, `app/account/*`, `i18n/*`, `proxy.ts`, `security-headers.ts`, `next.config.ts`, `e2e/pages.a11y.spec.ts`; `DESIGN.md` sections 3.3, 6 and 12; `.claude/rules/design-system.md`, `security.md` and `testing.md`; ADR 0024, 0026 and 0027.

The spec stays the one home of every rule; these notes cite a rule by its id and a row by its number, and add only how each is built. Where the spec or the design says something the code cannot do, section 20 names the line and the reading these notes build. The design is cited by its builder rows (B1 to B18) and its piece table; positions and sizes are the design's and are never restated here.

## 1. Decisions

<!-- prettier-ignore -->
| # | Decision | Reason | Set aside |
| --- | --- | --- | --- |
| D1 | The stage's share is one new semantic token, `elevation.glass.stage-opacity`, light `{opacity.100}`, dark `{opacity.40}`, Studio-scoped, with the remap `elevation.glass.panel-opacity` in `STUDIO_REMAP`. | The stage is the Studio's own chrome on the Studio's backdrop, whose three colours are already Studio-scoped. The scope makes a profile that names the token fail `Profile.validate()` with the existing Studio-only error, so no profile can lower the share (section 17). Inside a customer boundary the backdrop is flat and the stage card reads as that profile's own top panel. Light is solid because no light stage is drawn (`signin-dark-1`, open question 3): a light stage would need its own proof. | No scope: Professional, Friendly and `orivilo` restate `elevation.glass.*` today (`panel-opacity` at 1), so an unscoped share is open to a profile and its contrast entry would be judged on values that never render. |
| D2 | The rim is a new kind `rim.stage` (four tokens, white at 0.90 and 0.30 light, 0.30 and 0.08 dark), with no scope. | A rim is decoration reported with no floor (ADR 0024, ADR 0026), and `tokens.test.ts` holds that a rim token carries no scope; a profile may restate a rim kind as it may today. | Scoping the rim too: it would break the rim rule of ADR 0026 for no floor it protects. |
| D3 | Two member groups of component tokens, `card.panel-stage-*` and `node.stage-*`, eight each, including their own solid grounds `card.panel-stage-bg` and `node.stage-bg` (both `{surface.card}`). | The glass reader test (`recipes.test.ts`, `glassReaderFindings`) requires every glass member to read `--cmp-<group>-opacity`, `-blur`, `-saturate` and to fall back to `--cmp-<group>-bg`; the play helper `expectGlass(el, member, solid)` reads the same names. | The design's grounds `node.bg` and `card.panel-bg` (B12.3): the reader test would report the fallbacks as borrowed. |
| D4 | `Backdrop` gains `variant?: "default" \| "stage"`; `"stage"` writes `data-variant="stage"`, the default writes no attribute. | A closed set in the catalog's own `variants` field, so an agent reads the stage as a variant of the backdrop; the default leaves today's markup byte for byte. | The design's `stage?: boolean` with `data-stage` (B13): also closed, but it hides a visual variant from the catalog's `variants` list. |
| D5 | `CanvasBoard` gains `ground?: "board" \| "none"`, default `"board"`; `"none"` is for a present board and throws on an edit board. | The status line is an edit board's only live region; a board without it must be one nobody operates. Throwing follows `Card`'s precedent for a panel off a backdrop. | Allowing `none` on an edit board: an editable board with no live region. |
| D6 | The stage's dots stay the present board's dots, `surface.sunken` (`recipes.css`, the `.ds-board[data-variant="present"]` rule). `canvas.grid` keeps its `EXEMPT` entry. | The present board draws its dots in `surface.sunken`, not `canvas.grid`; the stage entries name the colour that is drawn. | The design's `canvas.grid` (B10, B12.5): it names the edit board's dot. Section 4.4 gives the change if the designer wants that dot. |
| D7 | `TranslucentRule` gains an optional `saturate` (a semantic number path): the member's own backdrop-filter saturation, applied to each backdrop before the mix. Only the two stage entries set it. | Round 5 measured the worst backdrop after saturate 1.4; the grammar could not say it. The forecast reproduces round 5's 6.65 over the saturated violet glow with it. Entries without it compute exactly as today, so no pinned figure moves. | A per-backdrop `saturate` on the mix kind: the filter saturates everything behind the card, grey dots included, so it belongs to the member. |
| D8 | A third entry, "Text on the dark backdrop", holds the text with no card under it: the language switch, the caption, the board's node names and the credit. | No pair covers text placed directly on the backdrop today (the backdrop "holds no text of its own", catalog `backdrop.yaml`). It is expressed in today's grammar: the violet glow at its share over the bare ground and over the lime peak, the two brightest points. | A new closed list for text on a ground: more grammar for one screen. |
| D9 | The shell header stays in `app/layout.tsx`, extracted to `ShellHeader` and wrapped in a client gate, `ShellHeaderGate`, that renders nothing when `useSelectedLayoutSegment()` is `"account"`. The account page renders `ShellHeader` itself in its signed-in and not-configured views. No route folder moves. | Every other route keeps the same header markup byte for byte (section 11.3). The route group of design B1 moves 42 route files, 71 parent imports and 38 mocked module paths, among them the business server actions that run the authorization helper and the rate limiter, for a header one view must drop. | The `(shell)` route group (B1); a `ShellHeader` in every page (every new page must remember it). |
| D10 | `OriviloStage` takes `layout` and `palette?: "named" \| "swatches"` (default `"named"`), and always draws English pieces and lazy pictures. The palette option reaches `PaletteBody` through the canvas example's own `PageContext` (`stage: true`, `palette`), which `OriviloStage` sets; the account example passes `"swatches"`. | English is the owner's rule for every stage (`signin-stage-1` clause 11), so it is not optional. The palette as an option of the stage export is the main session's ruling on design round 7 (recorded in the spec's rulings on design round 7); the prototype keeps its default. | The design's `view, label, places, extraNodes, extraEdges, extraBody, dropEdges, children` (B9): no story needs the extras, and `layout` carries the view and the places together. |
| D11 | The pictures are served from `apps/web/public/orv-274/`, copied by a script and held byte-equal by a test (home (a) of `signin-stage-1` clause 4). | The records keep their `/orv-274/...` paths, so the canvas example, its records and `orivilo-canvas.test.ts` stay unchanged and Storybook and the app serve the same path; the example needs no base-path prop. | Home (b), a bundled asset: the records' string paths would become imports, changing `orivilo-canvas.data.ts` and its test. |
| D12 | Three PRs, the spec's vertical split, with the measured overrun stated (section 18). | Each leaves `develop` shippable: PR 1 a working sign-in screen with no stage, PR 2 the stage, PR 3 the glass. | A fourth PR for the header gate alone: about 150 lines with no use before the screen. |
| D13 | One new ADR, 0028, for D1, D7 and D8 (section 19); it is outside this task's write set. | A Studio-scoped number and a saturate term in the translucent grammar extend the contract kinds of ADR 0026. | Recording them only here: ADR 0026's kinds would read as closed. |

## 2. The token contract (PR 3)

### 2.1 Semantic tokens, `semantic.json`

<!-- prettier-ignore -->
| Path | Type | Light | Dark | Scope | `$description` |
| --- | --- | --- | --- | --- | --- |
| `elevation.glass.stage-opacity` | number | `{opacity.100}` | `{opacity.40}` | studio | The share of a card on the stage backdrop (ORV-347 `signin-glass-1`); solid in light, where no stage is drawn |
| `rim.stage.start` | color | `{color.white}` | `{color.white}` | none | |
| `rim.stage.start-opacity` | number | `{opacity.90}` | `{opacity.30}` | none | |
| `rim.stage.end` | color | `{color.white}` | `{color.white}` | none | |
| `rim.stage.end-opacity` | number | `{opacity.30}` | `{opacity.8}` | none | |

Every primitive named exists today (`opacity.8`, `30`, `40`, `90`, `100`). No primitive changes. Blur and saturate reuse `elevation.glass.blur` (20 px) and `elevation.glass.saturate` (1.4).

`src/profiles/model.ts`, `STUDIO_REMAP` gains one line: `"elevation.glass.stage-opacity": "elevation.glass.panel-opacity"`. Every profile block of `src/profiles/generated.css` and the runtime CSS of `orivilo` then carry `--ds-elevation-glass-stage-opacity: var(--ds-elevation-glass-panel-opacity);`.

### 2.2 Component tokens, `component.json`

<!-- prettier-ignore -->
| Path | Value |
| --- | --- |
| `card.panel-stage-bg` | `{surface.card}` |
| `card.panel-stage-opacity` | `{elevation.glass.stage-opacity}` |
| `card.panel-stage-blur` | `{elevation.glass.blur}` |
| `card.panel-stage-saturate` | `{elevation.glass.saturate}` |
| `card.panel-stage-rim-start` | `{rim.stage.start}` |
| `card.panel-stage-rim-start-opacity` | `{rim.stage.start-opacity}` |
| `card.panel-stage-rim-end` | `{rim.stage.end}` |
| `card.panel-stage-rim-end-opacity` | `{rim.stage.end-opacity}` |
| `node.stage-bg` | `{surface.card}` |
| `node.stage-opacity` | `{elevation.glass.stage-opacity}` |
| `node.stage-blur` | `{elevation.glass.blur}` |
| `node.stage-saturate` | `{elevation.glass.saturate}` |
| `node.stage-rim-start` | `{rim.stage.start}` |
| `node.stage-rim-start-opacity` | `{rim.stage.start-opacity}` |
| `node.stage-rim-end` | `{rim.stage.end}` |
| `node.stage-rim-end-opacity` | `{rim.stage.end-opacity}` |

Run `pnpm --filter @orivilo/design-system tokens` and commit `src/tokens/generated.css` and `src/profiles/generated.css`. The component tokens reaching `elevation.glass.*` grow by six (the opacity, blur and saturate of each group).

## 3. Recipe rules, `recipes.css`

### 3.1 The backdrop (PR 3)

In `.ds-backdrop`, the first gradient's position becomes a local property with today's value, so a page backdrop computes exactly as before:

```css
.ds-backdrop {
  --_glow-start-at: 8% 0%;
  --_backdrop:
    radial-gradient(
      70% 90% at var(--_glow-start-at),
      color-mix(
        in srgb,
        var(--cmp-backdrop-glow-start) calc(var(--cmp-backdrop-glow-start-opacity) * 100%),
        transparent
      ),
      transparent 62%
    ),
    radial-gradient(
      60% 80% at 100% 100%,
      color-mix(
        in srgb,
        var(--cmp-backdrop-glow-end) calc(var(--cmp-backdrop-glow-end-opacity) * 100%),
        transparent
      ),
      transparent 62%
    ),
    var(--cmp-backdrop-ground);
  background: var(--_backdrop);
  background-attachment: fixed;
}
/* The stage backdrop (ORV-347 signin-stage-1): the violet glow centred on the sign-in card's side. */
.ds-backdrop[data-variant="stage"] {
  --_glow-start-at: 30% 50%;
}
```

### 3.2 The sign-in card on the stage (PR 3), after the top panel's two fallback blocks

```css
/* The top panel on the stage backdrop (ORV-347 signin-glass-1): glass in dark at the stage share,
 * the stage rim on the border area. --_g stays the panel's (var(--_glass)), so a selected panel
 * keeps its opaque ground. Solid under reduced transparency and without blur or border-area clip. */
.ds-backdrop[data-variant="stage"] .ds-card[data-variant="panel"] {
  --_glass: color-mix(
    in srgb,
    var(--cmp-card-panel-stage-bg) calc(var(--cmp-card-panel-stage-opacity) * 100%),
    transparent
  );
  --_rim-start: var(--cmp-card-panel-stage-rim-start);
  --_rim-start-opacity: var(--cmp-card-panel-stage-rim-start-opacity);
  --_rim-end: var(--cmp-card-panel-stage-rim-end);
  --_rim-end-opacity: var(--cmp-card-panel-stage-rim-end-opacity);
  backdrop-filter: blur(var(--cmp-card-panel-stage-blur))
    saturate(var(--cmp-card-panel-stage-saturate));
}
@media (prefers-reduced-transparency: reduce) {
  .ds-backdrop[data-variant="stage"] .ds-card[data-variant="panel"] {
    --_glass: var(--cmp-card-panel-stage-bg);
    backdrop-filter: none;
  }
}
@supports not ((backdrop-filter: blur(1px)) and (background-clip: border-area)) {
  .ds-backdrop[data-variant="stage"] .ds-card[data-variant="panel"] {
    --_glass: var(--cmp-card-panel-stage-bg);
  }
}
```

Both fallback blocks are needed: the selector weighs 0,4,0 and outweighs the top panel's own fallbacks (0,2,0).

### 3.3 The stage's nodes (PR 3), after the Note card's two fallback blocks and before `.ds-node:hover`

```css
/* The nodes of a ground-less board on the stage backdrop (ORV-347 signin-glass-1): glass in dark at
 * the stage share. A board drawn inside one of these nodes is excluded by the :not(), so its nodes
 * keep their solid ground. */
.ds-backdrop[data-variant="stage"]
  .ds-board[data-ground="none"]
  .ds-node:not(.ds-board .ds-board .ds-node) {
  --_glass: color-mix(
    in srgb,
    var(--cmp-node-stage-bg) calc(var(--cmp-node-stage-opacity) * 100%),
    transparent
  );
  --_g: var(--_glass);
  --_rim-start: var(--cmp-node-stage-rim-start);
  --_rim-start-opacity: var(--cmp-node-stage-rim-start-opacity);
  --_rim-end: var(--cmp-node-stage-rim-end);
  --_rim-end-opacity: var(--cmp-node-stage-rim-end-opacity);
  backdrop-filter: blur(var(--cmp-node-stage-blur)) saturate(var(--cmp-node-stage-saturate));
}
/* plus the same two fallback blocks as 3.2, with --cmp-node-stage-bg */
```

A stage node has one `.ds-board` ancestor, so `:not(.ds-board .ds-board .ds-node)` keeps it; a node of the collage's own window board or phone board has two and is left out. The selector weighs 0,8,0; it sets the ground and the rim only, so the hover, selected and error edges (border and outline) still apply.

### 3.4 The glass hosts block

The `@supports (background-clip: border-area)` block after the rim rule gains both selectors of 3.2 and 3.3, so their rim layer is clipped to the border area (`--_rim-box: border-box border-area`).

### 3.5 The ground-less board (PR 2), after the `.ds-board[data-variant="present"]` rule

```css
/* A board drawn with no ground (ORV-347 signin-stage-1 clause 10): no ground, line or radius on its
 * own root; the dots and the credit stay, the credit's box takes no ground. Only the root is
 * named, never a descendant, so a board inside one of its nodes keeps its own ground and fit. */
.ds-board[data-ground="none"] {
  background: none;
  border: 0;
  border-radius: 0;
  --xy-background-color: transparent;
  --xy-attribution-background-color: transparent;
}
```

`--xy-background-pattern-color` is not set, so the dots stay `surface.sunken` (D6). Same weight as the present rule (0,2,0), so it must come after it.

### 3.6 `pairs.ts` (PR 3)

Two pairs, beside their solid twins: `{ recipe: "card", slot: "top panel text on the stage", fg: "card.fg", bg: "card.panel-stage-bg", floor: TEXT }` and `{ recipe: "node", slot: "body on the stage", fg: "node.fg", bg: "node.stage-bg", floor: TEXT }`. They prove the solid fallback; the glass is proven by section 4.

## 4. The contrast proof

### 4.1 The grammar change (PR 3), `contrast-pairs.ts`

- `RimKind` gains `"stage"`. `RIM_RULES` gains `{ kind: "stage", ground: "surface.card", on: ["backdrop.ground"] }`, reported with no floor.
- `TranslucentRule` gains `saturate?: string`, a semantic number path. `checkTranslucent` applies it to each backdrop's colour before mixing the surface over it. A new exported pure function `saturateRgb(rgb, s)` applies the saturate matrix of Filter Effects 1 (the `feColorMatrix` `saturate` values) to sRGB channels and clamps each to 0 to 255. A result of an entry with `saturate` names its backdrop with " saturated" after the label.
- New constants: `const DARK: readonly Mode[] = ["dark"];` and `const STAGE_BACKDROPS: readonly Backdrop[] = [...PANEL_BACKDROPS, "surface.sunken"];` (the ground, the violet and the lime glow at their peak shares, and an unblurred dot).

### 4.2 The three entries

<!-- prettier-ignore -->
| PR | Member | `fg` and floor | `surface` | `opacity` | `saturate` | `backdrops` | `modes` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Text on the dark backdrop | `text.primary` TEXT, `text.secondary` TEXT, `text.link` TEXT, `focus.ring` UI | `backdrop.glow-start` | `backdrop.glow-start-opacity` | none | `backdrop.ground`, `{ mix: "backdrop.glow-end", share: "backdrop.glow-end-opacity", over: "backdrop.ground" }` | dark |
| 3 | Node on the stage | `text.primary` TEXT, `text.secondary` TEXT, `port.text`, `port.image`, `port.palette`, `port.type`, `port.profile` UI | `surface.card` | `elevation.glass.stage-opacity` | `elevation.glass.saturate` | `STAGE_BACKDROPS` | dark |
| 3 | Top panel on the stage | `text.primary` TEXT, `text.secondary` TEXT, `focus.ring` UI, `action.primary` UI | `surface.card` | `elevation.glass.stage-opacity` | `elevation.glass.saturate` | `STAGE_BACKDROPS` | dark |

The first entry reads as the backdrop paints itself: the violet glow at its share over the bare ground (the violet peak), and over the lime peak (where both glows meet, the brightest point). The bare ground alone is darker than both, so for these light foregrounds it is never the worst. The language switch's current button is `disabled` and exempt (WCAG 1.4.3, inactive component), as elsewhere.

In light the stage share is 1 and no stage is drawn, so the stage entries run in dark only; under reduced transparency every card is solid and the pairs of 3.6 hold it.

### 4.3 Forecast

Computed by `orv-347-tech/forecast.ts` in the session's scratchpad: it builds the four `CONTRAST_SETS` (neutral, Professional, Friendly, `orivilo`) from the repo's own JSON with the tokens of section 2 added in memory, and uses the repo's `mixOver`, `exactRatio` and `parseRgb`. The builder's `pnpm contrast` is the proof. Lowest exact ratio over the four sets, dark:

<!-- prettier-ignore -->
| Member | fg | Floor | Lowest | Set | Worst backdrop | Neutral over ground, violet saturated, lime saturated, dot |
| --- | --- | --- | --- | --- | --- | --- |
| Node on the stage | `text.primary` | 4.5 | 11.84 | Professional | violet, saturated | 16.90, 14.01, 15.55, 14.05 |
| Node on the stage | `text.secondary` | 4.5 | 6.65 | neutral and `orivilo` | violet, saturated | 8.03, 6.65, 7.39, 6.67 |
| Node on the stage | `port.text` | 3 | 12.54 | Professional | violet, saturated | 16.90, 14.01, 15.55, 14.05 |
| Node on the stage | `port.image` | 3 | 9.57 | Professional | violet, saturated | 12.90, 10.70, 11.87, 10.73 |
| Node on the stage | `port.palette` | 3 | 8.05 | Professional | violet, saturated | 10.85, 8.99, 9.98, 9.02 |
| Node on the stage | `port.type` | 3 | 7.10 | Professional | violet, saturated | 9.57, 7.94, 8.81, 7.96 |
| Node on the stage | `port.profile` | 3 | 8.40 | Professional | violet, saturated | 11.32, 9.38, 10.42, 9.41 |
| Top panel on the stage | `text.primary` | 4.5 | 11.84 | Professional | violet, saturated | as the node |
| Top panel on the stage | `text.secondary` | 4.5 | 6.65 | neutral and `orivilo` | violet, saturated | as the node |
| Top panel on the stage | `focus.ring` | 3 | 5.34 | `orivilo` | violet, saturated | 6.47, 5.36, 5.95, 5.38 |
| Top panel on the stage | `action.primary` | 3 | 5.34 | `orivilo` | violet, saturated | 16.90, 14.01, 15.55, 14.05 |
| Text on the dark backdrop | `text.primary` | 4.5 | 11.71 | Professional | both peaks | 13.72 (violet peak), 12.40 (both) |
| Text on the dark backdrop | `text.secondary` | 4.5 | 5.89 | neutral | both peaks | 6.52, 5.89 |
| Text on the dark backdrop | `text.link` | 4.5 | 6.17 | neutral and `orivilo` | both peaks | 6.83, 6.17 |
| Text on the dark backdrop | `focus.ring` | 3 | 4.75 | neutral and `orivilo` | both peaks | 5.25, 4.75 |

None is under its floor. The rim report, `stage` on `surface.card` over `backdrop.ground`, top then foot: neutral 1.20 and 1.20 light, 3.30 and 1.54 dark; Professional and Friendly dark 4.20 and 2.13, 4.19 and 2.13; `orivilo` dark 3.29 and 1.53.

Round 5's 6.38 for `text.secondary` is the same card over a `canvas.grid` dot (the forecast reproduces it); over the present board's `surface.sunken` dot it is 6.67, and the worst backdrop becomes the saturated violet glow at 6.65, the figure round 5 gave for that glow. Without the saturate term that glow gives 6.84, which is the red of the saturate tripwire (section 16, row 12).

Counts after PR 3: `TRANSLUCENT_RULES` 15 entries, 45 foregrounds, 228 checks (168 today, plus 16 in PR 1 and 44 in PR 3); `RIM_RULES` 11 rules, 32 pairs, 256 report rows.

### 4.4 `canvas.grid`

Its `EXEMPT` entry stays: the stage does not draw it (D6). If the designer wants the edit board's dot on the stage, the change is one line in 3.5 (`--xy-background-pattern-color: var(--cmp-board-grid);`), `canvas.grid` joins `STAGE_BACKDROPS`, and its `EXEMPT` entry is deleted in the same commit (`staleExemptions` fails otherwise). The forecast over that dot is 6.38, still above 4.5.

## 5. The `Backdrop` option (PR 3)

`BackdropProps` becomes `ComponentPropsWithoutRef<"div"> & { variant?: "default" | "stage" | undefined }`. The component writes `data-variant="stage"` for `"stage"` and nothing for the default. The glow's centre is the only value the variant sets in a recipe; it is also the scope of the glass rules of 3.2 and 3.3. Colour, share, size and fade of both glows do not change.

Story: `Backdrop.stories.tsx` gains "Stage" and "Stage, English" (a `Card variant="panel"` on `Backdrop variant="stage"`, dark): a play reads the computed `background-image` of the backdrop and finds `at 30% 50%` in the first gradient, and finds `at 8% 0%` on the existing default story. Catalog `backdrop.yaml`: `variants: [default, stage]`; `examples` gains `src/examples/account.tsx`; one rule: "The `stage` variant is the signed-out sign-in screen's ground only (ORV-347): the violet glow at 30% 50%, and the top panel and the nodes of a ground-less board on it are glass in dark at `elevation.glass.stage-opacity`".

## 6. The `CanvasBoard` option (PR 2)

`CanvasBoardProps` gains:

```ts
/**
 * `none` draws no ground, line or radius on this board's own root and renders neither the
 * read-only words nor the status line; the dots and the credit stay. A present board only (it
 * throws on an edit board, whose status line is its live region). A board inside one of its nodes
 * is its own CanvasBoard and keeps its own ground. The host makes the board inert.
 */
ground?: "board" | "none" | undefined;
```

Effect, on the board's own root only: `data-ground="none"` on the `section` (no attribute for `"board"`, so today's markup is unchanged); `<span className="ds-board__mode">` and `<p className="ds-board__status">` are not rendered (not hidden by CSS); the recipe of 3.5. React Flow's credit is not touched (`proOptions` unchanged), so it shows as the present board shows it (`signin-stage-1` clause 10).

The first-fit fix the designer found (round 4's black window) is the rule that nothing is hidden by a descendant selector: every rule for `data-ground="none"` names the root itself, so a nested board's status line keeps its box and its first fit (`freePadding`, `boardCover`) reads it as today. The stage board itself passes `fitView={false}`, so its own fit never runs.

Story: `CanvasBoard.stories.tsx` gains "Present, no ground" and its English twin: a present board with `ground="none"` on a `Backdrop` (dark), one of its nodes holding a small present board. The play asserts the root's `data-ground`, no `.ds-board__mode` and no status line as the root's own child, one `.react-flow__attribution` with a box, the nested board's status line present with a non-zero line height, and the nested board's nodes inside its own box. A unit case renders `ground="none"` with `variant="edit"` and expects the throw.

Catalog `canvas-board.yaml`: one rule: "`ground="none"` (ORV-347): no ground, line or radius on its own root, no read-only words and no status line, the dots and the credit kept; a present board only, made inert by its host; a board nested in one of its nodes keeps its own ground". Status stays `stable`; the change is a public API change of lane L.

## 7. The stage export and its layout (PR 2)

### 7.1 Types and pure functions

In `orivilo-canvas.tsx` (types and the component) and `orivilo-canvas.data.ts` (the graph):

```ts
/** The nodes the stage may place: the design's piece table, a closed list. */
export type StageNodeId = "l-logo" | "c-pal" | "u-board" | "bb-logo" | "bb-colour";
/** A node's top-left corner in flow px. */
export interface StagePlace {
  id: StageNodeId;
  x: number;
  y: number;
}
/** The viewport transform: where flow 0,0 lands on screen, in px, and the zoom. */
export interface StageView {
  x: number;
  y: number;
  zoom: number;
}
export interface StageLayout {
  form: "wide" | "narrow";
  places: readonly StagePlace[];
  view: StageView;
  /** The narrow form's own box height in px; null where the stage fills the screen. */
  height: number | null;
}
/** The example's nodes at the given places and the example's edges whose two ends are placed. */
export function stageGraph(m: Messages, places: readonly StagePlace[]): Graph; // orivilo-canvas.data.ts
export interface OriviloStageProps {
  layout: StageLayout;
  /** `swatches` draws the palette piece as its swatches alone (signin-stage-1 clause 12). */
  palette?: "named" | "swatches" | undefined;
}
export function OriviloStage(props: OriviloStageProps): JSX.Element; // orivilo-canvas.tsx
```

`stageGraph` follows `whyGraph`: each node from its `NODES` record (title, kind, ports, open count, source, width) at its place; edges from `EDGES` filtered to both ends placed. No extra nodes, edges or bodies.

A new file `src/examples/account-stage.ts`, pure TypeScript, holds the account screen's composition of the stage:

```ts
export const STAGE_ZOOM = 0.7; // the design's zoom at 1024 and wider
export function stageLayout(size: { w: number; h: number }): StageLayout;
export const STAGE_PICTURES: Readonly<Record<StageNodeId, readonly string[]>>; // files per node, the piece table's column
export function stagePictures(layout: StageLayout): readonly string[];
```

`stageLayout` implements the rules of the design's piece table (B7 rules 1 to 4, the B2 frame per breakpoint, and B8 under 1024) and nothing else: no `Date`, no random value, no DOM read. Its numbers are the design's; this note does not restate them.

### 7.2 `OriviloStage`

It reuses unchanged: `NODES`, `EDGES`, `NodeBody` and every body it draws, `BrandCss`, `PageContext`, the held-graph pattern of `OriviloCanvas` (the board is controlled and reports measured sizes through `onChange`). It renders, in order:

1. `PageContext.Provider` with `{ mode: profile mode, missing: new Set(), live: true, fail, stage: true, palette }`. `PageContextValue` gains `stage: boolean` (default `false`) and `palette: "named" | "swatches"` (default `"named"`).
2. `LocaleProvider locale="en"`, then `div data-stage-pieces lang="en" inert aria-hidden="true" className="absolute inset-0"` (or the narrow box). The locale is fixed here: every `useMessages()`, `useWord()` and `useLocale()` below it reads English on the Thai page too (nested providers override, `LocaleProvider.tsx`).
3. `CanvasBoard variant="present" ground="none" chrome={false} minimap={false} fitView={false}` with `graph` from `stageGraph`, `renderBody` the example's, and `label` the English `orvCanvas.board` (hidden with the rest).
4. A child `StageViewport` that calls `useReactFlow().setViewport(layout.view)` in a layout effect on mount and whenever `layout.view` changes.

Two pieces take a stage form, and only those:

- With `palette: "swatches"`, `PaletteBody` draws its strip of `PALETTE` swatches alone, at the design's strip height (B9), with no `span` of name or hex and no `limeNote` line (`signin-stage-1` clause 12).
- Under `stage: true`, the three `img` sites that lack them today (the scene lockup, the book page's glass picture and `GlassArt`) add `loading="lazy"` and `decoding="async"` (row 8). With `stage: false` they render as today, so the prototype's markup does not change.

The type node is not in the design's table, so its Thai specimen never reaches the stage (`signin-stage-1` clause 11).

### 7.3 Stories

`orivilo-canvas.stories.tsx` gains "Stage" and "Stage, narrow" (the 1440 by 900 and 360 by 800 layouts of `stageLayout`, `palette="swatches"`, on `Backdrop` in dark), each in the Thai locale, whose play asserts `lang="en"` on `[data-stage-pieces]`, no character from U+0E00 to U+0E7F in its text, and five `[data-swatch]` with no text in `c-pal`.

## 8. The `AccountScreen` example (PR 1, the stage added in PR 2)

### 8.1 Props

`src/examples/account.tsx`, `"use client"`:

```ts
export interface AccountRefusal {
  reason: string;
  retry?: string | undefined;
  reference?: string | undefined;
}
export type AccountScreenView =
  | {
      kind: "signed-out";
      /** The form's action; the app passes useActionState's, a story a fixture. */
      signIn: (form: FormData) => void;
      pending: boolean;
      /** The filled line of signin-refusal-1, or null; the app computes it with signInLine. */
      refusal: AccountRefusal | null;
    }
  | { kind: "not-configured" }
  | {
      kind: "signed-in";
      email: string;
      /** Empty when the workspace has no name (row 22). */
      workspace: string;
      businessesHref: string;
      signOut: (form: FormData) => void | Promise<void>;
    };
export interface AccountScreenProps {
  view: AccountScreenView;
  /** The app's language switch, drawn at the screen's top end on the signed-out view only. */
  languageSwitch?: ReactNode;
}
```

The nine states of `account-example-1` are values of `view`: signed out (`refusal: null, pending: false`), signing in (`pending: true`), callback failed, limited, failed, failed with a reference (each a `refusal`), not configured, signed in, signed in with no workspace name (`workspace: ""`). The example never imports app code: the action, the switch and the filled lines arrive as props, and the pictures need no base path (D11).

### 8.2 Markup (signed out)

`DesignProfileBoundary profile="neutral" mode="dark"`, then `Backdrop` (`variant="stage"` from PR 3) with `min-h-dvh`, then `div data-account-screen` (`relative min-h-dvh w-full overflow-hidden`), holding in document order: the switch slot; the card wrapper and `Card variant="panel" data-signin-card` with `[data-signin-parts]` (the mark `Logo kind="mark"` named "ORIVILO", not a link; the `h1`; the brand line `p lang="en"`; the `form action={signIn}` with the button and `div role="status" aria-live="polite" data-signin-status`); then, from PR 2, the stage root `div data-signin-stage role="img" aria-label={account.stageAlt}` holding `OriviloStage`, and the caption `p data-stage-caption`. The stage paints under the card by `z-index`, not by document order, so it follows the button in reading order (row 7). The layout classes are the design's (B2, B3, B6, B14); the example names no recipe class (`node-views.test.ts`).

The button: `Button type="submit" variant="primary" size="lg" iconLeading={<GoogleG />} loading={pending} loadingLabel={account.signingIn}`. While `pending`, `signIn` is not called again (the Button's loading state blocks repeat submission).

The stage mounts on the client only: the example measures `[data-account-screen]` with a `ResizeObserver` and passes `stageLayout(size)` and `palette="swatches"` to `OriviloStage`; on the server and before the first measure the stage root and its caption are present and empty of pieces. The card is placed by CSS alone, so the server markup holds the button at its final place (row 8).

### 8.3 Shell views

Not configured, signed in and signed in with no name render no boundary of their own (the shell's `system` mode stands, `signin-dark-1`): the design's column (B16) with the mark, `h1` `account.heading`, the lines, `Button asChild variant="primary" size="lg"` around `<a href={businessesHref}>` and the sign-out `form action={signOut}` with `Button variant="secondary" size="lg"`.

### 8.4 Stories and fixtures

`account.stories.tsx`, title `Examples/Application: Account` (id `examples-application-account`), exactly 18 stories: `SignedOut`, `SignedOutInEnglish`, `SigningIn`, `SigningInInEnglish`, `CallbackFailed`, `CallbackFailedInEnglish`, `Limited`, `LimitedInEnglish`, `Failed`, `FailedInEnglish`, `FailedWithReference`, `FailedWithReferenceInEnglish`, `NotConfigured`, `NotConfiguredInEnglish`, `SignedIn`, `SignedInInEnglish`, `SignedInNoWorkspaceName`, `SignedInNoWorkspaceNameInEnglish`. Each Thai story sets `globals: { locale: "th", mode: "light" }`, each English one `{ locale: "en", mode: "dark" }` (section 20, item 4). Each description says the data is a fixture and the action never reaches Google.

`account-fixtures.ts`: the fixture email, the long email of row 23, the long Thai name of `src/components/fixtures.ts`, `ana@example.com` and "Ana Studio", the filled wait ("5 minutes" / "5 นาที") and reference lines (`req-7f3a`) in both languages, a fixture `signIn` that counts its calls, and a fixture language switch of two ghost `Button`s labelled from `LOCALE_NAMES`.

Exports: `src/examples/index.ts` exports `AccountScreen` and the types of 8.1. Catalog `coverage.md`, "Page examples": `| Account, the sign-in screen first (ORV-347) | application | draft | examples-application-account |`.

## 9. The pictures (PR 2)

- Home: `apps/web/public/orv-274/`, the files of `STAGE_PICTURES` (the design's per-width table: the six collage files and the two book parts), copied byte for byte from `packages/design-system/.storybook/static/orv-274/`. The records' `src` stay `/orv-274/<file>`.
- The recorded step: `apps/web/scripts/copy-stage-pictures.mjs` copies exactly `stagePictures` over every layout the test names and deletes any other file in the folder; `apps/web/app/account/stage-pictures.test.ts` holds the result (row 10).
- The content security policy does not change: `img-src 'self' blob: data:` already allows a file the app serves from its own origin. `proxy.ts` runs on these paths as on every path but `_next/static`, `_next/image` and `favicon.ico`; it sets the request id and the policy and adds no limit, so a picture counts against no rate limit. No third-party host; the untracked `.claude/generated-images/` folder is never read.
- Licence: four of the files are `AiImageRecord`s whose licence text says "for this demo only"; the owner widened their use to this screen (comment 11197). The test proves they show only inside the collage.

## 10. The copy (PR 1, the two stage keys in PR 2)

- The design system's catalog gains the group `account` in `src/i18n/messages/th.ts` (which defines the shape) and `en.ts`, with the keys of the spec's "Copy" table that are not "Removed", values word for word: `title`, `heading`, `signInHeading`, `brandLine`, `signInWithGoogle`, `signingIn`, `problem`, `callbackFailed`, `failed`, `limitReason`, `limitRetry`, `notConfigured`, `signedInAs`, `workspace`, `workspaceUnnamed`, `openBusinesses`, `signOut`; PR 2 adds `stageCaption` and `stageAlt`.
- The app's `account` group leaves `apps/web/i18n/messages.ts`; `wait`, `failure` and `app` stay. The page title reads `messagesFor(locale).account.title`; `e2e/pages.a11y.spec.ts`'s `/account` row reads `(_m, locale) => messagesFor(locale).account.notConfigured`.
- `sign-in-line.ts` keeps its logic (W1); its `SignInLabels.account` type becomes the design system's `Messages["account"]`.
- Checks: `tests/check-i18n.test.ts` (same keys and placeholders in both catalogs, no Thai in English), `tests/check-copy.test.ts` (no middot, no em dash), a new `src/i18n/account-strings.test.ts` that pins every value of the "Copy" table in both languages and that `callbackFailed` holds `"${signInWithGoogle}"` (the ORV-286 case moved from `apps/web/i18n/messages.test.ts`), and `apps/web/i18n/messages.test.ts` with the `account` cases gone.

## 11. The header and the views (PR 1)

### 11.1 Files

- `apps/web/app/ShellHeader.tsx`: a synchronous server component `ShellHeader({ locale, m })` holding the header markup of today's `layout.tsx` unchanged (the `nav` named `app.nav`, the home link with the decorative lockup, Studio, Account, `LocaleSwitch`).
- `apps/web/app/ShellHeaderGate.tsx`: `"use client"`; `ShellHeaderGate({ children })` returns `null` when `useSelectedLayoutSegment()` is one of the closed list `["account"]`, else `children`, with no wrapper element.
- `apps/web/app/layout.tsx`: the `header` element becomes `<ShellHeaderGate><ShellHeader locale={locale} m={m} /></ShellHeaderGate>`. Nothing else changes; `html`, `body`, `LocaleProvider`, `DesignProfileBoundary profile="neutral" mode="system"` and the `data-page` div stay.
- `apps/web/app/account/page.tsx`: `load` and `signInFailed` unchanged. Signed out: `<main><SignInForm action={signInWithGoogle} labels={...} callbackFailed={...} languageSwitch={<LocaleSwitch locale={locale} label={m.app.languageSwitch} />} /></main>`. Not configured and signed in: `<><ShellHeader locale={locale} m={m} /><main><AccountScreen view={...} /></main></>` with `businessesHref: "/business"` and `signOut`.
- `apps/web/app/account/SignInForm.tsx`: keeps its name and its `useActionState(action, null)`; computes `signInLine(state, labels, callbackFailed)` and renders `AccountScreen` with the signed-out view. No card markup is written in the app.
- `apps/web/app/account/actions.ts`: the `callbackURL` literal becomes `"/business"` (`account-landing-1`); nothing else.
- `app/not-found.tsx` does not change; it keeps the header through the gate.

### 11.2 The dark boundary

`signin-dark-1` is the example's own `DesignProfileBoundary profile="neutral" mode="dark"` around the signed-out screen, nested inside the shell's `system` boundary; it fills the window because the screen root is `min-h-dvh w-full` inside an unpadded `main`. The shell views open no boundary.

### 11.3 No other route's markup changes

The header's JSX moves into `ShellHeader` without an edit, and the gate renders its child with no element of its own, so every route but `/account` renders the same document. `layout.test.tsx` keeps its ORV-195 and `data-page` blocks unchanged, run with `useSelectedLayoutSegment` mocked to `null`, and adds a case that the header markup equals the string captured from `develop`'s layout before the change (both locales, captured once into the test). The e2e rows of `pages.a11y.spec.ts` pass unchanged. The builder also loads `/account/missing` once on the dev server and records that the not-found page shows the header (its segment is not `"account"`).

## 12. Google's mark (PR 1)

- `packages/design-system/src/examples/google-g.svg`: the G file kept unaltered from Google's `signin-assets.zip`, the asset bundle linked from Google's sign-in branding guidelines.
- `packages/design-system/src/examples/google-g.tsx`: `GoogleG` draws the file's paths inline at 20 px, `aria-hidden`, with the file's own fills (a third-party mark that a profile must never repaint, as the brand's pictures are not repainted); and the record `GOOGLE_G = { file, source, bundle, terms, fetched, labels: { en: [...], th: [...] } }`, where `source` is the guidelines page's address, `terms` the terms text or address the page gives, `fetched` the date as a string literal, and `labels` the approved labels the builder read from Google's guidelines or Google's own rendered Thai button.
- `google-g.test.ts`: the record's fields are non-empty and `fetched` is an ISO date; the `d` and `fill` of each path in `GoogleG` equal the file's; `account.signInWithGoogle` in each catalog is one of `labels` for its language (row 28). The builder lists in the PR each rule of the guidelines (the G's colours and size, the label, the fill and face of the button) and how the button meets it; a rule not met returns as open question 5 before G3.

## 13. Security notes for the reviewers

- No new data access: `load` (the session read, `withWorkspace` with `"member"`, the organization name) is unchanged; the example receives the email and the workspace name the page already rendered.
- No secret and no environment read is added. No third-party host: the G is inline, the pictures are the app's own files, the content security policy is unchanged.
- The stage is inert and hidden from the tree; its credit link is inside `inert`. It reads nothing, sends nothing and has no handler.
- Unchanged files, proved by `git diff origin/develop --stat` printing nothing for them: `packages/auth/**`, `apps/web/server/**`, `apps/web/proxy.ts`, `apps/web/app/api/auth/[...all]/route.ts`, `apps/web/security-headers.ts`, `apps/web/security-headers.test.ts`, `apps/web/i18n/actions.ts`, `apps/web/next.config.ts`. `apps/web/app/account/actions.ts` changes in one line, the `callbackURL` literal; `actions.test.ts` gains row 14's assertion and loses or changes none.
- The client gate reads only the route segment; it decides which markup shows, never who may see a route.
- Assets with terms: Google's G (record of section 12) and the four AI pictures (section 9).

## 14. Impact list

<!-- prettier-ignore -->
| Layer | What changes | PR | Does an existing screen change? |
| --- | --- | --- | --- |
| Primitive tokens | Nothing | | No |
| Semantic tokens | `elevation.glass.stage-opacity` (Studio-scoped), `rim.stage.*` (four) | 3 | No: no existing token's value changes; the new ones are read only by the stage members |
| Profiles | `STUDIO_REMAP` +1; each profile's CSS gains the remap line | 3 | No: no existing variable changes value |
| Component tokens | `card.panel-stage-*` (8), `node.stage-*` (8) | 3 | No |
| Recipes | 3.1 (glow centre as a local property, default today's value), 3.2, 3.3, 3.4, 3.5 | 2, 3 | No. 3.1 computes the same gradient for every backdrop without `data-variant="stage"`; 3.2 and 3.3 need `data-variant="stage"`, which only the account example writes; 3.3 also needs `data-ground="none"`; 3.5 needs `data-ground="none"`, which only `OriviloStage` writes |
| `pairs.ts` | Two pairs (3.6) | 3 | No |
| Contrast lists | `RimKind`, `RIM_RULES` +1, `TranslucentRule.saturate`, `TRANSLUCENT_RULES` +3 | 1, 3 | No: entries without `saturate` compute as today |
| Components, public API | `Backdrop` `variant`; `CanvasBoard` `ground` | 2, 3 | No: the defaults write no attribute and render the same JSX |
| Examples | `AccountScreen` (new), `account-stage.ts` (new), `GoogleG` (new), `OriviloStage` and `stageGraph` (new exports), `PageContextValue.stage` and `.palette` | 1, 2 | No: the prototype runs with `stage: false` and `palette: "named"` and draws as today |
| Catalog | `coverage.md` row; `backdrop.yaml` variants, example, rule; `canvas-board.yaml` rule; `card.yaml` one rule ("On `Backdrop variant="stage"` the top panel is glass in dark at `elevation.glass.stage-opacity`") | 1, 2, 3 | Not a screen |
| i18n | Design system `account` group (+19 keys); app `account` group removed | 1, 2 | The account page only |
| App routes | `layout.tsx` (gate), `ShellHeader.tsx`, `ShellHeaderGate.tsx`, `account/page.tsx`, `account/SignInForm.tsx`, `account/sign-in-line.ts` (type), `account/actions.ts` (literal), `public/orv-274/` (8 files), `scripts/copy-stage-pictures.mjs` | 1, 2 | Only `/account`; section 11.3 |
| Tests | Section 16 | 1, 2, 3 | |
| `DESIGN.md` | Section 15 | 1, 2, 3 | |

The selectors' scope is the proof for the recipe rows: no story or page outside `src/examples/account.tsx` renders `Backdrop variant="stage"` or `CanvasBoard ground="none"` (a `grep -rn 'variant="stage"\|ground="none"' packages/design-system/src apps/web/app` at the PR head lists only the account example, `OriviloStage`, and the new stories).

One effect inside the stage, as the design's proofs already drew it: the existing rule `.ds-backdrop .ds-top-nav` also reaches the two `TopNavigation`s inside the collage's window and phone, because the stage sits inside a backdrop. It changes no existing screen (no board sits on a backdrop today); narrowing that rule is a follow-up if visual QA flags it.

## 15. `DESIGN.md`

- PR 1: section 12 gains the row `| Sign-in screen (ORV-347) | Real: the account example with its nine states in Thai and English, composed by \`/account\`; the signed-out view always dark, with no shell navigation |`. The version line and the change log gain a line for it.
- PR 2: that row's status gains: "Simulated: the stage, a fixed picture of sample work from the ORIVILO brand drawn from the prototype's records, in English on every page, four of its pictures made with AI and named by its caption; not operable".
- PR 3: section 3.3, the Depth cell, gains after the sentence on the tinted backdrop: "On the stage backdrop (`Backdrop variant="stage"`, the signed-out sign-in screen only) the violet glow is centred at 30% 50% of the window, and the top panel and every node of a board drawn without its ground (`CanvasBoard ground="none"`) are glass in dark at `elevation.glass.stage-opacity` 0.40 (solid in light; Studio-scoped, so a profile never carries it), blur 20 px, saturate 1.4, with the `stage` rim on the border area; the pictures, the button and a board nested in a node stay solid, and every one of them is solid under reduced transparency and where the browser cannot blur or clip a background to the border area." The section 12 row adds: "glass checked by `pnpm contrast` over its worst backdrop; no standard claimed".

## 16. Tests that prove the rows

"Play" means the story's play in `account.stories.tsx`, run in each locale's story at the widths the row names through `atWindow` (`src/testing/window.ts`); media features through `withMedia`. "Page test" is `apps/web/app/account/page.test.tsx`, which renders the real example; "composition test" is a new `page.composition.test.tsx` that mocks `AccountScreen` with a marker. Where the spec's Check cell is exact, the cell below names the file and adds only what the spec leaves open.

<!-- prettier-ignore -->
| Row | PR | Test file and case | Red when |
| --- | --- | --- | --- |
| 1 | 1 | Page test "signed out shows the card", both locales, as the Check cell; the removed strings are the old app values of `signedOut` and `signInWithGoogle`. Play "Signed out" at 360 by 800 and 1280 by 800: each part's `getBoundingClientRect().bottom` at most 800 | As the Check cell |
| 2 | 1 | `app/layout.test.tsx` "no shell header on /account" (segment mocked `"account"`: no `header`, `nav`, or the three links); page test: the signed-out markup holds the `form` named `app.languageSwitch` and no `nav`. Play: every focusable outside `[data-signin-card]` is inside the switch slot | A header, a link, a `nav`, or another focusable |
| 3 | 1 | Play "Signed out", both locales, 1280 and 360: `userEvent.tab()` sequence of `document.activeElement`; computed `box-shadow` or `outline` differs from rest | Another stop or order; no change on focus |
| 4 | 2 | Play "Signed out" at 1280 by 800 and 1440 by 900: node ids of the stage's own board equal `stageLayout(size).places` ids, which `account-stage.test.ts` pins to the design's per-width list; edge ids equal `stageGraph`'s; boxes past the card's right edge; caption text; collage's English texts; one `.react-flow__attribution` with a box inside `[inert]` | As the Check cell |
| 5 | 2 | Same play: no `.react-flow__handle` or edge path box meets the card's box grown by 16 px; the card is not inside `.react-flow__node`; every edge end is a placed node | An intersection or an edge to an unplaced node |
| 6 | 2 | Play at 360 by 800 as the Check cell; `account-stage.test.ts` "narrow form places u-board alone" | As the Check cell |
| 7 | 1, 2 | PR 1: play, `getAllByRole("img", { name: "ORIVILO" })` one, before the `h1`. PR 2: play, one exposed element in `[data-signin-stage]` named `account.stageAlt`, focusables only under `[inert]`, a click at each node centre changes no focus, `aria-selected` or class list | As the Check cell |
| 8 | 2 | Page test: the server markup holds the button and `[data-signin-stage]`. Play at 1440, 1280 and 360: each stage `img` has `loading="lazy"`, `decoding="async"`, `width`, `height`; the button's box at first render and once every stage `img` is `complete` (waited with `waitFor`) differs by at most 0.5 px | An attribute missing or a drift over 0.5 |
| 9 | 2 | Play "Signed out" at 1280 and 1440 as the Check cell (section 21.1): the listed edges flow with a running `ds-edge-light`, nothing else runs, the button holds over one cycle; then under `withMedia("prefers-reduced-motion", "reduce")` nothing in the stage runs | As the Check cell |
| 10 | 2 | `apps/web/app/account/stage-pictures.test.ts`, per layout of the design's widths: no file twice; each file is an `IMAGES` `file` or a `PIECES` `lockup.file`; each `AiImageRecord` file belongs to `u-board` in `STAGE_PICTURES`; each `src` starts with `/`, not `//` or `http`; the public file exists, equals its source byte for byte and is at most 409600 bytes; the folder holds exactly the union; each width's sum is at most 204800. The play also checks each stage node's `img` sources equal its `STAGE_PICTURES` entry. The git diff and grep commands of the Check cell go in the G3 packet | As the Check cell |
| 11 | 1 | Page test: signed out has a `data-mode="dark"` boundary; the shell views none. Play "Signed out" (light toolbar) and "Signed out, English" (dark toolbar) at 1280 and 360: the boundary is dark and `elementFromPoint` 2 px inside each corner lies inside `[data-account-screen]` | Another mode or a corner outside |
| 12 | 3 | `contrast-pairs.test.ts` "text on glass": the three entries of 4.2, the figures of 4.3 to two decimals, no failure; a tripwire: the Node entry with `saturate` removed reads 6.84 for neutral `text.secondary`, not 6.65; a floor tripwire: `color.gray.400` set to `#5B5B5B` makes the stage entries fail. `tokens.test.ts`: `elevation.glass.stage-opacity` reads 1 light and 0.4 dark. Play "Signed out" at 1440: `expectGlass(card, "--cmp-card-panel-stage", "--cmp-card-panel-stage-bg")` and `expectGlass(node, "--cmp-node-stage", "--cmp-node-stage-bg")` for each stage node; every node of the nested boards and the button have `backdrop-filter` "none" | A pair under its floor, another share or filter, a nested node or the button filtered |
| 13 | 3 | Play under `withMedia("prefers-reduced-transparency", "reduce")`: `expectGlass(..., true)` on the card and each stage node (filter "none", ground alpha 1). `recipes.test.ts` "the glass readers": `GLASS_MEMBERS` gains the selectors of 3.2 and 3.3 with groups `card-panel-stage` and `node-stage`, so each needs its reduced-transparency block, its widened `@supports not` block and its own fallback ground | A translucent card under either |
| 14 | 1 | Play "Signing in", both locales, as the Check cell; `actions.test.ts` gains the `callbackURL: "/business"` assertion | Two runs, a drift, another address |
| 15 | 1 | Page test, the ORV-286 blocks with their text moved to the design system's `account.callbackFailed`; play "Callback failed" | As the Check cell |
| 16 | 1 | `sign-in-line.test.ts` and `SignInForm.test.tsx` (now rendering `AccountScreen`), only the Thai texts changed; play "Limited" | As the Check cell |
| 17 | 1 | As row 16; play "Failed" | As the Check cell |
| 18 | 1 | As row 16; play "Failed with a reference" | As the Check cell |
| 19 | 1 | Page test "not configured ignores error", plus no `[data-signin-card]` and no stage; `pages.a11y.spec.ts` `/account` row reading `messagesFor`; story "Not configured" | As the Check cell |
| 20 | 1 | Page test "signed in shows no failure", plus the link's `href` is `/business` and no stage; story "Signed in" | As the Check cell |
| 21 | 1 | Page test "with a Denied workspace", the `h1` on `account.signInHeading` | As the Check cell |
| 22 | 1 | Page test, new case, both locales; story "Signed in, no workspace name" | As the Check cell |
| 23 | 1, 2 | Plays at 360 with `expectNoGlyphClip` on the heading, each line and the button label (PR 1) and the caption (PR 2); `scrollWidth` at most `clientWidth` | As the Check cell |
| 24 | 1 | `app/layout.test.tsx`: with the segment mocked to `null`, `"directions"`, `"business"`, `"read"` and `"workspace"`, the header holds the `nav` named `app.nav` with the three links and the shell boundary is `data-mode="system"`; the header markup equals the captured `develop` string; page test: the shell views include `ShellHeader`. e2e rows unchanged | The header missing or changed |
| 25 | 1, 2 | `check-i18n`, `check-copy`, `account-strings.test.ts`, `apps/web/i18n/messages.test.ts`; `account-stories.test.ts` (each state in both languages); a JSX text scan of `account.tsx` that finds no string literal as a JSX child or as `aria-label`, `title` or `alt` (forms listed in the test, one red sample each) | A missing key, a literal, a story in one language |
| 26 | 1 | Storybook test project, a11y addon on the 18 stories, the Thai story in light and the English one in dark (section 20, item 4) | A violation |
| 27 | 1, 2 | `account-stories.test.ts`: the module's story exports equal the closed list of 8.4; `node-views.test.ts` covers `account.tsx`; `check-catalog`: the coverage row resolves; composition test: `main` holds only the marker in each view, and no file under `apps/web/app/account` holds `data-signin-card`, `data-signin-stage` or a `ds-` class; the ORV-112 D2a block reads `[data-signin-card]`'s container. PR 2: the stories of 6 and 7.3 exist | As the Check cell |
| 28 | 1 | `google-g.test.ts` (section 12) | No record, other paths, a label not in the list |
| 29 | 1 | G3 packet: the diff commands of section 13; `actions.test.ts` passes with no assertion removed or changed | Any other diff |
| 30 | 1, 2, 3 | Quality gate output and CI per PR | A command or check fails |
| 31 | 2 | Play "Signed out", both locales, 1280 and 360: `[data-stage-pieces]` has `lang="en"`, its `textContent` has no U+0E00 to U+0E7F and is the same in both locales; `closest("[lang]")` of the stage's name and of the caption reads the page's locale | As the Check cell |
| 32 | 2 | Play at the widths whose list holds `c-pal`: five `[data-swatch]` in `c-pal`; the W6 match finds nothing in its text. Unit: `PALETTE.length` is 5 | A swatch missing or a match |
| 33 | 2 | Play at 1280 by 800 and 1440 by 900: the card's area is greater than each stage node's whole box area; the viewport transform's scale equals `STAGE_ZOOM` at both. `account-stage.test.ts` pins `STAGE_ZOOM` to the design's 0.70 and checks the inequality on the design's box sizes | A piece's area at or above the card's, or another zoom |
| 34 | 3 | Play "Signed out" at 1280 and 1440 as the Check cell, on `.react-flow__node[data-id="l-logo"] [data-stage-tile]` (section 21.2), then under `withMedia("prefers-reduced-transparency", "reduce")`; `pnpm contrast` entry "Logo tile on the stage"; `recipes.test.ts` the tile rule's two fallback blocks | As the Check cell |

## 17. Determinism and the conflict case

- `stageLayout`, `stageGraph`, `stagePictures`, `saturateRgb` and `checkTranslucent` are pure: `account-stage.test.ts` calls `stageLayout` twice per size and expects deep equality, and a text guard on `account-stage.ts` finds no `Date`, `Math.random(`, `performance.now(` or `crypto.` (one red sample per form in the test).
- The token build is deterministic and already guarded: `tokens.test.ts` fails on a stale `generated.css`, and `profiles.test.ts` on a stale `src/profiles/generated.css`.
- `GOOGLE_G.fetched` is a date literal, data and not a computed time. The resolver is not touched.
- The conflict: `profiles.test.ts` gains "refuses the stage share in a profile": a profile source that restates `elevation.glass.stage-opacity` makes `validate()` return `<id>: elevation.glass.stage-opacity is Studio-only; a profile never carries it (inside a boundary it renders as elevation.glass.panel-opacity)`, and that profile's token set still resolves the base 0.40 in dark: the value is never silently applied. The existing test "remaps every Studio-only token" covers the new remap line (its count of `STUDIO_REMAP` entries goes from 10 to 11).

## 18. Build order

Each PR runs `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm contrast && pnpm build` before handoff, and `pnpm --filter @orivilo/design-system exec vitest run --testTimeout=400` with heavy plays given the heavy timeout.

### 18.1 PR 1: the card, the states, the copy, the header and the landing (rows 1 to 3, 7 in part, 11, 14 to 30)

- C1 `packages/design-system/src/i18n/messages/th.ts`, `en.ts`: the `account` group without the two stage keys; `src/i18n/account-strings.test.ts`. Rows 25.
- C2 `src/examples/google-g.svg`, `google-g.tsx`, `google-g.test.ts`. Row 28.
- C3 `src/tokens/contrast-pairs.ts`: "Text on the dark backdrop"; `contrast-pairs.test.ts`: 13 entries, 34 foregrounds, 184 checks, its four figures. Row 30 (contrast), the switch on the dark ground.
- C4 `src/examples/account.tsx` (no stage), `account-fixtures.ts`, `account.stories.tsx` (18 stories, plays of rows 1, 3, 7, 11, 14 to 18, 22, 23), `account-stories.test.ts`; `node-views.test.ts` covers `account.tsx`; `src/examples/index.ts`; `catalog/coverage.md`; `catalog/application/backdrop.yaml` `examples`. Rows 1, 3, 7, 11, 14 to 23, 26, 27.
- C5 `apps/web/app/ShellHeader.tsx`, `ShellHeaderGate.tsx`, `layout.tsx`, `layout.test.tsx` (captured header string first, from `develop`). Rows 2, 24.
- C6 `apps/web/app/account/page.tsx`, `SignInForm.tsx`, `sign-in-line.ts`, `actions.ts` (literal), `page.test.tsx`, `page.composition.test.tsx`, `SignInForm.test.tsx`, `sign-in-line.test.ts`, `actions.test.ts`; `apps/web/i18n/messages.ts`, `messages.test.ts`; `e2e/pages.a11y.spec.ts`. Rows 1, 2, 11, 14 to 22, 25, 27, 29.
- C7 `DESIGN.md` section 12 row and change log.

Estimate: about 1700 changed lines, of which the stories and tests are about 1000 (the 18 stories with their plays about 520). Over the spec's "near 400"; the stories file is what grows, as the spec's Size section allows. Reviews: designer sign-off (the card and the shell views), security review (the account page, the action literal, the layout gate, Google's mark), reviewer and qa.

### 18.2 PR 2: the stage (rows 4 to 10, 31 to 33, and the stage parts of 7, 23, 25, 27; the flow of section 21.1 with C9 and C10)

- C8 `src/components/canvas-board/CanvasBoard.tsx` (`ground`), `recipes.css` (3.5), `CanvasBoard.stories.tsx` (two stories and the throw case), `catalog/application/canvas-board.yaml`. Row 4 (credit), clause 10.
- C9 `src/examples/orivilo-canvas.data.ts` (`stageGraph`); `orivilo-canvas.tsx` (`PageContextValue.stage` and `.palette`, the palette's and the three images' stage forms, `OriviloStage`, `StageViewport`, the types); `orivilo-canvas.stories.tsx` (7.3). Rows 31, 32; `orivilo-canvas.test.ts` unchanged.
- C10 `src/examples/account-stage.ts`, `account-stage.test.ts` (per-width ids, edges and pictures; `STAGE_ZOOM`; purity). Rows 4, 5, 6, 10, 33.
- C11 `src/i18n/messages/th.ts`, `en.ts` (`stageCaption`, `stageAlt`); `account.tsx` (the stage root, the measure, the caption); `account.stories.tsx` plays of rows 4 to 9, 23, 31 to 33. Rows 4 to 9, 23, 31 to 33.
- C12 `apps/web/public/orv-274/` (the eight files), `apps/web/scripts/copy-stage-pictures.mjs`, `apps/web/app/account/stage-pictures.test.ts`. Row 10.
- C13 `DESIGN.md` section 12 row and change log.

Estimate: about 1150 changed lines and eight binary files. Reviews: designer sign-off (the stage, the palette, the caption, the credit), security review (the files the app serves and their licence, the unchanged policy), reviewer and qa.

### 18.3 PR 3: the glass (rows 12, 13 and 34)

- C14 `src/tokens/source/semantic.json`, `component.json` (section 2); `src/profiles/model.ts` (`STUDIO_REMAP`); the tokens build; `generated.css`, `src/profiles/generated.css`; `tokens.test.ts` (six rim kinds and 24 rim tokens, the `stage` kind's values, the stage share's rows, the glass readers' count +6); `profiles.test.ts` (11 remaps, the conflict case). Rows 12, 13.
- C15 `src/tokens/contrast-pairs.ts` (4.1, the two stage entries); `contrast-pairs.test.ts` (15 entries, 45 foregrounds, 228 checks, 11 rim rules, 32 rim pairs, 256 rows, figures and tripwires); the contrast script's test counts. Row 12.
- C16 `src/components/backdrop/Backdrop.tsx` (`variant`), `Backdrop.stories.tsx`; `recipes.css` (3.1 to 3.4); `recipes.test.ts` (`GLASS_MEMBERS`, `GLASS_GROUP`, the pair list); `pairs.ts` (3.6); `catalog/application/backdrop.yaml`, `card.yaml`. Rows 12, 13.
- C17 `account.tsx` passes `variant="stage"`; `account.stories.tsx` plays of rows 12 and 13. Rows 12, 13.
- C18 `DESIGN.md` section 3.3, section 12 row, change log; the logo piece's ground of section 21.2 lands with C14 to C17.
- C19 ADR 0028 (section 19), in its own envelope to the ds-architect before PR 3's G3.

Estimate: about 600 changed lines with the generated CSS, 520 without. Reviews: designer sign-off (the glass on the card and the nodes, the glow), reviewer and qa; no path of `security.md`.

## 19. ADR 0028, to be written (outside this task's write set)

Title: "The stage glass: a Studio-scoped share and the saturated backdrop". Context: ORV-347's sign-in screen puts glass cards in dark on the Studio's backdrop at a share no other member uses. Decisions: (1) a glass share that belongs to the Studio's own chrome may carry the Studio scope; its remap is the profile's own top-panel share, so inside a customer boundary it reads as that profile's top panel; (2) `TranslucentRule` may name the member's backdrop saturation, applied to each backdrop before the mix, because the filter changes what shows through; entries that leave it out compute as before; (3) text placed directly on the dark backdrop is held as a translucent entry of the glows over the ground. Consequences: `STUDIO_REMAP` 11 entries; the rim kinds stay unscoped (ADR 0026); a light stage needs its own share and entry. Status: proposed with ORV-347 PR 3.

## 20. Where the spec or the design and the code disagree

1. `signin-glass-1` says the share is "read by one recipe rule scoped to the stage's own board". The sign-in card is not on that board, so two rules read it (3.2 and 3.3). Reading built: two rules, one per member.
2. Row 12 names "the stage's entry of `TRANSLUCENT_RULES`". Reading built: the two stage entries of 4.2 (the node and the card hold different foregrounds), plus "Text on the dark backdrop".
3. Row 13 checks "the alpha of its computed `background-color` is 1". Every rim host paints its ground as a `background-image` layer (the rim rule), so the computed `background-color` is transparent on every glass member. Reading built: `expectGlass(el, member, solid, true)`, which reads the painted ground's alpha.
4. Rows 11 and 26 and `account-example-1` ask for each story "under both toolbar modes"; the Storybook test project runs each story once with its own globals. Reading built: each state's Thai story in the light toolbar and its English story in the dark toolbar, so every state is checked under both modes across its pair.
5. Design B1 (route group), B9 (the stage's props other than `palette`), B10 and B12.5 (`canvas.grid`), B12.3 (grounds `node.bg` and `card.panel-bg`), B13 (`stage?: boolean`, `data-stage`) and B7 (`data-signin-graphic`): built as D9, D10, D6, D3, D4, and the spec's `data-signin-stage`.
6. Design B15 and B6 differ from the spec's "Copy" (`problem` "Not signed in", the `{button}` placeholder in `callbackFailed`, the Thai of `signedInAs`). `account-copy-1` makes the spec's table the source; built from it.
7. Design section 4 gives 6.38 over "an unblurred grid dot" as the worst backdrop. Over the dot the stage draws it is 6.67, and the worst is 6.65 over the saturated violet glow (4.3).

## 21. The flowing edges and the logo piece's ground

The spec's latest version, committed while these notes were written (b6d3c4d), adds the stage's flowing edges (`signin-stage-1` clause 8, row 9 rewritten) and the logo piece's translucent ground (`signin-glass-1`, row 34), and records the palette as an option of the stage export (taken in D10). Sections 1 to 20 were written against the version before it; this section adds what the latest version asks.

### 21.1 The flowing edges (PR 2)

Today an edge flows only when its target node runs (`feedsRunning` in `src/components/canvas-board/graph.ts`), and the clause forbids a running node on the stage. The edge content gains one field, read by the same function:

```ts
export type EdgeContent = {
  /* meaning, stale, invalid, label as today */
  /** Shows data flowing whatever its target does; a stale or invalid edge never flows. */
  flow?: true;
};
// feedsRunning: stale or invalid gives false (as today); then `edge.data?.flow === true` gives true;
// else the target's running status (as today).
```

`stageGraph` sets `flow: true` on every edge it returns; the nested boards' graphs never set it, so their edges stay still. `CanvasEdge` and the recipe are unchanged: `data-flowing`, `.ds-edge__light`, the `ds-edge-light` animation and its reduced-motion block are reused as they are (the animation name row 9 reads is `ds-edge-light`). Tests: `graph.test.ts` gains "an edge marked flow flows with no running target" and "a stale edge marked flow does not flow"; the play of row 9 as its Check cell reads, with `withMedia("prefers-reduced-motion", "reduce")` for the second half. Impact: the `EdgeContent` type of the stable `CanvasBoard` gains an optional field; no existing graph sets it, so no existing screen changes.

### 21.2 The logo piece's ground (PR 3)

- Token: a semantic `opacity.stage-tile` (number, light `{opacity.100}`, dark the design's share, Studio-scoped with the remap `elevation.glass.panel-opacity`), outside the `elevation.glass` group so the glass reader test does not hold it to a backdrop filter the tile does not have. Component tokens `node.stage-tile-bg` (`{surface.sunken}`, the panel the prototype draws, which is lighter than the card: W8 reads it) and `node.stage-tile-opacity`.
- Example: under `stage: true`, the `mark` part of `LogoBody` drops its `bg-surface-sunken` utility and writes `data-stage-tile` on the same `div` (the selector row 34 asks for is `.react-flow__node[data-id="l-logo"] [data-stage-tile]` inside the stage, or the builder's equivalent named in the PR).
- Recipe, after 3.3: `.ds-backdrop[data-variant="stage"] .ds-board[data-ground="none"] .ds-node:not(.ds-board .ds-board .ds-node) [data-stage-tile]` sets `background-color: color-mix(in srgb, var(--cmp-node-stage-tile-bg) calc(var(--cmp-node-stage-tile-opacity) * 100%), transparent)`, with the two fallback blocks of 3.2 setting `background-color: var(--cmp-node-stage-tile-bg)`. No backdrop filter: the card's own filter already blurs what lies behind.
- Contrast: a `TRANSLUCENT_RULES` entry "Logo tile on the stage", dark only, `fg` the mark's two inks `text.primary` and `brand.signature` (the `logo.ink` and `logo.dot` component tokens) at UI, `surface` `surface.sunken`, `opacity` `opacity.stage-tile`, `saturate` `elevation.glass.saturate`, `backdrops` `STAGE_BACKDROPS`. It leaves out the card's own ground between the tile and the backdrop; both inks are lighter than every backdrop, so the brighter backdrop it computes is the worse case. Forecast (`orv-347-tech/tile.ts`), lowest over the four sets at shares 1, 0.8, 0.6 and 0.4: `text.primary` 13.57, 13.57, 13.57, 13.48; `brand.signature` 5.19, 5.19, 5.19, 5.17; every share in that range passes 3.0. No text sits on the tile.
- Tests: the play of row 34 as its Check cell reads, with `withMedia("prefers-reduced-transparency", "reduce")`; `recipes.test.ts` holds that the tile rule has both fallback blocks setting the solid ground; `contrast-pairs.test.ts` pins the entry; `profiles.test.ts` counts 12 remaps. With this entry PR 3's counts become 16 entries, 47 foregrounds and 236 checks, and PR 3 proves rows 12, 13 and 34.

## Change log

- 2026-12-09, task ORV-347-tech: first version, on spec v1.4 and design round 7; section 21 added for spec v1.5 (commit b6d3c4d), and D10 takes the palette option of its rulings.
