# ORV-347 design: the sign-in card alone, the brand's board beside it

Card: ORV-347. Spec: `docs/specs/ORV-347/spec.md` (being rewritten in this worktree; section 9 lists what it must say). Design round r6 (task ORV-347-design-r6). This file is the one current design; rounds 1 to 5 are summed up in section 10.

**The owner's decision (2026-12-09, ORV-347 comment 11229).** Use the third glass strength; bring all node content to the end side; the sign-in part is not joined to any node, because it is the part to focus on; the other pieces are arranged together at the end side. Read as: a sign-in card alone at the start side with no node header, port or edge; the sample nodes as one group at the end side with their own edges between them; Glass 3 on the card and on the nodes.

**What stays from earlier rulings (comment 11228).** No navigation on the signed-out screen (only the language switch, and the mark inside the card); the short sign-in part (the mark, the heading "เข้าสู่ระบบ" / "Sign in", the brand line "Make intent tangible.", the Google button with Google's G, no access note); the prototype's pieces at the prototype's own scale, node text at 12 px rendered or more; each picture once; one quiet caption and the collage's own AI line; the screen always dark; the board not operable; the button never waits for the board and never moves.

**Sheets**, in `.orivilo/runs/ORV-347/ORV-347-design-r6/screenshots/` of the main checkout: the owner sheet `ORV-347-r6.png` (Thai, 1440 by 900 with the 360 view beside it, no label), the contact sheet `ORV-347-design-r6-contact-sheet.png`, and 26 shots named `<state>-<mode>-<locale>-<width>` (section 7).

## 1. The composition and why the card is the focus

At 1440 by 900 the window splits into two sides with a clear gutter between them.

- **Start side:** the sign-in card alone, 400 by 336 at x 56, y 274, vertically centred (its middle at 442 of 900). Nothing else on that side but the caption at the bottom start corner and the glow.
- **End side:** six pieces of the prototype's board as one group in two columns at zoom 1.00, joined by six of the prototype's own edges: column A holds the logo, the palette and the type node; column B holds the brand in use collage, the brand book's logo part and its colour part. Column B bleeds off the end edge (the collage, by 128 px) and the foot (the colour part, by 187 px), so the window reads as a crop of a larger board.

What makes the card the focus, in order of strength:

1. **Its place and the space around it.** It is the only thing in the start 38 percent of the window: 274 px of open ground above it, about 240 px below it to the caption, 56 px to the start edge and a 96 px gutter to the nearest node. Every node has neighbours within 56 to 96 px; the card has none.
2. **Its type.** The heading is `text-display-lg` (56 px), the largest text on the screen; node titles are 12.8 px and the largest node text is the type specimen.
3. **The white button.** The Google button is the one light horizontal bar on the screen and the brightest shape in the start half.
4. **The glow.** The Backdrop's violet glow is centred at 30% 50% of the window (x 432, y 450 at 1440 by 900), so its core sits inside the card's end half and its middle passes behind the logo and the palette cards: the card is the most lit glass on the screen.
5. **No node grammar.** The card has no header line above it, no port and no edge; its radius and rim are a top panel's (`Card variant="panel"`), not a node's.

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

Every px below is a screen px at zoom 1.00 unless named flow px. Tokens are named as in `semantic.json` and `component.json`; Tailwind is for layout only.

### B1. The route and the shell header (apps/web)

1. Move the header markup of `apps/web/app/layout.tsx` (the nav with the `Logo` link, Studio, Account and the `LocaleSwitch`) unchanged into a server component `apps/web/app/ShellHeader.tsx`. The root layout keeps `html`, `body`, `LocaleProvider`, the `DesignProfileBoundary profile="neutral" mode="system"` and the `data-page` div, and no header.
2. Add the route group `apps/web/app/(shell)/layout.tsx`, which renders `<ShellHeader />` then `children`, and move every route folder and page except `account` into it (`page.tsx`, `business`, `directions`, `read`, `workspace`). URLs do not change.
3. `apps/web/app/account/page.tsx` stays outside the group. It renders `<ShellHeader />` before the example only in the signed-in and not-configured views; the signed-out view renders the example alone, so it has no shell header.

### B2. The screen frame (account example, signed out)

- Root: `DesignProfileBoundary profile="neutral" mode="dark"` (always dark), then `Backdrop stage className="min-h-dvh"` (B13), then one element `data-account-screen` with `relative min-h-dvh w-full overflow-hidden`. `main` stays the page's (the app's `main` holds the example and nothing else).
- Two sides from 1024 px up; one column under 1024. Widths per breakpoint:

