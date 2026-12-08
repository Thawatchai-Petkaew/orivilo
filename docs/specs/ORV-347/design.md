# ORV-347 design: the sign-in screen on one ground with a few large pieces of the board

Card: ORV-347. Spec: `docs/specs/ORV-347/spec.md` (its v1.2 text in the worktree is superseded and
not committed; section 10 lists what product must change). Design round r3 (task ORV-347-design-r3)
replaces round r2 (commit 52797e8), which the owner rejected on 2026-12-08 ("neither design works;
review them yourself from the picture"). The main session's twelve review points and rulings are on
the card (ORV-347 comment 11223); section 1 answers each one. What stays from the earlier rulings
(comment 11208): no navigation on the signed-out screen; the board is a sample and says so; AI
pictures keep an honest label; nothing new is generated; the board is not operable; the sign-in
button never waits for the board and never moves; Google is the only sign-in method.

Builder rows are not written in this round: they follow once the owner accepts a look.

Owner sheets: `ORV-347-r3-A.png` and `ORV-347-r3-B.png`. Against the reference:
`ORV-347-r3-against-reference.png`. All in `.orivilo/runs/ORV-347/ORV-347-design-r3/screenshots/` of
the main checkout, with the contact sheet `ORV-347-design-r3-contact-sheet.png` (section 13).

## 1. The twelve review points, answered

<!-- prettier-ignore -->
| # | Point (comment 11223) | A, the sign-in as the first node | B, one lead piece | Evidence |
| --- | --- | --- | --- | --- |
| 1 | A and B were one idea | The sign-in is a node of the graph: a node header, the board's own card and rim, an output port and two edges to the logo and the palette, which feed the book covers. Signing in reads as the first step of the flow | A poster: the brand book cover with the glass mark at 1.70 times its board size in the glow, two specimens under it, the sign-in alone on the ground at the end. No edges | `A-signed-out-dark-th-1440`, `B-signed-out-dark-th-1440` |
| 2 | A form beside a screenshot, a flat dark slab | No slab. The whole window is one ground (section 3). The sign-in card is the board's own node card, among the other nodes | No slab. The sign-in sits on the bare ground with clear space; the lead and the specimens sit on the same ground | same |
| 3 | Zoomed out, nothing readable, nothing leads | Zoom 1.00, the reference's own scale (section 2). The logo node leads: the largest piece, the hub the first edge reaches | The cover leads at zoom 1.70 (612 by 414 px, the reference shows it at 360 by 244); the specimens at 1.00 | crop `A-point3-scale-dark-th-1440-crop` |
| 4 | Edges cut dead at the panel's edge | Every edge on screen starts and ends at a port you can see: s1 sign-in to the logo's idea port, s2 sign-in to the palette's reasons port, e22 logo to the 02 cover, e23 palette to the 03 cover. At 1280 the two covers bleed off the end edge with their input ports on screen. At 360 no edge | No edge is drawn; the unconnected ports show as the board shows them | crop `A-point4-edges-dark-th-1440-crop` |
| 5 | Flat, no glow, no depth | The Backdrop's violet glow at the top start sits behind the sign-in node and the top of the logo node; three tonal layers (the ground `gray.950`, the node cards `gray.800`, the media wells inside them) with the node rims | The glow sits behind the lead cover; scale gives the second depth (1.70 against 1.00) | crop `A-point5-depth-dark-th-1440-crop` |
| 6 | The same photograph twice, node titles in mixed languages | No photograph on screen. The only pictures are two glass renders, each once (`glass-close`, `glass-low`). Node titles come from the example's catalog in the page's language | One glass render once (`glass-hero`). Titles as A | `A-signed-out-dark-th-1440`, section 3 "Pictures" |
| 7 | The sample label floating like a warning | One line of `text.body-sm` in `text.secondary` at the bottom end corner; no pill, no badge, no AI words (no AI picture is on screen) | Same | section 6 |
| 8 | Heading too large, wrapping, repeating the lockup | `text-display-md` (32 px), one line: "Sign in" / "เข้าสู่ระบบ", no product name | Same | crop `A-point8-heading-dark-th-1440-crop` |
| 9 | No rhythm: the lockup floating, the note alone at the foot | One stack on the 4 px scale (section 5); nothing at the foot of the card; the card's inner padding is 32 on every side | The same stack on the ground; nothing under it | section 5 |
| 10 | The Google button had no G mark | Google's standard colour G, 20 px, before the label | Same | section 5 |
| 11 | Stiff copy; an access note that does not belong | The access note and the workspace sentence are gone; the line under the heading is the brand's own line from the brand book; the button text is one Google approves | Same | section 5 |
| 12 | At 360, a band of half-cut nodes | The sign-in node first and whole, then the logo node whole at zoom 0.90 (324 by 290 px), then the caption. No sideways scroll | The sign-in part first, then the cover whole at 0.90 (324 by 219 px), then the caption | `A-signed-out-dark-th-360`, `B-signed-out-dark-th-360` |

## 2. Scale, measured against the reference

The owner's reference is the story `examples-prototype-orivilo-canvas--default-dock` in dark mode.
Rendered in the scratch build at 1440 by 900 (the example's own code, a full-window story fill), its
first view is the overview at zoom 0.25. Its dock jumps 02 Logo and 04 In use frame the nodes his
screenshot names at zoom 1.00; no single jump at 1440 shows the mark's reasoning column and the three
covers together, so the 04 jump (logo, type, brand in use, the covers 01 to 03) stands for it on the
sheet. Sizes are node boxes read from the DOM; text is the computed size times the element's
on-screen scale. "Own text" is a node's reading text; "art" is page art drawn smaller inside a node
(a book page).

<!-- prettier-ignore -->
| Measure | Reference, overview (zoom 0.25) | Reference, jumps 02 and 04 (zoom 1.00) | A at 1440 (zoom 1.00) | B at 1440 (lead 1.70, others 1.00) |
| --- | --- | --- | --- | --- |
| Logo node | 90 by 80.5 | 360 by 322 | 360 by 322 | not drawn |
| A brand book cover | 90 by 60.9 | 360 by 243.8 | 360 by 243.8 (02 and 03) | 612 by 414.4 (the cover, the lead) |
| Palette node | 90 by 69 | 360 by 276.1 | 360 by 276.1 | 360 by 276.1 |
| Smallest own text | 3.2 px | 12.8 px | 12.7 px (Thai), 12.9 (English) | 12.7 px (Thai), 12.9 (English) |
| Art text in a cover | 0.8 px | 3.3 px | 3.4 px | 5.7 px |
| Nodes on screen | 31 | 9 (jump 02), 11 (jump 04), most cut | 4 and the sign-in node | 3 |

At 1280 by 800 A keeps zoom 1.00 (the covers bleed off the end edge), B takes lead zoom 1.36 and
drops the type node (section 4). At 360 both take 0.90; the header labels keep their 13 px floor.

## 3. The stage: one ground

**Ground.** The signed-out screen sits on the `Backdrop` component in dark mode: its ground
`backdrop.ground` (`gray.950`), its violet glow `backdrop.glow-start` at the top start (40 percent in
dark) and its lime glow `backdrop.glow-end` at the bottom end (7 percent). The board draws no ground
and no frame of its own: its dot grid (`surface.sunken` dots at the 24 px screen pitch) lies straight
on the backdrop, and its hairline and corner radius do not show. In B the lead's board draws no dots,
so one grid shows.

**Mode.** Always dark, the whole signed-out screen (`DesignProfileBoundary mode="dark"` around it).
Round 2 kept a dark stage beside a panel that followed the system mode; with one ground the sign-in
part shares the stage's mode. Light was rejected in round 2 on its renders: the board's white nodes
on a light ground read as a grey sketch. No light renders are made in this round.

**Pieces.** The example's own nodes, bodies, ports, edges and pictures, drawn by `CanvasBoard` at a
fixed view. A: the logo node, the palette node, the covers 02 Logo and 03 Colour and type, and the
sign-in node, at stage positions the screen sets, with the example's edges among them (e22, e23) and
two stage edges from the sign-in node (s1, s2, meaning input, no edge label). B: the brand book cover
on its own board at the lead zoom, and the palette and type nodes on a second board at 1.00. Node
positions in flow px (A, relative to the sign-in node at 0, 0, `hc` its card's signed-out mid
height, `W` its width, gaps 96): logo `(W + 96, hc - 331)`, palette `(W + 96, hc + 55)`, 02 cover
`(W + 552, hc - 292)`, 03 cover `(W + 552, hc + 71)`.

**The sign-in node (A).** The board holds a node `signin` (kind `input-block`, title "Start" /
"เริ่มต้น", one output port of kind text, "Your intent" / "ความตั้งใจของคุณ") whose body is an empty
slot of the sign-in part's height. The sign-in part itself is ordinary page content, laid out by CSS
(start `clamp(2.5rem, 4.45vw, 4rem)`, top `calc(50% - 8rem)`, width 25rem), and the board's view is
moved so the slot lands under it: the slot's height is the part's measured height over the zoom, and
the view is shifted by the measured difference of the two boxes. On the renders the node box is 432
by 281 at 1440 (the part plus the node's 16 px pad on each side). The board follows the sign-in part;
the sign-in part never waits for the board. Before the board draws, the part shows on the bare ground in the same place.

**Chrome.** Hidden: the page header, the dock and its chapter strip, the zoom controls, the status
line, the read-only chip, the minimap and the library credit.

**Not operable.** Each board sits in `div inert aria-hidden="true"`. Measured on every render: 4
focusable elements outside any `inert` (the two language buttons, one disabled as the current
language, the home link on the lockup, the sign-in button), none inside a board.

**Pictures.** A at 1440 and 1280: `glass-close.webp` 38798 bytes and `glass-low.webp` 43778 bytes
(82576), both script renders, not AI. A at 360: none. B: `glass-hero.webp` 45140 bytes, a script
render. No picture made with AI is on screen in either composition, so no AI note shows (section 6).

**Motion.** None at rest: 0 running animations on every rest render; 1 while signing in (the Button's
spinner).

## 4. Two directions, one recommendation

- **A, the sign-in as the first node.** The window is the board. The sign-in card is the first node
  at the start, in the glow; its port sends two lines to the logo node and the palette, which feed
  the 02 and 03 covers at the end edge. At 1280 the covers bleed off the end edge as a canvas does,
  their ports in view. At 360 the sign-in node, then the logo node.
- **B, one lead piece.** The brand book cover with the glass mark, very large in the glow at the top
  start, the palette and type specimens under it at the reference size, the sign-in part on the bare
  ground at the end with clear space (end `clamp(3rem, 7vw, 7.5rem)`, top `calc(50% - 7.5rem)`, width
  24rem). Lead zoom `min(1.7, max(1.2, (h - 0.1h - 388) / 244))`. A specimen is drawn only where it
  ends 64 px or more before the sign-in column; at 1280 the type node drops out.

**Recommendation: A.** It is the only one where the sign-in belongs to the picture rather than
sitting beside it (point 2): the card is the board's card, its port and lines say "this is where the
flow starts", and the pieces it feeds are the brand's real outputs at their own size. It shows five
pieces at the reference scale where B shows three, with four lines that start and end on ports. B's
lead is the stronger single image (the glass mark at 612 px), but B reads as a picture beside a form
on one ground, the arrangement the owner rejected twice, and its right half is bare around the
sign-in.

The `frontend-design` critique, both compositions:

- Removed: the panel and the card slab of round 2; the centred card on a glow; the second photograph;
  the access note; the long heading with the product name; the "or" divider and provider stack; the
  sample pill; ambient motion.
- Left in A: a node card is still a card. What makes it ours is that it is the board's own node with
  a port and lines into the brand's real outputs, the product's own idea, not a template.
- Left in B: art beside a form (Comfy, Krea), the commonest creative-tool sign-in template.

## 5. The sign-in part

Order: the lockup (the home link), the heading, the brand's line, the Google button, the refusal
region. Rhythm on the 4 px scale: lockup 28 px high (`Logo` horizontal; 32 in B), 16, heading
`text-display-md` (its own 16 top pad keeps Anuphan's stack clear, DESIGN.md section 4), 8, line
`text-body-md` secondary, 32, button `lg` 48, then the status region 12 under the button when a
refusal shows. In A the card's inner padding is 32 on every side (16 of the page part and the node's
own 16), so nothing sits alone at its foot. At 360 the part's padding is 12 and the node pad 14.4.

**Copy (`account.*`, plain, written as Thai in Thai):**

<!-- prettier-ignore -->
| Key | English | Thai | Note |
| --- | --- | --- | --- |
| `signInHeading` | Sign in | เข้าสู่ระบบ | The common words of the benchmark (section 8); no product name, the lockup is above |
| `brandLine` (new) | Make intent tangible. | Make intent tangible. | The brand book's own line, as data: `orivilo-canvas.data.ts` sets it in English on the dark set page in both languages (`d("Make intent tangible.")`). Marked `lang="en"` |
| `signInWithGoogle` | Continue with Google | ดำเนินการต่อด้วย Google | An approved call to action ("Continue with Google"), localised as the guidelines allow; the Thai is the wording the Google-rendered button uses, not opened in this round (needs decision 4) |
| `signingIn` | Opening Google sign-in | กำลังไปหน้าเข้าสู่ระบบของ Google | Kept from round 2 |
| `startNode` (new) | Start | เริ่มต้น | A's node title |
| `intentPort` (new) | Your intent | ความตั้งใจของคุณ | A's port name (aria only; the board is hidden from the tree) |
| `stageCaption` (new) | Sample work from the ORIVILO brand | ตัวอย่างงานของแบรนด์ ORIVILO | Section 6 |
| `problem` | Not signed in | ยังไม่ได้เข้าสู่ระบบ | Kept from round 2 |
| `callbackFailed` | Google sign-in did not finish. Press "Continue with Google" to try again. (U+00A0 inside the quoted name) | เข้าสู่ระบบด้วย Google ไม่สำเร็จ กด "ดำเนินการต่อด้วย Google" เพื่อลองอีกครั้ง (U+00A0 before Google in the quote) | The quoted name follows the button |
| `failed`, `limitReason`, `limitRetry`, `reference` | Kept | Kept from round 2 | |
| `access`, `signedOut` | Removed from the signed-out view | Removed | Point 11 |

Lines measured (no phrase broken inside itself): the heading and the line one line each at every
width in both languages; the button one line; the Thai callback line at 360 and 1440 reads
"เข้าสู่ระบบด้วย Google ไม่สำเร็จ / กด "ดำเนินการต่อด้วย Google" เพื่อลองอีกครั้ง"; the English at 1280
"Google sign-in did not finish. Press / "Continue with Google" to try again."

**The Google button.** Read once on 2026-12-08 from Google's "Sign in with Google Branding
Guidelines" (developers.google.com/identity/branding-guidelines), as data: approved texts "Sign in
with Google", "Sign up with Google", "Continue with Google", localisation permitted; themes Light
(fill #FFFFFF, stroke #747775 1 px inside, text #1F1F1F), Dark (fill #131314, stroke #8E918F,
text #E3E3E3), Neutral (fill #F2F2F2, no stroke, text #1F1F1F), font Google Sans Medium 14/20; web padding
12 px before the G, 10 px after it, 12 px after the text; the G in its standard colours, never
changed in size or colour, on a white ground; pill or rectangle; the button may scale with its aspect
kept. Ours: `Button` primary `lg`, full width, `iconLeading` the G at 20 px, the G and the label
centred together with the Button's icon gap. On the dark screen our primary is `action.primary` dark
(`gray.100` #F1F1F1 with the new greys) with `text.on-action` (`gray.900` #161616), against Google's
Neutral #F2F2F2 and #1F1F1F, in Inter and Sarabun, not Google Sans: one step off in fill, darker in
text, another face (needs decision 4). The G's SVG comes from Google's download bundle
`signin-assets.zip` on that page; the proof used a scratch copy of the standard G paths.

## 6. Honest labels and captions

One caption, `stageCaption`, at the bottom end corner at desktop widths (24 px from both edges) and
after the lead piece at 360: `text.body-sm` in `text.secondary`, in the page's language, read by a
screen reader (it is not inside the hidden board). No pill, no Badge. The AI note: no picture made
with AI is on screen in A or B, so none shows. If a later piece with an AI picture is added (the brand
in use collage), it carries the prototype's own caption on that piece ("Mockups: The real mark and
screens on AI scenes" / "ม็อกอัป โลโก้และหน้าจอจริงวางบนฉากจาก AI"), as the example draws it. Every
picture shows once. Node titles are the example's catalog strings in the page's language; the Latin
left on the Thai page is ORIVILO, Google, Intent Engine, "v1.6", the hex values, the cover art and the
brand's line (needs decision 3).

## 7. 360 by 800

A: the language switch at the top end; the sign-in node at 72 px with its header "เริ่มต้น", card
328 by 270 (358 with a refusal); 56 px under it the logo node whole at 0.90 (324 by 290); then the
caption. The sign-in node's port shows with no line (a line from its end edge to the logo node's start
edge would cross both). B: the sign-in part from 72 px, then 48 px, then the cover whole at 0.90 (324
by 219), then the caption. No sideways scroll on any render. With a refusal, A's page is 835 px tall
(35 px of vertical scroll); the button stays at 251.2 px.

## 8. What stays from rounds 1 and 2, re-measured

- **Benchmark (round 2, seventeen screens, kept short).** No product navigation (14 of 17); creative
  tools show their own output large; "Continue with Google" is the common English label (7 of 10);
  Thai sites say เข้าสู่ระบบ; small print short and secondary; the language switch at a corner.
- **States.** Signed out, signing in, callback failed, limited, failed, failed with a reference, not
  configured, signed in, signed in with no workspace name; the not-configured and signed-in views have
  no board and keep the shell header.
- **Refusal region.** `role="status"`, polite, mounted empty, one `Badge` `danger` and its line
  (`text-body-sm`) 12 px under the button, the reference line in `text.secondary`. In A the card grows
  downward; the other nodes keep their place (they are set from the card's signed-out height).
- **The button never moves.** Drift 0.00 px between first render and every picture loaded, on every
  render of this round that holds the button. Button top per width, the same in every state rendered: A 505.2 at 1440
  (signed out, signing in, callback failed, focus), 455.2 at 1280 (signed out, callback failed,
  failed with a reference, focus with a refusal), 251.2 at 360 (signed out, callback failed, limited,
  focus); B 501.2, 451.2 and 239.2 (signed out, callback failed at 360, focus). The part is anchored
  by its top, not centred, so a refusal grows it downward.
- **Focus.** The Button's own form: the `focus.ring` border, a 1 px inner line and the 3 px halo, on
  the light button (`A-focus-dark-th-1440`, `A-focus-dark-en-360`, `A-focus-refused-dark-th-1280`,
  `B-focus-dark-th-1440`). Box distances from the halo: 29.0 px to the brand line's box above (a
  Latin line, so no Thai mark below it); 29.8 px to the sign-in card's edge below at 1440 and 24.1 at
  360; 9 px to the refusal Badge's box (the layout's 12 px gap less the halo, not read from pixels).

## 9. Tokens and components

`Backdrop` (ground and glows, dark), `DesignProfileBoundary` (dark), `CanvasBoard` through the canvas
example, `Logo` horizontal, `Button` primary `lg` with `iconLeading` and `ghost` `sm` (the language
switch, the app's `LocaleSwitch`), `Badge` `danger`, `Phrases`; type `type.display.md`,
`type.body.md`, `type.body.sm`; text `text.primary`, `text.secondary`. No new token, recipe, pair or
shared component. Two changes outside the screen are needed (needs decision 2): the example's stage
export and a board without its own ground and furniture.

## 10. Spec lines that must change

Against the spec text in the worktree (v1.2), for product:

1. **`signin-screen-1`.** Part 1 becomes the lockup as the home link and the heading
   `account.signInHeading` ("Sign in" / "เข้าสู่ระบบ"); part 2 the brand line `account.brandLine`;
   part 3 the button "Continue with Google" / "ดำเนินการต่อด้วย Google" with Google's G; part 4 (the
   access line, `account.access`) is removed, with open question 2.
2. **Rows 1 to 6, 9 and 14.** The quoted copy follows section 5; row 14's tab order: the language
   buttons, the home link, the sign-in button; nothing inside the board.
3. **`account-width-1` and the shell.** The signed-out view shows no shell header, is always dark
   and fills the window with the `Backdrop` ground; the header moves into a route group (round 2's
   needs decision 3 stands); the signed-in and not-configured views keep the shell and the system mode.
4. **Row 12.** "The same layout in both modes" no longer holds for the signed-out stories: they are
   dark in both; the signed-in and not-configured stories keep both modes.
5. **`signin-graphic-1` clause 1.** The graph is composition A's: the example's logo, palette, 02 and
   03 cover nodes at zoom 1.00 at stage positions (section 3), the example's edges e22 and e23, the
   sign-in node and its two edges; at 360 the logo node only.
6. **Clause 2 and row 21.** The visible strings: the example's node titles and their bodies, the
   caption `account.stageCaption`; no AI label, since no AI picture is drawn.
7. **Clause 3 and row 24.** Two pictures, `glass-close.webp` and `glass-low.webp` (82576 bytes), both
   script renders, copied to `apps/web/public/orv-274/` by a recorded step; none made with AI.
8. **Clause 6.** "The graph's nodes sit beside the parts and never under them" becomes "the sign-in
   part sits on the sign-in node's slot; no other node box overlaps it".
9. **Clauses 4 and 10.** `inert` stays; the account example composes the canvas example's stage
   export, and `CanvasBoard` takes the ground and furniture option (needs decision 2).
10. **Row 13.** At 360 the reduced form is the sign-in node and the logo node, both whole.
11. **Lane.** No AI picture ships on this screen in A; the lane stays L for the component API change
    of needs decision 2.

## 11. Decided against

- **B as the recommendation.** The stronger single image, but a picture beside a form on one ground,
  three pieces, no lines, a bare half around the sign-in (`B-signed-out-dark-th-1440`).
- **The brand in use collage as A's third column** (`A-variant-brand-in-use-decided-against-dark-th-1440`).
  It is the richest piece of the reference and both A's logo and palette feed it (e19, e20), but at
  zoom 1.00 it bleeds about 150 px off the end edge at 1440, cutting its photograph, and the browser
  window inside it draws its nested board empty in this build (round 2's known look issue).
- **Zoom below 1.00 to fit more pieces.** Body text in nodes falls under 12 px (13 px text at 0.89 is
  11.6 px).
- **A width-scaled lead in one board.** A wider node does not draw a larger body: the cover and logo
  bodies keep their frame (probe: width 720 kept the 243.8 px cover); only zoom scales them.
- **The light mode signed-out screen.** Section 3.
- **The access note and the workspace sentence.** Point 11.
- **ลงชื่อเข้าใช้ on this screen.** The Thai benchmarks say เข้าสู่ระบบ.
- **An AI pill across the stage.** No AI picture is shown; when one is, its own caption carries it.

## 12. Screens to check in visual QA

On the Storybook build of `Examples/Application: Account`, the signed-out stories, Thai and English,
dark, at 360 by 800, 1280 by 800 and 1440 by 900: one ground to every edge, no board frame or corner,
one dot grid; the glow at the top start; the sign-in part exactly on its node's card (A) with no seam;
every edge ends on a visible port; no node under the language switch or the caption; the heading one
line, its Thai stack clear; the button with the G, one line; the button in the same place in every
signed-out state; focus on the language button, the home link and the sign-in button with the halo
clear; at 360 the sign-in first, then one whole piece, no sideways scroll; nothing moving at rest.

## 13. The proof

Rendered in headed Google Chrome (Playwright `channel: "chrome"`, `headless: false`,
`--window-position=2000,100`, a temporary profile, scale 2, reduced motion) from a scratch page built
once with the design system's Vite and Tailwind plugins (no dev server), served as static files on
127.0.0.1:7371, pictures from the worktree's `.storybook/static/orv-274/`. The page composes the real
`Backdrop`, `Logo`, `Button`, `Badge`, `DesignProfileBoundary`, `LocaleProvider` and `Phrases`, and a
scratch copy of `orivilo-canvas.tsx` (imports re-pointed) with one added export, `OriviloStage({ view,
places, extraNodes, extraEdges, extraBody })`; a scratch style stands in for the board option of needs
decision 2. The fourteen hue-less greys of ORV-348 (origin/develop `primitives.json`) are applied in
the scratch style, since this branch predates them. Sizes and text from the DOM; line breaks per
grapheme from `Range` rectangles; animations from `document.getAnimations()`; bytes from the static
folder. 32 shots in `.orivilo/runs/ORV-347/ORV-347-design-r3/screenshots/` of the main checkout, with
the contact sheet, the sheet against the reference and the owner sheets (Thai, 1440 by 900 with the
360 view beside it). The server and the browser were stopped, the build and the profile deleted.

## 14. Against the reference

Sheet `ORV-347-r3-against-reference.png`: the reference (jump 04 In use, zoom 1.00), A and B, each at
1440 CSS px.

- **A.** As large and as readable as the reference, piece for piece (the same node sizes, text at 12.7
  px and up), with depth the reference lacks (the glow, one ground, no page header or dock). Not as
  dense: four board pieces and the sign-in where the reference view shows nine to eleven, more open
  ground at the top and the foot, and no picture of the brand in use (the collage and its photograph,
  the reference's richest piece), nor the mark's reasoning column.
- **B.** Richer than the reference in its one lead (the glass cover at 1.70 times), sparser overall:
  three pieces, no lines, the end half bare around the sign-in.

## 15. Needs decision

1. **A or B.** Default: A.
2. **Two changes outside the screen.** (a) The canvas example exports `OriviloStage` (the example's
   nodes at stage positions with its edges, plus stage nodes such as `signin`, at a fixed view, no
   header or dock); (b) `CanvasBoard` takes an option that draws no ground, frame or radius and drops
   the read-only chip, the status line and the library credit (a component API change, lane L).
   Default: both.
3. **The brand line in Thai.** The brand book sets "Make intent tangible." in English in both
   languages; the example's Thai elsewhere is the brief node's "ทำให้ความตั้งใจมีรูปร่างและนำไปใช้งานได้" and the
   landing's "ทำให้เจตนาจับต้องได้". Default: the English line, as the brand book sets it.
4. **The Google button.** Our `Button` primary with the G (fill one step from Google's Neutral, Inter
   and Sarabun for Google Sans) against a button in Google's own colours and face (new values, lane L);
   the Thai "ดำเนินการต่อด้วย Google" to be confirmed against the Google-rendered button; the G's SVG from
   Google's `signin-assets.zip` as a recorded asset. Default: our Button with the G from the bundle,
   the Thai confirmed by the builder from the configurator, before G2.
5. **The signed-out screen always dark.** Default: yes.
6. **The language switch at the top end corner.** Default: kept.
7. **Density against the reference.** A is the reference's scale and legibility with fewer pieces
   (section 14). Default: accept A as drawn; the alternative is A with the brand in use collage once
   the nested board draws (section 11).
8. **The two Thai node strings and the caption.** "เริ่มต้น", "ความตั้งใจของคุณ", "ตัวอย่างงานของแบรนด์
   ORIVILO". Default: as written.

## Change log

- v1 (2026-12-08, task ORV-347-design): two compositions in the shell's column, no graph.
- r1 (2026-12-08, task ORV-347-design-r1): a sparse five-node sample board; rejected (comment 11208).
- r2 (2026-12-08, task ORV-347-design-r2): the prototype board cropped beside a panel (A) or under a
  card (B); a benchmark of seventeen sign-in screens; rejected ("neither design works").
- r3 (2026-12-08, task ORV-347-design-r3): rewritten as one document. The twelve review points
  answered; the scale measured against the reference story (zoom 1.00); one ground (`Backdrop`, dark,
  the board without ground or frame); A, the sign-in as the first node of the graph (recommended), and
  B, one lead piece; the short sign-in part with the brand's own line and Google's G; the access note
  removed; one quiet caption; 360 with one whole piece; refusal, drift and focus re-measured; eleven
  spec changes; eight decisions.
