# ORV-347 design: the account page as one example screen, the sign-in screen first

Card: ORV-347. Spec: `docs/specs/ORV-347/spec.md` v1.0, rows 1 to 14, with the rules `account-view-1`,
`signin-screen-1`, `signin-refusal-1`, `account-copy-1` and `account-example-1`, and the main
session's rulings of ORV-347 comment 11192 (land on the business list, the one access line, Google
only, the not-configured heading kept, a denied workspace as today, the copy in the design system's
catalog). Example `AccountScreen` in `packages/design-system/src/examples/account.tsx`, stories
under `Examples/Application: Account`. Rows 15, 16 and 17 render nothing and have no design row.

## The ask and the decision

A person who lands on `/account` signed out must read, in this order: whose product this is, what
signing in gives, the one thing to press (with the place a refusal appears), and who can use the
product today. The content is four short parts, so the risk is the template look: a logo over a
centred card with a Google button and grey fine print. The owner's bar (ORV-347 comment 11189) is
the system look of ORV-322: tonal layers in place of strokes, rims, one bold plane, no plain or
templated screen.

Two compositions were drawn and rendered on the same content (section 7):

- **A, the bento pair.** The mark on the canvas, then two siblings of one height: the view's one
  emphasis plane holding the heading and what signing in gives, and a white card holding the button,
  its status region and the access line. For a person who should take in the promise and the action
  at one glance, with the brand spent once, on the promise.
- **B, the stage.** A `Backdrop` cut to a rounded stage inside the page, holding one frosted top
  panel with the stacked lockup, the page header, the button, and the access line on a tile. For the
  frosted-glass look of the reference, with every part in one surface.

**Recommendation: A.** It reads in the order of `signin-screen-1` from left to right and top to
bottom, it spends the signature once on the sentence the person needs, and it bends no rule: B needs
a `Backdrop` that ends above plain canvas (the shell's `layout.tsx` stays as it is, so the backdrop
cannot be the page ground; R3-I.3 wants a page backdrop to reach the window's foot), its frosted
panel is opaque in dark mode and inside a profile, so the look it is chosen for shows in light mode
only, and two insets at 360 leave the text 264 px wide against A's 280. B also stays the closest of
the two to the templated centred card on a glow. Rows below build A; section 2.3 lists what B
changes.

The `frontend-design` critique, both compositions against its list of tells and DESIGN.md section 9:

- Removed from both: the centred column with centred text (both start on the header's edge, text
  start-aligned); a logo repeated over the form (A uses the mark, B keeps the lockup inside the
  panel, away from the header's); the "or" divider, provider stacks and a terms checkbox (one
  method, Google only); grey fine print under 14 px (the access line is 14 / 1.7 secondary, 6.78 to
  1 light); an illustration filling the side (no approved asset, nothing beyond the four parts).
- Removed from A: the gradient wash as decoration (the one plane carries the heading and the
  promise, so the colour is content, not ground); the card kit (the two siblings are of two kinds,
  a plane with no rim and a white card with its rim, not twins).
- Left in B: the frosted card on a glowing field, the look most sign-in templates share; the stage
  softens it but it stays the nearest of the two to a template.

Both stay inside the shell: the neutral profile, system mode, under the app's header, one start
edge with the header's logo (measured: 400 px at 1440, 16 px at 360, the header's logo at the same
x), and both keep every part of `signin-screen-1` inside the first 800 px at 360 by 800 and 1280 by
800 (section 4).

## 1. Structure

