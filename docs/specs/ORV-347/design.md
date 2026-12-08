# ORV-347 design: the sign-in screen as the first node of the brand's board

Card: ORV-347. Spec: `docs/specs/ORV-347/spec.md` (its v1.2 text in the worktree is superseded and
not committed; section 10 lists what product must change). Design round r4 (task ORV-347-design-r4)
finishes round r3's direction A (commit 23348f3). The main session's judgement of r3 (ORV-347
comment 11223): A is the right idea, at the right scale, with depth; B is dropped; A showed four
pieces where the reference shows nine to eleven and none of them was the brand in use collage, the
piece that holds the sample works the owner first asked to see on this screen (comment 11208). What
stays from the earlier rulings (comment 11208): no navigation on the signed-out screen; the board is
a sample and says so; AI pictures keep an honest label; nothing new is generated; the board is not
operable; the sign-in button never waits for the board and never moves; Google is the only sign-in
method.

Builder rows are not written in this round: they follow once the owner accepts the look.

Owner sheet: `ORV-347-r4.png` (Thai, 1440 by 900 with the 360 view beside it). Against the
reference: `ORV-347-r4-against-reference.png`. Both in
`.orivilo/runs/ORV-347/ORV-347-design-r4/screenshots/` of the main checkout, with the contact sheet
`ORV-347-design-r4-contact-sheet.png` (section 13).

Round r5 (task ORV-347-design-r5) keeps r4's composition and makes every node card on the stage
glass in dark, at three strengths (section 15), after the owner said the module cards do not look
like glass yet (comment 11227). Its sheets, in `.orivilo/runs/ORV-347/ORV-347-design-r5/screenshots/`
of the main checkout: `ORV-347-r5-glass.png` (r4's opaque cards and the three strengths, labelled
'ทึบ (เดิม)', 'กระจก 1', 'กระจก 2', 'กระจก 3', the recommended one marked by a dot), `ORV-347-r5.png`
(the recommended strength at 1440 by 900 with its 360 view) and the contact sheet
`ORV-347-design-r5-contact-sheet.png`.

## 1. What changed from r3

<!-- prettier-ignore -->
| # | Point (comment 11223) | r4 answer | Evidence |
| --- | --- | --- | --- |
| 1 | Four pieces where the reference shows nine to eleven | Six pieces at 1440: the brand book cover, the sign-in node, the logo, the palette, the brand in use collage, the type node. Three whole, three bleeding off an edge, so the window reads as a crop of a larger board (section 3) | `A-signed-out-dark-th-1440` |
| 2 | The brand in use collage missing | It is the lead-out piece at the end side, 560 by 391 at zoom 1.00 (the reference's own rendered size), fed by the logo (e19) and the palette (e20), bleeding 31 px off the end edge at 1440 | `A-collage-lead-out-dark-th-1440-crop` |
| 3 | The collage's nested board drew black | Found and fixed in scratch; the cause is the stage's own style, not the canvas (section 2) | section 2 |
| 4 | The wordmark twice, side by side | The sign-in node carries the mark alone; the wordmark shows once, in the logo node (section 4) | `A-wordmark-mark-alone-dark-th-1440-crop`, `A-wordmark-lockup-decided-against-dark-th-1440-crop` |
| 5 | Empty lower fifth and top start corner | The cover fills the top start corner (bleeding off the top); the palette and the type node fill the lower fifth (the type node bleeding off the foot); the caption takes the bottom start corner | `A-signed-out-dark-th-1440` |
| 6 | At 360 the screen under the card is plain | The collage whole under the sign-in node, then the AI note and the caption | `A-signed-out-dark-th-360` |
| 7 | B | Decided against (section 11) | |

## 2. The collage's nested board: why it drew black

The collage's browser window holds a live `CanvasBoard` (the Studio's board) inside a `LiveFrame`.
That nested board fits itself once, on first measure, with xyflow's `fitView` and the padding from
`CanvasBoard`'s `freePadding`, which adds `boardCover`: how far the bottom panels and, on a board
under 480 px wide, the status line cover the board's foot, read from their boxes.

Round 3's stage style hid the status line (`.ds-board__status`) and the library credit
(`.react-flow__attribution`, a `.react-flow__panel.bottom`) with `display: none` for every board under
the stage, the nested ones too. A hidden element's box has `top` and `bottom` 0, so `boardCover`
read the whole board as covered, the padding swallowed the pane, the fit fell to the zoom floor and
put the nodes above the window's screen. Read on the render: the window's board at
`matrix(0.25, 0, 0, 0.25, 401.5, -217.75)`, nodes visible but outside its box. The reference story
draws it because nothing hides its nested status line.

