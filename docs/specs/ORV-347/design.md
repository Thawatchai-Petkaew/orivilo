# ORV-347 design: the account page as one example screen, the sign-in screen with the sample board

Card: ORV-347. Spec: `docs/specs/ORV-347/spec.md` v1.1, rows 1 to 25, with the rules `account-view-1`,
`account-width-1`, `signin-screen-1`, `signin-refusal-1`, `signin-graphic-1`, `account-copy-1` and
`account-example-1`, and the main session's rulings of ORV-347 comments 11192 and 11201. Example
`AccountScreen` in `packages/design-system/src/examples/account.tsx`, stories under
`Examples/Application: Account`. Rows 15, 16, 17 and 24 render nothing and have no design row. Design
round r1 (task ORV-347-design-r1) replaces design v1, which drew the screen in the shell's narrow
column with no graph.

## The ask and the decision

A person who lands on `/account` signed out reads, in this order: whose product this is, what signing
in gives, the one thing to press (with the place a refusal appears), and who can use the product
today. Beside those four parts, a sample board shows what the product makes, labelled as a sample
(`signin-graphic-1`). The owner's bar: a screen that fills a desktop window, leads with the node
product, and looks like ORIVILO's own system (tonal layers, rims, no plain or templated screen).

Two compositions were drawn on the same content (the same four parts, the same five nodes, the same
one picture) and rendered (section 9):

- **A, the stage beside.** The four parts stand on the page canvas in a 320 px column on the shell
  header's start edge, with a large heading; to their right, a framed board stage runs to 24 px from
  the window's end edge and foot. For a person who should read the sign-in first and see the product
  as a separate picture next to it.
- **B, the board around the card.** The whole screen under the header is one board; the four parts sit
  in a white card on it, on the header's start edge, and the board's nodes run on both sides of the
  card, one line passing under it. For a person who should feel they are signing in on the product's
  own board, with the call to action inside the flow.

**Recommendation: B.** A is the split sign-in screen of most templates (form on the left, picture on
the right) and at 1280 it has to crop the guidebook, the board's result, at its frame (70 percent of
the node shows); B uses the whole window, shows every node whole at 1280 and 1440, keeps the parts in
one calm card that is the biggest and highest-contrast object on the screen, and spends no extra
surface or token. Its cost is one check: row 18 measures the graph's root box against the parts box,
and in B the board's root lies under the card, so the check has to measure the nodes instead (needs
decision 3). The rows below build B; section 7 lists what A changes.

The `frontend-design` critique, both compositions against its tells and DESIGN.md section 9:

- Removed from both: the centred card on a glow, a logo repeated over the form (the header shows the
  lockup, the screen the mark only), the "or" divider and provider stack (Google only), grey fine print
  under 14 px, an illustration pasted beside a form (the graphic is the product's own board, drawn by
  the board component with the sample brand's own results), invented trust or AI claims (the one AI
  word is the label on the AI picture), ambient motion (nothing moves).
