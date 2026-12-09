---
issue: ORV-347 (https://tpetkaew.atlassian.net/browse/ORV-347)
spec: docs/specs/ORV-347/spec.md v1.6
design: docs/specs/ORV-347/design.md round 8
task: ORV-347-tech-r8 (first version ORV-347-tech)
author: ds-architect
date: 2026-12-09
base: 4623e01 (feature/ORV-347-sign-in-page, develop merged in at ac402ea; design round 8 at ec73e0a)
---

# ORV-347 tech notes: the sign-in screen, its stage and its glass, and the build order

These notes say how the account screen of the spec and the design is built: every contract that changes, the impact list, the test that proves each acceptance row, and the build order as clauses C1 to C21 in three PRs. They were checked against the sources on the base commit: `packages/design-system/src/recipes/recipes.css`, `src/recipes/pairs.ts`, `src/recipes/recipes.test.ts`, `src/tokens/contrast-pairs.ts` and its test, `src/tokens/source/*.json`, `src/tokens/tokens.test.ts`, `src/profiles/model.ts`, `src/profiles/index.ts`, `src/profiles/profiles.test.ts`, `src/components/backdrop/Backdrop.tsx`, `src/components/canvas-board/CanvasBoard.tsx`, `src/components/card/Card.tsx`, `src/i18n/LocaleProvider.tsx`, `src/examples/orivilo-canvas.tsx` and `orivilo-canvas.data.ts`, `src/testing/window.ts` and `visual-asserts.ts`, the catalog entries `backdrop.yaml`, `canvas-board.yaml` and `coverage.md`; in the app `app/layout.tsx`, `app/layout.test.tsx`, `app/not-found.tsx`, `app/account/*`, `i18n/*`, `proxy.ts`, `security-headers.ts`, `next.config.ts`, `e2e/pages.a11y.spec.ts`; `DESIGN.md` sections 3.3, 6 and 12; `.claude/rules/design-system.md`, `security.md` and `testing.md`; ADR 0024, 0026 and 0027.

The spec stays the one home of every rule; these notes cite a rule by its id and a row by its number, and add only how each is built. Where the spec or the design says something the code cannot do, section 20 names the line and the reading these notes build. The design is cited by its builder rows (B1 to B18) and its piece table; positions and sizes are the design's and are never restated here. Design round 8 and the owner's decisions behind it (ORV-347 comments 11234 to 11236, with the main session's rulings of comment 11238) changed only what PR 2 and PR 3 build; for them these notes were checked again on `ec73e0a` against `CanvasBoard.tsx`, React Flow's own package (`@xyflow/react` 12.12.0: `LICENSE`, `README.md`, `dist/esm/types/general.d.ts`, `component-props.d.ts`, `index.mjs`), `orivilo-canvas.tsx` and `.data.ts`, `recipes.css` (the node, the present board and the edge rules), `recipes.test.ts` (the glass readers), `tokens.test.ts` (the layers, the scope list, the glass readers' count), `src/profiles/model.ts`, `contrast-pairs.ts` and its test in the PR 1 builder's working tree, the `orv-274` prompt and maker records, and the designer's ten files in the main checkout's `.orivilo/runs/ORV-347/ORV-347-design-r8/pictures/`. Sections 8, 10, 11, 12, the PR 1 rows of section 16 and clauses C1 to C7 keep their text, because PR 1 is built from it now; the two places where round 8 reaches into section 8 (the stage's props in 8.2, the pictures' decision in 8.1) are built as clause C13 says and listed in section 20, item 9. The spec's latest version (commit 4623e01, committed while this revision was written) takes the same decisions; these notes were checked against it, and its rows 4, 9, 10, 12, 13, 31 and 34 and its bounds are the ones section 16 proves.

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
| D7 | `TranslucentRule` gains an optional `saturate` (a semantic number path): the member's own backdrop-filter saturation, applied to each backdrop before the mix. Only the stage entries set it (the two of the cards, and the inner layer's of D18). | Round 5 measured the worst backdrop after saturate 1.4; the grammar could not say it. The forecast reproduces round 5's 6.65 over the saturated violet glow with it. Entries without it compute exactly as today, so no pinned figure moves. | A per-backdrop `saturate` on the mix kind: the filter saturates everything behind the card, grey dots included, so it belongs to the member. |
| D8 | A third entry, "Text on the dark backdrop", holds the text with no card under it: the language switch, the caption, the board's node names and the credit. | No pair covers text placed directly on the backdrop today (the backdrop "holds no text of its own", catalog `backdrop.yaml`). It is expressed in today's grammar: the violet glow at its share over the bare ground and over the lime peak, the two brightest points. | A new closed list for text on a ground: more grammar for one screen. |
| D9 | The shell header stays in `app/layout.tsx`, extracted to `ShellHeader` and wrapped in a client gate, `ShellHeaderGate`, that renders nothing when `useSelectedLayoutSegment()` is `"account"`. The account page renders `ShellHeader` itself in its signed-in and not-configured views. No route folder moves. | Every other route keeps the same header markup byte for byte (section 11.3). The route group of design B1 moves 42 route files, 71 parent imports and 38 mocked module paths, among them the business server actions that run the authorization helper and the rate limiter, for a header one view must drop. | The `(shell)` route group (B1); a `ShellHeader` in every page (every new page must remember it). |
| D10 | `OriviloStage` takes `layout` and `palette?: "named" \| "swatches"` (default `"named"`), and always draws English pieces and lazy pictures. The palette option reaches `PaletteBody` through the canvas example's own `PageContext` (`stage: true`, `palette`), which `OriviloStage` sets; the account example passes `"swatches"`. | English is the owner's rule for every stage (`signin-stage-1` clause 11), so it is not optional. The palette as an option of the stage export is the main session's ruling on design round 7 (recorded in the spec's rulings on design round 7); the prototype keeps its default. | The design's `view, label, places, extraNodes, extraEdges, extraBody, dropEdges, children` (B9): no story needs the extras, and `layout` carries the view and the places together. |
| D11 | Superseded by D16 (design round 8): the stage no longer draws an `orv-274` file. As first decided: the pictures are served from `apps/web/public/orv-274/`, copied by a script and held byte-equal by a test (home (a) of `signin-stage-1` clause 4). | The records keep their `/orv-274/...` paths, so the canvas example, its records and `orivilo-canvas.test.ts` stay unchanged and Storybook and the app serve the same path; the example needs no base-path prop. | Home (b), a bundled asset: the records' string paths would become imports, changing `orivilo-canvas.data.ts` and its test. |
| D12 | Three PRs, the spec's vertical split, with the measured overrun stated (section 18). | Each leaves `develop` shippable: PR 1 a working sign-in screen with no stage, PR 2 the stage, PR 3 the glass. | A fourth PR for the header gate alone: about 150 lines with no use before the screen. |
| D13 | One new ADR, 0028, for D1, D7, D8, D17 and D18 (section 19); it is outside this task's write set. | Studio-scoped glass values and a saturate and an under term in the translucent grammar extend the contract kinds of ADR 0026. | Recording them only here: ADR 0026's kinds would read as closed. |
| D14 | `ground="none"` also hides React Flow's credit, through the library's own option: the board's own `ReactFlow` receives `proOptions={{ hideAttribution: true }}` (section 6); `ground="board"` passes no `proOptions`, so every other board keeps the credit as today. No second prop. | The owner's decision (comment 11236, design B10). The library's option renders no `.react-flow__attribution` at all, so the stage holds no link and no external address; the licence allows it (section 6 records its name and the makers' request). | Hiding the credit by CSS (a link to an external host stays in the markup, inside `inert`); a separate `attribution` prop (a second option for one screen; design B10 makes `ground="none"` the one switch). |
| D15 | `OriviloStage` gains `samples?: "board" \| "book"`, default `"board"`, read by three node bodies through the example's own `PageContext` (`samples`), as `palette` is (D10); the account example passes `"book"`. With `"book"`, `u-board` draws four of the brand book's pictures and `bb-logo` and `bb-colour` three of its pages each, 440 flow px wide through a new `StagePlace.w` (section 7). | The main session accepted the option (comment 11238, design B9 and open decision 12). The bodies stay in the canvas example, so the account example still names no recipe class (`node-views.test.ts`), and the prototype's own bodies do not change. | The account example passing `extraBody` with the three bodies (recipe-named markup in the account example); changing the prototype's `inUse` board and book stacks (it would change `orivilo-canvas.test.ts` and the prototype's pages). |
| D16 | The stage's ten pictures (design B11) live once in the repo, in `packages/design-system/.storybook/static/orv-347/`, held by a record list `STAGE_SAMPLES` in `orivilo-canvas.data.ts` (name, node, size, bytes, sha256, source, origin, provenance); the app serves a byte copy in `apps/web/public/orv-347/`, made by a committed script and held by a test. Each of the three AI scenes has a `<name>.maker.md` provenance record beside it (section 9). | One source of truth that Storybook serves at `/orv-347/` and the app serves at the same path, so the records keep root-relative `src` values and the example needs no base path; a test reads only files inside the repo. The scenes' prompts are already in the repo, byte for byte (section 9), so the record can be checked against them. | Serving from `orv-274` (D11; none of its files is drawn now); a bundled import (the records' string paths become imports); reading the untracked brand book folder at build or test time. |
| D17 | The inner layer of every stage node's media strip is three new semantic tokens, `surface.stage-layer` (colour, white) and `opacity.stage-layer-start` and `opacity.stage-layer-end` (light 0, dark 0.08 and 0.03), all Studio-scoped with remaps (`surface.sunken`, `elevation.glass.panel-opacity`), four component tokens `node.stage-layer`, `node.stage-layer-start-opacity`, `node.stage-layer-end-opacity`, `node.stage-layer-solid`, and one recipe rule with its two fallback blocks (sections 2 and 3.7). | The numbers are the design's (B12 item 7). A component token references the semantic layer only (`tokens.validate()`), so the white needs a semantic name; a share outside `elevation.glass` is not held by the glass reader test to a backdrop filter the strip does not have; the Studio scope keeps the stage's values out of every profile, as D1 does for the share, and the remaps render the solid panel inside a customer boundary. The recipe rule wins over the bodies' `bg-surface-sunken` utility (recipes are unlayered, Tailwind's utilities are in a layer), so no body changes. | The design's names `elevation.glass.stage-layer-*-opacity` (the glass reader test reports the strip rule) and `node.stage-layer` = `{color.white}` (a component token naming a primitive fails `validate()`); the first version's tile token and `data-stage-tile` on `LogoBody` (section 21.2 of the first version: one piece, a body change); no scope (values a profile could restate that render nowhere). |
| D18 | `TranslucentRule` gains an optional `under` (a surface and its share): a translucent member the entry's member sits on, mixed over each backdrop after the saturate and before the entry's own surface. The entry "Inner layer on the stage" sets it to the node's glass. | The forecast shows no single worse case: leaving the node's glass out gives the lower `brand.signature` figure (4.01 against 4.23) but the higher `text.primary` figure in Professional (9.89 against 9.39), so the entry computes what is drawn. Entries without it compute exactly as today. | Leaving the glass out as "the worse case" (not true for both inks); a nested `Backdrop` form (recursion in the grammar for one entry). |
| D19 | The stage's edge lights run in step: no delay, phase or speed of their own; one running `ds-edge-light` per edge of the width's list (section 21.1). | The main session's ruling (comment 11238, design open decision 14); a stagger would be a new phase value per edge, which the spec's clause 8 rules out. | A stagger per edge. |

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
| `surface.stage-layer` | color | `{color.white}` | `{color.white}` | studio | The inner layer of a stage node's media strip, a share of this over the node's glass (ORV-347 `signin-glass-1`, design B12 item 7) |
| `opacity.stage-layer-start` | number | `{opacity.0}` | `{opacity.8}` | studio | The inner layer's share at the strip's top; none in light, where no stage is drawn |
| `opacity.stage-layer-end` | number | `{opacity.0}` | `{opacity.3}` | studio | The inner layer's share at the strip's foot; none in light, where no stage is drawn |

Every primitive named exists today (`opacity.0`, `3`, `8`, `30`, `40`, `90`, `100`, `color.white`). No primitive changes. Blur and saturate reuse `elevation.glass.blur` (20 px) and `elevation.glass.saturate` (1.4).

Where the layer's three names sit (D17): the colour in `surface`, because it is a ground ink a contrast entry names as its `surface`, and every semantic colour must be covered by a pair or an exemption (`unexplainedColours`); the two shares in the semantic `opacity` group, beside `opacity.row-current-track` and `opacity.swatch-edge`, the existing "share of an ink over a ground" numbers, and outside `elevation.glass`, so their component readers do not join the glass reader set of `recipes.test.ts` (which holds every reader of `elevation.glass.*` to a member with a backdrop filter; the strip has none). All three are Studio-scoped: a profile that restates one fails `Profile.validate()` with the existing Studio-only error, so no profile can change the stage's layer.

`src/profiles/model.ts`, `STUDIO_REMAP` gains four lines: `"elevation.glass.stage-opacity": "elevation.glass.panel-opacity"`, `"surface.stage-layer": "surface.sunken"`, `"opacity.stage-layer-start": "elevation.glass.panel-opacity"`, `"opacity.stage-layer-end": "elevation.glass.panel-opacity"`. Every profile block of `src/profiles/generated.css` and the runtime CSS of `orivilo` then carry `--ds-elevation-glass-stage-opacity: var(--ds-elevation-glass-panel-opacity);` and the three layer lines, so inside a customer boundary (where every profile carries `panel-opacity` at 1) the layer renders as that profile's solid `surface.sunken`, the same panel as the fallbacks. Neutral has no profile block, so the stage under the account screen's neutral boundary reads the base values.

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
| `node.stage-layer` | `{surface.stage-layer}` |
| `node.stage-layer-start-opacity` | `{opacity.stage-layer-start}` |
| `node.stage-layer-end-opacity` | `{opacity.stage-layer-end}` |
| `node.stage-layer-solid` | `{surface.sunken}` |

Run `pnpm --filter @orivilo/design-system tokens` and commit `src/tokens/generated.css` and `src/profiles/generated.css`. The component tokens reaching `elevation.glass.*` grow by six (the opacity, blur and saturate of each group): `tokens.test.ts`'s count goes from 24 to 30. The four layer tokens reach `surface.*` and `opacity.*` only, so they are not in that count. The `node.stage-layer-*` group follows the existing pair `node.swatch-edge` and `node.swatch-edge-opacity` (an ink and its share).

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

A stage node has one `.ds-board` ancestor, so `:not(.ds-board .ds-board .ds-node)` keeps it; a node of a board nested in a stage node has two and is left out. The selector weighs 0,8,0; it sets the ground and the rim only, so the hover, selected and error edges (border and outline) still apply.

With `samples="book"` (D15) no stage node holds a board any more: the brand in use is pictures. The `:not()` stays, with nothing to match on the account screen; it still decides on the canvas story "Stage, board samples" (section 7.3), whose `u-board` keeps the prototype's nested board, and that story's play is its proof (section 16, row 12).

### 3.4 The glass hosts block

The `@supports (background-clip: border-area)` block after the rim rule gains both selectors of 3.2 and 3.3, so their rim layer is clipped to the border area (`--_rim-box: border-box border-area`).

### 3.5 The ground-less board (PR 2), after the `.ds-board[data-variant="present"]` rule

```css
/* A board drawn with no ground (ORV-347 signin-stage-1 clause 10): no ground, line or radius on its
 * own root; the dots stay. The board renders no credit (CanvasBoard passes React Flow's own
 * hideAttribution), so no rule here names it. Only the root is named, never a descendant, so a board
 * inside one of its nodes keeps its own ground and fit. */
.ds-board[data-ground="none"] {
  background: none;
  border: 0;
  border-radius: 0;
  --xy-background-color: transparent;
}
```

`--xy-background-pattern-color` is not set, so the dots stay `surface.sunken` (D6). Same weight as the present rule (0,2,0), so it must come after it. The first version's `--xy-attribution-background-color: transparent;` line goes: with D14 there is no credit box on this board to ground, and a board nested in one of its nodes keeps its own credit on the ground its own rules give it.

### 3.6 `pairs.ts` (PR 3)

Three pairs, beside their solid twins: `{ recipe: "card", slot: "top panel text on the stage", fg: "card.fg", bg: "card.panel-stage-bg", floor: TEXT }`, `{ recipe: "node", slot: "body on the stage", fg: "node.fg", bg: "node.stage-bg", floor: TEXT }` and `{ recipe: "node", slot: "mark on the stage layer, solid", fg: "logo.ink", bg: "node.stage-layer-solid", floor: UI }`. They prove the solid fallbacks; the glass and the layer are proven by section 4. The mark's dot (`logo.dot`) stays out of `pairs.ts` as its header note says (a logotype's accent, 2.3 under Friendly on the canvas); on the stage, in dark, the layer's entry holds it (4.2). The contrast script's line then reads 391 recipe pairs and 3128 checks (388 and 3104 today).

### 3.7 The inner layer (PR 3), after 3.3's two fallback blocks

```css
/* The inner layer of every stage node's media strip (ORV-347 signin-glass-1, design B12 item 7): a
 * vertical gradient of the layer ink from its top share to its foot share over the node's glass, in
 * place of the bodies' sunken ground. A strip of a board nested in a stage node is left out by the
 * :not(). Solid under reduced transparency and without blur or border-area clip, as the node is. */
.ds-backdrop[data-variant="stage"]
  .ds-board[data-ground="none"]
  .ds-node__media:not(.ds-board .ds-board .ds-node__media) {
  background: linear-gradient(
    to bottom,
    color-mix(
      in srgb,
      var(--cmp-node-stage-layer) calc(var(--cmp-node-stage-layer-start-opacity) * 100%),
      transparent
    ),
    color-mix(
      in srgb,
      var(--cmp-node-stage-layer) calc(var(--cmp-node-stage-layer-end-opacity) * 100%),
      transparent
    )
  );
}
@media (prefers-reduced-transparency: reduce) {
  .ds-backdrop[data-variant="stage"]
    .ds-board[data-ground="none"]
    .ds-node__media:not(.ds-board .ds-board .ds-node__media) {
    background: var(--cmp-node-stage-layer-solid);
  }
}
@supports not ((backdrop-filter: blur(1px)) and (background-clip: border-area)) {
  .ds-backdrop[data-variant="stage"]
    .ds-board[data-ground="none"]
    .ds-node__media:not(.ds-board .ds-board .ds-node__media) {
    background: var(--cmp-node-stage-layer-solid);
  }
}
```

- Scope: every `.ds-node__media` of a stage node: the logo's mark panel, the palette's strip (its 2 px gaps show the layer), and the strips of the `samples="book"` bodies (their 4 px gutters show it; section 7.2 gives those bodies the `ds-node__media` class). The pictures on it stay opaque. The wordmark row and the brand in use's line sit outside the strip, on the node's glass.
- How it wins: the bodies' `bg-surface-sunken` is a Tailwind utility, in Tailwind's utilities layer; `recipes.css` is imported unlayered by `src/tokens/orivilo.css`, and an unlayered declaration beats a layered one whatever the weight. The `background` shorthand resets the utility's `background-color` too. No body changes (the first version's `data-stage-tile` on `LogoBody` goes).
- The prototype: the rule needs `data-variant="stage"` on a backdrop and `data-ground="none"` on a board, which only the account example and the canvas stage stories write (section 14). The `:not()` keeps a nested board's strips, should a stage node hold one (the "Stage, board samples" story).
- The selector weighs 0,8,0; the two fallback blocks repeat it and come after the base rule, so they win on order. No backdrop filter: the node's own filter already blurs what lies behind the strip.
- The gradient direction is a keyword, not a value; every colour and share is a `--cmp-*` property, as the recipe rules ask.

## 4. The contrast proof

### 4.1 The grammar change (PR 3), `contrast-pairs.ts`

- `RimKind` gains `"stage"`. `RIM_RULES` gains `{ kind: "stage", ground: "surface.card", on: ["backdrop.ground"] }`, reported with no floor.
- `TranslucentRule` gains `saturate?: string`, a semantic number path. `checkTranslucent` applies it to each backdrop's colour before mixing the surface over it. A new exported pure function `saturateRgb(rgb, s)` applies the saturate matrix of Filter Effects 1 (the `feColorMatrix` `saturate` values) to sRGB channels and clamps each to 0 to 255. A result of an entry with `saturate` names its backdrop with " saturated" after the label.
- New constants: `const DARK: readonly Mode[] = ["dark"];` and `const STAGE_BACKDROPS: readonly Backdrop[] = [...PANEL_BACKDROPS, "surface.sunken"];` (the ground, the violet and the lime glow at their peak shares, and an unblurred dot).
- `TranslucentRule` gains `under?: { surface: string; opacity: string }` (D18), two semantic paths: a translucent member the entry's member sits on. `checkTranslucent` computes, per backdrop: the backdrop, then the `saturate` if set, then `mixOver(under.surface, under.opacity, ...)` if set, then the entry's own `mixOver(surface, opacity, ...)`. `coveredPaths` reads `under`'s two paths with the rest. A result of an entry with `under` names its backdrop with " under " and the under surface after the label. An entry without `under` computes exactly as before.

### 4.2 The four entries

<!-- prettier-ignore -->
| PR | Member | `fg` and floor | `surface` | `opacity` | `under` | `saturate` | `backdrops` | `modes` |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Text on the dark backdrop | `text.primary` TEXT, `text.secondary` TEXT, `text.link` TEXT, `focus.ring` UI | `backdrop.glow-start` | `backdrop.glow-start-opacity` | none | none | `backdrop.ground`, `{ mix: "backdrop.glow-end", share: "backdrop.glow-end-opacity", over: "backdrop.ground" }` | dark |
| 3 | Node on the stage | `text.primary` TEXT, `text.secondary` TEXT, `port.text`, `port.image`, `port.palette`, `port.type`, `port.profile` UI | `surface.card` | `elevation.glass.stage-opacity` | none | `elevation.glass.saturate` | `STAGE_BACKDROPS` | dark |
| 3 | Top panel on the stage | `text.primary` TEXT, `text.secondary` TEXT, `focus.ring` UI, `action.primary` UI | `surface.card` | `elevation.glass.stage-opacity` | none | `elevation.glass.saturate` | `STAGE_BACKDROPS` | dark |
| 3 | Inner layer on the stage | `text.primary` UI, `brand.signature` UI (the mark's ring and dot, `logo.ink` and `logo.dot`) | `surface.stage-layer` | `opacity.stage-layer-start` | `{ surface: "surface.card", opacity: "elevation.glass.stage-opacity" }` | `elevation.glass.saturate` | `STAGE_BACKDROPS` | dark |

The first entry reads as the backdrop paints itself: the violet glow at its share over the bare ground (the violet peak), and over the lime peak (where both glows meet, the brightest point). The bare ground alone is darker than both, so for these light foregrounds it is never the worst. The language switch's current button is `disabled` and exempt (WCAG 1.4.3, inactive component), as elsewhere.

The fourth entry is the layer's top: the white at its start share over the node's glass (`surface.card` at the stage share) over each backdrop saturated by the node's filter. The grammar names the inks by their semantic paths (`checkTranslucent` reads semantic tokens); `logo.ink` is `{text.primary}` and `logo.dot` is `{brand.signature}`. Floor 3.0: the mark is a graphic, and no text sits on the layer (row 34's 4.5 for text has nothing to hold). The top is the worse stop: both inks are lighter than every composite, so more white lowers the ratio, and the top share (0.08) is above the foot share (0.03); `tokens.test.ts` pins both values, and the forecast gives the foot too.

In light the stage share is 1, the layer's shares are 0 and no stage is drawn, so the stage entries run in dark only; under reduced transparency every card and every layer is solid and the pairs of 3.6 hold them.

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
| Inner layer on the stage | `text.primary` | 3 | 9.39 | Professional | violet, saturated | 13.96, 11.25, 12.46, 11.04 |
| Inner layer on the stage | `brand.signature` | 3 | 4.23 | neutral and `orivilo` | dot | 5.34, 4.31, 4.77, 4.23 |

None is under its floor.

The inner layer, from `orv-347-tech/layer.ts` in the same scratchpad (the repo's JSON, `mixOver`, `exactRatio`, `parseRgb`; the layer's values in memory): at the foot share the lowest are 10.90 (`text.primary`, Professional) and 4.94 (`brand.signature`, neutral), so the top is the worse stop. With the node's glass left out the lowest are 9.89 and 4.01: lower for the dot, higher for the ring, which is why the entry carries `under` (D18). Solid on `surface.sunken`: 13.57 and 5.19 (neutral), the design's solid figures. Over the `canvas.grid` dot the design measured, the script reproduces the design's 10.51 and 4.02; the stage draws the `surface.sunken` dot (D6). The layer's top and foot are lighter than the node's glass over every backdrop (neutral relative luminance, top and foot against the glass: ground 0.0166 and 0.0084 against 0.0050, violet 0.0326 and 0.0216 against 0.0164, lime 0.0246 and 0.0144 against 0.0098, dot 0.0342 and 0.0220 against 0.0162): the layer reads lighter than the card it sits in wherever it is, beyond W8's colour test, which compares the layer's white taken whole with `surface.card`. The rim report, `stage` on `surface.card` over `backdrop.ground`, top then foot: neutral 1.20 and 1.20 light, 3.30 and 1.54 dark; Professional and Friendly dark 4.20 and 2.13, 4.19 and 2.13; `orivilo` dark 3.29 and 1.53.

Round 5's 6.38 for `text.secondary` is the same card over a `canvas.grid` dot (the forecast reproduces it); over the present board's `surface.sunken` dot it is 6.67, and the worst backdrop becomes the saturated violet glow at 6.65, the figure round 5 gave for that glow. Without the saturate term that glow gives 6.84, which is the red of the saturate tripwire (section 16, row 12).

Counts after PR 3: `TRANSLUCENT_RULES` 16 entries, 47 foregrounds, 236 checks (168 today, plus 16 in PR 1 and 52 in PR 3: 44 for the two card entries, 8 for the layer); the script's line reads "47 translucent pairs = 236 checks"; `RIM_RULES` 11 rules, 32 pairs, 256 report rows; recipe pairs 391 (3.6).

### 4.4 `canvas.grid`

Its `EXEMPT` entry stays: the stage does not draw it (D6). If the designer wants the edit board's dot on the stage, the change is one line in 3.5 (`--xy-background-pattern-color: var(--cmp-board-grid);`), `canvas.grid` joins `STAGE_BACKDROPS`, and its `EXEMPT` entry is deleted in the same commit (`staleExemptions` fails otherwise). The forecast over that dot is 6.38, still above 4.5.

## 5. The `Backdrop` option (PR 3)

`BackdropProps` becomes `ComponentPropsWithoutRef<"div"> & { variant?: "default" | "stage" | undefined }`. The component writes `data-variant="stage"` for `"stage"` and nothing for the default. The glow's centre is the only value the variant sets in a recipe; it is also the scope of the glass rules of 3.2 and 3.3 and of the inner layer of 3.7. Colour, share, size and fade of both glows do not change.

Story: `Backdrop.stories.tsx` gains "Stage" and "Stage, English" (a `Card variant="panel"` on `Backdrop variant="stage"`, dark): a play reads the computed `background-image` of the backdrop and finds `at 30% 50%` in the first gradient, and finds `at 8% 0%` on the existing default story. Catalog `backdrop.yaml`: `variants: [default, stage]`; `examples` gains `src/examples/account.tsx`; one rule: "The `stage` variant is the signed-out sign-in screen's ground only (ORV-347): the violet glow at 30% 50%, and the top panel and the nodes of a ground-less board on it are glass in dark at `elevation.glass.stage-opacity`, every media strip of those nodes on the inner layer (`node.stage-layer*`)".

## 6. The `CanvasBoard` option (PR 2)

`CanvasBoardProps` gains:

```ts
/**
 * `none` draws no ground, line or radius on this board's own root and renders neither the
 * read-only words, the status line nor React Flow's credit; the dots stay. A present board only
 * (it throws on an edit board, whose status line is its live region). A board inside one of its
 * nodes is its own CanvasBoard and keeps its own ground and credit. The host makes the board inert.
 */
ground?: "board" | "none" | undefined;
```

Effect, on the board's own root only: `data-ground="none"` on the `section` (no attribute for `"board"`, so today's markup is unchanged); `<span className="ds-board__mode">` and `<p className="ds-board__status">` are not rendered (not hidden by CSS); the recipe of 3.5.

