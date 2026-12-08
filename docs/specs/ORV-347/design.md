# ORV-347 design: the sign-in screen staged on the prototype's own board

Card: ORV-347. Spec: `docs/specs/ORV-347/spec.md` (the v1.2 text in the worktree, not yet committed),
whose rules this round asks product to change (section 8). Design round r2 (task ORV-347-design-r2)
replaces round r1 (commit 16e81e3), which the owner rejected on 2026-12-08 (ORV-347 comment 11208):
too plain beside the prototype board, a navigation bar he did not want, wording that read oddly. The
main session's rulings on that comment: both r1 compositions are rejected; the graphic is the
prototype's own board, staged large; the spec's closed list of eight nodes, its 4 to 7 count and its
two-picture cap no longer bind the design; no navigation on the signed-out screen (`layout.tsx` may
change for it); benchmark first; the copy is rewritten. What stays: the board is a sample and says
so, AI pictures keep a label, nothing new is generated, nothing on the board is operable, the button
never waits for the board or moves, authentication does not change, Google is the only method.

Builder rows are not written in this round: they follow once the owner accepts a look.

## 1. Benchmark: seventeen sign-in screens

Opened on 2026-12-08 in headed Chrome with a temporary profile, 1440 by 900; no field typed, no
prompt accepted, nothing signed in or downloaded. Captures stay in the session scratch folder
(`orv-347-design-r2/bench/`) and the contact sheet `ORV-347-r2-benchmark.png` is for the main
session only. Skipped: Raycast (404), LINE Business ID (URL invalid without a login request),
Wongnai consumer (HTTP failure), TrueID (unreachable), Agoda Thai (404), Central Online (404), meb
and SCB Business Net (redirect to a home or splash page), Lazada (English labels only), Blockdit (a
feed behind a modal). Wording below is quoted as observed, for reference only; nothing is reused.

<!-- prettier-ignore -->
| Product | Beside the form | Navigation shown | Heading | Line under it | Button for Google | Small print | Thai words |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Comfy Cloud | Its own AI output, a framed carousel at the start half, model name on the picture, dark | Logo only | Log in to your account | New to Comfy? Sign up ... to get 5 free runs | LOG IN WITH GOOGLE (also GitHub, SSO, email link) | Terms and privacy, a contact link | none |
| Figma | Nothing (cookie bar at the foot) | Logo only | Sign in to Figma | none | Continue with Google, then email and password | SSO, reset, "No account? Create one" | none |
| Framer | Nothing | Mark above the heading | Welcome to Framer | The web design agent | Continue with Google, then email | none | none |
| Canva | A full-bleed wall of its own templates behind a white card | Marketing nav, language at the foot | Log in or sign up in seconds | Use your email or another service ... | Continue with Google (also Facebook, email, Line) | Terms and privacy | none |
| Runway | Its own product video on the start half, feature tabs and a caption over it | Feature tabs only | Welcome to Runway | Don't have an account? Sign up for free | Continue with Google (also Apple, SSO, password) | A long biometric data note, customer logos | none |
| Krea | A full-height AI picture at the end half with "Created by ... with Krea Image" | Mark tile only | Welcome to Krea | Log in or sign up | Continue with Google (also Apple, SSO, email) | Terms and privacy, one line | none |
| Midjourney | An animated full-screen field | Wordmark, "Return home" | none | none | Sign up / Log in | none | none |
| Linear | Nothing, light grey ground | Mark only | Log in to Linear | none | Continue with Google (also email, SAML, passkey) | "Don't have an account? Sign up or learn more" | none |
| Vercel | Nothing | Logo, a Sign Up button | Log in to Vercel | none | Continue with Google (after email; also GitHub, ChatGPT, SAML, passkey) | Terms, privacy at the foot | none |
| Notion | Nothing | Mark only, language at the foot | Your AI workspace. | Log in to your Notion account | Google tile after email (also ChatGPT, Apple, Microsoft, passkey, SSO) | Terms and privacy | none |
| Supabase | A customer quote with an avatar at the end half | Logo, a Documentation link | Welcome back | Sign in to your account | GitHub, ChatGPT, SSO (no Google) | Terms, privacy, update emails | none |
| Stripe | A large gradient art bleeding behind a white card | Logo only | Sign in to your account | none | Google, after email and password | "New to Stripe? Create account" | none |
| Shopee (Thai) | Brand orange field with an app promo beside a white card | Logo, a help link, full footer; a language chooser on first visit | เข้าสู่ระบบ | none | Google (a provider tile under "หรือ") | "โดยการเข้าสู่ระบบ ฉันได้อ่านและยอมรับ ..." | เข้าสู่ระบบ, หรือ, สมัครใหม่ |
| Pantip (Thai) | A banner and the full site menu | Full site nav | ลงชื่อเข้าใช้งาน | a line about remembering the sign-in | Sign in with Google (in English) | "ยังไม่เป็นสมาชิก? สมัครสมาชิกด้วยอีเมล" | ลงชื่อเข้าใช้งาน (heading), เข้าสู่ระบบ (button and nav), สมัครสมาชิก |
| K BIZ, Kasikornbank (Thai) | An app promo with a phone and a security headline | Language "TH" at the start, a sign-up link at the end | none (bank lockup and a service line) | the service line | none (user id and password) | a phishing warning | เข้าสู่ระบบ, ไม่มีบัญชีผู้ใช้? สมัครบริการ |
| Wongnai Merchant Portal, LINE MAN Wongnai (Thai) | Nothing (cookie panel) | Lockup only | เข้าสู่ระบบด้วยอีเมล หรือเบอร์โทร | none | none | none | เข้าสู่ระบบ |
| Google account (Thai) | Nothing | G mark only, language at the foot | ลงชื่อเข้าใช้ | ด้วยบัญชี Google ของคุณ ... | ถัดไป | help, privacy, terms | ลงชื่อเข้าใช้, สร้างบัญชี |