Composition A at 1440 (the shell's column: `max-w-2xl` with 16 px padding, content 640 px):

```text
[shell header: horizontal logo 24, Studio, Account          Thai  English]
  48 px
  (mark, 56 px, an image named ORIVILO)
  32 px
  +-- emphasis plane, 312 --------+ 16 +-- card, 312 ------------------+
  | Sign in                       |    | [ Sign in with Google ]  lg,  |
  | to ORIVILO      (h1, 32/1.25) |    |   full width of the card      |
  |                               |    | status region (empty, polite) |
  | Signing in gives you your own |    |                               |
  | workspace, ... (16/1.7, white)|    | Anyone with a Google account  |
  |                               |    | can sign in. ... (14, second.)|
  +-------------------------------+    +-------------------------------+
       siblings of one height; the access line sits on the card's foot
```

At 360 (content 328): the same order in one column, the plane over the card, 16 px apart; the mark
and the column keep their sizes.

Signed in, the plane holds "Account and workspace" and "Signed in as {email}", the card holds the
workspace line, then "Go to your businesses" (primary) over "Sign out" (secondary). Not configured,
the mark and one white card holding "Account and workspace" and the not-configured line; no plane.

## 2. Rows the builder builds

Every colour, line and ground is a semantic token or comes from a catalog component; the example
names no recipe class (`node-views.test.ts`) and no colour, radius or shadow value of its own.
Components and props read from their types: `Logo` (`LogoProps`: `kind`, `height`, `decorative`,
`className`), `Card` (`CardStaticProps` and `CardPlaneProps`: `variant`, `as`, `className`),
`Button` (`ButtonProps`: `variant`, `size`, `loading`, `loadingLabel`, `asChild`, `type`), `Badge`
(`BadgeProps`: `variant`, `size`, `className`). `Phrases` is the one exported from
`color-view.tsx` (on `phraseParts`, split at ASCII white space and at each U+200B); no third copy is
written. Data attributes are for plays and tests only.

### 2.1 Signed out (rows 1 to 6, 9, 13, 14)

<!-- prettier-ignore -->
| # | What | Target | How a play or test holds it |
| --- | --- | --- | --- |
| S0 | Props (suggested; the tech notes may rename) | `AccountScreen` takes one `view`: `{ kind: "not-configured" }`, `{ kind: "signed-out"; formAction; pending: boolean; refusal: AccountRefusal \| null }` or `{ kind: "signed-in"; email: string; workspace: string; businessesHref: string; signOutAction }`, with `AccountRefusal = { reason: string; retry?: string; reference?: string }`, the shape `signInLine` returns today, filled by the app (W1 unchanged). The screen reads every word from `useMessages().account`; it knows no route (the way on arrives as `businessesHref`, as `BusinessListScreen` takes its links) | Page test: `page.tsx` renders the example (row 15) |
| S1 | Frame and column | The page's `main` carries no class and holds only `AccountScreen` (row 15). The example's root: `div data-account-screen className="@container mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 pt-12 pb-12 text-pretty"`. `max-w-2xl px-4` is the shell header's column, so the screen's start edge is the header logo's (400 px at 1440, 16 at 360, measured). Top-anchored, no `justify-center`, no `min-h-dvh`: ORV-112 D2a holds (the button never moves when the status region grows). 48 px under the header in place of today's 96: at 360 by 800 English the header wraps to two rows and the access line still ends at 654.9 | `expectFitsAt360` on the `data-narrow` frame; the ORV-112 markup guard moves from `main` to `[data-account-screen]` (needs decision 4) |
| S2 | The mark (part 1, row 1) | `Logo kind="mark" height={56} className="self-start"`, not decorative, so it is an image named "ORIVILO" from the catalog (`logo.name`). Why the mark: the shell header draws the horizontal lockup 70 px above at the same start edge; a second wordmark there read as a repeat in the first proof round (stacked lockup at 72), the mark alone reads as the product's sign. 56 px: big enough to lead, the master ring form (`logo-size-1`), smaller than the heading's block. Needs decision 3 (the spec says "lockup") | Play: `getByRole("img", { name: "ORIVILO" })` inside `[data-account-screen]`, before the `h1` in document order |
| S3 | The pair | `div className="grid gap-4 @[36rem]:grid-cols-2"`: two columns from a 576 px column (desktop: 312 each), one column under it. Grid rows stretch, so the plane and the card share one height at every line count (measured 262.8 Thai, 289.9 English at 1440) | Play at 1280: `expectSameHeight` on `[data-account-plane]` and `[data-account-card]` |
| S4 | The plane (parts 1 and 2) | `Card variant="emphasis" data-account-plane className="gap-4"`: the view's one emphasis plane (`uil-emphasis-1`), text only, every child in the plane's own ink. Children: `h1 className="m-0 text-display-md text-balance"` with `<Phrases text={signInHeading} />` (32 / 1.25, the display face; `text-display-md` pads its own 16 px top), then `p className="m-0 text-body-md"` with `<Phrases text={signedOut} />` (16 / 1.7, white on the plane). No `PageHeader` here: its title and description take `text.primary` and `text.secondary`, which the plane's ink rule refuses. 16 px between heading and line (the plane's own 8 read as one block with the 32 px heading) | Play: the `h1` text equals `account.signInHeading`; the project `afterEach` (`emphasisFindings`) passes |
| S5 | The action card | `Card data-account-card className="justify-between gap-6"` (a white card, the container rim, 24 px padding). First child `form action={formAction} className="flex flex-col gap-3"` holding S6 then S7; last child S8. `justify-between` puts the access line on the card's foot, so its last line closes level with the plane's, and the room between the button and the access line is where a refusal grows | Play at 1280: the bottom of `[data-access]` within 24.5 px of the card's bottom |
| S6 | The button (part 3, rows 2 and 14) | `Button type="submit" variant="primary" size="lg" loading={pending} loadingLabel={signingIn} className="w-full" data-signin-button`, label `signInWithGoogle`. Full width of the card (264 at 1440, 280 at 360): the spinner opens the leading slot when loading, and a full-width box keeps its width, so the box does not move at all (measured: top, left, width and height equal to 0.00 px across signed out, signing in, callback failed, limited, failed and failed with a reference, both languages, 1280 and 360). `lg` (48 px): the one action of the screen. The only focusable control of the signed-out screen | Play "Signing in": `aria-busy="true"`, one run for two clicks, the box's `getBoundingClientRect()` equal within 0.5 px between rest and pending |
| S7 | Status region and a refusal (rows 3 to 6) | `div role="status" aria-live="polite" data-signin-status className="flex flex-col gap-2"`, mounted from the first render, empty until a refusal. A refusal: `Badge variant="danger" size="sm" className="self-start"` with `problem`, then `p className="m-0 text-body-md" data-signin-line` with `<Phrases text={refusal.reason} />` and, when there is a retry, one space and `span className="inline-block max-w-full"` holding the whole retry ("Try again in 5 minutes." / "ลองใหม่ได้ในอีก 5 นาที", kept on one line as today, ORV-122 design R2), then, for row 6 only, `p className="m-0 text-body-sm text-text-secondary" data-signin-reference` with the filled reference line, not through `Phrases` (an id). 12 px under the button (the form's gap). Why the Badge and not an Alert: the spec names the badge and its line (`signin-refusal-1`), the ORV-286 and ORV-122 tests assert that text, and an Alert would add an icon tile, a danger edge and its own live role inside this live region, making a refusal the loudest thing on a screen whose job is the one button; the Badge word carries the meaning, the line says the fix | Plays "Callback failed", "Limited", "Failed", "Failed with a reference": one line in the region; the button's box as S6 |
| S8 | The access line (part 4) | `p className="m-0 text-body-sm text-text-secondary" data-access` with `<Phrases text={access} />`. 14 / 1.7 in secondary ink: the least important part, quieter than the promise, still text, never fine print under 14 | Page test: the parts in the order of `signin-screen-1` |
| S9 | A denied workspace (row 9) | The signed-out screen as S1 to S8, nothing of the session passed in. No design change | Page test "with a Denied workspace" |

### 2.2 Not configured and signed in (rows 7, 8, 10, 13, 14)

<!-- prettier-ignore -->
| # | What | Target | How a play or test holds it |
| --- | --- | --- | --- |
| N1 | Not configured (row 7) | S1 and S2, then one `Card as="section" data-account-card className="gap-2"` across the column: `h1 className="m-0 text-display-md text-balance"` with `<Phrases text={heading} />`, `p className="m-0 max-w-[65ch] text-body-md text-text-secondary"` with `<Phrases text={notConfigured} />`. No plane: the signature is not spent on an environment that is not set up; no button, no status region | Story "Not configured"; no `button` in `[data-account-screen]` |
| A1 | The plane, signed in (row 8) | S4 with `heading` as the `h1` and, in the `p`, the sentence `signedInAs` with its value: the copy before `{email}` through `Phrases`, one space, then `bdi className="wrap-anywhere"` holding the email (a long address breaks anywhere inside the plane: "a.very.long.address.for.wrapping@e / xample-workspace-domain.co.th" at 360, measured, no sideways scroll). The text content equals `fill(signedInAs, { email })`. Each of the four templates holds its value last, so the split is "the copy up to the placeholder" | Page test "signed in shows no failure", text equals the filled string |
| A2 | The card, signed in (rows 8, 10) | `Card data-account-card className="justify-between gap-6"`. First `p className="m-0 text-body-md" data-workspace` with `workspace` and the name in `bdi className="wrap-anywhere"` as A1; when the name is empty, the same `p` with `text-text-secondary` and `<Phrases text={workspaceUnnamed} />` (a missing value is quieter than a value; never "Your workspace:" with nothing after it). Then `form action={signOut} className="flex flex-col gap-3"`: `Button asChild variant="primary" size="lg" className="w-full"` around `a href={businessesHref} data-open-businesses` with `openBusinesses`, then `Button type="submit" variant="secondary" className="w-full" data-sign-out` with `signOut`. Weights: the way on is the view's one primary action and the larger; sign out is the secondary fill at md, still easy to find. The long Thai name breaks at its word boundaries inside the card ("บริษัทพัฒนาซอฟต์แวร์ / เพื่อการออกแบบอัตลักษณ์แบรนด์และ / ผลิตภัณฑ์ดิจิทัลจำกัดมหาชน" at 360, measured) | Play "Signed in": Tab reaches `[data-open-businesses]` then `[data-sign-out]`; the link's `href` is `/business` |

### 2.3 What composition B would change

If the owner picks B, S1, S6, S7 and the copy rows stay; these change:

1. The root takes `pt-6` and holds `Backdrop className="rounded-container @[36rem]:p-12" data-stage`
   (no padding under 576, so at 360 the panel fills the stage and the two 24 px corners coincide;
   with an inset they read as two mismatched radii, seen in the first round).
2. Inside it one top panel, `Card variant="panel" as="section" data-account-card className="gap-6"`,
   holding in order: the stacked lockup (`Logo` with `kind="stacked"` and `height={72}`); a
   `PageHeader` with the heading as `title` and the promise as `description`, each through
   `Phrases` (the `h1` and its secondary line through the component); the form of S6 and S7; and a
   tile, `div className="rounded-tile bg-surface-panel-tile p-4"`, holding S8.
3. No emphasis plane. Signed in: the `PageHeader` holds `heading` and the `signedInAs` sentence, the
   workspace line sits on the same tile form, the two buttons in `flex flex-wrap gap-3`, both `lg`.
4. A story check of R3-I.3 does not apply (the stage keeps its content height); needs decision 5.

## 3. States

<!-- prettier-ignore -->
| State | What shows | Story, screenshot |
| --- | --- | --- |
| Signed out (row 1) | Mark, plane (heading, promise), card (button, empty region, access line) | "Signed out"; `A-signed-out-{light,dark}-{th,en}-{1440,360}` |
| Signing in (row 2) | The button keeps its label, the Button's spinner on the leading side, `aria-busy`, the status line `signingIn` read by the Button's own `role="status"`; the box does not move | "Signing in"; `A-signing-in-*` |
| Callback failed (row 3) | Badge "Not done", the callback line (3 or 4 lines; in Thai the quoted button name stays on one line at 1440 and at 360) | "Callback failed"; `A-callback-failed-*` |
| Limited (row 4) | Badge, the reason with "Try again in 5 minutes." on two lines | "Limited"; `A-limited-*` |
| Failed (row 5) | Badge, one line | "Failed"; `A-failed-*` |
| Failed with a reference (row 6) | Badge, the line, "Reference: req-7f3a" in 14 secondary on its own line | "Failed with a reference"; `A-failed-reference-*` |
| Not configured (row 7) | Mark, one card with heading and line, no control | "Not configured"; `A-not-configured-*` |
| Signed in (row 8) | Plane with heading and email; card with workspace, the way on, sign out | "Signed in"; `A-signed-in-*` |
| No workspace name (row 10) | "Your workspace has no name yet." in secondary ink | "Signed in, no workspace name"; `A-signed-in-no-name-*` |
| Long values at 360 (row 13) | The long email breaks inside the plane, the long Thai name at its words inside the card | stress shots `A-signed-in-long-values-{light,dark}-{th,en}-360` (proof; the stories take the fixtures of row 13) |
| Focus (row 14) | The Button's own focus form: its border in `focus.ring`, a 1 px inner line in its ink and the 3 px halo | `A-focus-sign-in-*`, `A-focus-sign-in-refused-*`, `A-focus-open-businesses-long-values-*`, `A-focus-sign-out-*` |
| Hover, pressed | The Button's recipe states (`action.primary-hover`, `-press`; the secondary fill steps) | not shot (pointer states) |
| Disabled, empty, selected | Not applicable: nothing on the screen is disabled (loading is `aria-disabled` inside the Button), no list, nothing is picked | none |
| Dark | Same shapes; plane violet.600 to violet.900, card `surface.card` dark with its rim, the button turns light ink | every `-dark-` shot |

## 4. Widths and lines, measured in the proof

<!-- prettier-ignore -->
| Measure | Value |
| --- | --- |
| Sideways scroll (`scrollWidth - clientWidth`) | 0 on all 142 renders (94 shots, 48 measures) |
| Every part inside the first 800 px (row 1), the bottom of the access line | A: 421.8 Thai and 448.9 English at 1280 by 800; 635.1 and 654.9 at 360 by 800. B: 513.4 and 540.5; 621.7 and 603.3 |
| Button drift across the six signed-out states | 0.00 px in top, left, width and height, A and B, Thai and English, 1280 and 360 |
| Start edge | the mark, the plane and the header logo at x 400 (1440) and 16 (360) |
| Column widths | plane and card 312 at 1440 (text 264), 328 at 360 (text 280) |
| Thai phrases that break inside themselves, with the escapes of needs decision 1 and 2 | none, in every Thai state of A and B, at the 328 frame and at 1440 |
| The same without the escapes | A and B at 360: "ลงชื่อเข้าใช้แล้วคุณจะได้เวิร์กสเปซของตัว / เอง", a break inside the word ตัวเอง. At 1440: "...เวิร์กสเปซของ / ตัวเอง" leaves ตัวเอง alone on a line; the access line breaks at "ธุรกิจของ / คุณ" (A) and leaves "อนุมัติ" alone (B at 1440) |
| Thai heading | "ลงชื่อเข้าใช้ / ORIVILO" on two lines in the plane at both widths (the break between the phrases; the Latin line under a Thai line with no lower marks); "บัญชีและเวิร์กสเปซ" on one line |

The English lines wrap at spaces; no English break is a finding.

Focus halo against the ink of the line over and under it (the rule of ORV-345 E9: the halo's outer
edge at least 2 px clear of the glyph ink). Method: keyboard focus by Tab, the shot, then the tallest
Thai stack (`ขึ้นฟื้นซื้อ ฎูฏู`) laid on the neighbour's nearest line box in that line's own computed
font (an overlay, nothing moves), focus dropped, and the first and last ink rows read from pixels at
2x inside the halo's columns; the halo's edge is the control's box plus 3 px (`--_focus-shadow-fill`).
Readings, light and dark equal:

- Sign-in button over the access line: 88.9 px at 1440, 24.0 at 360.
- Sign-in button under the promise in the plane (360, one column): 53.2.
- Sign-in button over a refusal: the Badge pill starts 9.0 px under the halo (box edge; the pill's
  own glyphs sit inside it).
- "Go to your businesses" under the long Thai workspace name: 12.7.
- "Go to your businesses" over "Sign out": two controls 12 px apart, halos 6 px apart.

## 5. Tokens and components

Grounds `surface.canvas` (shell), `surface.card` (the card, through Card), the emphasis plane
`surface.emphasis-start` to `surface.emphasis-end` with `text.on-emphasis` (through Card
`emphasis`); text `text.primary`, `text.secondary`; feedback through Badge `danger`; action through
Button `primary` and `secondary`; focus `focus.ring` and `focus.halo-opacity` through the Button
recipe; type `type.display.md`, `type.body.md`, `type.body.sm`; shape `shape.container.radius`
(through Card), `shape.control.radius` (through Button); space on the 4 px scale. Components: Logo,
Card, Button, Badge (and Backdrop and PageHeader in B). No new component, token, recipe, pair or
profile. Pairs computed from the hexes of DESIGN.md 3.1 and `primitives.json` (not the check of
record, which is `pnpm contrast`): white on violet.600, the plane's lightest stop, 7.29 in both
modes (14.03 on violet.900, its dark end); `text.secondary` on `surface.card` 6.78 light, 7.04 dark;
`text.primary` on `surface.card` 18.12 light.

## 6. Screens to check in visual QA

On the Storybook build, each story of `account-example-1` in Thai and English, light and dark, at
360 and at the widest frame: the nine states under `examples-application-account--` (signed out,
signing in, callback failed, limited, failed, failed with a reference, not configured, signed in,
signed in with no workspace name) and their Thai pair, plus keyboard focus on the sign-in button (signed out and refused) and on both
signed-in controls with the long Thai name. Look for: one start edge with the shell header; the
plane and the card of one height at every line count of the promise and the refusal; the button in
the same place in every signed-out state; no Thai line breaking inside a word; the email breaking
inside the plane, never past it; the focus line and halo clear of the access line, the Badge and
the workspace line; nothing coloured inside the plane but its white.

## 7. The proof

Rendered in headed Google Chrome (Playwright `channel: "chrome"`, `headless: false`,
`--window-position=2000,100`, its own temporary profile, scale 2, reduced motion) from a scratch page
outside the worktree, built once with the package's Vite and Tailwind plugins (`vite build`, no dev
server) and served as static files on port 7347; the cheaper way, since the example does not exist
yet and a Storybook build would have needed it written first. The page imports the design system's
tokens, fonts, boundary, locale provider, `Logo`, `Card`, `Button`, `Badge`, `Backdrop`,
`PageHeader`, `fixtures` and `phraseParts` from this worktree by path, redraws the shell header as
`layout.tsx` draws it, and sets the spec's copy and fixtures, with the escapes of needs decision 1
and 2. 94 shots, the contact sheet `ORV-347-design-contact-sheet.png` and the owner's two sheets
`ORV-347-compositions-light.png` and `ORV-347-compositions-dark.png` (A and B side by side, Thai,
1440 and 360) are in `.orivilo/runs/ORV-347/ORV-347-design/screenshots/` of the main checkout. Line
breaks were read per grapheme from `Range` rectangles. The server and the browser were stopped, the
build and the profile deleted.