Fixed in the scratch style only: each rule names the stage's own board, `.ds-board:not(.ds-board
.ds-board)`, and its direct children. The window's board then fits at 0.692 and draws its graph
(`A-collage-lead-out-dark-th-1440-crop`). This settles needs decision 2b: the board option that drops
the status line and the credit must drop them on its own board only, never on a board nested in one
of its nodes; or `boardCover` skips an overlay with no box. Either is the smallest change; the first
needs nothing in the canvas example.

## 3. The stage: the finished composition

**Ground.** As r3: the `Backdrop` in dark mode, its ground `backdrop.ground` (`gray.950`), its
violet glow `backdrop.glow-start` at the top start and its lime glow `backdrop.glow-end` at the bottom
end. One board, no ground or frame of its own, its dot grid straight on the backdrop. Always dark.

**One board, one zoom.** Zoom 1.00 at 1280 and up, the reference's own scale. At 360 the zoom that
draws the collage whole across the content width: (360 - 32) / 560 = 0.586.

**The pieces at 1440 by 900** (node boxes read from the DOM, screen px; text is the smallest own
reading text of the node, computed size times its on-screen scale):

<!-- prettier-ignore -->
| Piece | Node id in the example | Box at 1440 (x, y, w, h) | Where it bleeds | Pictures it loads | Smallest own text |
| --- | --- | --- | --- | --- | --- |
| Brand book cover | `bb-cover` | 39, -61, 360, 243.8 | Off the top by 61 px: its header and the cover's lockup band leave the window, the glass and the title stay | `glass-hero.webp` (script render) | 12.8 |
| Sign-in node | `signin` (stage node) | 39, 305, 392, 285 | None | None (the G is SVG in the page) | 12.9 |
| Logo | `l-logo` | 495, 115.5, 360, 322 | None | None (drawn) | 12.8 |
| Palette | `c-pal` | 495, 501.5, 360, 276.1 | None | None (drawn) | 12.7 |
| Brand in use collage | `u-board` | 911, 279.5, 560, 390.8 | Off the end edge by 31 px (the photograph's last fifth) | `scene-phone.webp`, `brand-hero.webp`, `scene-card.webp`, `scene-lockup-card.svg`, `scene-sign.webp`, `scene-lockup-sign.svg` | 12.8 |
| Type | `t-type` | 911, 791, 360, 125.2 | Off the foot by 16 px, under the glyphs | None (drawn) | 13.1 |

**Positions.** Columns from the sign-in card's start edge at 40 px (the part's start `3.5rem` less
the node pad), the part 22.5rem wide (node 392): the logo and palette column at card + 64, the
collage and type column at that column + 360 + 56. The logo at `hc - 331` and the palette at
`hc + 55` (`hc` the card's signed-out mid height), as r3; the collage at `hc - 167`. The cover and the
type node are set from the window's height so their cut stays clean: the cover's top at -60 px, the
type node's top at the window's height less 108 px.

**Edges.** Four, each from a port on screen to a port on screen: s1 (sign-in to the logo's idea
port), s2 (sign-in to the palette's reasons port), e19 (logo to the collage), e20 (palette to the
collage). The example's e21 (type to the collage) is left out: from the type node's end port it would
run back across the collage. The cover's profile port and the type node's port show with no edge, as
the board shows an unconnected port.

**Each picture once.** Seven picture files at 1440, each drawn once; no picture repeats across
pieces.

**Weight.** 1440 and 1280: `brand-hero.webp` 39888, `glass-hero.webp` 45140, `scene-card.webp`
25906, `scene-lockup-card.svg` 1105, `scene-lockup-sign.svg` 1111, `scene-phone.webp` 10944,
`scene-sign.webp` 16098, total 140192 bytes. 360: the same without `glass-hero.webp`, 95052 bytes.
Read from the page's requests, sizes from the static folder.

**Chrome, operability, motion.** As r3: no header, dock, zoom controls, status line, read-only chip,
minimap or credit on the stage's board; each board in `inert` and `aria-hidden`; 4 focusable elements
on every render (the two language buttons, one disabled, the home link, the sign-in button); 0
running animations at rest, 1 while signing in (the Button's spinner).

## 4. The small faults, settled

- **The wordmark twice.** Two ways were drawn at 1440 and judged by the crop. Kept: the sign-in node
  carries the mark alone (`Logo kind="mark"`, 32 px, the home link named "ORIVILO home"), so the
  wordmark shows once, large, in the logo node 64 px to its end. Decided against: the lockup in both
  (`A-wordmark-lockup-decided-against-dark-th-1440-crop`): two "orivilo" words of the same weight at
  nearly the same height, about 440 px apart, read as a repeat. Moving the logo node instead does not work:
  its wordmark is at its foot, so its card would have to end above the sign-in card, off the top.
  Swapping the logo and the palette crosses e19 and e20 in the 56 px gap before the collage.
- **The glow against the lead-out piece.** The Backdrop's glow is unchanged (no new value). It sits
  at the top start behind the cover and the sign-in node; the collage's saturated violet answers it
  at the end side, across the window's diagonal, and the lime glow at the bottom end lies under the
  type node. The sign-in node stays the one light shape there: the white button is the brightest
  area in the start half.
- **The caption.** Moved to the bottom start corner (24 px from the foot, at the card's start edge),
  since the type node now bleeds off the foot at the end side; nothing else sits there, and it reads
  after the sign-in. `text.body-sm` in `text.secondary`.
- **The AI note.** Carried by the collage itself at desktop widths: the example's own foot line on
  the piece, the badge "Mockups" / "ม็อกอัป" and "The real mark and screens on AI scenes" /
  "โลโก้และหน้าจอจริงวางบนฉากจาก AI", 12.8 px rendered at 1440. At 360 that line falls to 7.6 px, so
  the page repeats it as text under the collage (section 6).

## 5. The sign-in part

As r3, with two changes: the mark alone above the heading (32 px, then 16 to the heading's own top
pad), and the part 22.5rem wide (from 25rem) so the collage keeps its photograph in view at 1440.
Order: the mark (the home link), the heading `text-display-md`, the brand's line `text-body-md`
secondary, 32, the Google button `lg` with Google's G, the refusal region 12 under the button. The
card's inner padding is 32 on every side (16 of the part and the node's own 16); at 360 the part's
padding is 12 and the node pad 9.4.

**Copy (`account.*`).**

<!-- prettier-ignore -->
| Key | English | Thai | Note |
| --- | --- | --- | --- |
| `signInHeading` | Sign in | เข้าสู่ระบบ | No product name |
| `brandLine` (new) | Make intent tangible. | Make intent tangible. | The brand book's own line, set in English in both languages; `lang="en"` |
| `signInWithGoogle` | Continue with Google | ดำเนินการต่อด้วย Google | Needs decision 4 |
| `signingIn` | Opening Google sign-in | กำลังไปหน้าเข้าสู่ระบบของ Google | Kept |
| `startNode` (new) | Start | เริ่มต้น | The node title |
| `intentPort` (new) | Your intent | ความตั้งใจของคุณ | The port name (the board is hidden from the tree) |
| `stageCaption` (new) | Sample work from the ORIVILO brand | ตัวอย่างงานของแบรนด์ ORIVILO | Section 6 |
| `home` | ORIVILO home | ORIVILO หน้าแรก | The mark's link name |
| `problem`, `callbackFailed`, `failed`, `limitReason`, `limitRetry`, `reference` | Kept from r3 | Kept from r3 | |

The 360 AI note composes the example's catalog strings `orvCanvas.use.badge` and
`orvCanvas.use.noteShort` with ": " (no new string).

**Lines measured** on every render: the heading, the line and the button one line each in both
languages at every width; the Thai callback line "เข้าสู่ระบบด้วย Google ไม่สำเร็จ / กด
"ดำเนินการต่อด้วย Google" เพื่อลองอีกครั้ง" at 1440, 1280 and 360; the English "Google sign-in did
not finish. Press / "Continue with Google" to try again."; the Thai limit "มีการเข้าสู่ระบบจากเครือข่ายนี้ถี่เกินไป
/ ลองใหม่ได้ในอีก 5 นาที" at 360. No phrase broken inside itself.

**The Google button.** As r3 section 5: our `Button` primary `lg` with Google's standard colour G,
20 px, the label from Google's approved texts; one step from Google's Neutral theme in fill and face
(needs decision 4).

## 6. Honest labels and captions

The board is a sample: the caption `stageCaption` says so in the page's language, in page text a
screen reader reads. Four of the seven pictures are made with AI (`brand-hero`, `scene-card`,
`scene-sign`, `scene-phone`; the two lockup SVGs are the real mark laid on them; `glass-hero` is a
script render). They sit only inside the collage, and the collage carries the example's own AI line
on its foot at desktop widths. At 360 the page adds that line as text under the collage, before the
caption: "Mockups: The real mark and screens on AI scenes" / "ม็อกอัป: โลโก้และหน้าจอจริงวางบนฉากจาก
AI". No pill, no Badge on the stage. Node titles come from the example's catalog in the page's
language; the Latin left on the Thai page is ORIVILO, Google, Intent Engine, "v1.6", the hex values,
the brand's line and the art inside the collage's screens.

## 7. 360 by 800

The language switch at the top end; the sign-in node at 62 px, card 328 by 263 (351 with a
refusal), its header "เริ่มต้น" at 13 px; 48 px under it the collage whole, 328 by 229 at zoom 0.586,
every tile in view, the photograph whole; then the AI note and the caption. No sideways scroll on
any render. Page height 800 signed out; 804 in English with a refusal (4 px of vertical scroll). The
sign-in node's port and the collage's ports show with no edge. The collage's own text renders at 7.6
px and its art text at 1.6 px: at this width it is a picture, and the page text under it carries its
words.

## 8. What stays, re-measured

- **Benchmark (r2, seventeen screens).** No product navigation; creative tools show their own output
  large; "Continue with Google"; Thai sites say เข้าสู่ระบบ; the language switch at a corner.
- **States.** Signed out, signing in, callback failed, limited, failed, failed with a reference, not
  configured, signed in, signed in with no workspace name; the not-configured and signed-in views
  have no board and keep the shell header.
- **Refusal region.** `role="status"`, polite, mounted empty, one `Badge` `danger` and its line 12 px
  under the button. The card grows downward; the other pieces keep their place.
- **The button never moves.** Drift 0.00 px between the first render and every picture loaded, on all
  17 renders. Button top per width, the same in every state rendered: 509.2 at 1440 (signed out,
  signing in, callback failed, focus), 459.2 at 1280 (signed out, callback failed, failed with a
  reference, focus with a refusal), 255.2 at 360 (signed out, callback failed, limited, focus). The
  part is anchored by its top, so a refusal grows it downward.
- **Focus.** The Button's own form, the `focus.ring` line with its halo, on the light button
  (`A-focus-dark-th-1440`, `A-focus-dark-en-360`, `A-focus-refused-dark-th-1280`).

## 9. Tokens and components

`Backdrop` (dark), `DesignProfileBoundary` (dark), `CanvasBoard` through the canvas example, `Logo`
`mark`, `Button` primary `lg` with `iconLeading` and `ghost` `sm`, `Badge` `danger`, `Phrases`; type
`type.display.md`, `type.body.md`, `type.body.sm`; text `text.primary`, `text.secondary`. In r4 no new
token, recipe, pair or shared component; two changes outside the screen (needs decision 2). The
glass of r5 adds a contract change, stated in section 15 (needs decision 11).

## 10. Spec lines that must change

Against the spec text in the worktree (v1.2), for product:

1. **`signin-screen-1`.** Part 1 becomes the mark alone (`Logo kind="mark"`, 32 px) as the home
   link "ORIVILO home", then the heading `account.signInHeading`; part 2 the brand line
   `account.brandLine`; part 3 the button "Continue with Google" / "ดำเนินการต่อด้วย Google" with
   Google's G; part 4 (the access line) removed. The part is 22.5rem wide at desktop widths.
2. **Rows 1 to 6, 9 and 14.** The quoted copy follows section 5; row 14's tab order: the language
   buttons, the home link, the sign-in button; nothing inside the board.
3. **`account-width-1` and the shell.** The signed-out view shows no shell header, is always dark and
   fills the window with the `Backdrop` ground; the header moves into a route group; the signed-in
   and not-configured views keep the shell and the system mode.
4. **Row 12.** The signed-out stories are dark in both modes; the others keep both modes.
5. **`signin-graphic-1` clause 1.** The graph: the example's `bb-cover`, `l-logo`, `c-pal`,
   `u-board` and `t-type` at zoom 1.00 at the stage positions of section 3, the example's edges e19
   and e20 (e21 left out), the sign-in node and its edges s1 and s2; at 360 the sign-in node and
   `u-board` at the zoom that fits the content width.
6. **Clause 2 and row 21.** The visible strings: the example's node titles and bodies, the collage's
   own AI line, `account.stageCaption`, and at 360 the AI note under the collage.
7. **Clause 3 and row 24.** Seven pictures at 1280 and up (140192 bytes), six at 360 (95052),
   copied to `apps/web/public/orv-274/` by a recorded step; four of them made with AI, all inside the
   collage, which carries its own AI line.
8. **Clause 6.** "The sign-in part sits on the sign-in node's slot; no other node box overlaps it or
   the language switch or the caption."
9. **Clauses 4 and 10.** `inert` stays; the account example composes the canvas example's stage
   export with an edge filter; `CanvasBoard` takes the ground and furniture option, scoped to its own
   board (needs decision 2).
10. **Row 13.** At 360 the reduced form is the sign-in node and the collage, both whole, then the AI
    note and the caption.
11. **Lane.** L: the component API change of needs decision 2 and AI pictures on the screen.
12. **`signin-graphic-1`, the glass (r5, if needs decision 11 is accepted).** "Every node card of
    the stage's own board is glass in dark: `node.bg` at `elevation.glass.stage-opacity` (0.40),
    blur 20 px, saturate 1.4, the `stage` rim on the border area; the pictures inside the nodes and
    the sign-in button stay opaque; a node of a board nested in a node keeps its own ground. The
    Backdrop's violet glow is centred at 24% 56% on this screen. Under reduced transparency, and
    where the browser cannot blur or clip a background to the border area, every card is solid
    `node.bg`." A new acceptance row: the `TRANSLUCENT_RULES` entry of section 15 passes in dark.
    Lane stays L (a semantic token, a rim kind, a contrast rule and the Backdrop's API).

## 11. Decided against

- **B, one lead piece.** The sign-in part floats without a home in an empty half (comment 11223).
- **The lockup on the sign-in node beside the logo node's lockup.** Section 4.
- **Moving or swapping the logo node to part the two wordmarks.** Section 4.
- **The collage bleeding further (r3's variant at gap 72).** At 1440 it cut the photograph away; the
  narrower part and gaps of 64 and 56 keep four fifths of it.
- **The type node at the bottom start.** Its edge to the collage would run under the palette; the
  bottom start keeps the caption and clear ground under the sign-in.
- **The reasoning nodes (`l-build`, `c-prop`) above and below the sign-in node.** Probed: they
  repeat the mark again (`l-build`) and crowd the sign-in into the middle of a column.
- **Zoom below 1.00 to fit more pieces.** Node text under 12 px.
- **The light signed-out screen, the access note, ลงชื่อเข้าใช้, an AI pill across the stage.** As r3.

## 12. Screens to check in visual QA

On the Storybook build of `Examples/Application: Account`, the signed-out stories, Thai and English,
dark, at 360 by 800, 1280 by 800 and 1440 by 900: one ground to every edge, one dot grid, no board
frame; the glow at the top start; the sign-in part exactly on its node's card with no seam; the mark
alone on the card and the wordmark once on the logo node; the collage's window screen drawing its
graph (not black); the cover cut above its lockup band and the type node cut under its glyphs, no
clipped glyph at any edge; every edge from a port on screen to a port on screen; nothing under the
language switch or the caption; the heading one line, its Thai stack clear; the button with the G,
one line, at the same place in every signed-out state; focus on the language button, the home link
and the sign-in button with the halo clear; at 360 the sign-in, the whole collage, the AI note and
the caption, no sideways scroll; nothing moving at rest.

With the glass of r5: every stage card shows the violet glow through it where the glow lies behind
it, with a lighter rim at the top; no card shows the dot grid through it (blurred away) while the
grid shows around it; the pictures inside the cards, the sign-in button and the collage's nested
board are unchanged and opaque; no card of the nested board is glass; with reduced transparency
emulated, every card is solid `node.bg`, as r4.

## 13. The proof

Rendered in headed Google Chrome (Playwright `channel: "chrome"`, `headless: false`,
`--window-position=2000,100`, a temporary profile, scale 2, reduced motion) from a scratch page built
once with the design system's Vite and Tailwind plugins (no dev server), served as static files on
127.0.0.1:7384, pictures from the worktree's `.storybook/static/orv-274/`. The page composes the real
`Backdrop`, `Logo`, `Button`, `Badge`, `DesignProfileBoundary`, `LocaleProvider` and `Phrases`, and
the r3 scratch copy of `orivilo-canvas.tsx` with its `OriviloStage` export plus an edge filter
(`dropEdges`); the scratch style stands in for the board option of needs decision 2, scoped to the
stage's own board (section 2). The hue-less greys of ORV-348 are applied in the scratch style, as r3.
Sizes and text from the DOM, line breaks per grapheme, animations from `document.getAnimations()`,
picture requests from the page and bytes from the static folder. 25 shots in
`.orivilo/runs/ORV-347/ORV-347-design-r4/screenshots/` of the main checkout, with the contact sheet,
the sheet against the reference and the owner sheet. The server and the browser were stopped, the
build and the profile deleted.

r5 reused r4's page and scripts on 127.0.0.1:7391 with two scratch additions, applied by query: the
node glass (section 15, a style on the stage's own `.ds-node`) and the glow centre (a style that
restates the Backdrop's gradient with only the centre changed). Reduced transparency was emulated
through the DevTools protocol (`prefers-reduced-transparency: reduce`), a browser without
backdrop-filter by its fallback values. 21 shots and three sheets in
`.orivilo/runs/ORV-347/ORV-347-design-r5/screenshots/`; the contrast measures of section 15 from the
render; the server and the browser stopped, the build and the profile deleted.

## 14. Against the reference

Sheet `ORV-347-r4-against-reference.png`: the reference story (dark, 1440 by 900, dock jump 04 In
use, zoom 1.00) and r4 in English at 1440 by 900, at the same pixel scale.

- **Count.** The reference shows 11 pieces in view, 3 of them whole (the logo, the type node, the
  collage) and 8 slivers at the two edges. r4 shows 6, 3 whole and 3 cut by an edge, each cut piece
  with most of its face in view.
- **Verdict: about as rich, not denser.** The pieces that carry the reference's richness are all
  here, at its scale: the collage at the same size with its window, phone, home screen, card, sign
  and photograph, the logo, and the type node; r4 adds the glass cover, the palette, the glow and one
  ground, and loses the page header and dock. Read as a picture it holds as much sample work as the
  reference view.
- **Still weaker.** Fewer pieces and fewer lines (4 edges; the reference view shows lines into and
  out of nearly every piece, among them the dotted history line and the long type line); no
  reasoning column at the start edge, where the sign-in node stands; clear ground at the top end
  (the language switch's corner) and under the sign-in card; at 1280 the collage shows only its
  first 369 px and the photograph leaves the window.

## 15. The node cards as glass (r5)

**Why r4 is flat.** DESIGN.md section 3.3 makes a card placed on the Backdrop glass in light only and
opaque in dark, and a node body is solid in both modes (only the Note card and the node header frame
are glass). The stage is always dark, so every piece of r4 is an opaque `node.bg` card (`surface.card`,
gray.800 #1E1E1E) on gray.950.

**Construction (no new effect).** The Note card's and the top panel's, as written in `recipes.css`:
the node's own ground `node.bg` mixed with transparent at a share
(`color-mix(in srgb, ground calc(share * 100%), transparent)`), set as `--_g`;
`backdrop-filter: blur(elevation.glass.blur) saturate(elevation.glass.saturate)`, 20 px and 1.4; the
rim on the border area only (`--_rim-box: border-box border-area`) from the `float` rim's colour
(white) at a share per strength; solid `node.bg` under `prefers-reduced-transparency: reduce` and
where the browser cannot blur or clip a background to the border area. Only the share and the rim's
share change between strengths. Applied to the six nodes of the stage's own board (the sign-in node,
the cover, the logo, the palette, the collage, the type node), never to a node of the board nested in
the collage. The pictures inside the nodes stay opaque (the cover's page, the logo's media well, the
palette's swatches, the collage's tiles and window), and the sign-in button stays solid. A node on a
present board carries its name above the card, on the backdrop, so the text on glass is: the sign-in
heading, the brand line and the refusal line; the palette's sentence; the collage's AI line; the type
specimen; and the port marks on the cards' sides.

**What sits behind the cards.** The Backdrop draws its violet glow centred at 8% 0% of the window; at
1440 that lies behind the cover alone, and a glass card on gray.950 only turns darker
(`G2-glass-glow-in-place-signed-out-dark-th-1440`, `G3-glass-glow-in-place-signed-out-dark-th-1440`).
For G1 to G3 the glow's centre moves to 24% 56% (at 1440 by 900: x 346, y 504, inside the sign-in
card), with its colour, share (0.40), size (70% by 90%) and fade (transparent at 62%) unchanged; the
lime glow stays at the bottom end. Behind each card then: the sign-in card, the glow's core; the logo
and the palette, its middle; the cover and the collage, its fringe; the type node, the lime glow at
0.07 and the ground. The dot grid (`canvas.grid`, gray.700) runs under every card and the 20 px blur
dissolves it: it shows around a card and not through it, the frosted cue the 2x crops show. No edge
runs behind a card: each edge leaves from a port on a card's side (e21, which would cross the
collage, stays out as in r4). The grid "plainly visible through the cards" is not reachable with the
blur token; it would need a smaller blur, a new value, so it is not drawn.

**The three strengths** (1440 by 900, dark, Thai; blur 20 px and saturate 1.4 for all three; the
crop is the sign-in card's top end corner at 2x):

<!-- prettier-ignore -->
| Strength | Card share in dark | Rim (top, foot), white at | Lowest text, measured | Lowest text, worst backdrop | Lowest non-text, measured | Lowest non-text, worst backdrop | What shows through | Shots |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R4, opaque | 1.00 | 0.10, 0.03 (`rim.container`) | 7.01, `text.secondary`, the collage's AI line on #1E1E1E | 7.01 | 6.81, `port.type`, the type node | 8.36 | Nothing | `R4-opaque-signed-out-dark-th-1440`, `R4-opaque-card-edge-dark-th-1440-crop` |
| G1, subtle | 0.88 (`opacity.glass-dark`, today's `elevation.glass.opacity` in dark) | 0.16, 0.04 (`rim.float`, the Note card's) | 7.02, `text.secondary`, the brand line | 6.89, `text.secondary` over a grid dot | 6.07, `port.type` beside the type node's rim | 8.21 on the card; 4.94 on the rim's top stop | A faint violet cast on the sign-in card; at the sheet's size it reads as the opaque card | `G1-glass-signed-out-dark-th-1440`, `G1-glass-card-edge-dark-th-1440-crop` |
| G2, medium | 0.60 (`opacity.glass-panel`, the light top panel's) | 0.24, 0.06 (`opacity.24`, `opacity.6`) | 7.08, `text.secondary`, the brand line | 6.59, the same pair | 5.32, `port.type`, the type node | 7.86 on the card; 3.57 on the rim's top stop | The glow as a violet wash in the sign-in card's lower end and the palette's foot; the cards still read as dark planes | `G2-glass-signed-out-dark-th-1440`, `G2-glass-card-edge-dark-th-1440-crop` |
| G3, clear | 0.40 (`opacity.40`) | 0.30, 0.08 (`opacity.30`, `opacity.8`) | 6.99, `text.secondary`, the brand line on rgb(42, 19, 63) | 6.38, the same pair | 4.70, `port.type` beside the type node's rim on rgb(70, 71, 67) | 7.61 on the card; 2.84 on the rim's top stop | The glow's colour and its falloff across the sign-in, logo and palette cards; a clear pane held by its rim | `G3-glass-signed-out-dark-th-1440`, `G3-glass-card-edge-dark-th-1440-crop` |

- **Measured** is read from the render: the page drawn once as is and once with every text, port mark
  and edge transparent; the worst pixel of that second render inside each text's box, and in a 3 px
  ring around each port mark (pictures inside the card left out), gives the pair's exact ratio. Text
  on its own fill (the Badge, the button) is not on glass and not counted. `text.primary` pairs are
  14.7 or more at every strength.
- **Worst backdrop** is the `TRANSLUCENT_RULES` computation: the card ground at its share over the
  backdrop ground, each glow at its share over the ground, the same two glows after saturate(1.4),
  and an unblurred grid dot (gray.700), the lowest kept. At G3, `text.secondary`: 8.03 on the ground,
  6.84 on the violet glow, 6.65 on the saturated violet glow, 7.39 on the lime glow, 6.38 on a grid
  dot. The grid dot is the conservative case: the blur averages it into the ground.
- **Floors.** All three keep text at 4.5 and the kept non-text pair (the port mark on the card's
  ground) at 3.0 on this stage. The port on the rim's top stop is a rim reading (`RIM_RULES` reports
  rims with no floor): G3's 2.84 is under 3.0 in that conservative case; the ports sit on the cards'
  sides, between the rim's two stops, and the render reads 4.70 there.
- **Under reduced transparency** each strength is solid `node.bg` with its rim on the border box:
  r4's card face with the strength's rim share (`G3-reduced-transparency-signed-out-dark-th-1440`);
  the text pairs are r4's, 7.01 lowest. **Without backdrop-filter or border-area clipping**, the same
  solid card (`G3-no-backdrop-filter-signed-out-dark-th-1440`). The moved glow stays in both.
- **On every node body** (the `BOARD_SET` backdrops, black and white included, since a node on an
  edit board can sit over another node, a picture or the light board): `text.secondary` over white is
  4.86 at G1, 1.86 at G2 and 1.04 at G3; `port.type` 5.79, 2.21 and 1.24. G2 and G3 can never be
  the node body on every board; G1 is the share the Note card already has.

**Recommendation: G3.** By eye it is the only strength that reads as glass at the delivered size
(`ORV-347-r5-glass.png`): the glow's colour and falloff pass through the sign-in card and the two
cards beside it, the rim draws the pane, and the dot grid stops at its edge. G1 reads as r4's opaque
card and G2 as a dark card with a violet wash. Against the reference direction (`uil-glass-1`: tonal
layers, gradient rims, frosted panels) G3 is the frosted panel. By the measures it holds text at
6.38 and the kept non-text pair at 7.61 over the worst backdrop of this stage. Its costs: it needs
the glow moved (with the glow in place G3 is only a darker card), its rim's top stop reads 2.84
against a port in the conservative case, and where no glow sits (the type node, the collage's foot)
the card is a shade darker than r4's and is held by its rim.

**The recommended strength, re-read** (`G3-glass-*`): the button's top at 509.2 at 1440 (signed out
in Thai and English, signing in, callback failed, focus), 459.2 at 1280, 255.2 at 360 (signed out
in Thai and English, signing in, callback failed), drift 0.00 on every render, the same as r4. No
sideways scroll; the page 800 tall at 360; the heading and the button one line; the Thai callback
line on two lines as r4; 4 focusable elements; 0 running animations at rest, 1 while signing in. At
360 the sign-in card shows the glow in its lower half, and the collage's foot line on glass reads
7.14.

**The contract change G3 needs.** Scope: a value for the nodes of a board drawn on the Backdrop (the
stage, through the board option of needs decision 2b), not every node body (the impact above), and
not every card on the backdrop (the Card, Table and TopNavigation top panels stay opaque in dark as
DESIGN.md section 3.3 says; their own dark pairs, `text.tertiary` and `feedback.danger.fg` on the
Table among them, are not measured here).

1. Semantic `elevation.glass.stage-opacity` (new): light `{opacity.100}` (no light stage is drawn),
   dark `{opacity.40}`. An existing primitive.
2. Semantic rim kind `rim.stage` (new): `start` `{color.white}` at light `{opacity.90}`, dark
   `{opacity.30}`; `end` `{color.white}` at light `{opacity.30}`, dark `{opacity.8}` (the light
   values are `rim.panel`'s). Existing primitives. `RimKind` gains `stage`; `RIM_RULES` gains
   `{ kind: "stage", ground: "surface.card", on: ["backdrop.ground"] }`, reported with no floor.
3. Component tokens in `node` (new): `stage-opacity` `{elevation.glass.stage-opacity}`, `stage-blur`
   `{elevation.glass.blur}`, `stage-saturate` `{elevation.glass.saturate}`, `stage-rim-start`,
   `stage-rim-start-opacity`, `stage-rim-end`, `stage-rim-end-opacity` from `rim.stage`. The ground
   stays `node.bg`.
4. Recipe: one rule for the stage board's own `.ds-node` (scoped by the attribute of decision 2b and
   `:not(.ds-board .ds-board .ds-node)`), written as the Note card's rule (`--_glass`, `--_g`, the
   four rim properties, the backdrop-filter) with its reduced-transparency and
   `@supports not ((backdrop-filter: blur(1px)) and (background-clip: border-area))` blocks, placed
   before the hover, selected and error edges; its selector joins the glass hosts of the
   `@supports (background-clip: border-area)` block after the rim rule.
5. Backdrop: the violet glow's centre becomes a local `--_glow-start-at` (default `8% 0%`), and
   `Backdrop` gains a prop that sets it to `24% 56%` on this screen (a component API change; the
   value has no token today, as `8% 0%` has none).
6. `TRANSLUCENT_RULES` gains one entry: member "Node on the stage"; `fg` `text.primary` and
   `text.secondary` at `TEXT`, `port.text`, `port.image`, `port.palette`, `port.type` and
   `port.profile` at `UI`; `surface` `surface.card`; `opacity` `elevation.glass.stage-opacity`;
   `backdrops` the three of `PANEL_BACKDROPS` plus `canvas.grid`; `modes` dark only. Naming
   `canvas.grid` as a backdrop covers it, so its `EXEMPT` entry goes (`staleExemptions` fails
   otherwise). The rule reads tokens and has no filter step; the saturate
   step moves the violet glow pair from 6.84 to 6.65 at G3, above the floor.
7. DESIGN.md section 3.3 (Depth) gains one sentence: the nodes of a board drawn on the Backdrop are
   glass in dark at `elevation.glass.stage-opacity` with the `stage` rim, and the Backdrop's glow
   centre can move.

Impact: the account example's signed-out stage, and any later screen that draws the 2b board on a
Backdrop. No existing token value changes; the Note card, the node header frame, the top panels and
every edit or present board elsewhere are untouched; the port pairs of `pairs.ts` keep their solid
reading. Lane L (a semantic token, a rim kind, a contrast rule, the Backdrop's API).

## 16. Needs decision

1. **The look as a whole.** r4 as drawn (sections 3 and 14). Default: accept.
2. **Two changes outside the screen.** (a) The canvas example exports `OriviloStage` (the example's
   nodes at stage positions with its edges, minus a named list, plus stage nodes such as `signin`, at
   a fixed view, no header or dock); (b) `CanvasBoard` takes an option that draws no ground, frame
   or radius and drops the read-only chip, the status line and the library credit on its own board
   only, never on a board nested in one of its nodes (section 2; a component API change, lane L).
   Default: both.
3. **The brand line in Thai.** The brand book sets "Make intent tangible." in English in both
   languages. Default: the English line.
4. **The Google button.** Our `Button` primary with the G against a button in Google's own colours
   and face; the Thai "ดำเนินการต่อด้วย Google" to be confirmed against the Google-rendered button;
   the G's SVG from Google's `signin-assets.zip` as a recorded asset. Default: our Button with the G
   from the bundle, the Thai confirmed by the builder, before G2.
5. **The signed-out screen always dark.** Default: yes.
6. **The language switch at the top end corner.** Default: kept.
7. **The new Thai strings.** "เริ่มต้น", "ความตั้งใจของคุณ", "ตัวอย่างงานของแบรนด์ ORIVILO".
   Default: as written.
8. **The mark alone on the sign-in card.** Against the lockup (section 4). Default: the mark alone.
9. **AI pictures on the sign-in screen.** Four AI pictures inside the collage, labelled by its own
   line (and by page text at 360), as the owner's request for the sample works implies. Default: yes.
10. **1280 crops the photograph.** At 1280 the collage shows its window, phone and the card and sign
    scenes, not the photograph. Default: accept; the alternative is a 1280 layout that drops the
    cover and moves the collage up a column (not drawn).
11. **The node cards as glass (r5).** G3: every stage card at 0.40 in dark with the `stage` rim
    (0.30, 0.08), the violet glow centred at 24% 56%, scoped to the stage's own nodes, with the
    contract change of section 15 (a new semantic share, a new rim kind, a node recipe rule, a
    `TRANSLUCENT_RULES` entry, a Backdrop prop). Alternatives: G2 (0.60, the same change with other
    values), G1 (0.88, reads as opaque), or r4's opaque cards (no change). A wider scope, every top
    panel glass in dark, is a separate decision not measured here. Default: G3, stage only.

## Change log

- v1 (2026-12-08, task ORV-347-design): two compositions in the shell's column, no graph.
- r1 (2026-12-08, task ORV-347-design-r1): a sparse five-node sample board; rejected (comment 11208).
- r2 (2026-12-08, task ORV-347-design-r2): the prototype board cropped beside a panel or under a
  card; a benchmark of seventeen sign-in screens; rejected ("neither design works").
- r3 (2026-12-08, task ORV-347-design-r3): A, the sign-in as the first node, and B, one lead piece;
  one ground; the short sign-in part; A judged right but sparse, B dropped (comment 11223).
- r4 (2026-12-08, task ORV-347-design-r4): A finished. The collage's black window traced to the
  stage style hiding nested boards' status lines and fixed by scoping (section 2); six pieces at the
  reference scale, the collage as the lead-out piece bleeding off the end edge, the cover off the
  top and the type node off the foot; the mark alone on the sign-in card; the caption at the bottom
  start; the AI note on the collage and, at 360, under it; 360 with the collage whole; drift, focus
  and lines re-measured; the weight 140192 bytes; B moved to decided against; ten decisions.
- r5 (2026-12-08, task ORV-347-design-r5): r4's composition with every stage node card as glass in
  dark at three strengths (0.88, 0.60, 0.40) built as the Note card is, the violet glow moved to
  24% 56% so it passes behind the cards, text and port marks measured from the render and over the
  worst backdrop, reduced transparency and the no-blur fallback shown; G3 recommended, stage only,
  with its contract change (section 15, needs decision 11, spec change 12).