Findings we act on:

1. **No product navigation.** 14 of the 17 show at most a logo, a language switch and one sign-up,
   help or home link; the three with a site menu or footer (Canva, Shopee, Pantip) are consumer sites
   where the sign-in is a page of the shop or forum. Ours drops Studio and Account and keeps the lockup (as a link home) and
   the language switch (section 4).
2. **Creative and AI tools show their own output, large, to the window's edges.** Comfy, Krea,
   Runway, Canva and Midjourney give half the screen or more to real product output, with a caption
   or credit on it; the business tools stay empty. Ours gives the space to the prototype board itself,
   with a sample label on it.
3. **The form never sits on the picture.** Each keeps its form on a calm ground of its own: a
   separate half (Comfy, Krea, Runway, Supabase) or a solid card (Canva, Stripe). Ours: a solid panel
   (A) or a solid card (B); no text over the board.
4. **The heading is short and names the product.** "Sign in to X" or "Log in to X" (Figma, Linear,
   Vercel, Comfy), or "Welcome to X" with a four-word promise (Framer, Notion). Ours keeps "Sign in to
   ORIVILO" and adds one line, the product's own promise said plainly.
5. **"Continue with Google" is the common label.** 7 of the 10 English screens that offer Google use it;
   it says what happens (you go on to Google) without the verb the next screen repeats. Ours uses it.
6. **Thai sites say เข้าสู่ระบบ.** Shopee, K BIZ and Wongnai use it for the heading or the button,
   Pantip for the button; ลงชื่อเข้าใช้ appears on Google's own Thai page and as Pantip's heading. Ours
   uses เข้าสู่ระบบ on our screen; Google's next screen then says ลงชื่อเข้าใช้ in its own voice.
7. **Small print is one or two short lines, secondary.** Nobody explains an internal access rule at
   length. Ours shortens the access line and sets it apart (A: at the panel's foot).
8. **The language switch sits at a corner or the foot.** Notion and Google at the foot, K BIZ at the
   top. Ours: top end of the panel, beside the lockup.

## 2. The stage: the prototype board, cropped

The stage is the board of `OriviloCanvas` (story `Examples/Prototype: ORIVILO canvas`, the owner's
reference in dark), drawn by the example's own code with its own graph, edges, node bodies, pictures,
levels of detail and chapter titles. It is not a new board and not a picture of one.

**Region.** Chapters 02 to 05 at the logo column and after: Logo (the mark node with the lockup),
Type, Palette (five swatches with their names and hex values), Palette contrast, The brand in use
(the collage of real screens on AI scenes), Demo: colours read back (the brand photograph with its
four points), and the four Brandbook covers with the glass mark. Flow box x 1840 to 3340, y 70 to
1470 (Demo ends near 1466, measured). The chapters before (brief, direction, the idea, construction
and history column) lie under the panel or off the window; their lines into the logo and palette
nodes still cross the seam (A). Chapters 06 and 07 are not drawn at all: they lie outside every
view, and their live catalog sheets hold looping spinners (measured: two `ds-spin` animations of
1000 ms, infinite, inside node `p-base`, running with motion reduced).

**Zoom and placement**, each a function of the stage's measured box (no fit animation, one
`setViewport` call, repeated when the box or the fonts change):