## 8. Decided against

- **A centred card, centred text, a glow behind it.** The template this screen most often becomes;
  B is the nearest to it and is not recommended.
- **The stacked or horizontal lockup in A.** It repeated the shell's own lockup 70 px above (first
  round); the mark is the product's sign without the echo.
- **A wider screen than the shell's column.** At 1440 a 1200 px screen would start 160 px left of the
  header's logo: two start edges.
- **`PageHeader` inside the plane.** Its inks are `text.primary` and `text.secondary`; the plane
  holds its own ink only (`uil-emphasis-1`).
- **An Alert for a refusal.** S7.
- **A Google "G" glyph on the button.** `icons.tsx` has none, Lucide carries no brand marks, and a
  brand asset needs its own licence and pack; the label names Google.
- **An illustration or a product picture beside the form.** No approved asset shows the product
  honestly today, and the spec allows nothing beyond its four parts (row 15).
- **The plane on the not-configured screen.** The signature would sit on a failure of the setup.
- **A `Backdrop` in A.** Under an unchanged `layout.tsx` it cannot be the page ground, and a stage
  is the shape B tests.

## 9. Needs decision

1. **`account.signedOut`, Thai, a U+200B (needed).** Without it, at the 328 frame the first phrase
   breaks inside a word ("...ของตัว / เอง"); with it the line breaks between phrases at both widths.
   The value, with the escape written out: `"ลงชื่อเข้าใช้แล้ว​คุณจะได้เวิร์กสเปซของตัวเอง ไว้เก็บธุรกิจและงานแบรนด์ของคุณ ครั้งแรกระบบจะสร้างให้เอง"`.
   The key is "Changed" in the spec, so no kept assertion moves.