- Removed from B: the split screen (form left, picture right), the dead side margin of a narrow column
  (the board fills it, and the core idea node sits in it), a second plane or glow (the violet comes
  only from the sample brand's mark, palette and guidebook page).
- Left in A: the split screen. Left in both: one board chip "View only" that the board component draws
  (needs decision 2).

Principles taken from the one reference the owner named (comfy.org's hero, seen once, nothing
copied), and how ours differs:

1. The graph is the hero at the scale of the heading: its nodes are as big as the call to action. Ours:
   nodes at zoom 1 (titles 14 px, results 14 to 20 px) beside a 32 px heading; the sign-in parts stay
   the largest and first, as `signin-screen-1` ranks them.
2. Nodes carry results, not labels: each node shows a thing made. Ours: the brand's own sentence, the
   real mark through `Logo`, its palette, its type, and a guidebook spread with one picture.
3. Lines lead the eye from inputs to one larger output. Ours: four lines converge on the guidebook,
   the largest node, at the far end; the lines are the engine's real requires (W3), never decoration.
4. The call to action sits inside the flow. Ours (B): the card stands between the core idea and the
   logo mark, and the core idea's line runs under it. Unlike the reference: light and dark from the
   system, ink action, no neon accent, no cropped output, a visible sample label, nothing interactive.

## 1. Structure

Composition B at 1440 by 900 (the header column `max-w-2xl` starts at x 400; main starts at y 48):

```text
[shell header: horizontal logo, Studio, Account                 Thai  English]
+-- board (x 24 to 1416, y 72 to 876, the present board's ground, hairline, radius 24) ---------+
|                 +-- card x 400, 360 wide ----+                                  [View only]  |
|                 | (mark 56)                  |   Logo mark                                   |
|  Core idea      | Sign in to ORIVILO (h1)    |  [ mark tile ]--+                             |
|  [ A loop that  | promise                    |                 |   Brand guidebook           |
|    does not  ]--|--- line runs under card ---|--> (in)         +-->[ photo | cover ]         |
|                 | [ Sign in with Google ]    |   Colour            [ AI image ]              |
|                 | status region              |  [ swatches ]---->                            |
|                 | access line                |   Typography                                  |
|                 +----------------------------+  [ Latin: Inter ]-->                          |
|                                                [Sample board, not your data]   React Flow    |
+-----------------------------------------------------------------------------------------------+
```

Under a container of 78rem (1248 px), the card takes the full column (16 px from the window's edges,
the header's own inset at 360) and the board's reduced form follows it as a block: three nodes in a
384 px stage, the label under the stage. Signed in and not configured, the screen is the same card
with no board (`signin-graphic-1` clause 8).

## 2. Rows the builder builds

Every colour, line and ground is a semantic token or comes from a catalog component; the example names
no recipe class (`node-views.test.ts`) and no colour, radius or shadow value of its own. Components
and props read from their types: `Logo` (`LogoProps`: `kind`, `height`, `tone`, `decorative`,
`className`), `Card` (`CardStaticProps`: `variant`, `as`, `className`), `Button` (`ButtonProps`:
`variant`, `size`, `loading`, `loadingLabel`, `asChild`, `type`), `Badge` (`BadgeProps`: `variant`,
`size`, `className`), `CanvasBoard` (`CanvasBoardProps`: `graph`, `variant`, `label`, `renderBody`,
`fitView`, `chrome`, `minimap`, `children`), `TrueHandles` (`src/examples/true-handles.tsx`, as every
board of the examples composes it), the graph types `BoardNode`, `Graph`, `PortSpec` of
`components/canvas-board/graph`. `Phrases` is the one exported from `color-view.tsx` (on
`phraseParts`, split at ASCII white space and at each U+200B); no third copy is written. Data
attributes are for plays and tests only.

### 2.1 Frame (rows 1, 14, 15, 18, 19, `account-width-1`)

<!-- prettier-ignore -->
| # | What | Target | How a play or test holds it |
| --- | --- | --- | --- |
| S0 | Props (suggested; the tech notes may rename) | `AccountScreen` takes one `view`: `{ kind: "not-configured" }`, `{ kind: "signed-out"; formAction; pending: boolean; refusal: AccountRefusal \| null }` or `{ kind: "signed-in"; email: string; workspace: string; businessesHref: string; signOutAction }`, with `AccountRefusal = { reason: string; retry?: string; reference?: string }`, the shape `signInLine` returns today, filled by the app (W1 unchanged). The screen reads every word from `useMessages()`; it knows no route. The sample board takes no prop: it is a fixed picture inside the example (`signin-graphic-1` clause 10) | Page test: `page.tsx` renders the example (row 15) |
| F1 | Root | `div data-account-screen className="@container relative w-full overflow-x-clip"`, the only child of `main` (no class on `main`, row 15). Full window width: `layout.tsx` bounds only its header (`max-w-2xl`); `main` is a block child of `[data-page]` with no width of its own, so the screen reaches both window edges with no layout change (`account-width-1`, checked against `apps/web/app/layout.tsx`). No `justify-center`, no `min-h-dvh` on this element (row 15, ORV-112 D2a) | Page test: the class list of `[data-account-screen]` holds neither |
| F2 | Stage | Inside F1, `div data-account-stage className="flex flex-col gap-8 px-4 pt-8 pb-8 @[78rem]:relative @[78rem]:block @[78rem]:min-h-[max(36rem,calc(100dvh_-_3rem))] @[78rem]:p-6"`. Under 78rem: a column, 16 px inset (the header's at 360), 32 px from the header. From 78rem: a box from the header's foot to the window's foot (3rem is the header's one-row height, measured 48 px at every width from 640 px; it wraps only under 640), with the board 24 px in from every window edge. Top-anchored: the card's top never depends on the window's height, so the button stays put (D2a) | Play at 1280 by 800: `[data-signin-graphic]` box from y 72 to 776 and x 24 to 1256 (measured) |
| F3 | Children, in this document order | (1) the card of S1, (2) the graph root of G1, only on the signed-out screens. The graph follows the card, so it follows the sign-in button in reading order (`signin-graphic-1` clause 4, row 20) though it is painted under the card from 78rem | Play: `button.compareDocumentPosition(graph) & 4` (measured true on all signed-out renders) |

### 2.2 The card and the four parts (rows 1 to 6, 9, 13, 14)

<!-- prettier-ignore -->
| # | What | Target | How a play or test holds it |
| --- | --- | --- | --- |
| S1 | Card, the box that holds the four parts | `Card data-signin-parts className="relative z-10 min-w-0 gap-6 @[78rem]:ms-[max(0rem,calc(50%_-_20rem))] @[78rem]:mt-6 @[78rem]:w-[22.5rem]"`. A default card (white, the container rim, 24 px padding), never `variant="panel"` (a top panel sits on a `Backdrop` only). From 78rem it is 360 px wide and its start edge is the header column's start: `50% - 20rem` of the stage's content width is the window's `50% - 320px` less the 24 px inset, measured x 400 at 1440 and x 320 at 1280, the header logo's x. `z-10` lays it over the board | Row 18 selector: `[data-signin-parts]`. Play at 1280: its left equals `header svg` left within 0.5 px |
| S2 | The mark (part 1) | `Logo kind="mark" height={56} className="self-start"`, not decorative: the screen's one image named "ORIVILO" (ruling 2) | Play: `getAllByRole("img", { name: "ORIVILO" })` finds one, before the `h1` |
| S3 | Heading (part 1) | `h1 className="m-0 text-display-md text-balance"` with `<Phrases text={signInHeading} />`. 32 / 1.25, padding its own 16 px top. One line at 1280 and 1440 in both languages; at 360 "ลงชื่อเข้าใช้ / ORIVILO" and "Sign in to ORIVILO" (measured) | Play: the `h1` text equals `account.signInHeading` |
| S4 | Promise (part 2) | `p className="m-0 text-body-md" data-signed-out` with `<Phrases text={signedOut} />`, 16 / 1.7 primary ink | Page test: order of parts |
| S5 | Form | `form action={formAction} className="flex flex-col gap-3"` holding S6 then S7 | |
| S6 | The button (part 3, rows 2 and 14) | `Button type="submit" variant="primary" size="lg" loading={pending} loadingLabel={signingIn} className="w-full" data-signin-button`, label `signInWithGoogle`. Full width of the card (310 at 1280 and 1440, 278 at 360): a full-width box keeps its place and size when the spinner opens (measured 0.00 px drift across the six signed-out states, both languages, 1280 and 360, and 0.00 px between first render and every graph picture loaded) | Play "Signing in": `aria-busy="true"`, one run for two clicks, the box within 0.5 px between rest and pending |
| S7 | Status region and a refusal (rows 3 to 6) | As design v1 S7, unchanged: `div role="status" aria-live="polite" data-signin-status className="flex flex-col gap-2"`, mounted from the first render, empty until a refusal; a refusal is `Badge variant="danger" size="sm" className="self-start"` with `problem`, then `p className="m-0 text-body-md" data-signin-line` with `<Phrases text={refusal.reason} />` and, with a retry, one space and `span className="inline-block max-w-full"` holding the whole retry; for row 6, `p className="m-0 text-body-sm text-text-secondary" data-signin-reference` with the filled reference line, not through `Phrases`. A Badge and its line, not an Alert (design v1 S7: the spec names the badge, the ORV-286 and ORV-122 tests assert the text, an Alert would add a second live role) | Plays "Callback failed", "Limited", "Failed", "Failed with a reference": one line in the region; the button as S6 |
| S8 | Access line (part 4) | `p className="m-0 text-body-sm text-text-secondary" data-access` with `<Phrases text={access} />`, 14 / 1.7 secondary ink, the card's last child | Page test: order of parts |
| S9 | A denied workspace (row 9) | The signed-out screen as S1 to S8 and G1, nothing of the session passed in | Page test "with a Denied workspace" |

### 2.3 The sample board (rows 18 to 23, `signin-graphic-1`)

The node components cannot be composed outside a live canvas: `CanvasNode` takes xyflow's
`NodeProps` and its ports need the flow's store, so the board is drawn by `CanvasBoard` itself in its
present variant (read only), with nothing new in the design system. Its side effects are listed in
needs decisions 1 and 2.

<!-- prettier-ignore -->
| # | What | Target | How a play or test holds it |
| --- | --- | --- | --- |
| G1 | Graph root | `div data-signin-graphic role="img" aria-label={graphicAltAi} className="flex flex-col gap-3 @[78rem]:absolute @[78rem]:inset-6 @[78rem]:block"`. One root at every width: under 78rem a block under the card; from 78rem the board's box, 24 px in from the stage, under the card (S1's `z-10`). Its name is `account.graphicAltAi` because the guidebook's picture is an AI picture (G7); `account.graphicAlt` is removed from both catalogs (`signin-graphic-1` clause 2) | Play: `getByRole("img", { name: graphicAltAi })` finds one element |
| G2 | Two forms, one shown | Two children, each `div inert aria-hidden="true"` holding one `CanvasBoard`: `data-graphic-form="narrow" className="relative h-[24rem] @[78rem]:hidden"` and `data-graphic-form="wide" className="absolute inset-0 hidden @[78rem]:block"`. A container query picks the form, so the server markup is the same at every width and nothing measures or swaps after load; the hidden board is `display: none`, out of the accessibility tree, and its picture never loads (lazy). `inert` takes every node, edge and the board's own region out of the tab order and the pointer (clause 4, row 14) | Play: inside `[data-signin-graphic]` the visible form is `[data-graphic-form]` whose box is not empty; count nodes there only |
| G3 | The board | `CanvasBoard variant="present" chrome={false} minimap={false} fitView={false} label={graphicLabel} graph={…} renderBody={…}` with `<TrueHandles />` as its child. `fitView={false}`: zoom 1 at the graph's own positions, so every title is 14 px and every result its real size at every window width (a fit would shrink the wide form to about 0.75 at 1280) | Play at 1280: each `.ds-node__title` computed `font-size` 14px |
| G4 | Nodes and positions | The closed table of section 3: wide form 5 nodes, narrow form 3. Each node `type: "orivilo"`, `width` as the table, `data: { title, kind, size: "custom", pad: "text", inputs, outputs }`. `pad: "text"` because the media slot of a present node needs the recipe class `ds-node__media`, which an example may not name; the result tiles carry their own `rounded-tile` | Row 18: node count 5 at 1280 and 1440, each title equal to its catalog value; row 19: 3 at 360 |
| G5 | Lines | Wide: `core-idea>logo-mark`, `logo-mark>guidebook`, `color>guidebook`, `typography>guidebook`; narrow: `logo-mark>guidebook`, `color>guidebook` (W3 on these picks, run: `core-idea>logo-mark logo-mark>guidebook color>guidebook typography>guidebook` and `logo-mark>guidebook color>guidebook`). Each edge `type: "orivilo"`, `data: { meaning: "input", label: false }`; the present board colours each by its source port's kind (text ink, image teal, palette magenta, type indigo) | Row 18: the edge list equals W3 for the visible form |
| G6 | Results (`renderBody`) | Core idea: `p className="m-0 text-body-md text-balance" data-sample="core-idea"`, the gloss split at its line break, each line `span className="block text-balance"` with `<Phrases text={line} />`. Logo mark: `div className="flex h-28 items-center justify-center rounded-tile bg-surface-sunken"` (narrow `h-20`) holding `Logo kind="mark" height={56} decorative` (narrow 40). Colour: `div data-mode="light" data-design-profile="neutral" className="rounded-tile bg-surface-sunken p-1"` holding `div className="flex h-10 overflow-hidden rounded-tile"` with four bars `bg-brand-signature`, `bg-text-primary`, `bg-surface-canvas`, `bg-action-intent`, `style={{ flexGrow: 3 \| 3 \| 2 \| 1 }}` (the brand's own 60 / 30 / 10 order of ink, ground and signature, lime the smallest). Typography: `div className="flex flex-col gap-1"` with `p className="m-0 text-heading-sm"` and `<Phrases text={latin} />`, then `p className="m-0 text-body-sm text-text-secondary"` and `<Phrases text={thai} />`. Guidebook: G7. The swatch tile and the cover are scoped to the neutral light set so the sample brand's colours stay its own in both modes (they are data, not the Studio's theme); without the scope the ink bar disappeared into the dark node (first proof round) | Row 21: the graph's visible strings equal the fixtures list of section 3 |
| G7 | Guidebook spread and its picture (row 21, 23, 24) | `div className="flex flex-col gap-2"` holding `div className="grid grid-cols-2 gap-1 overflow-hidden rounded-tile"` with two pages of `h-44` (narrow `h-32`): first `div className="relative"` with `img src={brandHero.src} alt={orvCanvas.image.alt["brand-hero"]} width={1086} height={1448} loading="lazy" decoding="async" className="block h-full w-full object-cover"`; second `div data-mode="light" data-design-profile="neutral" className="relative overflow-hidden bg-brand-signature"` with `Logo kind="mark" height={16} tone="one-colour" decorative` at `absolute start-2 top-2 text-brand-ink` and `Logo kind="mark" height={88} tone="one-colour" decorative` at `absolute -bottom-6 -end-6 text-brand-ink` (narrow 14 and 64). Under the spread, `Badge size="sm" className="self-start" data-ai-label` with `orvCanvas.preview.aiImage`, on the node's own box. The photo page comes first so that, if a narrower board ever crops the node, the cover goes first, not the picture and its label | Row 21: one `[data-ai-label]` inside the guidebook node and none elsewhere; row 23: `loading`, `decoding`, `width`, `height` on the `img` |
| G8 | Sample label (clause 2) | `Badge size="md" aria-hidden="true" data-graphic-label className="self-start @[78rem]:absolute @[78rem]:start-[48.5rem] @[78rem]:bottom-6"` with `graphicLabel`, the root's last child. Wide: on the board, on the start edge of the node column (flow x 776 is 48.5rem at zoom 1), 24 px over the board's foot. Narrow: under the stage, on the card's start edge, so it never meets the board's own chip or credit (first round: at 360 they collided on the board) | Row 13: `expectNoGlyphClip` on `[data-graphic-label]`; row 18: its text equals `account.graphicLabel` |
| G9 | Motion (clause 7, row 22) | None. Nothing in the graph animates or loops at rest, so nothing stops under reduced motion (measured: no entry of `document.getAnimations()` inside the graph, with motion allowed and reduced). Calm period, for row 22's second check and any later motion: 8000 ms per iteration or longer | Play with and without the emulation: no running animation inside `[data-signin-graphic]` |

### 2.4 Not configured and signed in (rows 7, 8, 10, 13, 14, 25)

<!-- prettier-ignore -->
| # | What | Target | How a play or test holds it |
| --- | --- | --- | --- |
| N1 | Not configured (row 7) | F1, F2 and the card of S1 holding S2, then `h1 className="m-0 text-display-md text-balance"` with `<Phrases text={heading} />`, then `p className="m-0 max-w-[65ch] text-body-md text-text-secondary"` with `<Phrases text={notConfigured} />`. No button, no status region, no graph | Story "Not configured": no `button` and no `[data-signin-graphic]` in `[data-account-screen]` |
| A1 | Signed in (row 8) | F1, F2 and the card of S1 holding S2, the `h1` with `heading`, then `p className="m-0 text-body-md" data-signed-in-as` with the copy of `signedInAs` before `{email}` through `Phrases`, one space, then `bdi className="wrap-anywhere"` holding the email (the text content equals `fill(signedInAs, { email })`; at 360 the long address breaks anywhere inside the card, "a.very.long.address.for.wrapping@e / xample-workspace-domain.co.th", measured) | Page test "signed in shows no failure": the text equals the filled string |
| A2 | Workspace and actions (rows 8, 10) | `p className="m-0 text-body-md" data-workspace` with the copy of `workspace` through `Phrases` and the name in `bdi className="wrap-anywhere"`; with an empty name the same `p` with `text-text-secondary` and `<Phrases text={workspaceUnnamed} />`. Then `form action={signOutAction} className="flex flex-col gap-3"`: `Button asChild variant="primary" size="lg" className="w-full"` around `a href={businessesHref} data-open-businesses` with `openBusinesses`, then `Button type="submit" variant="secondary" className="w-full" data-sign-out` with `signOut`. The long Thai name breaks at its words: "บริษัทพัฒนาซอฟต์แวร์ / เพื่อการออกแบบอัตลักษณ์แบรนด์และ / ผลิตภัณฑ์ดิจิทัลจำกัดมหาชน" (Thai, 360) and "บริษัทพัฒนา / ซอฟต์แวร์เพื่อการออกแบบอัตลักษณ์ / แบรนด์และผลิตภัณฑ์ดิจิทัลจำกัดมหาชน" (English, 360), measured | Play "Signed in": Tab reaches `[data-open-businesses]` then `[data-sign-out]`; the link's `href` is `/business` |

## 3. The graph list (closed)

The words and values are read, never written: every string below is an existing catalog key
(`account-copy-1` adds none for the board). Flow positions are at zoom 1 from the board's top-left
corner; widths in px.

<!-- prettier-ignore -->
| Node key (`id`) | Title key | Kind | Ports in / out (`id`: kind, label key) | Sample result | Source of each string or value | Picture and alt key | Wide x, y, width | Narrow x, y, width |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `core-idea` | `business.node.coreIdea` | knowledge | none / `out`: text, `orvCanvas.port.idea` | The brand's own idea in two lines | `orvCanvas.idea.gloss` ("A loop that does not close,\nand the dot it stays connected to." / "ห่วงที่ไม่ปิด\nกับจุดที่ยังเชื่อมต่ออยู่") | none | 48, 168, 200 | not shown |
| `logo-mark` | `business.node.logoMark` | artifact | `in`: text, `orvCanvas.port.idea` (wide only) / `out`: image, `orvCanvas.port.logo` | The real mark on a sunken tile | `Logo kind="mark"`, the catalog's mark | none | 776, 96, 168 | 16, 72, 132 |
| `color` | `business.node.color` | artifact | none / `out`: palette, `orvCanvas.port.palette` | Four swatches, 3 : 3 : 2 : 1 | `brand.signature`, `text.primary`, `surface.canvas`, `action.intent` of the neutral light set: the sample brand's violet, ink, canvas and lime (`orvCanvas.palette.*`, `PALETTES` in `orivilo-canvas.data.ts`) | none | 776, 336, 168 | 16, 248, 132 |
| `typography` | `business.node.typography` | artifact | none / `out`: type, `orvCanvas.port.type` | Its two faces, each in its own style | `orvCanvas.preview.latin` ("Latin: Inter" / "ตัวละติน: Inter"), `orvCanvas.preview.thai` ("Thai: Anuphan and Sarabun" / "ตัวไทย: Anuphan กับ Sarabun") | none | 776, 472, 168 | not shown |
| `guidebook` | `orvCanvas.node.guide` | artifact | `img`: image, `orvCanvas.port.logo`; `pal`: palette, `orvCanvas.port.palette`; `type`: type, `orvCanvas.port.type` (wide only) / none | A spread: the brand photograph and a violet cover with the mark | `IMAGES` record `brand-hero` (an `AiImageRecord`); the mark through `Logo`; the label `orvCanvas.preview.aiImage` | `/orv-274/brand-hero.webp`, 1086 by 1448, 39888 bytes; alt `orvCanvas.image.alt.brand-hero` | 984, 248, 216 | 180, 104, 132 |

One picture of the two the spec allows. Why `brand-hero`: it is the only one of the sixteen with the
brand inside the picture (the mark on the sweatshirt), so it reads as a page of this brand's
guidebook; the glass renders show the mark, which the logo mark node already shows through `Logo`.

The fixtures list of row 21 (`account.stories` `-fixtures.ts`), the visible strings of the graph in
document order, measured identical on every render:

- Wide, English: "Core idea", "A loop that does not close,", "and the dot it stays connected to.",
  "Logo mark", "Colour", "Typography", "Latin: Inter", "Thai: Anuphan and Sarabun", "Brand guidebook",
  "AI image", "React Flow", "View only", "Sample board, not your data".
- Wide, Thai: "แนวคิดหลัก", "ห่วงที่ไม่ปิด", "กับจุดที่ยังเชื่อมต่ออยู่", "สัญลักษณ์โลโก้", "สี", "ตัวอักษร",
  "ตัวละติน: Inter", "ตัวไทย: Anuphan กับ Sarabun", "คู่มือแบรนด์", "ภาพจาก AI", "React Flow",
  "ดูอย่างเดียว", "บอร์ดตัวอย่าง ไม่ใช่ข้อมูลของคุณ".
- Narrow, English: "Logo mark", "Colour", "Brand guidebook", "AI image", "React Flow", "View only",
  "Sample board, not your data". Narrow, Thai: "สัญลักษณ์โลโก้", "สี", "คู่มือแบรนด์", "ภาพจาก AI",
  "React Flow", "ดูอย่างเดียว", "บอร์ดตัวอย่าง ไม่ใช่ข้อมูลของคุณ".

"View only" / "ดูอย่างเดียว" is the board's own chip (`board.readOnly`) and "React Flow" xyflow's
credit link; both come from `CanvasBoard` (needs decision 2).

## 4. States

<!-- prettier-ignore -->
| State | What shows | Story, screenshot |
| --- | --- | --- |
| Signed out (row 1) | Board, card (mark, heading, promise, button, empty region, access line) on it | "Signed out"; `B-signed-out-{light,dark}-{th,en}-{1440,1280,360}` |
| Signing in (row 2) | The button keeps its label, the Button's spinner on the leading side, `aria-busy`, `signingIn` read by the Button's own status; nothing moves | "Signing in"; `B-signing-in-*` |
| Callback failed (row 3) | Badge "Not done", the callback line (three lines in Thai at 1280 and 360, the quoted button name kept whole) | "Callback failed"; `B-callback-failed-*` |
| Limited (row 4) | Badge, the reason, "Try again in 5 minutes." kept on one line | "Limited"; `B-limited-*` |
| Failed (row 5) | Badge, one line | "Failed"; `B-failed-*` |
| Failed with a reference (row 6) | Badge, the line, "Reference: req-7f3a" in 14 secondary | "Failed with a reference"; `B-failed-reference-*` |
| Not configured (row 7) | Card with mark, heading and line; no control, no board | "Not configured"; `B-not-configured-*` |
| Signed in (row 8) | Card with mark, heading, email line, workspace line, the way on, sign out; no board | "Signed in"; `B-signed-in-*` |
| No workspace name (row 10) | "Your workspace has no name yet." in secondary ink | "Signed in, no workspace name"; `B-signed-in-no-name-*` |
| Long values at 360 (row 13) | The long email breaks inside the card, the long Thai name at its words | `B-signed-in-long-values-{light,dark}-{th,en}-360` |
| Focus (row 14) | The Button's own focus form: border in `focus.ring`, 1 px inner line, 3 px halo | `B-focus-sign-in-*`, `B-focus-sign-in-refused-*`, `B-focus-open-businesses-long-values-*`, `B-focus-sign-out-*` |
| A picture that has not loaded (row 23) | The spread keeps its 176 px (narrow 128) height from the page box, so nothing moves; the button never waits for it | measured: 0.00 px drift between first render and every picture complete |
| Hover, pressed | The Button's recipe states; the board shows no hover (inert) | not shot (pointer states) |
| Disabled, empty, selected | Not applicable: nothing is disabled (loading is `aria-disabled` inside the Button), no list, nothing picked; no node is selected on the board | none |
| Dark | Same shapes; the board, nodes and card take their dark grounds; the swatches and the cover keep the brand's light-set colours | every `-dark-` shot |

## 5. Widths and lines, measured in the proof

<!-- prettier-ignore -->
| Measure | Value |
| --- | --- |
| Sideways scroll (`scrollWidth - clientWidth`) | 0 on all 110 renders |
| Every part inside the first 800 px (row 1), the bottom of the access line | B: 510.0 Thai and 560.9 English at 1280 by 800; 561.1 and 580.9 at 360 by 800. A: 635.3 and 686.3; 501.0 and 564.1 |
| Button drift | 0.00 px across the six signed-out states and between first render and the pictures loaded, both languages, 1280 and 360, read in page coordinates (one 1 px reading in A at 360 was the browser restoring the scroll between the two viewport readings; re-measured in page coordinates, 0.00) |
| Start edge | the card at x 400 (1440) and 320 (1280), the header logo at the same x; at 360 the card at 16 |
| The board and the parts (row 18) | B: no node box overlaps the card's box at 1280 or 1440; the graph root spans x 24 to 1256 (1280) under the card. A: the boards and parts share no x range (48 px apart) |
| Nodes shown whole | B: every node whole at 1280 and 1440. A: the guidebook 70 percent shown at 1280, whole at 1440 |
| Reduced form (row 19) | 3 nodes and 2 lines at 360, the graph's box x 16 to 344 |
| Thai phrases that break inside themselves | none, on every Thai render, at 360 (the 328 frame and the card's 278) and at 1280 and 1440 |
| Node titles that wrap | none, Thai and English, every width |
| Thai lines | Heading: "ลงชื่อเข้าใช้ ORIVILO" one line at 1280, "ลงชื่อเข้าใช้ / ORIVILO" at 360. Promise at 1280: "ลงชื่อเข้าใช้แล้วคุณจะได้เวิร์กสเปซของตัวเอง / ไว้เก็บธุรกิจและงานแบรนด์ของคุณ / ครั้งแรกระบบจะสร้างให้เอง"; at 360 it breaks first at the U+200B: "ลงชื่อเข้าใช้แล้ว / คุณจะได้เวิร์กสเปซของตัวเอง / …". Access line at both widths: "ใครมีบัญชี Google ก็ลงชื่อเข้าใช้ได้ แต่ตอนนี้ / รายงานหลักฐานแบรนด์และธุรกิจของคุณ / ยังเปิดให้เฉพาะบัญชีที่ได้รับอนุมัติ". Core idea: its two authored lines, unbroken. Typography: "ตัวละติน: Inter" on one line at 168 px |

The English lines wrap at spaces; no English break is a finding.

Focus halo against the glyph ink of the line over and under it (rule of ORV-345 E9, the halo's outer
edge at least 2 px clear). Method as design v1: keyboard focus by Tab, the tallest Thai stack
(`ขึ้นฟื้นซื้อ ฎูฏู`) laid on the neighbour's nearest line box in its own computed font, focus dropped,
ink rows read from pixels at 2x inside the halo's columns, the halo's edge the box plus 3 px.
Readings, Thai, light and dark equal:

- Sign-in button under the promise: 13.2 px at 1280, 12.2 at 360.
- Sign-in button over the access line: 24.5 at 1280, 24.0 at 360.
- Sign-in button over a refusal: the Badge box 9 px under the halo (the form's 12 px gap less 3);
  the refusal line's ink 36.0 at 1280, 35.5 at 360.
- "Go to your businesses" under the long Thai workspace name: 12.7 at 1280 and 360.

## 6. Tokens and components

Grounds `surface.canvas` (shell and the present board), `surface.card` (the card and the nodes),
`surface.sunken` (the board's hairline and dots, the result tiles); text `text.primary`,
`text.secondary`; feedback through Badge `danger`; labels through Badge `neutral`; action through
Button `primary` and `secondary`; focus `focus.ring` and `focus.halo-opacity` through the Button
recipe; the board, node, port and edge tokens through `CanvasBoard`; the swatches `brand.signature`,
`text.primary`, `surface.canvas`, `action.intent` and the cover `brand.signature` with `brand.ink`, in
the neutral light set; type `type.display.md`, `type.heading.sm`, `type.body.md`, `type.body.sm`;
shape `shape.container.radius` (Card, board), `shape.tile.radius` (result tiles),
`shape.control.radius` (Button, Badge). Components: Logo, Card, Button, Badge, CanvasBoard. No new
component, token, recipe, pair, profile or catalog entry; no emphasis or inverse card (B drops design
v1's plane: the board carries the colour). `pnpm contrast` is not affected (no token change); the
pairs are the components' own.

## 7. What composition A would change

If the owner picks A, S2 to S9, G3 to G9, N1, A1, A2 and the copy stay; these change:

1. F2 becomes a grid: `grid gap-y-8 px-4 pt-8 pb-8 @[64rem]:grid-cols-[20rem_minmax(0,1fr)] @[64rem]:gap-x-12 @[64rem]:ps-[max(1rem,calc(50%_-_20rem))] @[64rem]:pe-6 @[64rem]:pt-6 @[64rem]:pb-6`.
2. S1 is not a card: `div data-signin-parts className="flex min-w-0 flex-col gap-6 @[64rem]:pt-12"`,
   the parts on the canvas; the heading `text-display-md @[78rem]:text-display-lg` (56 px at 1280).
3. G1 is the grid's second cell: the wide form `relative hidden @[64rem]:block @[64rem]:h-[max(36rem,calc(100dvh_-_6rem))]`, the label at `absolute bottom-6 start-6`.
4. Wide positions: `core-idea` 24, 96, 192; `color` 24, 384, 192; `typography` 24, 508, 192;
   `logo-mark` 248, 120, 144; `guidebook` 424, 288, 200. The narrow form as B.
5. Row 18 holds as written; needs decision 3 falls away.

## 8. Screens to check in visual QA

On the Storybook build, each story of `account-example-1` in Thai and English, light and dark, at 360
and at the widest frame (1440 by 900): the nine states under `examples-application-account--`, plus
keyboard focus on the sign-in button (signed out and refused) and on both signed-in controls with the
long Thai name. Look for: the card on the header's start edge; every node whole and none under the
card; the core idea's line passing under the card and meeting the logo mark's port; the four lines
meeting the guidebook's three ports; the sample label on the node column's edge and clear of the
credit; the AI label under the photograph only; the swatches and cover in the same colours in both
modes; the button in the same place in every signed-out state and before and after the picture loads;
no Thai line or node title breaking inside a word; the email breaking inside the card; the focus halo
clear of the promise, the access line and the Badge; nothing in the board moving.

## 9. The proof

Rendered in headed Google Chrome (Playwright `channel: "chrome"`, `headless: false`,
`--window-position=2000,100`, its own temporary profile, scale 2) from a scratch page outside the
worktree, built once with the package's Vite and Tailwind plugins (`vite build`, no dev server) and
served as static files on port 7351, the pictures read from the worktree's
`packages/design-system/.storybook/static/orv-274/`. The page imports the design system's tokens,
fonts, boundary, locale provider and catalog, `Logo`, `Card`, `Button`, `Badge`, `CanvasBoard`,
`TrueHandles`, `Phrases` and `fixtures` from this worktree by path, redraws the shell header as
`layout.tsx` draws it, reads node titles and results from the real catalog, and sets the spec's copy
and fixtures with the U+200B escapes of ruling 1. 108 shots, the contact sheet
`ORV-347-design-r1-contact-sheet.png` and the owner's four sheets `ORV-347-r1-{A,B}-{light,dark}.png`
(1440 by 900 and 360, Thai) are in `.orivilo/runs/ORV-347/ORV-347-design-r1/screenshots/` of the main
checkout. Line breaks were read per grapheme from `Range` rectangles; animations from
`document.getAnimations()` with motion allowed and reduced. The server and the browser were stopped,
the build and the profile deleted. The reference page was opened once in its own temporary profile;
its two captures stay in the session's scratch folder.

## 10. Decided against

- **A, the stage beside.** The split sign-in template; crops the guidebook at 1280; section 7 keeps it
  buildable.
- **The graph as a picture file or a static drawing.** The spec wants the product's own board; static
  markup with the board's recipe classes is not allowed, and a picture would not follow the theme or
  the language.
- **A fitted board (`fitView`).** The wide form would draw at about 0.75, titles near 10 px.
- **The media slot (`pad: "media"`).** It rounds `.ds-node__media`, a recipe class the example may not
  name; `pad: "text"` with a `rounded-tile` result tile looks the same at this size.
- **Two pictures.** A glass render in the logo mark node would replace the real mark drawn by code
  (`signin-graphic-1` clause 3 wants code first); one picture keeps the AI label to one node.
- **More nodes (positioning, brand personality, logo type).** Positioning adds a fourth column the
  window cannot hold at zoom 1 beside the card; the personality's scales need hairlines the node-view
  scan forbids; logo type has no sample result in the catalog that differs from the mark.
- **Motion.** The engine at work is the only looping motion (DESIGN.md 3.3); a sample board at rest
  is not the engine at work.
- **A `Backdrop` ground.** The page's tinted ground needs `[data-page] > .ds-backdrop` to reach the
  foot, which only a layout change gives; the present board's own ground does the job.
- **The emphasis plane of design v1.** A violet plane beside a board full of the brand's violet would
  spend the signature twice.
- **The label on the narrow board.** It collided with the board's chip and credit at 360 (first proof
  round); under the stage it is still next to the graph (clause 2).

## 11. Needs decision

1. **Row 20's selector check meets the board's markup.** `CanvasBoard` renders its region with
   `tabindex="0"`, nodes and edges with `tabindex`, and xyflow's credit as an `a`; under G2's `inert`
   and `aria-hidden` none is reachable or exposed (measured: 0 reachable; inside the one root, which
   holds both forms, 16 elements match the selector at 1280 and 1440 and 14 at 360). Proposal: row 20's last clause reads "every element
   inside it that matches `a, button, input, select, textarea, [tabindex], [contenteditable]` lies
   inside an element with `inert`", with row 14's Tab order as the proof of reach. The other way is a
   `CanvasBoard` prop for a static board, a component API change (lane L).
2. **Row 21's closed string list and the board's furniture.** The present board shows its chip "View
   only" / "ดูอย่างเดียว" (`board.readOnly`) and xyflow's credit "React Flow". Proposal: the fixtures
   list counts both, as section 3 does; "View only" is true of the sample and helps the label. Hiding
   them needs a `CanvasBoard` prop (lane L).
3. **Row 18 and clause 6 in composition B.** In B the board's root is the ground under the card, so it
   shares the card's x range. Proposal for row 18: "no `.react-flow__node` box of the visible form
   overlaps the box of `[data-signin-parts]`, and the card is painted over the graph root"; for clause 6:
   "the graph's nodes sit beside the parts". Measured: no overlap at 1280 or 1440, Thai and English. With
   A, nothing changes.
4. **Settled from design v1, as comment 11201 rules them.** Needs decisions 1 and 2 (the U+200B values)
   are in the spec's copy; 3 (the mark) is ruling 2; 4 (the D2a guard on `[data-account-screen]`) is
   ruling 3 and row 15; 5 (B's backdrop) is moot, this B has no `Backdrop`; 6 (U+00A0) is not applied,
   ruling 4.

## Change log

- v1 (2026-12-08, task ORV-347-design): two compositions in the shell's column, A the bento pair
  recommended, no graph.
- r1 (2026-12-08, task ORV-347-design-r1): redrawn for spec v1.1. Full-width screen
  (`account-width-1`), the sample board of `signin-graphic-1` drawn by `CanvasBoard` (present, zoom 1,
  inert, two forms by container query), five nodes and one picture (`brand-hero`), compositions A (the
  stage beside) and B (the board around the card), B recommended. The emphasis plane is dropped; the
  four parts sit in one card on the header's start edge. Rows F1 to F3, S0 to S9, G1 to G9, N1, A1, A2;
  the closed graph list and its fixtures strings; three new needs decisions (rows 18, 20, 21) and
  design v1's six settled. Reference principles from the owner's named page, nothing taken from it.