| Window width | Card start inset                                          | Card width                     | Card top                | Gutter to the group               | Column A x | Column gap | Column B x |
| ------------ | --------------------------------------------------------- | ------------------------------ | ----------------------- | --------------------------------- | ---------- | ---------- | ---------- |
| 1440 and up  | 56 (`min-[1440px]:start-14`)                              | 400 (`min-[1440px]:w-[25rem]`) | `top-[calc(50%-11rem)]` | 96                                | 552        | 96         | 1008       |
| 1280 to 1439 | 48 (`xl:start-12`)                                        | 384 (`xl:w-[24rem]`)           | the same                | 80                                | 512        | 80         | 952        |
| 1024 to 1279 | 40 (`lg:start-10`)                                        | 352 (`lg:w-[22rem]`)           | the same                | 72                                | 464        | 72         | 896        |
| Under 1024   | 16 each side (`mx-4`), from 640 `sm:mx-auto sm:w-[25rem]` | the column                     | 64 (`mt-16`)            | none, the stage is under the card |            |            |            |

Column A x is card inset + card width + gutter; column B x is column A x + 360 + gap. The card is placed by CSS alone (`absolute z-10` from `lg`, in flow under it), so the server markup already holds the button at its final place.

### B3. The sign-in card

- Component: `Card variant="panel"` (a top panel, which must sit on the `Backdrop`), `as` default `div`, with `data-signin-card`. Its recipe gives the 24 px padding (`space.inset-lg`), the 24 px radius (`shape.container-radius`) and the rim; Glass 3 comes from B12.
- Wrapper: one `div` with the B2 position classes, holding the Card. Inside the Card one `div` with `lg:p-4` (16 more, 40 in all from `lg`; 24 under it), holding `[data-signin-parts]`.
- `[data-signin-parts]`: `flex flex-col`, in this order:
  1. The home link: `a` with `aria-label` = `account.home`, `-m-1 self-start p-1`, holding `Logo kind="mark" decorative height={32}`.
  2. `h1` `m-0 mt-4 text-display-lg` (56 px, its own top pad), `account.signInHeading`. One line in both languages at every width, 360 included (measured).
  3. `p` `m-0 mt-2 text-body-md text-text-secondary` with `lang="en"`, `account.brandLine`.
  4. `form` `mt-8 flex flex-col gap-3` with the button (B5) and the status region (B6).
- Card height signed out: 336.4 at every desktop width, 304.4 at 360.

### B4. The language switch

Unchanged from the app's `LocaleSwitch` placement on this screen: a `form` named by the app's `app.languageSwitch`, `absolute end-3 top-3 z-20 lg:end-6 lg:top-6`, two `Button variant="ghost" size="sm"`, the current one `disabled` and `aria-pressed`. Nothing of the stage lies under it: column B's first piece starts at y 96 with its name at y 72, below the switch's foot at 56.

### B5. The Google button

`Button type="submit" variant="primary" size="lg" className="w-full" data-signin-button`, `iconLeading={<GoogleG />}`, `loading` while signing in with `loadingLabel` = `account.signingIn`, label `account.signInWithGoogle`. The G: Google's standard colour G at 20 px, taken as an SVG from Google's `signin-assets.zip` and recorded as an asset of the design system (licence and source in the asset record), never redrawn. The proof used Google's published G paths inline. The button is the one light bar of the screen; its focus form is the Button's own (B17).

### B6. The refusal region

`div role="status" aria-live="polite" data-signin-status className="flex flex-col gap-2 empty:hidden"`, mounted empty. A refusal is a `Badge variant="danger" size="sm" className="self-start"` (`account.problem`) and a `p m-0 text-body-sm data-signin-line` with the reason; the limit's wait follows as an `inline-block max-w-full` span; the reference line is `p m-0 text-body-sm text-text-secondary`. The card grows downward; nothing else moves (the card is anchored by its top). The callback line names the button: write it with a `{button}` placeholder filled by `account.signInWithGoogle` inside straight quotes, rendered as an `inline-block max-w-full` span, so the quoted name never breaks inside itself and the catalog holds no U+00A0 (the proof used U+00A0 between the quoted words; the break is the same).