2. **`account.access`, Thai, three U+200B (polish).** Without them no word breaks, but a phrase
   breaks in its middle and B leaves "อนุมัติ" alone on a line at 1440. The value:
   `"ใครมีบัญชี Google ก็ลงชื่อเข้าใช้ได้ แต่ตอนนี้​รายงานหลักฐานแบรนด์​และธุรกิจของคุณ​ยังเปิดให้เฉพาะบัญชีที่ได้รับอนุมัติ"`.
3. **The mark in place of a lockup.** Row 1 and `signin-screen-1` say "the ORIVILO lockup"; this
   design draws `Logo kind="mark"` at 56, an image named "ORIVILO" (S2). Proposed wording for row 1:
   "the ORIVILO mark, an image named ORIVILO". If the owner keeps the lockup, the stacked kind at
   72 is the fallback (shot in the first round; it repeats the header's lockup).
4. **The ORV-112 guard moves.** The markup test that pins `main` to `justify-start pt-24` (ORV-112
   D2a) moves to `[data-account-screen]` with `pt-12`; `main` carries no class (row 15). The rule
   it guards holds and is measured (S6: 0.00 px drift).
5. **B only: the backdrop under the shell.** B's `Backdrop` is a stage that ends above plain
   canvas, against R3-I.3 for a page backdrop; B's full look needs `/account` to own its page ground,
   a change to `layout.tsx` that the spec rules out.
6. **Optional, `account.callbackFailed`, Thai.** The quoted button name stays on one line today at
   both widths; `phraseParts` could still split it at its space on another width. A U+00A0 keeps it
   one part: `กดปุ่ม "ลงชื่อเข้าใช้ด้วย Google" เพื่อลองอีกครั้ง`. The key is "Kept" and pinned by
   the ORV-286 text assertions (row 3), so this design does not apply it.