<!-- prettier-ignore -->
| Width | A | B |
| --- | --- | --- |
| 1440 by 900 | zoom 0.561 (`min(w / 1500, (h - 112) / 1400)` on the stage box, mid level of detail: node titles shown); flow x 1840 sits 37 px from the panel's edge, so the column before it ends 8 px under the panel | zoom 0.561; flow x 1840 at 56 px past the card's end edge |
| 1280 by 800 | zoom 0.49 | zoom 0.49 |
| 360 by 800 | zoom 0.36 (far level: chapter titles over the cards, node labels hidden) in a 480 px band under the panel; label at the band's top | zoom 0.42, the board behind the whole screen, the card over its top |

At every desktop width the board's lowest node ends above the sample label: 829 to 842 (label at 852) at 1440, 728 to 739 (label at 752) at 1280, measured in Thai and English.

**Mode.** The stage is always dark (`DesignProfileBoundary mode="dark"` around it, the story's look),
and the sign-in panel follows the system mode. Shown both ways (`*-stage-follows` shots): with the
stage in light mode the board's white nodes and dotted ground meet a white panel and the board reads
as a grey sketch; dark, the brand's violet, the photographs and the glass covers carry the screen in
both system modes. In light system mode the result is a white panel beside a dark board, the Canva
and Runway contrast of finding 3.

**Edges of the window.** The board's box runs 24 px past every edge of its cell (negative inset,
clipped by the cell), so its rounded frame and hairline never show: the board bleeds to the window's
top, end and foot at desktop widths and to both sides at 360. No framed box, no empty lower half.

**Chrome.** Hidden: the canvas page header (its `h1` and description), the dock and its chapter
strip, the zoom controls, the status line, the read-only chip, the minimap and the library credit
"React Flow". The chip and the status line are the board's own furniture and need a prop to go
(needs decision 4); the credit falls outside the clipped box. Kept: nothing of the chrome; the sample
label is ours.

**Not operable.** The board sits in `div inert aria-hidden="true"`; the stage root is one
`role="img"` named by the board label's sentence. Measured on every render: 4 focusable elements on
the page outside any `inert` (the home link, the two language buttons, one of them disabled as the
current language, the sign-in button), none inside the board; no pan, no zoom, no hover (inert takes
the pointer).

**Weight.** Pictures the visible region shows, from `packages/design-system/.storybook/static/orv-274/`
(bytes from the folder): `brand-hero.webp` 39888, `scene-phone.webp` 10944, `scene-card.webp` 25906,
`scene-sign.webp` 16098, `scene-lockup-card.svg` 1105, `scene-lockup-sign.svg` 1111, `glass-hero.webp`
45140, `glass-close.webp` 38798, `glass-low.webp` 43778, `glass-side.webp` 49172: 10 files, 271940
bytes, the same ten at 1440, 1280 and 360 (at 360 five are on screen, the rest load within the lazy
margin). Four are made with AI (`brand-hero`, `scene-phone`, `scene-card`, `scene-sign`), four are
script renders (the glass), two are SVG lockups. DOM: about 1600 to 2400 elements with the stage,
against 5457 for the full prototype page.

**Motion.** None. No running animation on any rest render, with motion reduced and allowed (the
counts of 1 and 4 in the signing-in and focus shots are the Button's spinner and its focus
transition). A slow drift was weighed and dropped: DESIGN.md 3.3 keeps looping motion for the engine
at work, and a drifting board under a form moves the reader's eye off the button.