### B7. The stage (desktop, 1024 and up)

- Root: `div data-signin-graphic inert aria-hidden="true" className="absolute inset-0"`, painted before the card. Inside it the canvas example's `OriviloStage` (B11) with `view` mapping flow 0,0 to screen 0,0 at zoom 1.00, `label` = `account.stageCaption`, `places` from the table below, no extra nodes, no extra edges and no `dropEdges`: the stage keeps every example edge whose two ends are placed.
- Positions are computed on the client from the window's width (B2 frame) and height; the stage mounts after the card and never moves it.

**The piece table** (box at 1440 by 900; y from the window's top, not from its middle):

| Piece                   | Node id     | x, y at 1440 | w by h       | Where it bleeds at 1440                                                                                              | Pictures (file, bytes)                                                                                                                                                                        | Smallest own text |
| ----------------------- | ----------- | ------------ | ------------ | -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Logo                    | `l-logo`    | A, 48        | 360 by 322   | None                                                                                                                 | None (drawn)                                                                                                                                                                                  | 12.8              |
| Palette                 | `c-pal`     | A, 422       | 360 by 276.1 | None                                                                                                                 | None (drawn)                                                                                                                                                                                  | 12.7              |
| Type                    | `t-type`    | A, 750       | 360 by 125.2 | None; drawn only when whole (its foot 16 px or more above the window's foot)                                         | None (drawn)                                                                                                                                                                                  | 13.1              |
| The brand in use        | `u-board`   | B, 96        | 560 by 390.8 | Off the end by 128, cut on the gap before the photograph tile                                                        | `scene-phone.webp` 10944, `brand-hero.webp` 39888 (loaded, beyond the end edge), `scene-card.webp` 25906, `scene-lockup-card.svg` 1105, `scene-sign.webp` 16098, `scene-lockup-sign.svg` 1111 | 12.8              |
| Brand book, logo part   | `bb-logo`   | B, 543       | 360 by 243.8 | None at 1440                                                                                                         | `glass-close.webp` 38798                                                                                                                                                                      | 12.9              |
| Brand book, colour part | `bb-colour` | B, 843       | 360 by 243.8 | Off the foot by 187 (its name and the page's top band show); drawn only when its top is 24 px or more above the foot | `glass-low.webp` 43778                                                                                                                                                                        | 12.8              |

Rules: column A's pieces at y 48, then each next one at the previous foot + 52; column B's collage at y 96, then each next at the previous foot + 56. A is column A x and B column B x of the B2 frame. The node names sit 24 px above each card on the backdrop, as on the board.

**Edges** (the example's own, all `input`): e19 `l-logo:logo` to `u-board:logo`; e20 `c-pal:palette` to `u-board:palette`; e21 `t-type:type` to `u-board:type`; e22 `l-logo:logo` to `bb-logo:logo`; e23 `c-pal:palette` to `bb-colour:palette`; e24 `t-type:type` to `bb-colour:type`. All run from column A's end ports across the column gap to column B's start ports; e23 and e24 leave the window by the foot toward the colour part's ports. No edge and no node lies on the start side of column A x. The unconnected ports of the logo and the palette (on column A's start side) and of the collage and the book parts show as the board shows them.

**Per width:**

| Window      | Pieces                                                                                                                                      | Edges         | Pictures loaded         | Bytes  |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ----------------------- | ------ |
| 1440 by 900 | 6: logo, palette, type, collage (cut), book logo part, book colour part (cut)                                                               | e19 to e24    | 8                       | 177628 |
| 1280 by 800 | 4: logo, palette, collage (328 px of it), book logo part (cut 32 at the end); the type node and the colour part are not whole, so not drawn | e19, e20, e22 | 7 (no `glass-low.webp`) | 133850 |
| 1024 by 768 | 4: logo and palette whole; the collage and the book logo part as 128 px slivers at the end                                                  | e19, e20, e22 | 7                       | 133850 |
| 360 by 800  | 1: the collage whole (B8)                                                                                                                   | none          | 6                       | 95052  |

Wider than 1568 the end of column B is in view and the window's end grows empty; a column C with `bb-use` (fed by e25 from the collage, `glass-side.webp`) at column B x + 560 + gap, y 96, drawn when its start is inside the window, fills it. Not drawn in r6 (section 8).

### B8. The stage under 1024

After the card, one `div data-signin-graphic inert aria-hidden="true" className="relative mt-10"` of height `ceil((40 + 391) * z) + 2`, with `OriviloStage` placing `u-board` at flow 0, 40 and a view of flow 0,0 at screen 16,0 (the column's start) at zoom `z` = column width / 560 (0.586 at 360). Then the AI note and the caption (B14). At 360: the card at y 64 (328 by 304.4), the collage at y 431.8 (328 by 228.9), the page 800 tall signed out; 839 with the Thai callback line and 862 with the English limit line (vertical scroll only). The collage's own text renders at 7.6 px there: at this width it is a picture and the AI note under it carries its words. 640 to 1023 is not drawn in r6.

### B9. The canvas example's stage export

`packages/design-system/src/examples/orivilo-canvas.tsx` exports `OriviloStage({ view, label, places, extraNodes?, extraEdges?, extraBody?, dropEdges?, children? })` and the types `StageView` (`flow`, `at`, `zoom`) and `StagePlace` (`id`, `x`, `y`, `w?`): the example's own nodes with their own bodies at the given places, the example's edges whose ends are both placed (less `dropEdges`), at one fixed view (`setViewport` once the pane is measured), no header, no dock, `fitView={false}`, `chrome={false}`, `minimap={false}`, `variant="present"`, and `ground="none"` (B10). This screen passes neither `extraNodes` nor `extraEdges`; they stay for later screens, or are dropped if no story uses them (the builder's choice, with the catalog entry saying which).

### B10. The CanvasBoard ground option

`CanvasBoard` gains `ground?: "board" | "none"`, default `"board"`. With `"none"`, on its own board only: no ground, border or radius on the board root (`data-ground="none"`); the read-only chip and the status line are not rendered (not hidden by CSS: a hidden status line reads as a zero box in a nested board's first fit, the cause of round 4's black window); xyflow's credit off through `proOptions={{ hideAttribution: true }}` (MIT licence; the project's credit page names xyflow); the dot grid stays (`canvas.grid`). A board drawn inside one of its nodes (the collage's window) is its own `CanvasBoard` with its own default and keeps its ground, status line and fit. A component API change; its story shows both values.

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

`Backdrop` gains `stage?: boolean`, which sets `data-stage` on its root. In `recipes.css` the first glow's centre becomes `var(--_glow-start-at, 8% 0%)` and `.ds-backdrop[data-stage] { --_glow-start-at: 30% 50%; }`. Colour, share, size (70% by 90%) and fade (transparent at 62%) do not change; the lime glow stays at 100% 100%. One signature glow per screen holds: the violet glow lights the card (core) and the logo and palette cards (middle); the lime glow lies under the collage's foot and the book parts. A component API change.

### B14. Captions and the AI note

- Desktop: one `div absolute bottom-6 z-10 flex flex-col gap-1` at the card's start inset. From 1280 it holds the caption only; under 1280, where the collage's own AI line leaves the window, the AI note comes first. The collage carries its own AI line at 1280 and up (12.8 px rendered).
- Under 1024: `div relative z-10 flex flex-col gap-1 px-4 pt-3 pb-6` after the stage: the AI note, then the caption.
- The caption: `p m-0 text-body-sm text-text-secondary data-stage-caption`, `account.stageCaption`. The AI note: `p m-0 text-body-sm text-text-secondary data-ai-note`, `orvCanvas.use.badge` + ": " + `orvCanvas.use.noteShort` (no new string). Both are page text a screen reader reads; the stage itself is hidden from the tree.

### B15. Copy

Keys in the design system's `account` group (spec `account-copy-1`); no middot, no em dash.

| Key                | English                                                                    | Thai                                                                           | Note                                 |
| ------------------ | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------ |
| `signInHeading`    | Sign in                                                                    | เข้าสู่ระบบ                                                                    |                                      |
| `brandLine`        | Make intent tangible.                                                      | Make intent tangible.                                                          | Set in English in both; `lang="en"`  |
| `signInWithGoogle` | Continue with Google                                                       | ดำเนินการต่อด้วย Google                                                        | Google's approved text               |
| `signingIn`        | Opening Google sign-in                                                     | กำลังไปหน้าเข้าสู่ระบบของ Google                                               | The Button's `loadingLabel`          |
| `home`             | ORIVILO home                                                               | ORIVILO หน้าแรก                                                                | The mark's link name                 |
| `stageCaption`     | Sample work from the ORIVILO brand                                         | ตัวอย่างงานของแบรนด์ ORIVILO                                                   | Also the stage board's `label`       |
| `problem`          | Not signed in                                                              | ยังไม่ได้เข้าสู่ระบบ                                                           | The Badge                            |
| `callbackFailed`   | Google sign-in did not finish. Press "{button}" to try again.              | เข้าสู่ระบบด้วย Google ไม่สำเร็จ กด "{button}" เพื่อลองอีกครั้ง                | `{button}` = `signInWithGoogle` (B6) |
| `failed`           | You cannot sign in right now. Try again.                                   | ตอนนี้ยังเข้าสู่ระบบไม่ได้ ลองใหม่อีกครั้ง                                     |                                      |
| `limitReason`      | Too many sign-in attempts from this network.                               | มีการเข้าสู่ระบบจากเครือข่ายนี้ถี่เกินไป                                       |                                      |
| `limitRetry`       | Try again in {wait}.                                                       | ลองใหม่ได้ในอีก {wait}                                                         | `{wait}` filled by the app           |
| `heading`          | Account and workspace                                                      | บัญชีและเวิร์กสเปซ                                                             | Shell views                          |
| `signedInAs`       | Signed in as {email}                                                       | เข้าสู่ระบบอยู่ในชื่อ {email}                                                  | Thai follows เข้าสู่ระบบ             |
| `workspace`        | Your workspace: {name}                                                     | เวิร์กสเปซของคุณ: {name}                                                       |                                      |
| `workspaceUnnamed` | Your workspace has no name yet.                                            | เวิร์กสเปซของคุณยังไม่มีชื่อ                                                   |                                      |
| `openBusinesses`   | Go to your businesses                                                      | ไปที่ธุรกิจของคุณ                                                              |                                      |
| `signOut`          | Sign out                                                                   | ออกจากระบบ                                                                     |                                      |
| `notConfigured`    | Sign-in is not available here yet: Google and the database are not set up. | ยังเข้าสู่ระบบในสภาพแวดล้อมนี้ไม่ได้ เพราะยังไม่ได้ตั้งค่า Google และฐานข้อมูล |                                      |

Read as they are: the node names and bodies of the canvas example's catalog (`orvCanvas`), `orvCanvas.use.badge` ("Mockups" / "ม็อกอัป") and `orvCanvas.use.noteShort`, the app's `failure.reference` for the reference line. Latin left on the Thai page: ORIVILO, Google, Intent Engine, the hex values, the brand line, the art inside the pieces.

Lines measured on every render: the heading, the brand line, the button and the caption one line each in both languages at every width; the Thai callback line on two lines ("เข้าสู่ระบบด้วย Google ไม่สำเร็จ" / "กด "ดำเนินการต่อด้วย Google" เพื่อลองอีกครั้ง") at 1440 and 360; the English one on two ("Google sign-in did not finish. Press" / ""Continue with Google" to try again.") at 1280 and 360; the English limit at 360 on two. No phrase broken inside itself.

### B16. The signed-in and not-configured views

They keep the shell as before, by default: the `ShellHeader` of B1, the neutral profile in system mode, no `Backdrop`, no stage, no glass, the page column `mx-auto max-w-md px-4 pt-24 pb-12` with the heading `account.heading` (`text-display-md`), the signed-in line, the workspace line in `text.secondary`, and `Button variant="primary" size="lg"` "Go to your businesses" with `Button variant="secondary" size="lg"` "Sign out" (or the not-configured line alone). Rendered: `signed-in-shell-light-th-1440`, `signed-in-shell-dark-th-1440`, `signed-in-shell-light-en-360`, with the long fixture email and a long Thai workspace name wrapping inside the column. The step from the dark signed-out screen to this plain page is large; see section 8, decision 2.

### B17. Focus

Tab order: the language button that is not current (the current one is disabled), the home link, the sign-in button; nothing inside the stage (`inert`). The sign-in button's focus is the Button's own form, the `focus.ring` line with its halo, here a violet line and halo around the light button on the glass card (`focus-button-dark-th-1440`, `focus-button-refused-dark-en-360`); it never reads as selection. The focus line on the glass card is a non-text pair the contrast report lists (not measured in r6).

### B18. Motion and transparency

0 running animations at rest; 1 while signing in (the Button's spinner). Under reduced transparency the card and every stage node are solid `surface.card` with their rim (`reduced-transparency-signed-out-dark-th-1440`); without backdrop-filter or border-area clipping, the same solid card (`no-backdrop-filter-signed-out-dark-th-1440`). The glow stays in both.

## 4. Measures

**The button never moves.** Drift 0.00 px between the first render and every picture loaded, on every signed-out render. Its box, the same in every state rendered at each width:

| Window      | Button top, start, width | States rendered                                                                                          |
| ----------- | ------------------------ | -------------------------------------------------------------------------------------------------------- |
| 1440 by 900 | 521.4, 97, 318           | signed out (Thai, English), signing in, callback failed, focus, reduced transparency, no backdrop-filter |
| 1280 by 800 | 471.4, 89, 302           | signed out (Thai, English), signing in, callback failed                                                  |
| 1024 by 768 | 455.4, 81, 270           | signed out (Thai, English), signing in, failed with a reference                                          |
| 360 by 800  | 295.4, 41, 278           | signed out (Thai, English), signing in, callback failed, limited, focus with a refusal                   |

No sideways scroll on any render (`scrollWidth` less `clientWidth` 0). Four focusable elements on every signed-out render (the two language buttons, one disabled, the home link, the button).

**The glass, measured on this layout** (Glass 3; no standard claimed):

- From the render (the page drawn once as is and once with every text, port mark and edge transparent; the worst pixel under each text box, and in a 3 px ring around each port mark, pictures inside the cards left out): lowest text 6.92, `text.secondary` (the brand line) on the card over rgb(44, 19, 65) at 1024 (7.10 at 1440, 7.05 at 1280, 7.18 at 360); lowest non-text 5.04, `port.type` of the type node beside its rim on rgb(66, 66, 66) at 1440 (5.36 at 1280 and 5.52 at 1024, `port.palette` of the palette's `earlier` port; 7.29 at 360).
- Over the worst backdrop (the `TRANSLUCENT_RULES` computation: `surface.card` at 0.40 over the backdrop ground, each glow, each glow after saturate 1.4, and an unblurred grid dot): `text.secondary` 6.38 (over a grid dot; 8.03 on the ground, 6.65 on the saturated violet glow), `port.type` 7.61. The rim's top stop against a port reads 2.84 in that conservative case (a rim reading, reported with no floor); the ports sit between the rim's two stops and read 5.04 or more on the render.

## 5. Screens to check in visual QA

On the Storybook build of `Examples/Application: Account`, the signed-out stories dark, Thai and English, at 360 by 800, 1024 by 768, 1280 by 800, 1440 by 900 and 1920 by 1080:

- One ground to every edge, one dot grid, no board frame, no shell header; the violet glow's core in the card's end half.
- The card alone on the start side: no node name above it, no port, no edge; no node box and no edge path left of column A x; a gutter of 96, 80 or 72 px.
- The heading on one line, its Thai stack clear of the mark (`heading-dark-th-1440-crop`); the button one line with the G, at the box of section 4 in every state.
- The card shows the glow through it with a lighter rim at the top (`glass-card-edge-dark-th-1440-crop`); the nodes show it where the glow lies behind them; no card shows the dot grid through it; the pictures, the button and the collage's nested board are opaque; no node of the nested board is glass.
- The collage's window draws its graph, not black. The type node and the colour part drawn only as B7 says; every edge from a port to a port or off the foot.
- Nothing under the language switch or the caption; at 1024 the AI note above the caption.
- At 360: the card whole first, then the collage whole, then the AI note and the caption; no sideways scroll.
- Focus on the language button, the home link and the sign-in button, the halo clear.
- With reduced transparency emulated: solid cards and nodes.
- The signed-in and not-configured stories in both modes at 360 and 1440: the shell header, the long email and the long Thai name wrapped.

## 6. Tokens and components used

`DesignProfileBoundary` (dark), `Backdrop` (`stage`, new prop), `Card variant="panel"`, `Logo kind="mark"`, `Button` primary `lg` with `iconLeading` and `loading`, `Button` ghost `sm`, `Badge` danger `sm`, `CanvasBoard` through `OriviloStage` (`ground="none"`, new option); type `type.display.lg`, `type.body.md`, `type.body.sm`; text `text.primary`, `text.secondary`; the new tokens of B12. No new shared component.

## 7. The proof

Rendered in headed Google Chrome (Playwright `channel: "chrome"`, `headless: false`, `--window-position=2000,100`, a temporary profile, scale 2, reduced motion) from a scratch page built once with the design system's Vite and Tailwind plugins (no dev server), served as static files on 127.0.0.1:7403, pictures from the worktree's `.storybook/static/orv-274/`. The page composes the real `Backdrop`, `Card`, `Logo`, `Button`, `Badge`, `DesignProfileBoundary`, `LocaleProvider` and `Phrases`, and the scratch copy of `orivilo-canvas.tsx` with its `OriviloStage` export. Scratch stand-ins: a style for B10's ground option scoped to the stage's own board, a style for B12's glass on the card and the nodes, a style that restates the Backdrop's gradient with the glow at 30% 50% (B13), and ORV-348's hue-less greys. Reduced transparency through the DevTools protocol; the no-blur case by its fallback values. Boxes, lines (per grapheme), focusables and animations from the DOM, picture requests from the page and bytes from the static folder, contrast from the render. The server and the browser were stopped, the build and the profile deleted.

Shots: `signed-out-dark-{th,en}-{1440,1280,1024,360}`, `signing-in-dark-th-1440`, `signing-in-dark-en-1280`, `signing-in-dark-en-1024`, `signing-in-dark-th-360`, `refused-callback-dark-th-1440`, `refused-callback-dark-en-1280`, `refused-failed-reference-dark-en-1024`, `refused-callback-dark-th-360`, `refused-limited-dark-en-360`, `focus-button-dark-th-1440`, `focus-button-refused-dark-en-360`, `reduced-transparency-signed-out-dark-th-1440`, `no-backdrop-filter-signed-out-dark-th-1440`, `signed-in-shell-light-th-1440`, `signed-in-shell-dark-th-1440`, `signed-in-shell-light-en-360`, and the crops `glass-card-edge-dark-th-1440-crop` and `heading-dark-th-1440-crop`.

## 8. Open decisions (each with a default)

1. **The look as a whole** (section 1). Default: accept.
2. **The signed-in and not-configured views** stay in the light-or-dark shell (B16), a large step from the dark signed-out screen. Alternative: the same dark `Backdrop` without the stage. Default: keep the shell.
3. **The contract change** of B10, B12 and B13 (a semantic share, a rim kind, node and card component tokens, two recipe rules, two `TRANSLUCENT_RULES` entries, the `Backdrop stage` prop, the `CanvasBoard ground` option). Lane L. Default: accept.
4. **The header's home** (B1): a `(shell)` route group and a `ShellHeader` the account page renders in its shell views. Default: as B1.
5. **Thai vocabulary**: เข้าสู่ระบบ across the account copy, the shell views included (B15). Default: yes.
6. **Pictures**: eight files at 1440 (four made with AI, all inside the collage, which carries its own AI line; the AI note as page text under 1280). Default: yes.
7. **The Google button**: our `Button` primary with Google's G from `signin-assets.zip`, the Thai label checked against Google's rendered button before G2. Default: as B5.
8. **Wide windows and 640 to 1023**: column C with `bb-use` from 1600 and the 25rem column from 640 are specified, not drawn. Default: the builder's story at 1920 and 768 is the proof, and visual QA judges it.

## 9. Spec lines that must change

1. `signin-screen-1`: the parts are the mark (`Logo kind="mark"`, 32 px) as the home link, the heading `account.signInHeading` (`text-display-lg`), the brand line `account.brandLine`, the button `account.signInWithGoogle` with Google's G; no `signedOut` line and no `access` line; the parts sit in one `Card variant="panel"` (`data-signin-card`) alone on the start side from 1024 px, with no node header, port or edge.
2. `account-width-1`: the signed-out view has no shell header, is always dark, and fills the window with `Backdrop stage`; the header moves into `ShellHeader` and a `(shell)` route group (`layout.tsx` changes); the signed-in and not-configured views keep the header, the neutral profile and system mode.
3. `signin-graphic-1` clause 1: the graph is the canvas example's `l-logo`, `c-pal`, `t-type`, `u-board`, `bb-logo`, `bb-colour` at zoom 1.00 in two columns at the end side (B7), with the example's edges e19 to e24, each piece drawn only as B7 says; 6 pieces at 1440 by 900, 4 at 1280 by 800 and 1024 by 768; at 360 the collage alone; the closed list of business node titles goes.
4. Clause 2 and the rows on labels: the visible strings are the example's node names and bodies, the collage's own AI line, `account.stageCaption`, and the AI note under 1280; `graphicLabel`, `graphicAlt` and `graphicAltAi` go.
5. Clause 3: eight pictures at 1440 (177628 bytes), seven at 1280 and 1024 (133850), six at 360 (95052), copied to `apps/web/public/orv-274/` by a recorded step; "at most two nodes show a picture" goes.
6. Clause 4: the stage is `inert` and `aria-hidden`; the caption and the AI note are its page text; no `role="img"`.
7. Clause 6: "No node box and no edge of the stage lies on the start side of column A; the card, the language switch and the caption have no stage piece under them."
8. Clause 10: the account example composes `OriviloStage` with `ground="none"` (B9, B10).
9. Rows 1 to 6, 9, 14 and 18 to 21: copy and checks follow B15 and B17; row 14's tab order is the language button, the home link, the sign-in button.
10. A new rule for the glass: "Under `Backdrop stage`, in dark, the sign-in card and every node of the ground-less board are glass at `elevation.glass.stage-opacity` (0.40) with the `stage` rim; the pictures, the button and any board nested in a node keep their own ground; under reduced transparency and without blur or border-area clipping they are solid." A new acceptance row: the two `TRANSLUCENT_RULES` entries of B12 pass in dark.
11. Lane L stays: the component API changes of B10 and B13, the token contract of B12, AI pictures on the screen.

## 10. Decided against

- **r1, a sparse five-node sample board** (2026-12-08): rejected (comment 11208); the owner asked to see the sample works.
- **r2, the prototype board cropped beside a panel or under a card**, after a benchmark of seventeen sign-in screens: "neither design works".
- **r3, A: the sign-in as the first node of the board, and B: one lead piece**: A judged the right idea at the right scale but sparse, B dropped (comment 11223).
- **r4, A finished**: six pieces with the collage as the lead-out piece, the sign-in as a node with edges s1 and s2. Kept from it: the scoping that fixed the collage's black window (now B10), the mark alone on the card, the caption, the AI note at 360.
- **r5, the node cards as glass at three strengths**: the owner said the module cards did not look like glass yet (comment 11227); G3 chosen (comment 11229).
- **r6, the sign-in card as a node (r3 to r5)**: dropped by the owner's decision of comment 11229; the card is not joined to any node.
- **A book part at the top of column B, bleeding off the top** (first try): it sat under the language switch at 1440; the collage moved to the top of column B, its name below the switch.
- **Column B bleeding less than the photograph tile**: with the collage at 976 the photograph showed a 24 px sliver of a person; the 96 px gap cuts on the tile gap.
- **The type node cut through its glyphs**: at y 798 (first try) the foot cut "Aa กข"; it is now drawn only when whole.
- **The heading at `text-display-md`**: the card then read as one more panel of the size of the nodes.

## 11. Still weak

- The logo node's large white mark is the brightest shape after the button and pulls the eye second; a quick glance can land on it first.
- The start side holds open ground above and below the card (about a fifth of the window, glow only). It is the space that makes the card the focus, and the earlier rounds were faulted for empty corners.
- Glass on the nodes reads mostly on their frames: their media wells and swatches are opaque and fill most of each card; the type node and the book parts sit outside the glow and read as dark glass held by the rim.
- At 1280 and 1024 the collage is a 328 or 128 px slice and the group has four pieces; the collage's name is cut at the end edge at 1024.
- The group is placed from the window's top while the card is centred; above 900 px tall the group's foot grows empty, and wider than 1568 the end grows empty until column C (not drawn).
- The signed-in view is a plain shell page after a dark, rich sign-in.

## Change log

- v1 to r5 (2026-12-08): section 10.
- r6 (2026-12-09, task ORV-347-design-r6): the owner's decision of comment 11229 drawn: the sign-in card alone at the start side (`Card variant="panel"`, Glass 3, `text-display-lg`), six pieces of the board as one group at the end side in two columns with edges e19 to e24, the glow centred at 30% 50%; 1440, 1280, 1024 and 360 measured in Thai and English with every state's button box; the glass re-measured on the new layout; the file rewritten as the one current design with builder rows B1 to B18.