The credit (D14). In `CanvasBoard.tsx` a module constant `const HIDE_ATTRIBUTION: ProOptions = { hideAttribution: true };` (`ProOptions` imported as a type from `@xyflow/react`; one object, so the prop's identity never changes between renders), and the `<ReactFlow>` element of `flowElement` gains `proOptions={ground === "none" ? HIDE_ATTRIBUTION : undefined}`. React Flow's `Attribution` returns `null` when `proOptions?.hideAttribution` is true (`dist/esm/index.mjs`), so the board renders no `.react-flow__attribution` and no link; with `"board"` the prop is `undefined`, exactly as today, so every other board, and a board nested in a stage node, keeps its credit. In development only, React Flow prints one console warning a second after mount when no credit is visible on the page ("It seems like you are hiding the attribution..."); production prints nothing, and no test fails on a console warning.

The licence, recorded for the owner (read from the package in `node_modules/@xyflow/react/`, version 12.12.0):

- `LICENSE`: "MIT License", "Copyright (c) 2019-2025 webkid GmbH". Its one condition is that the copyright and permission notice be included in copies of the software; it says nothing about the credit on screen, so hiding it is allowed.
- The makers' request, in `dist/esm/types/component-props.d.ts` (the `proOptions` prop): "Please only remove the attribution if you have a React Flow subscription."; in `dist/esm/types/general.d.ts` (`ProOptions.hideAttribution`): "If you hide the attribution, please support our work with a subscription."; and in `README.md`, "Commercial Usage": "Are you using React Flow at your organization and making money from it? Awesome! We rely on your support to keep React Flow developed and maintained under an MIT License, just how we like it."
- The owner decided with both in hand (comments 11236 and 11238). Whether to subscribe is his, outside this card.

The first-fit fix the designer found (round 4's black window) is the rule that nothing is hidden by a descendant selector: every rule for `data-ground="none"` names the root itself, so a nested board's status line keeps its box and its first fit (`freePadding`, `boardCover`) reads it as today. The stage board itself passes `fitView={false}`, so its own fit never runs.

Story: `CanvasBoard.stories.tsx` gains "Present, no ground" and its English twin: a present board with `ground="none"` on a `Backdrop` (dark), one of its nodes holding a small present board. The play asserts the root's `data-ground`, no `.ds-board__mode` and no status line as the root's own child, no `.react-flow__attribution` as the root's own (none whose closest `.ds-board` is the root), the nested board's one `.react-flow__attribution` with a box and its status line present with a non-zero line height, and the nested board's nodes inside its own box. The existing present-board stories keep their credit (their plays unchanged). A unit case renders `ground="none"` with `variant="edit"` and expects the throw.

Catalog `canvas-board.yaml`: one rule: "`ground="none"` (ORV-347): no ground, line or radius on its own root, no read-only words, no status line and no React Flow credit (the library's own `hideAttribution`, the owner's decision; MIT licence, the makers ask commercial users who hide it to subscribe), the dots kept; a present board only, made inert by its host; a board nested in one of its nodes keeps its own ground and credit". Status stays `stable`; the change is a public API change of lane L.

## 7. The stage export and its layout (PR 2)

### 7.1 Types and pure functions

In `orivilo-canvas.tsx` (types and the component) and `orivilo-canvas.data.ts` (the graph):

```ts
/** The nodes the stage may place: the design's piece table, a closed list. */
export type StageNodeId = "l-logo" | "c-pal" | "u-board" | "bb-logo" | "bb-colour";
/** A node's top-left corner in flow px, and its width where the stage widens it. */
export interface StagePlace {
  id: StageNodeId;
  x: number;
  y: number;
  /** The node's width in flow px; the record's `width` when left out (the book parts take 440). */
  w?: number | undefined;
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
  /** `book` draws the brand in use as four of the brand book's pictures and the two book parts as
   * three of their pages each (design B9); `board` the prototype's own bodies. */
  samples?: "board" | "book" | undefined;
}
export function OriviloStage(props: OriviloStageProps): JSX.Element; // orivilo-canvas.tsx

/** A picture of the stage's book samples: a derived copy of the brand book's own picture or page (design B11). */
export interface StageSampleRecord {
  id: StageSampleId; // the ten names of design B11, a closed union, e.g. "use-billboard"
  file: `/orv-347/${StageSampleId}.webp`;
  node: "u-board" | "bb-logo" | "bb-colour";
  width: number; // of the WebP
  height: number;
  bytes: number;
  sha256: string; // lowercase hex of the file
  source: string; // the brand book file and the crop, as design B11's row
  origin: "ai-scene" | "page" | "screen";
  /** An AI scene: its maker record's file name beside the WebP. A page or the screen: the one line. */
  provenance: string;
}
export const STAGE_SAMPLES: readonly StageSampleRecord[]; // orivilo-canvas.data.ts, design B11's ten rows in its order
```

`stageGraph` follows `whyGraph`: each node from its `NODES` record (title, kind, ports, open count, source) at its place, its width the place's `w` or else the record's `width`; edges from `EDGES` filtered to both ends placed, each with `flow: true` (section 21.1). No extra nodes, edges or bodies.

A new file `src/examples/account-stage.ts`, pure TypeScript, holds the account screen's composition of the stage:

```ts
export const STAGE_ZOOM = 0.7; // the design's zoom at 1024 and wider
export function stageLayout(size: { w: number; h: number }): StageLayout;
/** The files the stage loads for a layout: the `STAGE_SAMPLES` of its placed nodes, in record order. */
export function stagePictures(layout: StageLayout): readonly StageSampleRecord[];
```

`stageLayout` implements the rules of the design's piece table (B7 rules 1 to 4, with rule 3's top at y 80, the B2 frame per breakpoint, and B8 under 1024, whose box height is `ceil((40 + 393) * z) + 2` with no band for a credit) and nothing else: no `Date`, no random value, no DOM read. The book parts are placed with `w: 440`. Its numbers are the design's; this note does not restate them. The first version's `STAGE_PICTURES` record goes: the node of each picture is a field of its sample record.

`account-stage.test.ts` pins the per-width lists to the design's per-width table (round 8):

<!-- prettier-ignore -->
| Window | Placed nodes | Edges (each with `flow`) | Pictures | Bytes |
| --- | --- | --- | --- | --- |
| 1440 by 900 | `l-logo`, `c-pal`, `u-board`, `bb-logo`, `bb-colour` | e19, e20, e22, e23 | 10 | 48294 |
| 1280 by 800 | the same five | e19, e20, e22, e23 | 10 | 48294 |
| 1024 by 768 | `l-logo`, `c-pal`, `u-board`, `bb-logo` | e19, e20, e22 | 7 | 41110 |
| 360 by 800 | `u-board` | none | 4 | 28558 |

It also holds: each width's sum at most 65536 and each file at most 16384 (`signin-stage-1` clause 4, W3, W4; one red sample each at 65537 and 16385); every `ai-scene` sample belongs to `u-board`; the book parts' places carry `w: 440` and the others none; `STAGE_ZOOM` is 0.7.

### 7.2 `OriviloStage`

It reuses unchanged: `NODES`, `EDGES`, `NodeBody` and every body it draws, `BrandCss`, `PageContext`, the held-graph pattern of `OriviloCanvas` (the board is controlled and reports measured sizes through `onChange`). It renders, in order:

1. `PageContext.Provider` with `{ mode: profile mode, missing: new Set(), live: true, fail, stage: true, palette, samples }`. `PageContextValue` gains `stage: boolean` (default `false`), `palette: "named" | "swatches"` (default `"named"`) and `samples: "board" | "book"` (default `"board"`); `OriviloCanvas`, the prototype, sets none of them, so it draws as today.
2. `LocaleProvider locale="en"`, then `div data-stage-pieces lang="en" inert aria-hidden="true" className="absolute inset-0"` (or the narrow box). The locale is fixed here: every `useMessages()`, `useWord()` and `useLocale()` below it reads English on the Thai page too (nested providers override, `LocaleProvider.tsx`).
3. `CanvasBoard variant="present" ground="none" chrome={false} minimap={false} fitView={false}` with `graph` from `stageGraph`, `renderBody` the example's, and `label` the English `orvCanvas.board` (hidden with the rest).
4. A child `StageViewport` that calls `useReactFlow().setViewport(layout.view)` in a layout effect on mount and whenever `layout.view` changes.

Four pieces take a stage form, and only those:

- With `palette: "swatches"`, `PaletteBody` draws its strip of `PALETTE` swatches alone, at the design's strip height (B9), with no `span` of name or hex and no `limeNote` line (`signin-stage-1` clause 12).
- With `samples: "book"`, `NodeBody` draws `UseSamples` for the record `u-board` and `BookPages` (`part` "logo" or "colour") for `bb-logo` and `bb-colour`; every other record, and these three with `"board"`, as today. `UseSamples` is one `div className="ds-node__media flex ..."` strip (B9's 542 by 340 flow px, a 4 px gap, no padding) holding the four `u-board` samples in B9's arrangement, then the line under it as today (`Badge` `orvCanvas.use.badge`, `orvCanvas.use.noteShort`). `BookPages` is one `ds-node__media` strip (422 flow px in the 440 node, a 4 px gap) holding the part's lead page and a column of two, with no sheet edges above it. Each picture is an `img` with `src` its record's `file`, `alt=""` (the stage root carries the one name), `width` and `height` its box in flow px, `loading="lazy"`, `decoding="async"`, and `object-fit: cover` through a layout utility; the strip's tiles take the node's media radius. Both bodies read their records from `STAGE_SAMPLES` by `node`, so the drawn files are exactly `stagePictures`.
- Under `stage: true`, the three `img` sites of the prototype's bodies that lack them today (the scene lockup, the book page's glass picture and `GlassArt`) add `loading="lazy"` and `decoding="async"` (row 8): they are drawn on a stage with `samples: "board"` only. With `stage: false` they render as today, so the prototype's markup does not change.

The type node is not in the design's table, so its Thai specimen never reaches the stage (`signin-stage-1` clause 11). With `samples: "book"` no board is nested in any stage node, so the stage holds one board, its own, and the pieces' text is the node names, the port names and the brand in use's line; the pictures carry no text a test can read (design B11 checked them by eye for Thai).

### 7.3 Stories

`orivilo-canvas.stories.tsx` gains "Stage" and "Stage, narrow" (the 1440 by 900 and 360 by 800 layouts of `stageLayout`, `palette="swatches"`, `samples="book"`, on `Backdrop` in dark), each in the Thai locale, whose play asserts `lang="en"` on `[data-stage-pieces]`, no character from U+0E00 to U+0E7F in its text, five `[data-swatch]` with no text in `c-pal`, each stage `img` source equal to `stagePictures` of its layout, and no `.react-flow__attribution` in the stage. A third, "Stage, board samples" (1440 by 900, `samples="board"`), draws the option's other value beside it, with the prototype's nested board in `u-board`; its play asserts that board's own credit and status line (D14, section 6), and from PR 3 the nested nodes' solid ground (row 12). The prototype's own stories do not change.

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

The nine states of `account-example-1` are values of `view`: signed out (`refusal: null, pending: false`), signing in (`pending: true`), callback failed, limited, failed, failed with a reference (each a `refusal`), not configured, signed in, signed in with no workspace name (`workspace: ""`). The example never imports app code: the action, the switch and the filled lines arrive as props, and the pictures need no base path (D16: the `/orv-347/` paths are root-relative, as D11's were).

### 8.2 Markup (signed out)

`DesignProfileBoundary profile="neutral" mode="dark"`, then `Backdrop` (`variant="stage"` from PR 3) with `min-h-dvh`, then `div data-account-screen` (`relative min-h-dvh w-full overflow-hidden`), holding in document order: the switch slot; the card wrapper and `Card variant="panel" data-signin-card` with `[data-signin-parts]` (the mark `Logo kind="mark"` named "ORIVILO", not a link; the `h1`; the brand line `p lang="en"`; the `form action={signIn}` with the button and `div role="status" aria-live="polite" data-signin-status`); then, from PR 2, the stage root `div data-signin-stage role="img" aria-label={account.stageAlt}` holding `OriviloStage`, and the caption `p data-stage-caption`. The stage paints under the card by `z-index`, not by document order, so it follows the button in reading order (row 7). The layout classes are the design's (B2, B3, B6, B14); the example names no recipe class (`node-views.test.ts`).

The button: `Button type="submit" variant="primary" size="lg" iconLeading={<GoogleG />} loading={pending} loadingLabel={account.signingIn}`. While `pending`, `signIn` is not called again (the Button's loading state blocks repeat submission).

The stage mounts on the client only: the example measures `[data-account-screen]` with a `ResizeObserver` and passes `stageLayout(size)`, `palette="swatches"` and `samples="book"` to `OriviloStage`; on the server and before the first measure the stage root and its caption are present and empty of pieces. The card is placed by CSS alone, so the server markup holds the button at its final place (row 8).

### 8.3 Shell views

Not configured, signed in and signed in with no name render no boundary of their own (the shell's `system` mode stands, `signin-dark-1`): the design's column (B16) with the mark, `h1` `account.heading`, the lines, `Button asChild variant="primary" size="lg"` around `<a href={businessesHref}>` and the sign-out `form action={signOut}` with `Button variant="secondary" size="lg"`.

### 8.4 Stories and fixtures

`account.stories.tsx`, title `Examples/Application: Account` (id `examples-application-account`), exactly 18 stories: `SignedOut`, `SignedOutInEnglish`, `SigningIn`, `SigningInInEnglish`, `CallbackFailed`, `CallbackFailedInEnglish`, `Limited`, `LimitedInEnglish`, `Failed`, `FailedInEnglish`, `FailedWithReference`, `FailedWithReferenceInEnglish`, `NotConfigured`, `NotConfiguredInEnglish`, `SignedIn`, `SignedInInEnglish`, `SignedInNoWorkspaceName`, `SignedInNoWorkspaceNameInEnglish`. Each Thai story sets `globals: { locale: "th", mode: "light" }`, each English one `{ locale: "en", mode: "dark" }` (section 20, item 4). Each description says the data is a fixture and the action never reaches Google.

`account-fixtures.ts`: the fixture email, the long email of row 23, the long Thai name of `src/components/fixtures.ts`, `ana@example.com` and "Ana Studio", the filled wait ("5 minutes" / "5 นาที") and reference lines (`req-7f3a`) in both languages, a fixture `signIn` that counts its calls, and a fixture language switch of two ghost `Button`s labelled from `LOCALE_NAMES`.

Exports: `src/examples/index.ts` exports `AccountScreen` and the types of 8.1. Catalog `coverage.md`, "Page examples": `| Account, the sign-in screen first (ORV-347) | application | draft | examples-application-account |`.

## 9. The pictures (PR 2)

The ten files of design B11 (D16): `use-billboard.webp`, `use-phone.webp`, `use-landing.webp`, `use-badge.webp` (node `u-board`); `book-construction.webp`, `book-grounds.webp`, `book-clearspace.webp` (node `bb-logo`); `book-palette.webp`, `book-contrast.webp`, `book-type.webp` (node `bb-colour`). 48294 bytes in all; the largest 11226.

- Source of truth: `packages/design-system/.storybook/static/orv-347/`. Storybook serves its static folder at the root (`staticDirs: ["./static"]`), so the canvas stage stories load `/orv-347/<file>`. The builder copies the ten files byte for byte from the main checkout's `.orivilo/runs/ORV-347/ORV-347-design-r8/pictures/` (the designer's files; their sha256 and sizes match design B11, checked on 2026-12-09), never from the untracked brand book folder `.claude/generated-images/2026-11-30-orv-323-brand-book/`, and never regenerates or re-encodes one.
- The list in the code: `STAGE_SAMPLES` in `src/examples/orivilo-canvas.data.ts` (section 7.1), one record per file in design B11's order, with its node, its pixel size, its bytes and its sha256 as literals (design B11's columns). The bodies and `stagePictures` read it; nothing else names a file.
- The test of the source: a new `src/examples/stage-samples.test.ts` in the design system, reading only paths inside the repo. It holds: `STAGE_SAMPLES` has ten records whose ids are the closed list above, in order; the folder holds exactly those ten `.webp` and the three maker records (`readdirSync`, nothing else); each file's size equals its record's `bytes` and its sha256 (`node:crypto` `createHash("sha256")`) equals its record's `sha256`, and each record's `sha256` equals design B11's for its name (the test holds B11's ten hashes as a literal list, so the record and the file cannot move together unseen), each `bytes` at most 16384 (W3); the three `origin: "ai-scene"` records are `use-billboard`, `use-phone` and `use-badge`, all on `u-board`, each with `provenance` naming its maker record; each other record's `provenance` is one non-empty line; and each maker record has the fields below, the five of `signin-stage-1` clause 4 (`Source:`, `Prompt:`, `Maker:`, `Date:`, `Artwork:`) present and not empty, with its fenced prompt equal byte for byte to the `orv-274` prompt record it names. The per-width counts and sums are `account-stage.test.ts`'s (section 7.1).
- The copy the app serves: `apps/web/public/orv-347/` (a new folder; `apps/web/public/` does not exist yet), the ten `.webp` only, served at `/orv-347/<file>`, the same path as Storybook's, so the records' `src` serve both. The recorded step: `apps/web/scripts/copy-stage-pictures.mjs` (new; `apps/web/scripts/` does not exist yet) copies every `.webp` of the source folder into the app's folder and deletes any other file there; run by hand after a change of the source (`node apps/web/scripts/copy-stage-pictures.mjs`), no build hook. `apps/web/app/account/stage-pictures.test.ts` holds the result (row 10): the app's folder holds exactly the source folder's `.webp` names, ten, each equal byte for byte to its source; its failure message names the script.
- The eight `orv-274` files of the first version: not served by the app (`apps/web/public/orv-274/` is never created) and not drawn on the account screen. The prototype and its stories keep reading them from `.storybook/static/orv-274/`; their records in `IMAGES` and `orivilo-canvas.test.ts` do not change. The canvas story "Stage, board samples" draws them too, in Storybook only.
- The content security policy does not change: `img-src 'self' blob: data:` already allows a file the app serves from its own origin. `proxy.ts` runs on these paths as on every path but `_next/static`, `_next/image` and `favicon.ico`; it sets the request id and the policy and adds no limit, so a picture counts against no rate limit. No third-party host; no test or build reads the brand book folder (`grep -rn "generated-images" apps/web packages/design-system/src` prints nothing, as row 10 asks).

Provenance (the main session's ruling, comment 11238). The three AI scenes each get a record beside the file, `use-billboard.maker.md`, `use-phone.maker.md`, `use-badge.maker.md`, in the form of the `orv-274` maker records (`glass-close.maker.md`: a heading, `Field: value` lines, one fenced `text` block). The scene prompts are already in the repo: the brand book folder's `scenes/billboard/v1.prompt.md`, `scenes/phones/v1.prompt.md` and `scenes/badge/v1.prompt.md` are byte for byte the committed `orv-274/scene-panel.prompt.md`, `scene-two-phones.prompt.md` and `scene-badge.prompt.md` (`cmp`, 2026-12-09), the prompts of the `IMAGES` records `scene-panel`, `scene-two-phones` and `scene-badge`. So the builder takes the fenced text from the committed file, as data, and the test compares the two. Fields, in order:

<!-- prettier-ignore -->
| Field | `use-billboard.maker.md` | `use-phone.maker.md` | `use-badge.maker.md` |
| --- | --- | --- | --- |
| Heading | `# ORV-347 stage picture: use-billboard (derived from an AI scene of the ORV-323 brand book)` | the same form, `use-phone` | the same form, `use-badge` |
| `Mode:` | derived by crop, resize and WebP at quality 82 with the repo's `sharp` 0.35.5 (design round 8); no image model called for this file | the same | the same |
| `Source:` | `.claude/generated-images/2026-11-30-orv-323-brand-book/book-assets/billboard.jpg` (3072 by 2048), crop 380, 468, 2200 by 1224, out 520 by 289 | `book-assets/phones.jpg` (3072 by 2048), crop 620, 252, 820 by 1532 (the left phone), out 272 by 508 | `book-assets/badge.jpg` (3072 by 2048), crop 977, 335, 1120 by 1593, out 144 by 205 |
| `Maker:` | Codex CLI, built-in image generation (`IMAGES` `scene-panel`'s `generatedWith`), from the prompt below; terms `https://openai.com/policies/terms-of-use/` | the same, `scene-two-phones` | the same, `scene-badge` |
| `Date:` | 2026-11-30, the scene's (the record's `generatedOn`) | 2026-11-30 | 2026-11-30 |
| `Prompt:` | the brand book folder's `scenes/billboard/v1.prompt.md`, the same bytes as `orv-274/scene-panel.prompt.md` | `scenes/phones/v1.prompt.md`, as `orv-274/scene-two-phones.prompt.md` | `scenes/badge/v1.prompt.md`, as `orv-274/scene-badge.prompt.md` |
| `Licence:` | The project's own picture, made for the sample brand's book (ORV-323); used on the sign-in screen and the canvas stage story (ORV-347) | the same | the same |
| `Artwork:` | The artwork laid on the scene is real: the brand book's own line, "AI photograph of a blank panel. The artwork is real, laid on." | "AI photograph of two blank phones. The screens and the mark are real and laid on." | "AI photograph of a blank badge. The artwork is real, laid on. No name is shown because no person is named here." |
| `Derived on:` | 2026-12-09, task ORV-347-design-r8 | the same | the same |
| Fenced `text` block | the prompt, word for word | the prompt, word for word | the prompt, word for word |

The six page renders and the landing screen carry their one line in their record's `provenance`: for a page, "A render of the project's own brand book (ORV-323, brand-guidelines-v1.6.html page N), no image model", with N 19, 18, 20, 27, 29 and 32 (its Latin panel); for `use-landing`, "A render of the project's own landing screen (the brand book's book-assets/landing.jpg), no image model".

Licence in short: every file is the project's own; three are AI scenes from OpenAI's tool under its terms, with the real artwork laid on, all three inside the brand in use, whose own line says "The real mark and screens on AI scenes" and whose caption names AI; the rest are renders of the project's own pages and screen. The `IMAGES` twins of the three scenes keep their own licence text ("for this demo only") in the prototype; the use here is the main session's ruling (comment 11238), which the spec records (section 20, item 10).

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
- The stage is inert and hidden from the tree, and renders no link: React Flow's credit is not rendered on its board (D14, section 6). It reads nothing, sends nothing and has no handler.
- Unchanged files, proved by `git diff origin/develop --stat` printing nothing for them: `packages/auth/**`, `apps/web/server/**`, `apps/web/proxy.ts`, `apps/web/app/api/auth/[...all]/route.ts`, `apps/web/security-headers.ts`, `apps/web/security-headers.test.ts`, `apps/web/i18n/actions.ts`, `apps/web/next.config.ts`. `apps/web/app/account/actions.ts` changes in one line, the `callbackURL` literal; `actions.test.ts` gains row 14's assertion and loses or changes none.
- The client gate reads only the route segment; it decides which markup shows, never who may see a route.
- Assets with terms (PR 2 carries asset licensing): Google's G (record of section 12); the ten stage pictures (section 9): three AI scenes with a maker record each, whose prompts the test compares with the committed `orv-274` prompt records, and seven renders of the project's own pages and screen, each held by size and sha256; the app serves a byte copy of the design system's folder and nothing else under `/orv-347/`. The library's credit: hidden through the library's own option under its MIT licence, with the makers' request recorded (section 6).
- What the security review checks in PR 2: the ten files' bytes and hashes against design B11, the three maker records' fields, the licence lines against the main session's ruling (section 20, item 10), that no test or build reads outside the repo, the unchanged policy and headers files, and `apps/web/public/orv-347/` holding the ten files only.

## 14. Impact list

<!-- prettier-ignore -->
| Layer | What changes | PR | Does an existing screen change? |
| --- | --- | --- | --- |
| Primitive tokens | Nothing | | No |
| Semantic tokens | `elevation.glass.stage-opacity`, `surface.stage-layer`, `opacity.stage-layer-start`, `opacity.stage-layer-end` (all Studio-scoped), `rim.stage.*` (four) | 3 | No: no existing token's value changes; the new ones are read only by the stage members and the stage nodes' strips |
| Profiles | `STUDIO_REMAP` +4 (10 to 14); each profile's CSS gains the four remap lines | 3 | No: no existing variable changes value |
| Component tokens | `card.panel-stage-*` (8), `node.stage-*` (8), `node.stage-layer*` (4) | 3 | No |
| Recipes | 3.1 (glow centre as a local property, default today's value), 3.2, 3.3, 3.4, 3.5, 3.7 | 2, 3 | No. 3.1 computes the same gradient for every backdrop without `data-variant="stage"`; 3.2, 3.3 and 3.7 need `data-variant="stage"`, which only the account example and the canvas stage stories write; 3.3 and 3.7 also need `data-ground="none"`; 3.5 needs `data-ground="none"`, which only `OriviloStage` writes |
| `pairs.ts` | Three pairs (3.6) | 3 | No |
| Contrast lists | `RimKind`, `RIM_RULES` +1, `TranslucentRule.saturate` and `.under`, `TRANSLUCENT_RULES` +4 | 1, 3 | No: entries without `saturate` or `under` compute as today |
| Components, public API | `Backdrop` `variant`; `CanvasBoard` `ground` (with it, no credit on that board); `EdgeContent.flow` (section 21.1) | 2, 3 | No: the defaults write no attribute, pass no `proOptions` and render the same JSX; no existing graph sets `flow` |
| Examples | `AccountScreen` (new), `account-stage.ts` (new), `GoogleG` (new), `OriviloStage`, `stageGraph` and `STAGE_SAMPLES` (new exports), `StagePlace.w`, `PageContextValue.stage`, `.palette` and `.samples`, the bodies `UseSamples` and `BookPages` (new, stage only) | 1, 2 | No: the prototype runs with `stage: false`, `palette: "named"` and `samples: "board"` and draws as today |
| Pictures | `packages/design-system/.storybook/static/orv-347/` (ten WebP, three maker records, new); `apps/web/public/orv-347/` (the ten WebP); the eight `orv-274` files stay where they are, for the prototype only | 2 | Only `/account` and the new canvas stage stories |
| Catalog | `coverage.md` row; `backdrop.yaml` variants, example, rule; `canvas-board.yaml` rule (with the credit); `card.yaml` one rule ("On `Backdrop variant="stage"` the top panel is glass in dark at `elevation.glass.stage-opacity`") | 1, 2, 3 | Not a screen |
| i18n | Design system `account` group (+19 keys); app `account` group removed | 1, 2 | The account page only |
| App routes | `layout.tsx` (gate), `ShellHeader.tsx`, `ShellHeaderGate.tsx`, `account/page.tsx`, `account/SignInForm.tsx`, `account/sign-in-line.ts` (type), `account/actions.ts` (literal), `public/orv-347/` (10 files), `scripts/copy-stage-pictures.mjs` | 1, 2 | Only `/account`; section 11.3 |
| Tests | Section 16 | 1, 2, 3 | |
| `DESIGN.md` | Section 15 (sections 3.1, 3.3 and 12) | 1, 2, 3 | |

Profiles, recipes, components and screens that change, by name: profiles none (Professional, Friendly and `orivilo` gain remap lines only, which render nowhere today); recipes `backdrop` (3.1), `card` (3.2), `node` (3.3, 3.7), `board` (3.5); components `Backdrop`, `CanvasBoard`, the edge content of `CanvasBoard`; screens `/account` (signed out) and the new stories of `Examples/Application: Account`, `CanvasBoard` and the canvas example's stage. No other screen.

The selectors' scope is the proof for the recipe rows: no story or page outside `src/examples/account.tsx` and the new stage stories renders `Backdrop variant="stage"` or `CanvasBoard ground="none"` (a `grep -rn 'variant="stage"\|ground="none"' packages/design-system/src apps/web/app` at the PR head lists only the account example, `OriviloStage`, and the new stories).

One effect inside the stage, kept from the first version: the existing rule `.ds-backdrop .ds-top-nav` reaches a `TopNavigation` inside a stage node, because the stage sits inside a backdrop. With `samples="book"` no stage node holds one; on the "Stage, board samples" story the two inside the prototype's collage take it. It changes no existing screen (no board sits on a backdrop today); narrowing that rule is a follow-up if visual QA flags it.

## 15. `DESIGN.md`

- PR 1: section 12 gains the row `| Sign-in screen (ORV-347) | Real: the account example with its nine states in Thai and English, composed by \`/account\`; the signed-out view always dark, with no shell navigation |`. The version line and the change log gain a line for it.
- PR 2: that row's status gains: "Simulated: the stage, a fixed picture of sample work from the ORIVILO brand: the prototype's pieces with ten derived copies of the brand book's own pictures and pages, three of them AI scenes with the real artwork laid on, named by the piece's own line and the caption; in English on every page; its edges show the board's flow; no library credit (the owner's decision); not operable". Section 3.3, the Motion cell, gains after "nothing loops at rest": "The one exception: on the signed-out sign-in screen's sample stage (ORV-347), every edge drawn shows the board's flow at rest, one `ds-edge-light` per edge, all in step, and nothing else moves; under reduced motion the edges are still."
- PR 3: section 3.3, the Depth cell, gains after the sentence on the tinted backdrop: "On the stage backdrop (`Backdrop variant="stage"`, the signed-out sign-in screen only) the violet glow is centred at 30% 50% of the window, and the top panel and every node of a board drawn without its ground (`CanvasBoard ground="none"`) are glass in dark at `elevation.glass.stage-opacity` 0.40 (solid in light; Studio-scoped, so a profile never carries it), blur 20 px, saturate 1.4, with the `stage` rim on the border area. Every media strip of those nodes sits on a thin layer of `surface.stage-layer` (white) from `opacity.stage-layer-start` 0.08 at its top to `opacity.stage-layer-end` 0.03 at its foot, Studio-scoped, over the node's glass. The pictures, the button and a board nested in a node stay solid, and the cards, the nodes and the layers are solid (the layer `surface.sunken`) under reduced transparency and where the browser cannot blur or clip a background to the border area." Section 3.1's opening paragraph: "Ten tokens are Studio-scoped" becomes "Fourteen tokens are Studio-scoped", and its list gains "the stage's glass share and its inner layer (`elevation.glass.stage-opacity`, `surface.stage-layer`, `opacity.stage-layer-start`, `opacity.stage-layer-end`), which render as the profile's top-panel share and its solid `surface.sunken`". The section 12 row adds: "glass and the inner layer checked by `pnpm contrast` over their worst backdrop; no standard claimed".

## 16. Tests that prove the rows

"Play" means the story's play in `account.stories.tsx`, run in each locale's story at the widths the row names through `atWindow` (`src/testing/window.ts`); media features through `withMedia`. "Page test" is `apps/web/app/account/page.test.tsx`, which renders the real example; "composition test" is a new `page.composition.test.tsx` that mocks `AccountScreen` with a marker. Where the spec's Check cell is exact, the cell below names the file and adds only what the spec leaves open.

<!-- prettier-ignore -->
| Row | PR | Test file and case | Red when |
| --- | --- | --- | --- |
| 1 | 1 | Page test "signed out shows the card", both locales, as the Check cell; the removed strings are the old app values of `signedOut` and `signInWithGoogle`. Play "Signed out" at 360 by 800 and 1280 by 800: each part's `getBoundingClientRect().bottom` at most 800 | As the Check cell |
| 2 | 1 | `app/layout.test.tsx` "no shell header on /account" (segment mocked `"account"`: no `header`, `nav`, or the three links); page test: the signed-out markup holds the `form` named `app.languageSwitch` and no `nav`. Play: every focusable outside `[data-signin-card]` is inside the switch slot | A header, a link, a `nav`, or another focusable |
| 3 | 1 | Play "Signed out", both locales, 1280 and 360: `userEvent.tab()` sequence of `document.activeElement`; computed `box-shadow` or `outline` differs from rest | Another stop or order; no change on focus |
| 4 | 2 | Play "Signed out" at 1280 by 800 and 1440 by 900: node ids of the stage's own board equal `stageLayout(size).places` ids, which `account-stage.test.ts` pins to the design's per-width list (five pieces at both sizes, section 7.1); edge ids equal `stageGraph`'s; boxes past the card's right edge; caption text; the brand in use's English line (`orvCanvas.use.badge`, `orvCanvas.use.noteShort`); no `.react-flow__attribution` and no `a[href*="reactflow.dev"]` with a width and a height above 0 anywhere in `[data-account-screen]` (D14) | As the Check cell |
| 5 | 2 | Same play: no `.react-flow__handle` or edge path box meets the card's box grown by 16 px; the card is not inside `.react-flow__node`; every edge end is a placed node | An intersection or an edge to an unplaced node |
| 6 | 2 | Play at 360 by 800 as the Check cell; `account-stage.test.ts` "narrow form places u-board alone" and its box height with no credit band (B8) | As the Check cell |
| 7 | 1, 2 | PR 1: play, `getAllByRole("img", { name: "ORIVILO" })` one, before the `h1`. PR 2: play, one exposed element in `[data-signin-stage]` named `account.stageAlt`, focusables only under `[inert]`, a click at each node centre changes no focus, `aria-selected` or class list | As the Check cell |
| 8 | 2 | Page test: the server markup holds the button and `[data-signin-stage]`. Play at 1440, 1280 and 360: each stage `img` has `loading="lazy"`, `decoding="async"`, `width`, `height`; the button's box at first render and once every stage `img` is `complete` (waited with `waitFor`) differs by at most 0.5 px | An attribute missing or a drift over 0.5 |
| 9 | 2 | Play "Signed out" at 1280 and 1440 as the Check cell (section 21.1): the listed edges flow with a running `ds-edge-light`, one per edge (four at both sizes), nothing else runs, the button holds over one cycle; then under `withMedia("prefers-reduced-motion", "reduce")` nothing in the stage runs. The same play reads three at 1024 by 768 and none at 360 by 800 | As the Check cell, or another count per width |
| 10 | 2 | Per width, `account-stage.test.ts` (section 7.1): no file twice; the files, counts and bytes of the design's per-width table; each `ai-scene` sample on `u-board`; each `file` starts with `/orv-347/`, not `//` or `http`; each at most 16384 bytes (W3), each width at most 65536 (W4). `src/examples/stage-samples.test.ts` (section 9): ten records named as clause 4 names them, the folder holds exactly the ten files and three maker records, each file's size and sha256 equal its record's and each sha256 design B11's, the maker records' five fields of clause 4 present and not empty and their prompts. `apps/web/app/account/stage-pictures.test.ts`: the app's folder holds exactly the ten, byte for byte. The play checks each stage node's `img` sources equal its samples in `stagePictures`. The git diff and grep commands of the Check cell go in the G3 packet; `orivilo-canvas.test.ts` passes with no assertion changed | A file missing, extra, changed or over a bound, a hash or size that differs, a maker record without a field or with another prompt, an AI scene outside `u-board` |
| 11 | 1 | Page test: signed out has a `data-mode="dark"` boundary; the shell views none. Play "Signed out" (light toolbar) and "Signed out, English" (dark toolbar) at 1280 and 360: the boundary is dark and `elementFromPoint` 2 px inside each corner lies inside `[data-account-screen]` | Another mode or a corner outside |
| 12 | 3 | `contrast-pairs.test.ts` "text on glass": the three entries the row names and the layer's of row 34 (4.2), the figures of 4.3 to two decimals, no failure; a tripwire: the Node entry with `saturate` removed reads 6.84 for neutral `text.secondary`, not 6.65; a floor tripwire: `color.gray.400` set to `#5B5B5B` makes the stage entries fail. `tokens.test.ts`: `elevation.glass.stage-opacity` reads 1 light and 0.4 dark. Play "Signed out" at 1440: `expectGlass(card, "--cmp-card-panel-stage", "--cmp-card-panel-stage-bg")` and `expectGlass(node, "--cmp-node-stage", "--cmp-node-stage-bg")` for each stage node; the button and each stage `img` have `backdrop-filter` "none". Beyond the row, for the `:not()` of 3.3 and 3.7: no board is nested on the account screen's stage (section 7.2), so the canvas story "Stage, board samples" on `Backdrop variant="stage"` holds it: each node of the board nested in `u-board` has `backdrop-filter` "none" and no layer gradient on its strips | A pair under its floor, another share or filter, a nested node or the button filtered |
| 13 | 3 | Play under `withMedia("prefers-reduced-transparency", "reduce")`: `expectGlass(..., true)` on the card and each stage node (filter "none", ground alpha 1). `recipes.test.ts` "the glass readers": `GLASS_MEMBERS` gains the selectors of 3.2 and 3.3 with groups `card-panel-stage` and `node-stage`, so each needs its reduced-transparency block, its widened `@supports not` block and its own fallback ground; the layer's rule (3.7) is held by row 34's case | A translucent card under either |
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
| 31 | 2 | Play "Signed out", both locales, 1280 and 360: `[data-stage-pieces]` has `lang="en"`, its `textContent` has no U+0E00 to U+0E7F and is the same in both locales; `closest("[lang]")` of the stage's name and of the caption reads the page's locale. The pictures hold no text the play can read: clause 11 holds them by the designer's sign-off on each file, recorded in the PR 2 G3 packet | As the Check cell |
| 32 | 2 | Play at the widths whose list holds `c-pal`: five `[data-swatch]` in `c-pal`; the W6 match finds nothing in its text. Unit: `PALETTE.length` is 5 | A swatch missing or a match |
| 33 | 2 | Play at 1280 by 800 and 1440 by 900: the card's area is greater than each stage node's whole box area; the viewport transform's scale equals `STAGE_ZOOM` at both. `account-stage.test.ts` pins `STAGE_ZOOM` to the design's 0.70 and checks the inequality on the design's box sizes (the book parts at 440 flow px, 308 by 135.4) | A piece's area at or above the card's, or another zoom |
| 34 | 3 | Play "Signed out", both locales, at 1280 and 1440. The method: the strip's painted colours are read from its computed `background-image` (the two stops of its one `linear-gradient`, top first) and its computed `background-color`. On `l-logo`'s strip, `[data-signin-stage] .react-flow__node[data-id="l-logo"] .ds-node__media` (the element behind the mark, section 21.2): `background-color` transparent, two stops, each alpha above 0 and below 1, the top's alpha 0.08 and the foot's 0.03 read to two places, and each stop's colour taken whole lighter than `surface.card` by W8's method. On the strip of each other node of clause 1's list: no painted colour with alpha 1. Each `img` in the stage and each ancestor up to its node has `opacity` 1. Under `withMedia("prefers-reduced-transparency", "reduce")`: each strip's `background-image` is "none" and its `background-color` has alpha 1. `pnpm contrast` entry "Inner layer on the stage" (4.2, 4.3); tripwire: the entry with `under` removed reads 4.01 for neutral `brand.signature`, not 4.23. `tokens.test.ts`: the three layer tokens' values per mode, their Studio scope (the closed scope list +4) and the four component tokens. `recipes.test.ts`, a new case "the stage layer": the rule of 3.7 reads `--cmp-node-stage-layer`, `-start-opacity` and `-end-opacity`, and each of the two blocks holds the same selector with `background: var(--cmp-node-stage-layer-solid)`; tripwires: either block deleted, or the solid set to another token, is red | As the Check cell, or a strip outside `l-logo` flat or opaque |

## 17. Determinism and the conflict case

- `STAGE_SAMPLES` is literal data: every file's bytes and sha256 are written in the record, and `stage-samples.test.ts` recomputes them from the committed files, so a re-encoded or swapped picture fails the build. The copy script copies bytes, never re-encodes.
- `stageLayout`, `stageGraph`, `stagePictures`, `saturateRgb` and `checkTranslucent` are pure: `account-stage.test.ts` calls `stageLayout` twice per size and expects deep equality, and a text guard on `account-stage.ts` finds no `Date`, `Math.random(`, `performance.now(` or `crypto.` (one red sample per form in the test).
- The token build is deterministic and already guarded: `tokens.test.ts` fails on a stale `generated.css`, and `profiles.test.ts` on a stale `src/profiles/generated.css`.
- `GOOGLE_G.fetched` is a date literal, data and not a computed time. The resolver is not touched.
- The conflict: `profiles.test.ts` gains "refuses the stage share in a profile": a profile source that restates `elevation.glass.stage-opacity` makes `validate()` return `<id>: elevation.glass.stage-opacity is Studio-only; a profile never carries it (inside a boundary it renders as elevation.glass.panel-opacity)`, and that profile's token set still resolves the base 0.40 in dark: the value is never silently applied. The same case for the layer: a profile that restates `opacity.stage-layer-start` gets the same error naming `elevation.glass.panel-opacity` as its remap, and its set still resolves 0.08 in dark. The existing test "remaps every Studio-only token" covers the four new remap lines (its count of `STUDIO_REMAP` entries goes from 10 to 14), and `tokens.test.ts`'s closed list of Studio-scoped tokens gains the same four names.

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

### 18.2 PR 2: the stage (rows 4 to 10, 31 to 33, and the stage parts of 7, 23, 25, 27)

- C8 `src/components/canvas-board/CanvasBoard.tsx` (`ground`, with `proOptions` for `"none"`, section 6), `recipes.css` (3.5), `CanvasBoard.stories.tsx` (two stories and the throw case), `catalog/application/canvas-board.yaml`. Row 4 (no credit), clause 10.
- C9 `src/components/canvas-board/graph.ts` (`EdgeContent.flow`, `feedsRunning`), `graph.test.ts` (two cases), the `CanvasBoard` catalog entry's edge content line if it lists the fields. Row 9 (section 21.1).
- C10 `src/examples/orivilo-canvas.data.ts` (`stageGraph` with the place's `w` and `flow: true`, `StageSampleId`, `StageSampleRecord`, `STAGE_SAMPLES`); `orivilo-canvas.tsx` (`PageContextValue.stage`, `.palette` and `.samples`, the palette's stage form, `UseSamples`, `BookPages`, the three prototype images' lazy form, `OriviloStage`, `StageViewport`, the types with `StagePlace.w`); `orivilo-canvas.stories.tsx` (the three stories of 7.3). Rows 31, 32; `orivilo-canvas.test.ts` unchanged.
- C11 The pictures in the design system: `packages/design-system/.storybook/static/orv-347/`, the ten WebP copied byte for byte from the main checkout's `.orivilo/runs/ORV-347/ORV-347-design-r8/pictures/`, and the three maker records of section 9 (their prompts taken from the committed `orv-274` prompt records); `src/examples/stage-samples.test.ts`. Row 10 (the source half).
- C12 `src/examples/account-stage.ts`, `account-stage.test.ts` (the per-width table of 7.1: ids, edges, pictures, bytes; the bounds; `STAGE_ZOOM`; purity). Rows 4, 5, 6, 9 (edge lists), 10, 33.
- C13 `src/i18n/messages/th.ts`, `en.ts` (`stageCaption`, `stageAlt`); `account.tsx` (the stage root, the measure, the caption; `OriviloStage` with `stageLayout(size)`, `palette="swatches"` and `samples="book"`); `account.stories.tsx` plays of rows 4 to 9, 23, 31 to 33. Rows 4 to 9, 23, 31 to 33.
- C14 The app's copy: `apps/web/public/orv-347/` (the ten WebP), `apps/web/scripts/copy-stage-pictures.mjs`, `apps/web/app/account/stage-pictures.test.ts`. Row 10 (the served half).
- C15 `DESIGN.md`: section 12 row and section 3.3's Motion sentence (section 15), change log.

Estimate: about 1500 changed lines (the stage export, its two sample bodies and the records about 450; the tests and plays about 750; the maker records about 75) and ten binary files of 48294 bytes. Reviews: lane L with asset licensing: designer sign-off (the stage, the palette, the brand book's pictures and pages, the caption, no credit, the flow), security review (the ten files and their bytes and hashes, the three AI scenes' maker records and licence lines, the files the app serves, the hidden credit and the library's licence, the unchanged policy), reviewer and qa.

### 18.3 PR 3: the glass and the inner layer (rows 12, 13 and 34)

- C16 `src/tokens/source/semantic.json`, `component.json` (section 2, with the layer's three semantic and four component tokens); `src/profiles/model.ts` (`STUDIO_REMAP` +4); the tokens build; `generated.css`, `src/profiles/generated.css`; `tokens.test.ts` (six rim kinds and 24 rim tokens, the `stage` kind's values, the stage share's rows, the layer's rows, the Studio scope list +4, the glass readers' count 24 to 30); `profiles.test.ts` (14 remaps, the two conflict cases). Rows 12, 13, 34.
- C17 `src/tokens/contrast-pairs.ts` (4.1 with `saturate` and `under`, the three PR 3 entries); `contrast-pairs.test.ts` (16 entries, 47 foregrounds, 236 checks, 11 rim rules, 32 rim pairs, 256 rows, figures and the three tripwires); the contrast script's test line (47 translucent pairs, 236 checks; 391 recipe pairs, 3128 checks). Rows 12, 34.
- C18 `src/components/backdrop/Backdrop.tsx` (`variant`), `Backdrop.stories.tsx`; `recipes.css` (3.1 to 3.4 and 3.7); `recipes.test.ts` (`GLASS_MEMBERS`, `GLASS_GROUP`, the pair list, the new case "the stage layer"); `pairs.ts` (3.6); `catalog/application/backdrop.yaml`, `card.yaml`. Rows 12, 13, 34.
- C19 `account.tsx` passes `variant="stage"`; the canvas stage stories of 7.3 render on `Backdrop variant="stage"`; `account.stories.tsx` plays of rows 12, 13 and 34; the "Stage, board samples" play of row 12's nested half. Rows 12, 13, 34.
- C20 `DESIGN.md`: section 3.1's Studio-scoped paragraph, section 3.3's Depth sentence, section 12 row (section 15), change log.
- C21 ADR 0028 (section 19), in its own envelope to the ds-architect before PR 3's G3.

Estimate: about 780 changed lines with the generated CSS, 690 without. Reviews: lane L (semantic token contract): designer sign-off (the glass on the card and the nodes, the glow, the inner layer), reviewer and qa; no path of `security.md`.

## 19. ADR 0028, written at `docs/adr/0028-stage-glass-studio-scoped-share.md`

Title: "The stage glass: Studio-scoped values, the saturated backdrop and the surface under". Context: ORV-347's sign-in screen puts glass cards in dark on the Studio's backdrop at a share no other member uses. Decisions: (1) a glass share that belongs to the Studio's own chrome may carry the Studio scope; its remap is the profile's own top-panel share, so inside a customer boundary it reads as that profile's top panel; (2) `TranslucentRule` may name the member's backdrop saturation, applied to each backdrop before the mix, because the filter changes what shows through; entries that leave it out compute as before; (3) text placed directly on the dark backdrop is held as a translucent entry of the glows over the ground; (4) a thin tonal layer inside a Studio glass member (the stage nodes' inner layer) is a Studio-scoped ink and two shares outside `elevation.glass`, so the glass reader test holds only members with a backdrop filter; its remaps render the profile's solid `surface.sunken` inside a customer boundary; (5) `TranslucentRule` may name the translucent member a surface sits on (`under`), mixed after the saturate and before the surface, because leaving it out is not a worse case for every ink. Consequences: `STUDIO_REMAP` 14 entries; the rim kinds stay unscoped (ADR 0026); a light stage needs its own shares and entries. Status: proposed with ORV-347 PR 3.

## 20. Where the spec or the design and the code disagree

Items 1 to 4 are taken by the spec's latest version (its rulings on G2, comment 11237); they keep their numbers because the spec and section 8 cite them.

1. `signin-glass-1` said the share is "read by one recipe rule scoped to the stage's own board". The sign-in card is not on that board, so two rules read it (3.2 and 3.3). Reading built: two rules, one per member. Taken by the spec.
2. Row 12 named "the stage's entry of `TRANSLUCENT_RULES`". Reading built: the two stage entries of 4.2 (the node and the card hold different foregrounds), plus "Text on the dark backdrop". Taken by the spec.
3. Row 13 checked "the alpha of its computed `background-color` is 1". Every rim host paints its ground as a `background-image` layer (the rim rule), so the computed `background-color` is transparent on every glass member. Reading built: `expectGlass(el, member, solid, true)`, which reads the painted ground's alpha. Taken by the spec.
4. Rows 11 and 26 and `account-example-1` asked for each story "under both toolbar modes"; the Storybook test project runs each story once with its own globals. Reading built: each state's Thai story in the light toolbar and its English story in the dark toolbar, so every state is checked under both modes across its pair. Taken by the spec.
5. Design B1 (route group), B9 (the stage's props other than `palette` and `samples`, and `StageView`'s fields), B10 and B12.5 (`canvas.grid`), B12.3 (grounds `node.bg` and `card.panel-bg`), B13 (`stage?: boolean`, `data-stage`) and B7 (`data-signin-graphic`): built as D9, D10, D6, D3, D4, and the spec's `data-signin-stage`.
6. Design B15 and B6 differ from the spec's "Copy" (`problem` "Not signed in", the `{button}` placeholder in `callbackFailed`, the Thai of `signedInAs`). `account-copy-1` makes the spec's table the source; built from it.
7. Design section 4 gives 6.38 over "an unblurred grid dot" as the worst backdrop. Over the dot the stage draws it is 6.67, and the worst is 6.65 over the saturated violet glow (4.3).
8. Design B12 item 7 names the layer's tokens `elevation.glass.stage-layer-start-opacity` and `-end-opacity` and the component colour `node.stage-layer` = `{color.white}`, with the selector `.ds-backdrop[data-stage] ... .ds-node:not(...) .ds-node__media`, and computes its entry over the backdrops of its item 5 (with `canvas.grid`) and with the node's glass. Built as D17 (`surface.stage-layer`, `opacity.stage-layer-start`, `opacity.stage-layer-end`, all Studio-scoped), D4's `data-variant="stage"`, 3.7's selector on the strip with its own `:not()`, D6's backdrops and D18's `under`: the design's 10.51 and 4.02 become 9.39 and 4.23 (4.3). The design's values (white, 0.08 to 0.03, solid `surface.sunken` in both fallbacks) are built as they are. The design's B10 names "the dot grid stays (`canvas.grid`)"; built as D6.
9. Section 8 kept its PR 1 text while PR 1 was built: 8.2 said the example passes `stageLayout(size)` and `palette="swatches"` to `OriviloStage`, and 8.1 said the pictures need no base path "(D11)". Reading built in PR 2 (clause C13): the example also passes `samples="book"`; the pictures need no base path by D16, whose `/orv-347/` paths are root-relative as D11's were. Applied: 8.2 names `samples="book"` and 8.1 cites D16.
10. Not a disagreement, recorded for the security review: the three AI scenes' `IMAGES` twins in the prototype (`scene-panel`, `scene-two-phones`, `scene-badge`, the same prompts) keep their licence text "AI image made with Codex from the prompt beside it; for this demo only". The stage's maker records state the use on this screen and the stage story as the spec's rulings record it (comment 11238); the twins' text does not change, and the prototype draws them as before.

## 21. The flowing edges and the logo piece's ground

The spec's version of commit b6d3c4d, committed while the first version of these notes was written, added the stage's flowing edges (`signin-stage-1` clause 8, row 9 rewritten) and the logo piece's translucent ground (`signin-glass-1`, row 34), and recorded the palette as an option of the stage export (taken in D10). Sections 1 to 20 were first written against the version before it; this section added what that version asked, and design round 8 widened the ground to every stage node's inner layer (21.2).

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

The lights run in step (D19). Nothing gives an edge a delay, a phase or a speed of its own: every light is the recipe's one `ds-edge-light` at its own 1.8 s and easing, and the stage's edges arrive in one graph from `stageGraph`, so they mount together and their lights start together. The count is one running animation per edge of the width's list: four at 1440 by 900 and 1280 by 800 (e19, e20, e22, e23), three at 1024 by 768 (e19, e20, e22), none at 360 by 800, where `u-board` alone has no edge; while signing in, the Button's spinner adds one, on the card, outside the stage. Row 9's play reads these counts (section 16). No test pins the phase: row 9 does not ask it, and a start-time comparison would depend on frame timing; visual QA judges the pulse (design section 11 names it).

### 21.2 The logo piece's ground (PR 3)

Rewritten for design round 8: the layer is no longer the logo piece's alone but every stage node's media strip, and its numbers are the design's (B12 item 7: white, 0.08 at the top to 0.03 at the foot, a vertical gradient; solid `surface.sunken` in both fallback blocks).

- Tokens (section 2, D17): `surface.stage-layer`, `opacity.stage-layer-start`, `opacity.stage-layer-end` (semantic, Studio-scoped, remapped to `surface.sunken` and `elevation.glass.panel-opacity`, so no profile can restate them); `node.stage-layer`, `node.stage-layer-start-opacity`, `node.stage-layer-end-opacity`, `node.stage-layer-solid` (component). The shares sit outside `elevation.glass`, so the glass reader test does not hold the strip to a backdrop filter it does not have; the colour needs a semantic name because a component token may not name a primitive.
- Recipe (3.7): one rule on `.ds-node__media` of every stage node, after 3.3's two fallback blocks, and the same selector in both blocks with the solid. It wins over the bodies' `bg-surface-sunken` utility because the recipes are unlayered, so no body changes: the first version's `data-stage-tile` on `LogoBody` and its tile tokens go. The selector row 34 reads is `[data-signin-stage] .react-flow__node[data-id="l-logo"] .ds-node__media`, and the play reads every other stage node's strip the same way.
- Contrast (4.2, 4.3, D18): the entry "Inner layer on the stage", dark only, the mark's ring and dot (`text.primary`, `brand.signature`) at 3.0, the layer at its top share over the node's glass (`under`) over `STAGE_BACKDROPS` saturated by the node's filter. Lowest: 9.39 and 4.23. No text sits on the layer.
- Tests: row 34 of section 16. With this entry PR 3's counts are 16 entries, 47 foregrounds and 236 checks, `STUDIO_REMAP` 14 entries, and PR 3 proves rows 12, 13 and 34.

## Change log

- 2026-12-09, task ORV-347-tech: first version, on spec v1.4 and design round 7; section 21 added for spec v1.5 (commit b6d3c4d), and D10 takes the palette option of its rulings.
- 2026-12-09, task ORV-347-tech-r8: design round 8 (commit ec73e0a) and the owner's decisions behind it (comments 11234 to 11236, rulings 11238): no credit through `ground="none"` with the library's licence recorded (D14, section 6); the `samples` option and the book parts' width (D15, section 7); the ten derived pictures in `orv-347`, their record list, byte and hash tests and maker records (D16, section 9); every stage node's inner layer with its tokens, rule, fallbacks and contrast entry, and `TranslucentRule.under` (D17, D18, sections 2, 3.7, 4, 21.2); the lights in step (D19, 21.1); impact list, `DESIGN.md` text, rows 4, 6, 9, 10, 12, 13, 31, 33, 34, clauses C8 to C21, estimates, reviews and section 20 (items 1 to 4 taken by the spec, items 8 to 10 new) brought in step; checked against spec v1.6 (commit 4623e01), whose bounds (16384 bytes per file, 65536 per width) and five provenance fields the tests take. Sections 8, 10, 11, 12, the PR 1 rows and C1 to C7 unchanged.
- 2026-12-09, task ORV-351-docs-bookkeeping: section 19's heading names ADR 0028 at its path, now written; section 20 item 9 applied to 8.1 (D16) and 8.2 (`samples="book"`). Nothing else changed.
