# ORV-347 design: the sign-in card alone, the brand's board beside it

Card: ORV-347. Spec: `docs/specs/ORV-347/spec.md` (v1.4 being written in this worktree; section 9 lists what it must say). Design round r7 (task ORV-347-design-r7), a follow-up to r6 in place. This file is the one current design; rounds 1 to 6 are summed up in section 10.

**The owner's later decisions (2026-12-09, ORV-347 comments 11230 and 11231), drawn in r7.** Everything inside the sample nodes is in English, on the Thai page too; the palette shows its swatches only (no colour names, no hex codes, no rule line); the end side's content is smaller, so the sign-in card leads. Read as: the stage at one fixed zoom of 0.70 (B7), a wider gutter, the stage's pieces inside an English locale boundary with `lang="en"` (B7), the palette piece through a new `palette="swatches"` option (B9), one caption in two sentences with the group (B14), the board library's credit kept (B10), the mark on the card an image (B3).

**The owner's decision (2026-12-09, ORV-347 comment 11229).** Use the third glass strength; bring all node content to the end side; the sign-in part is not joined to any node, because it is the part to focus on; the other pieces are arranged together at the end side. Read as: a sign-in card alone at the start side with no node header, port or edge; the sample nodes as one group at the end side with their own edges between them; Glass 3 on the card and on the nodes.