**One known look issue.** Inside "The brand in use", the browser window holds a nested live board
that sometimes draws before its fit, so the window shows a small or empty board (visible in the 360
shots). It is the example's own behaviour; the build waits for that frame or the QA walk checks it
(section 10).

## 3. Two compositions, one recommendation

Both stage the same board, carry the same copy and the same four parts, and show no navigation.

- **A, the panel and the board.** A solid panel at the start, 30 rem (480 px), full height, in the
  system mode's card ground: the lockup and the language switch on one row at its top, the heading at
  56 px (`text-display-lg`, two lines) about a fifth of the way down, the line, the button, and the
  access line at the panel's foot. The dark board fills the rest of the window to its top, end and
  foot. At 360 the panel comes first, full width, and the board follows as a 480 px band.
- **B, the card on the board.** The dark board fills the whole window; one card (`Card`, 416 px, the
  catalog's rim and radius) floats at the start, 108 px from the top at 1440, holding the same row,
  a 32 px heading, the line, the button and the access line. The board's nodes start 56 px past the
  card; under and before the card is the board's own dotted ground (the nodes there were dropped so
  no text is cut by the card's edge, first proof round). At 360 the card sits over the board's top.

**Recommendation: A.** In the proof, A uses every part of the window: the panel's ground and its
large heading hold the start third, the board the rest, and nothing is empty. B, once no node may sit
under the card's edge, leaves the start 40 percent as bare dark ground around a card, which reads as
the plain screen the owner rejected; with nodes under it (first proof round) the card's edges cut
node text. A's 56 px heading and full-height panel give the sign-in a weight equal to the board's,
where B's card reads as one more node. B's strength is the 360 view (the board meets the card at
once), which A answers with the band under the panel.

The `frontend-design` critique, both compositions:

- Removed from both: the navigation row (finding 1); the centred card on a glow; an illustration
  beside a form (the stage is the product's own board, drawn by its code); a second logo over the
  form (one lockup, as the home link); the "or" divider and provider stack (Google only); stacked
  small print (one access line); invented trust, counts or ratings (the board's contrast ratios and
  hex values are the sample brand's own data, as in the prototype); ambient motion.
- Left in A: the split layout, the commonest sign-in template (Comfy, Krea, Runway). What makes it
  ours is what fills the half: a live board of our own work, not a stock or AI picture, with a 56 px
  heading set in the brand's display face.
- Left in B: the card on a busy wall (Canva, Stripe).
- Against the owner's screenshot (`ref-prototype-dark-en-1440`, the board at zoom 0.25 with 43 nodes,
  most text unreadable): both are denser where it counts, ten nodes at zoom 0.56 with readable titles,
  values and pictures, the brand photograph and the glass covers at 2.2 times their size there. A is
  not plainer than that screenshot; B's start 40 percent is.

## 4. No navigation

The signed-out sign-in screen shows no shell header. At its top: the horizontal lockup (`Logo`
default kind, 28 px) as a link home, named `app.home` ("ORIVILO home" / "ORIVILO หน้าแรก"), and the
language switch, the app's `LocaleSwitch` as today (ghost buttons, the current language pressed and
disabled). Nothing else. The signed-in account view and the not-configured view keep the shell as it
is (no benchmark finding asks otherwise; a signed-in person needs Studio and Account).

What `apps/web/app/layout.tsx` needs (needs decision 3): the header moves out of the root layout into
a route group, `apps/web/app/(shell)/layout.tsx`, which wraps every route that has it today except
`/account`; `/account/page.tsx` renders the same header component itself on the signed-in and
not-configured views, and the example's top row on the signed-out view. The root layout keeps the
`html`, the locale provider, the boundary and `[data-page]`. `layout.test.tsx` moves with the header.
The example gets the language switch through a slot (`languageSwitch: ReactNode`), because
`LocaleSwitch` is app code; stories pass a stand-in.

## 5. The copy

Two sets. **Plain is drawn** in every shot; warm is shown once (`B-signed-out-*-1440-copy-warm`).
Thai is broken by phrase with U+200B where the row says so (written as the escape in `th.ts`); a
quoted button name is joined with U+00A0 so it never breaks.

**Plain (drawn):**

<!-- prettier-ignore -->
| Key (`account.*`) | English | Thai | Replaces |
| --- | --- | --- | --- |
| `signInHeading` | Sign in to ORIVILO | เข้าสู่ระบบ ORIVILO | "ลงชื่อเข้าใช้ ORIVILO" |
| `signedOut` | Turn what your business stands for into a brand, a design system and a product. | เปลี่ยนสิ่งที่ธุรกิจตั้งใจ​ให้เป็นแบรนด์ ระบบออกแบบ และผลิตภัณฑ์ (one U+200B after ตั้งใจ) | the workspace sentence |
| `signInWithGoogle` | Continue with Google | เข้าสู่ระบบด้วย Google | "Sign in with Google" / "ลงชื่อเข้าใช้ด้วย Google" |
| `signingIn` | Opening Google sign-in | กำลังไปหน้าเข้าสู่ระบบของ Google | "Taking you to Google sign-in" |
| `access` | Any Google account can sign in. Brand reports and businesses are open to approved accounts for now. | บัญชี Google ไหนก็เข้าสู่ระบบได้ ส่วนรายงานแบรนด์และธุรกิจ​ตอนนี้เปิดให้เฉพาะบัญชีที่ได้รับอนุมัติ (one U+200B after ธุรกิจ) | the long approved-accounts note |
| `graphicLabel` | Sample board, not your data. Some pictures are made with AI. | บอร์ดตัวอย่าง ไม่ใช่ข้อมูลของคุณ บางภาพสร้างด้วย AI | "Sample board, not your data" |
| `problem` | Not signed in | ยังไม่ได้เข้าสู่ระบบ | "Not done" / "ทำไม่สำเร็จ" |
| `callbackFailed` | Google sign-in did not finish. Press "Continue with Google" to try again. (U+00A0 inside the quoted name) | เข้าสู่ระบบด้วย Google ไม่สำเร็จ กด "เข้าสู่ระบบด้วย Google" เพื่อลองอีกครั้ง (U+00A0 before Google inside the quote) | the two-sentence callback line |
| `failed` | Kept | ตอนนี้ยังเข้าสู่ระบบไม่ได้ ลองใหม่อีกครั้ง | ลงชื่อเข้าใช้ in the Thai |
| `limitReason` | Kept | มีการเข้าสู่ระบบจากเครือข่ายนี้ถี่เกินไป | ลงชื่อเข้าใช้ in the Thai |
| `signedInAs`, `notConfigured` | Kept | ลงชื่อเข้าใช้ becomes เข้าสู่ระบบ: "เข้าสู่ระบบในชื่อ {email}", "ยังเข้าสู่ระบบในสภาพแวดล้อมนี้ไม่ได้ ..." (not rendered: these views are unchanged in this round) | one word each |
| `graphicAltAi` | A sample board in ORIVILO: brand steps joined in order, each with a sample result; some results are pictures made with AI. Not your data. | Kept | Kept; `graphicAlt` is removed |
| `home` (new, copies `app.home`) | ORIVILO home | ORIVILO หน้าแรก | the example's own key for the home link |

**Warm:** `signInHeading` "Welcome to ORIVILO" / "ยินดีต้อนรับสู่ ORIVILO"; `signedOut` "Bring your
business. Leave with a brand you can build on." / "เล่าเรื่องธุรกิจของคุณ​แล้วได้แบรนด์ที่ต่อยอดได้";
`access` "Anyone can sign in with Google. For now, brand reports and businesses are for approved
accounts." / "ใครมีบัญชี Google ก็เข้ามาได้ ส่วนรายงานแบรนด์และธุรกิจ​ตอนนี้เปิดให้บัญชีที่ได้รับอนุมัติก่อน";
the other keys as plain. Why plain: the heading says what the screen does (finding 4), and the
plain line is the brief's own promise ("From business intent to living digital products"), where
the warm line promises "a brand you can build on", which the product does not yet prove.

Lines measured (no Thai phrase breaks inside itself on any render): the Thai line under the heading
at 360 and 1280 reads "เปลี่ยนสิ่งที่ธุรกิจตั้งใจให้เป็นแบรนด์ / ระบบออกแบบ และผลิตภัณฑ์"; the access line at
360 "บัญชี Google ไหนก็เข้าสู่ระบบได้ / ส่วนรายงานแบรนด์และธุรกิจ / ตอนนี้เปิดให้เฉพาะบัญชีที่ได้รับอนุมัติ"; the
callback line at 360 "เข้าสู่ระบบด้วย Google ไม่สำเร็จ / กด "เข้าสู่ระบบด้วย Google" / เพื่อลองอีกครั้ง". The
English line under the heading is `text-balance` ("Turn what your business stands for into / a
brand, a design system and a product.") and the access line `text-pretty`, so no word stands alone.

The same Thai word stays in 6 lines of `apps/web/i18n/messages.ts` outside the account group and 4 of
the design system's catalog (the sign-in links "ไปหน้าลงชื่อเข้าใช้" and their notes; one more, the URL
hint, is about signing in to another site and stays). Changing them is a follow-up copy card (needs
decision 7), not this screen.

## 6. What stays from round 1, re-measured

- **States.** Signed out, signing in, callback failed, limited, failed, failed with a reference,
  not configured, signed in, signed in with no workspace name; the not-configured and signed-in
  views have no board and keep the shell.
- **Refusal region.** `role="status"`, polite, mounted empty, one `Badge` `danger` and its line under
  the button, the reference line in 14 px secondary ink.
- **Button drift.** 0.00 px, read in page coordinates, between first render and every visible
  picture loaded, on each of the 55 renders that hold the button (both compositions, both languages,
  both modes, 360, 1280 and 1440); and the button's top is the same in every signed-out state
  rendered (signed out, signing in, callback failed, limited, failed with a reference) at each width.
- **Every part inside the first 800 px.** A: the access line ends at 760 (1280 by 800) and 405.8 (360
  by 800), 488.1 at 360 with a refusal. B: 439 and 382.8 to 410.
- **Sideways scroll.** 0 on every render.
- **Focus.** The Button's own form, the `focus.ring` border, a 1 px inner line and the 3 px halo
  (`B-focus-*`, `A-focus-*`). Halo to the nearest glyph ink, Thai, tallest stack laid on the
  neighbour's line, read from pixels at 2x, light and dark equal: under the line above, 20.2 px at
  1280 and 20.7 at 360 (A), 20.7 at both (B); over the access line, 211.2 at 1280 and 47.5 at 360 (A,
  the access line sits at the panel's foot), 23.5 (B); over a refusal, the Badge box 9 px under the
  halo (the form's 12 px gap less 3) and the refusal line's ink 27.0 at 1280 (A and B).

## 7. Tokens and components

Grounds `surface.card` (A's panel, B's card), `surface.canvas` (the stage, dark set); text
`text.primary`, `text.secondary`; Badge `danger` (refusal) and `neutral` (sample label); Button
`primary` (the action) and `ghost` `sm` (the language switch, the app's own); `Logo` horizontal; type
`type.display.lg` (A) and `type.display.md` (B and A at 360), `type.body.md`, `type.body.sm`; the
board's tokens through `CanvasBoard` and the example. No new token, recipe, pair or shared component;
`pnpm contrast` is not affected.

## 8. Spec lines that must change

For product, against the spec text in the worktree (v1.2):

1. **Rules and bounds, the comment 11189 paragraph.** Old: "the page stays inside the Studio shell
   (neutral profile, system mode, `layout.tsx` unchanged; ...)". New: "the signed-out sign-in screen
   shows no shell header; its top holds the lockup as the home link and the language switch; the
   signed-in and not-configured views keep the shell header; `layout.tsx` changes only to move the
   header into a route group (needs decision 3)".
2. **Ruling 5 of comment 11201 and `account-width-1`.** Old: "The shell header, the neutral profile
   and system mode stay as they are, and `layout.tsx` itself keeps no diff (row 14)". New: "The
   neutral profile and system mode stay; the stage is always in dark mode; the shell header is not
   shown on the signed-out view (rule above)."
3. **`signin-screen-1` part 1.** Old: "the ORIVILO mark (`Logo` of kind `mark`), an image named
   "ORIVILO", and the heading". New: "the ORIVILO lockup as a link home named `account.home`, and the
   heading `account.signInHeading`". Part 3, old: "the only focusable control of the screen". New:
   "the only primary action; the screen's other stops are the home link and the language switch,
   before it".
4. **Row 1.** The quoted copy becomes section 5's; "the mark, an image named ORIVILO" becomes "the
   lockup link"; the page test's order of parts adds the top row first.
5. **Row 14.** Old: "The header's stops come first as `layout.tsx` sets them today; then, signed out,
   "Sign in with Google" is the only stop in the screen", and the check that the diff of
   `apps/web/app/layout.tsx` against `origin/develop` is empty. New: "signed out: the home link, the
   language buttons (the current one disabled), then the sign-in button; nothing inside the board";
   the layout diff check is replaced by the route group's own test.
6. **Rows 2 to 6 and 9.** The copy changes of section 5; the clauses "pass with their text
   assertions unchanged" (rows 3 and 4) read "pass with their assertions reading the catalog keys":
   the ORV-286 and ORV-122 tests that pin the Thai or English literal change with it.
7. **`signin-graphic-1` clause 1.** Old: the closed list of eight nodes, "4 to 7 nodes at 1280", and
   lines from `FOUNDATION_REQUIRES` and `GUIDEBOOK_VISUAL` (W3). New: "the board of the ORIVILO canvas
   example, drawn by the example (`OriviloStage`), its nodes at flow x 1440 and after, without
   chapters 06 and 07, in the region and zoom of design section 2; its lines are the example's
   `EDGES` among the drawn nodes". W3 is retired.
8. **Clause 2.** Old: an AI label "on its own box" for each node with an AI picture, and the closed
   string list of design section 3 with the chip and the credit. New: "one visible label,
   `account.graphicLabel`, says the board is a sample and that some pictures are made with AI; the
   board's own strings are the example's; the read-only chip, the status line and the library
   credit are not shown". Row 21 changes the same way.
9. **Clause 3.** Old: "At most two nodes show a picture"; "drawn by code ... first". New: "the
   pictures are the example's own for the drawn region: the ten files of design section 2, four of
   them made with AI; nothing new is generated". Row 24: "at most 2 entries" becomes "the ten files
   of design section 2"; `orivilo-canvas.test.ts` passes with the new export's tests added, not
   "unchanged".
10. **Clause 4.** "no `CanvasBoard` prop is added for this" stays true for reach; the furniture prop
    of needs decision 4 is added for the look.
11. **Clause 5.** The home of the pictures is `apps/web/public/orv-274/` (the paths the example
    writes), the ten files copied by a recorded step and compared byte for byte.
12. **Clause 6.** "the graph's nodes sit beside the parts and never under them": A keeps it (the
    panel and the board share no x range). The 360 reduced form becomes "the band of design section
    2 (zoom 0.36, about five nodes)".
13. **Clause 10.** "The graph is drawn inside the example of `account-example-1`" becomes "the
    account example composes the canvas example's `OriviloStage`".
14. **`signin-graphic-1` and the lane.** The licence widening of ruling 6 of comment 11201 now covers
    four AI pictures, four glass renders and two SVG lockups on this screen (the "for this demo only"
    text of `IMAGES`); lane L stays.
15. **Out of scope.** "the header" leaves the out-of-scope list for the signed-out view.

## 9. Decided against

- **B as the recommendation.** Its start 40 percent is bare ground once no node may sit under the
  card; with nodes there the card cuts their text (both rendered).
- **The stage following the system mode.** Light, the board's white nodes merge with the white panel
  (`*-stage-follows` shots).
- **The whole prototype at fit (zoom 0.25).** It is the owner's screenshot: rich at a glance, every
  word unreadable.
- **A fresh sparse board (round 1).** The owner asked for the prototype's own board.
- **A slow drift or flowing edges.** Ambient motion (DESIGN.md 3.3, anti-pattern 6).
- **The glass panel (`Card variant="panel"`).** It sits on a `Backdrop` only and throws elsewhere;
  the stage is a board, not the backdrop.
- **One AI label per node.** Four AI pictures in five nodes would add four chips over the work; one
  board label says it once.
- **Keeping the read-only chip.** With the bleed it lands cut at the window's corner; the sample
  label already says what it says.
- **ลงชื่อเข้าใช้ on this screen.** The Thai benchmarks say เข้าสู่ระบบ (finding 6).

## 10. Screens to check in visual QA

On the Storybook build of `Examples/Application: Account`, the signed-out stories in Thai and
English, light and dark, at 360, 1280 by 800 and 1440 by 900: the panel and the board meet at one
straight seam with only lines crossing it; the board reaches the window's top, end and foot with no
frame or corner showing; no node runs under the sample label; the lockup and the language switch
share one row; the 56 px Thai heading clears its line box; the line, the button and the access line
keep their phrase breaks; the nested board inside "The brand in use" shows its nodes (the one known
look issue); the button in the same place in every signed-out state; focus on the home link, the
language button and the sign-in button with the halo clear of its neighbours; nothing on the board
moving with motion reduced.

## 11. The proof

Rendered in headed Google Chrome (Playwright `channel: "chrome"`, `headless: false`,
`--window-position=2000,100`, a temporary profile, scale 2) from a scratch page built once with the
design system's Vite and Tailwind plugins (no dev server) and served as static files on
127.0.0.1:7352, pictures read from the worktree's `.storybook/static/orv-274/`. The page composes the
real `Logo`, `Button`, `Badge`, `Card`, `DesignProfileBoundary`, `LocaleProvider` and `Phrases`, and a
scratch copy of `orivilo-canvas.tsx` (imports re-pointed, nothing else changed) with one added
export, `OriviloStage`, which renders the example's own board with no page header, no dock, a fixed
view and a node filter; a scratch style stands in for the furniture prop. 56 shots in
`.orivilo/runs/ORV-347/ORV-347-design-r2/screenshots/` of the main checkout, the contact sheet
`ORV-347-design-r2-contact-sheet.png` and the owner sheets `ORV-347-r2-A.png` and `ORV-347-r2-B.png`
(1440 by 900 and 360, Thai, dark system mode; the stage is dark in every mode, so no light sheets;
the light renders are on the contact sheet). Line breaks per grapheme from `Range` rectangles;
animations from `document.getAnimations()`; picture bytes from the static folder. The server and the
browser were stopped, the build and the profiles deleted.

## 12. Needs decision

1. **A or B.** Default: A.
2. **The stage always dark.** Default: always dark; the panel follows the system mode.
3. **The header in a route group.** `apps/web/app/(shell)/layout.tsx` for every route but `/account`;
   the account page renders the header on its signed-in and not-configured views. Default: yes.
4. **Two API additions.** (a) The canvas example exports `OriviloStage({ view, from, label })` (an
   example's export, not a shared component); (b) `CanvasBoard` takes a prop that drops its
   read-only chip, status line and library credit (a component API change, lane L; the credit is
   xyflow's MIT attribution, which the licence does not require on screen). Default: both; without
   (b) the chip shows cut at the top end corner.
5. **The ten pictures on the app.** Four made with AI, four glass renders, two SVG lockups, 271940
   bytes, copied to `apps/web/public/orv-274/`. Default: yes, under the licence widening of ruling 6.
6. **Copy set.** Default: plain.
7. **เข้าสู่ระบบ elsewhere.** Default: this screen now; the 10 other strings in a follow-up copy card.
8. **One board label carrying the AI note** in place of per-node labels. Default: yes.
9. **U+00A0 in the quoted button name** of `callbackFailed`, both languages (ruling 4 of comment 11201
   declined it for the old string). Default: yes, it keeps the name whole at 360 and 1280.

## Change log

- v1 (2026-12-08, task ORV-347-design): two compositions in the shell's column, no graph.
- r1 (2026-12-08, task ORV-347-design-r1): a sparse five-node sample board drawn by `CanvasBoard`,
  composition B (the board around a card) recommended, builder rows F1 to A2. Rejected by the owner
  (comment 11208).
- r2 (2026-12-08, task ORV-347-design-r2): rewritten as one document. A benchmark of seventeen
  sign-in screens with eight findings; the stage is the prototype board itself (chapters 02 to 05,
  always dark, bleeding to the window's edges, inert); no navigation on the signed-out view; plain
  and warm copy sets, plain drawn; compositions A (the panel and the board, recommended) and B (the
  card on the board); round 1's states, refusal region, drift bound and focus readings re-measured;
  fifteen spec changes for product; nine decisions. Builder rows wait for the owner's choice.