**What stays from earlier rulings (comment 11228).** No navigation on the signed-out screen (only the language switch, and the mark inside the card); the short sign-in part (the mark, the heading "เข้าสู่ระบบ" / "Sign in", the brand line "Make intent tangible.", the Google button with Google's G, no access note); each picture once; one quiet caption, and the collage's own AI line inside the piece; the screen always dark; the board not operable; the button never waits for the board and never moves. Changed by r7: the pieces are no longer at the prototype's own scale and their text has no reading floor (comment 11231).

**Sheets**, in `.orivilo/runs/ORV-347/ORV-347-design-r7/screenshots/` of the main checkout: the owner sheet `ORV-347-r7.png` (Thai, 1440 by 900 with the 360 view beside it, no label), the contact sheet `ORV-347-design-r7-contact-sheet.png`, and 22 shots named `<state>-<mode>-<locale>-<width>`, four of them trials (section 7). The r6 sheets stay in `ORV-347-design-r6/`.

## 1. The composition and why the card is the focus

At 1440 by 900 the window splits into two sides with a clear gutter between them (r7).

- **Start side:** the sign-in card alone, 400 by 336.4 at x 56, y 282, its middle on the window's middle (450 of 900). Nothing else on that side but the glow.
- **End side:** five pieces of the prototype's board as one group in two columns at the stage's zoom of 0.70, joined by four of the prototype's own edges: column A holds the logo and the palette (swatches only); column B holds the brand in use collage, the brand book's logo part and its colour part. Each column is centred on the window's middle, the same line as the card. The collage is whole with its photograph in view at 1440 and 1280; nothing bleeds at 1440 and 1280. Under the group, at column A's start, the caption in the page's language; in the window's bottom end corner, the board library's credit.

What makes the card the focus, in order of strength:

1. **It is the largest block.** The card's box is 400 by 336.4 (134560 square px) at 1440 and 384 by 336.4 (129178) at 1280; the largest piece, the collage, is 392 by 273.6 (107251), 0.80 and 0.83 of the card. Every other piece is under half the card. Its heading `text-display-lg` (56 px) is the largest text by far; node titles render at about 9 px.
2. **Its place and the space around it.** It is the only thing in the start 40 percent of the window: 56 px to the start edge and a 144 px gutter (96 at 1280, 88 at 1024) to the nearest piece. The pieces sit 39 px apart; the card has no neighbour.
3. **The white button.** The Google button (318 by 48) is the largest light shape on the screen.
4. **The glow.** The Backdrop's violet glow is centred at 30% 50% of the window (x 432, y 450 at 1440 by 900), its core inside the card's end half: the card is the most lit glass on the screen; the group sits in the glow's fading half.
5. **No node grammar.** The card has no header line above it, no port and no edge; its radius and rim are a top panel's (`Card variant="panel"`), not a node's.

**Round 6's weak points, answered with the system's own means (place, scale, the glow on the card's side; no new opacity or filter on the pieces).**

- The logo node's white mark: drawn at 0.70 of its r6 size and 144 px from the card (was 96), on the card's middle line rather than beside its heading; the white button and the 56 px heading now outweigh it. It is still the brightest shape on the end side (section 11).
- The open ground around the card: the two columns are now centred on the same middle line as the card, so the card and column A share one axis and the ground above and below the card matches the ground above and below column A. It reads as one margin, not an empty corner. At 1280 the group ends 44 px from the end edge, close to the card's 48 px start inset, so the screen is held at both edges.

## 2. Flow and states

One URL, `/account`. Signed out: the screen of this file. Pressing the button: signing in (the Button's own spinner, the button keeps its place), then Google. Back with an `error`: the callback refusal. Pressing while limited or failing: the limit, failure and failure with reference refusals. Signed in, or not configured: the account view in the shell (row B16), with no stage.

| State                        | Story                            | What shows                                                                                             |
| ---------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Signed out                   | Signed out                       | Card, stage, caption                                                                                   |
| Signing in                   | Signing in                       | The Button `loading`: spinner leading, label kept, `loadingLabel` "Opening Google sign-in" as its name |
| Callback failed              | Callback failed                  | Badge `danger` "Not signed in" and the line 12 px under the button                                     |
| Limited                      | Limited                          | Badge and the limit line with its wait                                                                 |
| Failed                       | Failed                           | Badge and the failure line                                                                             |
| Failed with a reference      | Failed with a reference          | Badge, the failure line and the reference line in `text.secondary`                                     |
| Not configured               | Not configured                   | Shell view, no stage (B16)                                                                             |
| Signed in                    | Signed in                        | Shell view, no stage (B16)                                                                             |
| Signed in, no workspace name | Signed in with no workspace name | Shell view, `workspaceUnnamed`                                                                         |

## 3. Builder rows

Every px below is a screen px unless named flow px; the stage's zoom is 0.70 from 1024 up, so a flow px is 0.70 screen px there. Tokens are named as in `semantic.json` and `component.json`; Tailwind is for layout only.

### B1. The route and the shell header (apps/web)

1. Move the header markup of `apps/web/app/layout.tsx` (the nav with the `Logo` link, Studio, Account and the `LocaleSwitch`) unchanged into a server component `apps/web/app/ShellHeader.tsx`. The root layout keeps `html`, `body`, `LocaleProvider`, the `DesignProfileBoundary profile="neutral" mode="system"` and the `data-page` div, and no header.
2. Add the route group `apps/web/app/(shell)/layout.tsx`, which renders `<ShellHeader />` then `children`, and move every route folder and page except `account` into it (`page.tsx`, `business`, `directions`, `read`, `workspace`). URLs do not change.
3. `apps/web/app/account/page.tsx` stays outside the group. It renders `<ShellHeader />` before the example only in the signed-in and not-configured views; the signed-out view renders the example alone, so it has no shell header.

### B2. The screen frame (account example, signed out)

- Root: `DesignProfileBoundary profile="neutral" mode="dark"` (always dark), then `Backdrop stage className="min-h-dvh"` (B13), then one element `data-account-screen` with `relative min-h-dvh w-full overflow-hidden`. `main` stays the page's (the app's `main` holds the example and nothing else).
- Two sides from 1024 px up; one column under 1024. Widths per breakpoint:

| Window width | Card start inset                                          | Card width                     | Card top                  | Gutter to the group               | Column A x | Column gap | Column B x | Group's end gap |
| ------------ | --------------------------------------------------------- | ------------------------------ | ------------------------- | --------------------------------- | ---------- | ---------- | ---------- | --------------- |
| 1440 and up  | 56 (`min-[1440px]:start-14`)                              | 400 (`min-[1440px]:w-[25rem]`) | `top-[calc(50%-10.5rem)]` | 144                               | 600        | 80         | 932        | 116 at 1440     |
| 1280 to 1439 | 48 (`xl:start-12`)                                        | 384 (`xl:w-[24rem]`)           | the same                  | 96                                | 528        | 64         | 844        | 44 at 1280      |
| 1024 to 1279 | 40 (`lg:start-10`)                                        | 352 (`lg:w-[22rem]`)           | the same                  | 88                                | 480        | 48         | 780        | the collage cut |
| Under 1024   | 16 each side (`mx-4`), from 640 `sm:mx-auto sm:w-[25rem]` | the column                     | 64 (`mt-16`)              | none, the stage is under the card |            |            |            |                 |

Column A x is card inset + card width + gutter; column B x is column A x + 252 (360 flow at 0.70) + gap. The card top puts the card's middle on the window's middle (336.4 / 2 = 168.2 px, 10.5rem = 168). The card is placed by CSS alone (`absolute z-10` from `lg`, in flow under it), so the server markup already holds the button at its final place.

### B3. The sign-in card

- Component: `Card variant="panel"` (a top panel, which must sit on the `Backdrop`), `as` default `div`, with `data-signin-card`. Its recipe gives the 24 px padding (`space.inset-lg`), the 24 px radius (`shape.container-radius`) and the rim; Glass 3 comes from B12.
- Wrapper: one `div` with the B2 position classes, holding the Card. Inside the Card one `div` with `lg:p-4` (16 more, 40 in all from `lg`; 24 under it), holding `[data-signin-parts]`.
- `[data-signin-parts]`: `flex flex-col`, in this order:
  1. The mark (r7, spec v1.4: an image, not a link): `div self-start` holding `Logo kind="mark" height={32}`, not `decorative`, so it is one image named by `logo.name` ("ORIVILO") before the `h1`. Its box is the r6 link's less the link's 4 px pad, which the negative margin cancelled: the card's height does not change. `account.home` goes.
  2. `h1` `m-0 mt-4 text-display-lg` (56 px, its own top pad), `account.signInHeading`. One line in both languages at every width, 360 included (measured).
  3. `p` `m-0 mt-2 text-body-md text-text-secondary` with `lang="en"`, `account.brandLine`.
  4. `form` `mt-8 flex flex-col gap-3` with the button (B5) and the status region (B6).
- Card height signed out: 336.4 at every desktop width, 304.4 at 360.

### B4. The language switch

Unchanged from the app's `LocaleSwitch` placement on this screen: a `form` named by the app's `app.languageSwitch`, `absolute end-3 top-3 z-20 lg:end-6 lg:top-6`, two `Button variant="ghost" size="sm"`, the current one `disabled` and `aria-pressed`. Nothing of the stage lies under it: a column is drawn with a piece only when its top stays at y 72 or lower (B7), so a node name (16.8 px above its piece) clears the switch's foot at 56; at 1440 by 900 column B's top is at 103.4.

### B5. The Google button

`Button type="submit" variant="primary" size="lg" className="w-full" data-signin-button`, `iconLeading={<GoogleG />}`, `loading` while signing in with `loadingLabel` = `account.signingIn`, label `account.signInWithGoogle`. The G: Google's standard colour G at 20 px, taken as an SVG from Google's `signin-assets.zip` and recorded as an asset of the design system (licence and source in the asset record), never redrawn. The proof used Google's published G paths inline. The button is the one light bar of the screen; its focus form is the Button's own (B17).

### B6. The refusal region

`div role="status" aria-live="polite" data-signin-status className="flex flex-col gap-2 empty:hidden"`, mounted empty. A refusal is a `Badge variant="danger" size="sm" className="self-start"` (`account.problem`) and a `p m-0 text-body-sm data-signin-line` with the reason; the limit's wait follows as an `inline-block max-w-full` span; the reference line is `p m-0 text-body-sm text-text-secondary`. The card grows downward; nothing else moves (the card is anchored by its top). The callback line names the button: write it with a `{button}` placeholder filled by `account.signInWithGoogle` inside straight quotes, rendered as an `inline-block max-w-full` span, so the quoted name never breaks inside itself and the catalog holds no U+00A0 (the proof used U+00A0 between the quoted words; the break is the same).

### B7. The stage (desktop, 1024 and up)

- **The language boundary** (r7, comment 11230). Root: `div data-signin-graphic role="img" aria-label={account.stageAlt} className="absolute inset-0"`, painted before the card, in the page's language. Inside it the design system's `LocaleProvider locale="en"` (nested providers override, as `LocaleProvider.tsx` documents), then `div lang="en" inert data-stage-pieces className="absolute inset-0"`, then the canvas example's `OriviloStage`. Every string a piece shows (node names, page counts, port names, picture texts, the board nested in the collage, the collage's own line "Mockups" / "The real mark and screens on AI scenes") is then read from the English catalog by the example's own `useMessages()`, on the Thai page as on the English one; no example code changes for it. The stage's `label` is read inside the boundary (English), and is never exposed: the root's `role="img"` with `account.stageAlt` is the stage's one name. The caption, the card and the language switch lie outside the boundary and follow the page's language.
- `OriviloStage` (B9) with `view` mapping flow 0,0 to screen 0,0 at **zoom 0.70** (the stage's one zoom value at 1024 and wider), `palette="swatches"` (B9), `places` from the rules below, no extra nodes, no extra edges and no `dropEdges`: the stage keeps every example edge whose two ends are placed.
- Positions are computed on the client from the window's width (B2 frame) and height; the stage mounts after the card and never moves it.

**Why 0.70.** Tried at 0.65, 0.70 and 0.75 at 1440 by 900 (`trial-zoom-*`). At 0.65 the board's own level of detail drops the page counts from the node names ("Logo" for "Logo 3 pages"), so the pieces stop reading as the prototype's; at 0.75 the collage is 123102 square px, 0.91 of the card at 1440 and 0.95 at 1280, too close to lead; 0.70 keeps the counts and leaves the collage at 0.80 and 0.83 of the card.

**The piece table** (zoom 0.70; flow sizes are the prototype's; screen boxes at 1440 by 900):

| Piece                   | Node id     | Flow w by h  | Screen box at 1440 (x, y, w by h) | Where it bleeds                                            | Pictures (file, bytes)                                                                                                                                                      |
| ----------------------- | ----------- | ------------ | --------------------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Logo                    | `l-logo`    | 360 by 322   | 600, 267.3, 252 by 225.4          | Nowhere                                                    | None (drawn)                                                                                                                                                                |
| Palette, swatches only  | `c-pal`     | 360 by 144   | 600, 531.9, 252 by 100.8          | Nowhere                                                    | None (drawn)                                                                                                                                                                |
| The brand in use        | `u-board`   | 560 by 390.8 | 932, 103.4, 392 by 273.6          | Nowhere at 1280 and wider; off the end at 1024 (B2)        | `scene-phone.webp` 10944, `brand-hero.webp` 39888, `scene-card.webp` 25906, `scene-lockup-card.svg` 1105, `scene-sign.webp` 16098, `scene-lockup-sign.svg` 1111 (all whole) |
| Brand book, logo part   | `bb-logo`   | 360 by 243.8 | 932, 416.1, 252 by 170.6          | Nowhere at 1280 and wider; off the end by 8 at 1024        | `glass-close.webp` 38798                                                                                                                                                    |
| Brand book, colour part | `bb-colour` | 360 by 243.8 | 932, 626.0, 252 by 170.6          | Never: drawn only when its column fits (rule 3), else left | `glass-low.webp` 43778                                                                                                                                                      |

Rules:

1. Column A holds `l-logo` then `c-pal`; column B holds `u-board`, `bb-logo`, then `bb-colour`. Each next piece of a column starts at the previous foot + 56 flow px (39.2 screen px); the node names sit 24 flow px (16.8) above each card, as on the board.
2. Each column is centred on the window's middle: its top is (window height less the column's screen height) / 2, the column's height taken from the flow heights above at 0.70 (column A 365.4; column B 693.3 with three pieces, 483.4 with two).
3. A column keeps its last piece only when the column then fits between y 72 (under the language switch) and the window's height less 72 (the caption's band); otherwise the last piece is left out and the column is centred again. At 900 tall column B keeps three pieces; at 800 and 768 two.
4. x: column A x and column B x of the B2 frame, as flow x = screen x / 0.70; y likewise.

The proof placed column A with a palette height of 156 flow px for 144, so its column A sits 4.2 px higher than rule 2 gives (logo at 263.1, palette at 527.7 on the shots); the builder follows rule 2.

**Edges** (the example's own, all `input`): e19 `l-logo:logo` to `u-board:logo`; e20 `c-pal:palette` to `u-board:palette`; e22 `l-logo:logo` to `bb-logo:logo`; e23 `c-pal:palette` to `bb-colour:palette`. All run from column A's end ports across the column gap to column B's start ports, inside the window. No edge and no node lies on the start side of column A x. The unconnected ports (the logo's and the palette's start ports; the collage's `type` port and its end port; the colour part's `type` port) show as the board shows them.

**The type node is left out** (r7). Its specimen is "Aa กข", Thai glyphs drawn as type art in every locale, so on any page it puts Thai characters inside a piece, which the owner's decision and spec v1.4 clause 11 rule out (`trial-type-node-signed-out-dark-th-1440`: the Thai test is red). A Latin-only specimen would need a new option and would misstate the brand's type, which is chosen for Thai and Latin; so the node goes, with e21 and e24, and nothing replaces it (section 8, decision 10).

**Per width:**

| Window      | Pieces                                                                                                           | Edges              | Pictures loaded         | Bytes  |
| ----------- | ---------------------------------------------------------------------------------------------------------------- | ------------------ | ----------------------- | ------ |
| 1440 by 900 | 5, all whole: logo, palette, collage, book logo part, book colour part                                           | e19, e20, e22, e23 | 8                       | 177628 |
| 1280 by 800 | 4, all whole: logo, palette, collage (its photograph in view), book logo part; the colour part left out (rule 3) | e19, e20, e22      | 7 (no `glass-low.webp`) | 133850 |
| 1024 by 768 | 4: logo and palette whole; the collage (244 of 392 px) and the book logo part (244 of 252) cut at the end edge   | e19, e20, e22      | 7                       | 133850 |
| 360 by 800  | 1: the collage whole (B8)                                                                                        | none               | 6                       | 95052  |

The screen loads the same files as r6 at every width; each picture once.

Wider than 1440 the group keeps its x and the end grows open (604 px at 1920). From 1680 wide a column C with `bb-use` (fed by e25 from the collage, `glass-side.webp` 49172) at column B x + 392 + 80, at the collage's top, is whole and may be drawn; never as a sliver (`trial-column-c-signed-out-dark-th-1440` shows the 36 px sliver at 1440 that this rule forbids). Not drawn in r7 (section 8, decision 8).

### B8. The stage under 1024

After the card, one root as B7's (`div data-signin-graphic role="img" aria-label={account.stageAlt}`, then the English boundary and the `lang="en" inert` element) with `className="relative mt-10"` and a height of `ceil((40 + 391) * z) + 2 + 16`, with `OriviloStage` placing `u-board` at flow 0, 40 and a view of flow 0,0 at screen 16,0 (the column's start) at zoom `z` = column width / 560 (0.586 at 360), `palette="swatches"`. The 16 px under the collage hold the board's credit (B10), so it sits below the collage's foot, never on it. Then the caption (B14); no separate AI note (spec v1.4). At 360: the card at y 64 (328 by 304.4), the collage at y 431.8 (328 by 228.9), the caption at y 691.4, the page 800 tall signed out; 827 with the Thai callback line and 851 with the English limit line (vertical scroll only). The collage's own text renders at about 7.6 px: at this width it is a picture. 640 to 1023 is not drawn in r7.

### B9. The canvas example's stage export

`packages/design-system/src/examples/orivilo-canvas.tsx` exports `OriviloStage({ view, label, places, palette?, extraNodes?, extraEdges?, extraBody?, dropEdges?, children? })` and the types `StageView` (`flow`, `at`, `zoom`) and `StagePlace` (`id`, `x`, `y`, `w?`): the example's own nodes with their own bodies at the given places, the example's edges whose ends are both placed (less `dropEdges`), at one fixed view (`setViewport` once the pane is measured), no header, no dock, `fitView={false}`, `chrome={false}`, `minimap={false}`, `variant="present"`, and `ground="none"` (B10). This screen passes neither `extraNodes` nor `extraEdges`; they stay for later screens, or are dropped if no story uses them (the builder's choice, with the catalog entry saying which).

**The palette option** (r7, new, comment 11230): `palette?: "named" | "swatches"`, default `"named"` (the prototype as today). With `"swatches"` the palette piece (`c-pal`) draws its media strip alone: the same `ds-node__media flex bg-surface-sunken p-px` strip with its 2 px gaps, height 120 flow px (220 today), one `div data-swatch` per `PALETTE` entry with that entry's hex as its background (the example's data colours, as today), no colour name, no hex text, and no `orvCanvas.palette.limeNote` line under it. The node header and ports stay. Piece size 360 by 144 flow px (252 by 100.8 at 0.70). The option reaches `PaletteBody` through a context of the example set by `OriviloStage`; nothing else reads it. The canvas story gains a stage story with `palette="swatches"`. The palette match of spec W6 finds nothing in the piece (measured: the piece's text is the header and port names only).

### B10. The CanvasBoard ground option

`CanvasBoard` gains `ground?: "board" | "none"`, default `"board"`. With `"none"`, on its own board only: no ground, border or radius on the board root (`data-ground="none"`); the read-only chip and the status line are not rendered (not hidden by CSS: a hidden status line reads as a zero box in a nested board's first fit, the cause of round 4's black window); the dot grid stays (`canvas.grid`). **The credit stays** (r7, spec v1.4 clause 10, replacing r6's `hideAttribution`): xyflow's "React Flow" credit shows in the own board's bottom end corner as the present board draws it (one container radius in from the end, `text.secondary` type of the edge label, its link in `text.link`), with its box ground transparent (`--xy-attribution-background-color: transparent` under `data-ground="none"`, so it shows no dark box on the backdrop). It is inert with the rest of the stage. At 1440 by 900 it sits at about x 1342 to 1416, y 887, under every piece and clear of the caption. A board drawn inside one of its nodes (the collage's window) is its own `CanvasBoard` with its own default and keeps its ground, status line, credit and fit. A component API change; its story shows both values.

### B11. Pictures served by the app

The six collage files and the two book parts are copied from `packages/design-system/.storybook/static/orv-274/` to `apps/web/public/orv-274/` by a recorded step (a script and a test that compares the bytes), each under 400 KB; the CSP `img-src 'self'` holds. Four are made with AI (`brand-hero`, `scene-card`, `scene-sign`, `scene-phone`); the two lockup SVGs are the real mark laid on two of them; `glass-close` and `glass-low` are script renders. Each picture shows once; no picture repeats across pieces. Loaded lazily with their sizes set (the button's drift is 0.00 with them loading).

### B12. Glass 3: the contract change

Values (round 5's G3, unchanged): the ground at share 0.40, blur 20 px, saturate 1.4, a white rim at 0.30 (top) and 0.08 (foot) on the border area; solid under reduced transparency and where the browser cannot blur or clip a background to the border area.

1. Semantic `elevation.glass.stage-opacity` (new): light `{opacity.100}` (no light stage is drawn), dark `{opacity.40}`.
2. Semantic rim kind `rim.stage` (new): `start` `{color.white}` at light `{opacity.90}`, dark `{opacity.30}`; `end` `{color.white}` at light `{opacity.30}`, dark `{opacity.8}`. `RimKind` gains `stage`; `RIM_RULES` gains `{ kind: "stage", ground: "surface.card", on: ["backdrop.ground"] }`, reported with no floor.
3. Component tokens (new). In `node`: `stage-opacity` `{elevation.glass.stage-opacity}`, `stage-blur` `{elevation.glass.blur}`, `stage-saturate` `{elevation.glass.saturate}`, `stage-rim-start`, `stage-rim-start-opacity`, `stage-rim-end`, `stage-rim-end-opacity` from `rim.stage`. In `card`: `panel-stage-opacity`, `panel-stage-blur` (`{elevation.glass.blur}`, 20 px, not the panel's 24), `panel-stage-saturate` and the four `panel-stage-rim-*`, from the same names. Grounds stay `node.bg` and `card.panel-bg` (both `surface.card`).
4. Recipe rules in `recipes.css`, each written as the Card top panel's rule (`--_glass`, `--_g`, the four `--_rim-*` properties, the backdrop-filter) with its `@media (prefers-reduced-transparency: reduce)` and `@supports not ((backdrop-filter: blur(1px)) and (background-clip: border-area))` blocks:
   - `.ds-backdrop[data-stage] .ds-card[data-variant="panel"]` from the `card.panel-stage-*` tokens, after the top panel's rule.
   - `.ds-backdrop[data-stage] .ds-board[data-ground="none"] .ds-node:not(.ds-board .ds-board .ds-node)` from the `node.stage-*` tokens, before the node's hover, selected and error edges; its selector joins the glass hosts of the `@supports (background-clip: border-area)` block after the rim rule (the top panel is already there).
5. `TRANSLUCENT_RULES` gains two entries, dark only, `opacity` `elevation.glass.stage-opacity`, `surface` `surface.card`, `backdrops` the three of `PANEL_BACKDROPS` plus `canvas.grid`: "Node on the stage" (`fg` `text.primary`, `text.secondary` at `TEXT`; `port.text`, `port.image`, `port.palette`, `port.type`, `port.profile` at `UI`) and "Top panel on the stage" (`fg` `text.primary`, `text.secondary` at `TEXT`). Naming `canvas.grid` as a backdrop covers it, so its `EXEMPT` entry goes.
6. DESIGN.md section 3.3 (Depth) gains one sentence: on a stage backdrop (`Backdrop stage`) the top panel and the nodes of a ground-less board are glass in dark at `elevation.glass.stage-opacity` with the `stage` rim, and the violet glow is centred on the stage's focus.

Impact: the account example's signed-out screen and any later screen that sets `Backdrop stage`. No existing value changes; every other top panel, Note card, node header frame and board is untouched; the port pairs of `pairs.ts` keep their solid reading. Lane L.

### B13. The Backdrop's stage

`Backdrop` gains `stage?: boolean`, which sets `data-stage` on its root. In `recipes.css` the first glow's centre becomes `var(--_glow-start-at, 8% 0%)` and `.ds-backdrop[data-stage] { --_glow-start-at: 30% 50%; }`. Colour, share, size (70% by 90%) and fade (transparent at 62%) do not change; the lime glow stays at 100% 100%. One signature glow per screen holds: the violet glow lights the card (core) and passes behind the logo and palette cards in its fading half; the lime glow lies under the book parts and the window's end corner. A component API change.

### B14. The caption (r7)

- One caption, no separate AI note at any width (spec v1.4 clause 5): `p m-0 text-balance text-body-sm text-text-secondary data-stage-caption`, `account.stageCaption`, page text in the page's language, outside the stage's English boundary.
- Desktop: `absolute bottom-6 z-10` with its start at column A x (600, 528 or 480): it sits with the group, under column A, 24 px above the window's foot, in the caption's band that rule 3 of B7 keeps clear. One line in both languages at 1440, 1280 and 1024 (Thai 310.6 px, English 469.2 px wide); its foot clears every piece (column B's foot at 796.6 of 900 at 1440).
- Under 1024: `div relative z-10 px-4 pt-3 pb-6` after the stage, holding the caption.
- `text-balance` (a Tailwind layout utility, `text-wrap: balance`) makes the English break fall between the two sentences where it wraps: at 360 "Sample work from the ORIVILO brand." / "Some pictures are made with AI."; without it the line broke after "Some". The Thai is one line at 360.
- Not a warning: secondary text at the body's small size, no icon, no badge, no feedback colour, sentence case, on the ground under the group as a figure caption; the AI sentence is stated, not flagged. The collage keeps its own line "Mockups" / "The real mark and screens on AI scenes" inside the piece, in English, and the page repeats it nowhere.

### B15. Copy

Keys in the design system's `account` group (spec `account-copy-1`); no middot, no em dash.

| Key                | English                                                                                                          | Thai                                                                                 | Note                                 |
| ------------------ | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------ |
| `signInHeading`    | Sign in                                                                                                          | เข้าสู่ระบบ                                                                          |                                      |
| `brandLine`        | Make intent tangible.                                                                                            | Make intent tangible.                                                                | Set in English in both; `lang="en"`  |
| `signInWithGoogle` | Continue with Google                                                                                             | ดำเนินการต่อด้วย Google                                                              | Google's approved text               |
| `signingIn`        | Opening Google sign-in                                                                                           | กำลังไปหน้าเข้าสู่ระบบของ Google                                                     | The Button's `loadingLabel`          |
| `stageCaption`     | Sample work from the ORIVILO brand. Some pictures are made with AI.                                              | ตัวอย่างงานของแบรนด์ ORIVILO บางภาพสร้างด้วย AI                                      | Two sentences, one line (B14)        |
| `stageAlt`         | A board of sample work from the ORIVILO brand, its pieces joined in order; some pictures in it are made with AI. | บอร์ดตัวอย่างงานของแบรนด์ ORIVILO ชิ้นงานเชื่อมกันตามลำดับ บางภาพในบอร์ดสร้างด้วย AI | The stage root's name (B7)           |
| `problem`          | Not signed in                                                                                                    | ยังไม่ได้เข้าสู่ระบบ                                                                 | The Badge                            |
| `callbackFailed`   | Google sign-in did not finish. Press "{button}" to try again.                                                    | เข้าสู่ระบบด้วย Google ไม่สำเร็จ กด "{button}" เพื่อลองอีกครั้ง                      | `{button}` = `signInWithGoogle` (B6) |
| `failed`           | You cannot sign in right now. Try again.                                                                         | ตอนนี้ยังเข้าสู่ระบบไม่ได้ ลองใหม่อีกครั้ง                                           |                                      |
| `limitReason`      | Too many sign-in attempts from this network.                                                                     | มีการเข้าสู่ระบบจากเครือข่ายนี้ถี่เกินไป                                             |                                      |
| `limitRetry`       | Try again in {wait}.                                                                                             | ลองใหม่ได้ในอีก {wait}                                                               | `{wait}` filled by the app           |
| `heading`          | Account and workspace                                                                                            | บัญชีและเวิร์กสเปซ                                                                   | Shell views                          |
| `signedInAs`       | Signed in as {email}                                                                                             | เข้าสู่ระบบอยู่ในชื่อ {email}                                                        | Thai follows เข้าสู่ระบบ             |
| `workspace`        | Your workspace: {name}                                                                                           | เวิร์กสเปซของคุณ: {name}                                                             |                                      |
| `workspaceUnnamed` | Your workspace has no name yet.                                                                                  | เวิร์กสเปซของคุณยังไม่มีชื่อ                                                         |                                      |
| `openBusinesses`   | Go to your businesses                                                                                            | ไปที่ธุรกิจของคุณ                                                                    |                                      |
| `signOut`          | Sign out                                                                                                         | ออกจากระบบ                                                                           |                                      |
| `notConfigured`    | Sign-in is not available here yet: Google and the database are not set up.                                       | ยังเข้าสู่ระบบในสภาพแวดล้อมนี้ไม่ได้ เพราะยังไม่ได้ตั้งค่า Google และฐานข้อมูล       |                                      |

`home` goes with the link (B3). Read as they are, from the English catalog in every locale (B7): the node names and bodies of the canvas example's catalog (`orvCanvas`) for the five pieces, `orvCanvas.use.badge` ("Mockups") and `orvCanvas.use.noteShort`; the palette's names and `orvCanvas.palette.limeNote` are not shown (B9). The app's `failure.reference` for the reference line. Latin on the Thai page outside the stage: ORIVILO, Google, AI, the brand line. Inside the stage, measured on every render: no character from U+0E00 to U+0E7F, and the same text on the Thai and the English page at each width.

Lines measured on every r7 render: the heading, the brand line and the button one line each in both languages at every width; the caption one line in both at 1024 and wider and in Thai at 360, two in English at 360 (split between its sentences, B14); the Thai callback line on two lines ("เข้าสู่ระบบด้วย Google ไม่สำเร็จ" / "กด "ดำเนินการต่อด้วย Google" เพื่อลองอีกครั้ง") at 1440 and 360; the English one on two ("Google sign-in did not finish. Press" / ""Continue with Google" to try again.") at 1280; the English limit at 360 on two ("Too many sign-in attempts from this" / "network. Try again in 5 minutes."). No phrase broken inside itself.

### B16. The signed-in and not-configured views

They keep the shell as before, by default: the `ShellHeader` of B1, the neutral profile in system mode, no `Backdrop`, no stage, no glass, the page column `mx-auto max-w-md px-4 pt-24 pb-12` with the heading `account.heading` (`text-display-md`), the signed-in line, the workspace line in `text.secondary`, and `Button variant="primary" size="lg"` "Go to your businesses" with `Button variant="secondary" size="lg"` "Sign out" (or the not-configured line alone). Rendered: `signed-in-shell-light-th-1440`, `signed-in-shell-dark-th-1440`, `signed-in-shell-light-en-360`, with the long fixture email and a long Thai workspace name wrapping inside the column. The step from the dark signed-out screen to this plain page is large; see section 8, decision 2.

### B17. Focus

Tab order: the language button that is not current (the current one is disabled), then the sign-in button (the mark is an image, B3); nothing inside the stage (`inert`), the credit's link included. The sign-in button's focus is the Button's own form, the `focus.ring` line with its halo, here a violet line and halo around the light button on the glass card (`focus-button-dark-th-1440` in r7; `focus-button-refused-dark-en-360` in r6); it never reads as selection. The focus line on the glass card is a non-text pair the contrast report lists (not measured in r6).

### B18. Motion and transparency

0 running animations at rest; 1 while signing in (the Button's spinner). Under reduced transparency the card and every stage node are solid `surface.card` with their rim (`reduced-transparency-signed-out-dark-th-1440`); without backdrop-filter or border-area clipping, the same solid card (`no-backdrop-filter-signed-out-dark-th-1440`). The glow stays in both.

## 4. Measures

Measured on the r7 renders (section 7).

**The button never moves.** Drift 0.00 px between the first render and every picture loaded, on every render. Its box, the same in every state rendered at each width (the card is now centred on the window's middle, so the box sits 8 px lower than r6's):

| Window      | Button top, start, width | States rendered                                                   |
| ----------- | ------------------------ | ----------------------------------------------------------------- |
| 1440 by 900 | 529.4, 97, 318           | signed out (Thai, English), signing in, callback refused, focus   |
| 1280 by 800 | 479.4, 89, 302           | signed out (Thai, English), signing in, callback refused          |
| 1024 by 768 | 463.4, 81, 270           | signed out (Thai, English), signing in, failed with a reference   |
| 360 by 800  | 295.4, 41, 278           | signed out (Thai, English), signing in, callback refused, limited |

No sideways scroll on any render (`scrollWidth` less `clientWidth` 0). Three focusables on every signed-out render (the two language buttons, one disabled, and the button). 0 running animations at rest, 1 while signing in.

**The card leads (spec W5).** The card's box against the largest piece's box (the collage, 392 by 273.6, 107251 square px, whole at every width): 134560 at 1440 (0.80), 129178 at 1280 (0.83), 118413 at 1024 (0.91); at 360 the card (328 by 304.4, 99843) against the collage (328 by 228.9, 75079). The stage's viewport scale reads 0.70 at 1440, 1280 and 1024.

**Language and palette.** On every render, Thai and English: the stage's piece element has `lang="en"`; its text holds no character from U+0E00 to U+0E7F; its text is the same on the Thai and the English page at each width (one hash per piece list); the caption's nearest `lang` is the page's. The palette piece holds five swatches and its text is "Palette", "6 pages", its port names and its source line only: the W6 match finds nothing. The three trials with the type node read red on the Thai test (section 10).

**The glass of the card** (Glass 3, unchanged; no standard claimed). The stage's inner text is no longer measured for reading (spec v1.4 clause 13: a sample to look at, no reading floor); node names render at about 9 px.

- From the render (the page drawn once as is and once with every text transparent, the worst pixel under each text box of the card): lowest 6.94, `text.secondary` (the brand line) over rgb(43, 19, 65) at 1024; 7.10 at 1440, 7.08 at 1280, 7.18 at 360. The heading reads 14.56 at 1440.
- Over the worst backdrop (the `TRANSLUCENT_RULES` computation, unchanged by r7): `text.secondary` 6.38, over an unblurred grid dot.

**Pictures and bytes** (requests read from the page, bytes from the static folder): 1440, eight files, 177628; 1280 and 1024, seven (no `glass-low.webp`), 133850; 360, six, 95052. The same as r6; each under the per-file and total bounds.

## 5. Screens to check in visual QA

On the Storybook build of `Examples/Application: Account`, the signed-out stories dark, Thai and English, at 360 by 800, 1024 by 768, 1280 by 800, 1440 by 900 and 1920 by 1080:

- One ground to every edge, one dot grid, no board frame, no shell header; the violet glow's core in the card's end half.
- The card alone on the start side and the largest block of the screen: no node name above it, no port, no edge; no node box and no edge path left of column A x; a gutter of 144, 96 or 88 px.
- The stage drawn at 0.70: node names with their page counts; the collage whole with its photograph at 1280 and wider; the book's colour part only at 900 tall and taller; nothing under the language switch.
- On the Thai page every piece in English, the caption and the card in Thai; the palette as five swatches with no words under them.
- The heading on one line, its Thai stack clear of the mark; the button one line with the G, at the box of section 4 in every state.
- The card shows the glow through it with a lighter rim at the top; the pictures, the button and the collage's nested board are opaque; no node of the nested board is glass.
- The caption one quiet line under column A, 24 px above the foot; at 360 in English two lines split between its sentences. The "React Flow" credit in the bottom end corner, on no piece (at 360 under the collage's foot).
- At 360: the card whole first, then the collage whole, the credit, then the caption; no sideways scroll.
- Focus on the language button and the sign-in button, the halo clear.
- With reduced transparency emulated: solid cards and nodes.
- The signed-in and not-configured stories in both modes at 360 and 1440: the shell header, the long email and the long Thai name wrapped.

## 6. Tokens and components used

`DesignProfileBoundary` (dark), `LocaleProvider` (`en`, around the stage), `Backdrop` (`stage`, new prop), `Card variant="panel"`, `Logo kind="mark"`, `Button` primary `lg` with `iconLeading` and `loading`, `Button` ghost `sm`, `Badge` danger `sm`, `CanvasBoard` through `OriviloStage` (`ground="none"`, new option; `palette="swatches"`, new option); type `type.display.lg`, `type.body.md`, `type.body.sm`; text `text.primary`, `text.secondary`; the new tokens of B12. No new shared component.

## 7. The proof

Rendered in headed Google Chrome (Playwright `channel: "chrome"`, `headless: false`, `--window-position=2000,100`, a temporary profile, scale 2, reduced motion) from a scratch page built once with the design system's Vite and Tailwind plugins (no dev server), served as static files on 127.0.0.1:7419, pictures from the worktree's `.storybook/static/orv-274/`. The page composes the real `Backdrop`, `Card`, `Logo`, `Button`, `Badge`, `DesignProfileBoundary`, `LocaleProvider` (twice: the page's locale, and `en` around the stage) and `Phrases`, and the scratch copy of `orivilo-canvas.tsx` with its `OriviloStage` export and the `palette` option of B9. Scratch stand-ins as in r6 (B10's ground option with the credit kept, B12's glass, B13's glow, ORV-348's greys). Boxes, lines (per grapheme), focusables, animations, the Thai test, the palette match and the areas from the DOM; picture requests from the page and bytes from the static folder; contrast from the render. The server and the browser were stopped, the build and the profile deleted.

Shots (r7): `signed-out-dark-{th,en}-{1440,1280,1024,360}`, `signing-in-dark-th-1440`, `signing-in-dark-en-1280`, `signing-in-dark-en-1024`, `signing-in-dark-th-360`, `refused-callback-dark-th-1440`, `refused-callback-dark-en-1280`, `refused-failed-reference-dark-en-1024`, `refused-callback-dark-th-360`, `refused-limited-dark-en-360`, `focus-button-dark-th-1440`, and the trials `trial-zoom-0.65-signed-out-dark-th-1440`, `trial-zoom-0.75-signed-out-dark-th-1440`, `trial-type-node-signed-out-dark-th-1440`, `trial-column-c-signed-out-dark-th-1440`. Not re-rendered in r7, unchanged by it and kept from r6: reduced transparency, no backdrop-filter, the signed-in shell views, the focus with a refusal at 360, the two crops.

## 8. Open decisions (each with a default)

1. **The look as a whole** (section 1): the stage at 0.70, five pieces, the card leading. Default: accept.
2. **The signed-in and not-configured views** stay in the light-or-dark shell (B16), a large step from the dark signed-out screen. Alternative: the same dark `Backdrop` without the stage. Default: keep the shell.
3. **The contract change** of B10, B12 and B13 (a semantic share, a rim kind, node and card component tokens, two recipe rules, two `TRANSLUCENT_RULES` entries, the `Backdrop stage` prop, the `CanvasBoard ground` option). Lane L. Default: accept.
4. **The header's home** (B1): a `(shell)` route group and a `ShellHeader` the account page renders in its shell views. Default: as B1.
5. **Thai vocabulary**: เข้าสู่ระบบ across the account copy, the shell views included (B15). Default: yes.
6. **Pictures**: eight files at 1440 (four made with AI, all inside the collage, which carries its own line in English; the caption's second sentence is the page's AI label at every width). Default: yes.
7. **The Google button**: our `Button` primary with Google's G from `signin-assets.zip`, the Thai label checked against Google's rendered button before G2. Default: as B5.
8. **Wide windows and 640 to 1023**: column C with `bb-use` from 1680 and the 25rem column from 640 are specified, not drawn. Default: the builder's story at 1920 and 768 is the proof, and visual QA judges it.
9. **The palette option** (B9, new): `OriviloStage` gains `palette?: "named" | "swatches"`, a public prop of the canvas example's stage export, read by the palette body through the example's own context. Default: accept.
10. **The type node left out** (B7): its "Aa กข" specimen is Thai glyph art. Alternative: a stage option drawing a Latin-only specimen (a second new prop, and a specimen that hides the brand's Thai). Default: leave it out; five pieces.
11. **The credit kept** (B10): "React Flow" in the stage's bottom end corner, and 16 px more under the collage at 360 for it. Default: as B10.

## 9. Spec lines that must change

r7 against spec v1.4 as its rulings are given in the envelope (v1.4 is being written beside this round):

1. `signin-stage-1` clause 1 and row 4, the piece list: at 1440 by 900 `l-logo`, `c-pal`, `u-board`, `bb-logo`, `bb-colour` with edges e19, e20, e22, e23; at 1280 by 800 and 1024 by 768 `l-logo`, `c-pal`, `u-board`, `bb-logo` with e19, e20, e22; at 360 `u-board` alone. `t-type` and e21, e24 are out (clause 11). The pieces are whole at 1280 and wider; at 1024 the collage and the book logo part are cut at the end edge.
2. Clause 13 and row 33: the stage's one zoom is 0.70 at 1024 and wider; at 360 the reduced form keeps column width / 560 (0.586).
3. Clause 11 and row 31: the wrapper is `LocaleProvider locale="en"` with a `div lang="en" inert`, inside the root that carries `role="img"` and `account.stageAlt` (B7).
4. Clause 12 and row 32: the palette piece through `OriviloStage palette="swatches"` (B9), a stage option the clause 10 list of changes outside the screen should name.
5. Clause 5 and rows 4 and 6: the caption at column A x, 24 px above the window's foot from 1024, after the stage under 1024; `text-balance`; no AI note at any width.
6. Clause 10: the credit kept, its box ground transparent under `ground="none"`; the narrow stage 16 px taller to hold it.
7. Clause 4, the bytes: 177628 at 1440, 133850 at 1280 and 1024, 95052 at 360 (unchanged from r6).
8. `signin-screen-1` and row 7: the mark is `Logo kind="mark"` named "ORIVILO", not a link; `account.home` goes; row 14's tab order is the language button, then the sign-in button.
9. Kept from r6, still to be met: `account-width-1` (no shell header signed out, always dark, the `(shell)` route group), the glass rule and its two `TRANSLUCENT_RULES` entries (B12), the `Backdrop stage` prop (B13), lane L.

## 10. Decided against

- **r1, a sparse five-node sample board** (2026-12-08): rejected (comment 11208); the owner asked to see the sample works.
- **r2, the prototype board cropped beside a panel or under a card**, after a benchmark of seventeen sign-in screens: "neither design works".
- **r3, A: the sign-in as the first node of the board, and B: one lead piece**: A judged the right idea at the right scale but sparse, B dropped (comment 11223).
- **r4, A finished**: six pieces with the collage as the lead-out piece, the sign-in as a node with edges s1 and s2. Kept from it: the scoping that fixed the collage's black window (now B10), the mark alone on the card, the caption, the AI note at 360.
- **r5, the node cards as glass at three strengths**: the owner said the module cards did not look like glass yet (comment 11227); G3 chosen (comment 11229).
- **r6, the sign-in card as a node (r3 to r5)**: dropped by the owner's decision of comment 11229; the card is not joined to any node.
- **A book part at the top of column B, bleeding off the top** (r6 first try): it sat under the language switch at 1440; the collage moved to the top of column B, its name below the switch.
- **Column B bleeding less than the photograph tile** (r6): with the collage at 976 the photograph showed a 24 px sliver of a person; the 96 px gap cut on the tile gap.
- **The type node cut through its glyphs** (r6): at y 798 the foot cut "Aa กข"; then drawn only when whole.
- **The heading at `text-display-md`**: the card then read as one more panel of the size of the nodes.
- **r6 itself, the stage at the prototype's scale (zoom 1.00)** with six pieces, node names in the page's language and a named palette: the owner found the end side too large and asked for English pieces and swatches only (comments 11230, 11231).
- **r7 trials**: zoom 0.65 (the board's level of detail drops the page counts) and 0.75 (the collage at 0.91 to 0.95 of the card); the type node (Thai glyphs inside a piece); a column C with `bb-use` at 1440 (a 36 px sliver at the end edge, its name by the switch).

## 11. Still weak

- The logo node's large white mark is still the brightest shape on the end side; smaller and farther than in r6, it no longer competes with the button, but a quick glance can land on it second.
- The palette's canvas and lime swatches are the next brightest fields; at 120 flow px they are half the r6 strip's height.
- The group has five pieces; without the type node column A holds two, and the group's foot at 1440 by 900 sits at 797 with column A's at 633.
- At 1024 the collage and its own AI line are cut at the end edge (244 of 392 px); the caption carries the AI sentence there.
- Wider than 1440 the end grows open until column C (not drawn); above 900 tall both columns stay centred and the ground above and below grows.
- At 320 (not a required width) the balanced Thai caption breaks "แบรนด์ / ORIVILO"; at 360 it is one line.
- The signed-in view is a plain shell page after a dark, rich sign-in.

## Change log

- v1 to r5 (2026-12-08): section 10.
- r6 (2026-12-09, task ORV-347-design-r6): the owner's decision of comment 11229 drawn: the sign-in card alone at the start side (`Card variant="panel"`, Glass 3, `text-display-lg`), six pieces of the board as one group at the end side in two columns with edges e19 to e24, the glow centred at 30% 50%; 1440, 1280, 1024 and 360 measured in Thai and English with every state's button box; the glass re-measured on the new layout; the file rewritten as the one current design with builder rows B1 to B18.
- r7 (2026-12-09, task ORV-347-design-r7): the owner's decisions of comments 11230 and 11231 drawn in place: the stage at one zoom of 0.70 with gutters of 144, 96 and 88 px and both columns centred on the card's middle line (B2, B7); the pieces in English on every page through an English `LocaleProvider` and `lang="en"` (B7); the palette as swatches through the new `OriviloStage palette` option (B9); the type node and e21, e24 left out; the caption in two sentences with the group, no AI note (B14, B15); the credit kept (B10); the mark an image (B3, B17); measures, visual QA screens, spec lines, open decisions 9 to 11 and section 11 renewed.
