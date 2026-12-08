---
issue: ORV-347 (https://tpetkaew.atlassian.net/browse/ORV-347)
lane: M (a normal story: no change to a schema, a token, a component's public API, the resolver, or authentication and authorization; `auth-unchanged-1` holds the last one)
mode: POC mode short spec (`.claude/skills/ovl/SKILL.md`, section "POC mode")
version: 1.0
---

# ORV-347: the account page in line with the design system, the sign-in screen first

## Goal

The page at `/account` is drawn by one example screen of the design system, with a story for each of its states, and the real page composes that example. The weight is on its signed-out view, the sign-in screen: a person who arrives there can read at once whose product this is, what signing in gives them, the one thing to press, and who can use the product today.

## Why

The owner set this work on 2026-12-08 in ORV-347 comment 11189: go through the screens a customer meets and bring each in line with our Storybook, the sign-in page first and on its own; the landing page waits for product examples. The same comment records the facts of the page as it stands and the main session's six scope rulings, which "Rules and bounds" holds. This spec does not quote the owner; the comment is the source of his words.

The account page is the first screen of the product a new customer meets: every business screen and the brand evidence report send a signed-out person there (`signInHref="/account"`). Today it is a heading, a sentence and a button in a narrow column, composed in the app from base components, with no story of its own, so the design system cannot show or test it and a change to it is checked nowhere but in the app.

This spec is not a guard on a tool call, so the guard frame does not apply.

## Story

As a person who opens ORIVILO for the first time, I want the sign-in screen to tell me what ORIVILO is, what I get when I sign in and whether I can use it yet, so that I sign in with Google knowing what happens next, and once signed in I see my account and a way on to my businesses.

## What is real and what is not

- **Real today, unchanged by this work:** Google sign-in through Better Auth, the `sign-in` limit per network, the refusal lines and their reference id, the callback failure message, the workspace a first sign-in creates, the approved list that gates the brand evidence report and the business screens. `auth-unchanged-1` keeps every one of them as it is.
- **Real once built:** the example screen in the design system, its stories in Thai and English, and the page composing it. Deterministic markup with tests and Storybook plays.
- **Simulated in the stories only:** every story runs on fixture data (a fixture email, workspace name, wait and request id) and a fixture action that never reaches Google; the stories say so in their description. No story claims a person is signed in.
- **Not claimed:** the screen says nothing about AI, ratings, counts or success that no data backs. The line on who can use the product (`account.access`) states the approved-list rule as it is enforced today, nothing more.

## Acceptance criteria

Every row has a check a test or a walk can run. "Story" means a story of the example screen under "Examples/Application: Account" (name suggested) in `packages/design-system/src/examples/`; "page test" means `apps/web/app/account/page.test.tsx`. Each row quotes its copy in English then Thai; the keys are in "Copy". Rules named in a row are defined once, in "Rules and bounds".

<!-- prettier-ignore -->
| # | Given | When | User sees | Data effect | Check |
| --- | --- | --- | --- | --- | --- |
| 1 | `/account`, signed out, no `error` in the address, each locale, at 360 by 800 and 1280 by 800 | The page loads | The sign-in screen of `signin-screen-1`: the ORIVILO lockup, an image named "ORIVILO"; the heading "Sign in to ORIVILO" / "ลงชื่อเข้าใช้ ORIVILO"; "Signing in gives you your own workspace, where your businesses and their brand work are kept. The first time, it is created for you." / "ลงชื่อเข้าใช้แล้วคุณจะได้เวิร์กสเปซของตัวเอง ไว้เก็บธุรกิจและงานแบรนด์ของคุณ ครั้งแรกระบบจะสร้างให้เอง"; one primary button "Sign in with Google" / "ลงชื่อเข้าใช้ด้วย Google"; "Anyone with a Google account can sign in. For now, brand evidence reports and your businesses are open only to approved accounts." / "ใครมีบัญชี Google ก็ลงชื่อเข้าใช้ได้ แต่ตอนนี้รายงานหลักฐานแบรนด์และธุรกิจของคุณยังเปิดให้เฉพาะบัญชีที่ได้รับอนุมัติ"; the status region present and empty | None | Page test, both locales: one `h1` holding `account.signInHeading`, the parts in the reading order of `signin-screen-1`, one primary button in `main`, an empty `role="status"` region. Story play "Signed out", both locales, at 360 by 800 and 1280 by 800: the lockup, the heading, the `account.signedOut` line, the button and the `account.access` line each lie inside the first 800 px |
| 2 | Row 1's screen | The person presses "Sign in with Google" (a click, or Enter or Space on the focused button), then presses again while it waits | The button keeps its name, shows the Button's loading state and announces "Taking you to Google sign-in" / "กำลังพาไปหน้าลงชื่อเข้าใช้ของ Google"; the second press does nothing; the button does not move | One run of `signInWithGoogle` for the two presses; it starts Google sign-in with the return address of `account-landing-1`; then the browser goes to Google | Story play "Signing in", both locales: `aria-busy="true"` while pending, the fixture action runs once for two clicks, the button's box moves at most 0.5 px between rest and pending (ORV-112 design D2a). `actions.test.ts`: `signInSocial` is called with `{ provider: "google", callbackURL }` where `callbackURL` is the address of `account-landing-1` |
| 3 | `/account?error=state_mismatch`, signed out, each locale | The page loads | In the status region, the badge "Not done" / "ทำไม่สำเร็จ" and "Sign-in with Google did not finish, so you are not signed in. Press "Sign in with Google" to try again." / "ลงชื่อเข้าใช้ด้วย Google ไม่สำเร็จ คุณจึงยังไม่ได้ลงชื่อเข้าใช้ กดปุ่ม "ลงชื่อเข้าใช้ด้วย Google" เพื่อลองอีกครั้ง", once; the rest of row 1's screen unchanged | None | Page test: the ORV-286 blocks ("failed sign-in message", "failed sign-in message, Thai", "never echoes the address", "no error, no message", "no log") pass with their text assertions unchanged. Story "Callback failed", both locales |
| 4 | Row 1's screen (or row 3's); the network is over the `sign-in` limit with a wait of 300 seconds | The person presses "Sign in with Google" | The badge "Not done" / "ทำไม่สำเร็จ" and "Too many sign-in attempts from this network. Try again in 5 minutes." / "มีการลงชื่อเข้าใช้จากเครือข่ายนี้ถี่เกินไป ลองใหม่ได้ในอีก 5 นาที" (W2); the line of row 3, if it showed, is gone; the button does not move | None: Google sign-in is not started (ORV-122) | `sign-in-line.test.ts` and `SignInForm.test.tsx` cases pass with their text assertions unchanged (or move with the form, same assertions). Story "Limited", both locales: one line in the region, the button's box moves at most 0.5 px between rest and refused |
| 5 | Row 1's screen; the limit's count store is unavailable (code `SERVICE_UNAVAILABLE`) | The person presses "Sign in with Google" | The badge "Not done" / "ทำไม่สำเร็จ" and "You cannot sign in right now. Try again." / "ตอนนี้ยังลงชื่อเข้าใช้ไม่ได้ ลองใหม่อีกครั้ง"; no reference line | None: Google sign-in is not started (ORV-123) | As row 4's tests. Story "Failed", both locales |
| 6 | Row 1's screen; starting Google sign-in throws (code `INTERNAL_ERROR`), request id `req-7f3a` (fixture) | The person presses "Sign in with Google" | Row 5's badge and line, then on a line of its own "Reference: req-7f3a" / "รหัสอ้างอิง: req-7f3a" | None (ORV-144) | As row 4's tests. Story "Failed with a reference", both locales |
| 7 | `/account`, sign-in not configured in the environment (`MissingEnvError`), with or without `?error=state_mismatch`, each locale | The page loads | The lockup; the heading "Account and workspace" / "บัญชีและเวิร์กสเปซ"; "Sign-in is not available here yet: Google and the database are not set up." / "ยังลงชื่อเข้าใช้ในสภาพแวดล้อมนี้ไม่ได้ เพราะยังไม่ได้ตั้งค่า Google และฐานข้อมูล"; no button, no refusal line | None | Page test "not configured ignores error". `apps/web/e2e/pages.a11y.spec.ts`, the `/account` not-configured row: both locales, light and dark, 360 and 1280, zero violations. Story "Not configured", both locales |
| 8 | `/account`, signed in as `ana@example.com`, workspace "Ana Studio", with and without `?error=state_mismatch`, each locale | The page loads | The lockup; the heading "Account and workspace" / "บัญชีและเวิร์กสเปซ"; "Signed in as ana@example.com" / "ลงชื่อเข้าใช้อยู่ในชื่อ ana@example.com"; "Your workspace: Ana Studio" / "เวิร์กสเปซของคุณ: Ana Studio"; a way on "Go to your businesses" / "ไปที่ธุรกิจของคุณ"; the button "Sign out" / "ออกจากระบบ"; no sign-in button and no refusal line | "Go to your businesses" opens `/business`. "Sign out" ends the session and returns to row 1's screen | Page test "signed in shows no failure", both locales, plus: the way on is a link whose `href` is `/business`. `actions.test.ts` "a redirect is logged as ok" (sign-out to `/account`) unchanged. Story "Signed in", both locales |
| 9 | `/account`, a session whose workspace the helper denies (`Denied(404, "not-a-member")`, `Denied(403, "no-workspace")`), each locale | The page loads | Row 1's screen, with "Sign in to ORIVILO" / "ลงชื่อเข้าใช้ ORIVILO" as the heading; the session's email nowhere on the page | None | Page test "with a Denied workspace", the four cases, with the `h1` assertion now on `account.signInHeading` |
| 10 | Row 8's sign-in, but the workspace lookup gives no name (the name is empty) | The page loads | "Your workspace has no name yet." / "เวิร์กสเปซของคุณยังไม่มีชื่อ" in place of the workspace line; never "Your workspace:" with nothing after it | None | Page test, a new case, both locales. Story "Signed in, no workspace name", both locales |
| 11 | Each screen of rows 1 to 10 | The person switches the language at the header | Every string the screen shows changes language; in Thai the only Latin words are ORIVILO, Google, the email and the reference id | None | `check-i18n` (`packages/design-system`) passes and holds every key of "Copy" in both locales; the example and the page hold no literal UI string (`account-copy-1`); each story of row 15 exists in Thai and English |
| 12 | Each story of row 15 | It renders in light mode and in dark mode | The same layout in both modes, every text readable | None | Storybook test project: each story under both modes, the a11y addon reports zero violations. `pnpm contrast` output equals `develop`'s (no token and no profile change). Row 7's e2e row covers the real page in both schemes |
| 13 | Each story of row 15 at 360 px, with the fixture email `a.very.long.address.for.wrapping@example-workspace-domain.co.th` and the long Thai name without spaces of `src/components/fixtures.ts` as the workspace name | It renders | Nothing clipped, no sideways scroll, the long email and name wrap inside the screen | None | Story plays at 360: `scrollWidth` of the document is at most its `clientWidth`; `expectNoGlyphClip` (`src/testing/visual-asserts.ts`) on the heading, each line and the button label. Row 7's e2e row covers the real page at 360 |
| 14 | Row 1's screen and row 8's screen, keyboard only | The person presses Tab from the top of the page | The header's stops come first as `layout.tsx` sets them today; then, signed out, "Sign in with Google" is the only stop in the screen; signed in, "Go to your businesses", then "Sign out". Each stop shows the focus line, a line with a halo in the `focus.*` tokens (DESIGN.md section 7), never a selection look; Enter on the sign-in button starts row 2 | None | Story plays "Signed out" and "Signed in": the order of `document.activeElement` after each Tab inside the screen; the focused control's computed `box-shadow` or `outline` differs from its rest value. `git diff origin/develop -- apps/web/app/layout.tsx` is empty |
| 15 | The design system and the app at the PR head | Reading the example, its stories and the page | Nothing new beyond rows 1 to 14 | None | `account-example-1`: the example screen exists in `packages/design-system/src/examples/` and is exported from `@orivilo/design-system/examples`; its stories file holds one story per state of the closed list in `account-example-1`, each in Thai and in English (18 stories); `node-views.test.ts`'s rule that an example view names no recipe class holds for it; the page test asserts that `page.tsx` renders the example (a mock marker, as `SignInForm` is mocked today) and that `main` holds nothing else |
| 16 | The PR head against `origin/develop` | Reading the diff | Nothing | No change to authentication or authorization (`auth-unchanged-1`) | `git diff origin/develop --stat -- packages/auth apps/web/server apps/web/proxy.ts` prints nothing; `git diff origin/develop -- apps/web/app/account/actions.ts` shows one changed line, the `callbackURL` literal of `account-landing-1`, or nothing if the owner keeps `/account`; `actions.test.ts` passes with no assertion removed or changed, only row 2's assertion added; the page test's ORV-159 and ORV-286 blocks pass |
| 17 | The PR head | `pnpm lint && pnpm typecheck && pnpm test && pnpm contrast && pnpm build`, and CI | All pass | None | Quality gate output in the G3 packet |

## Rows that render nothing

- Rows: 15, 16, 17

## Rules and bounds

The scope rulings of ORV-347 comment 11189, as the envelope of this spec states them, hold here: the address stays `/account`; Google is the only sign-in method; authentication and authorization do not change (`auth-unchanged-1`); the page stays inside the Studio shell (neutral profile, system mode, `layout.tsx` unchanged); the composition, sizes and visual treatment are the designer's, and this spec fixes only what must be readable and in which order of importance (`signin-screen-1`); a network failure that shows the framework's error page is out of scope; the landing page and every other screen are out of scope.

### account-view-1

Which screen shows is chosen as `page.tsx`'s `load` chooses it today, unchanged: sign-in not configured (`MissingEnvError`) shows the not-configured screen (row 7); no session shows the sign-in screen (row 1); a session whose workspace the authorization helper denies (`Denied`) shows the sign-in screen with nothing of the session on it (row 9, ORV-159); otherwise the account screen (row 8, row 10 when the name is empty). A failed sign-in in the address (ORV-286 `signin-failure-1`) changes only the sign-in screen (row 3).

### signin-screen-1

The sign-in screen holds four parts, in this order of importance:

1. Whose product this is: the ORIVILO lockup, an image named "ORIVILO", and the heading `account.signInHeading`.
2. What signing in gives: `account.signedOut`.
3. The one action: the button `account.signInWithGoogle`, the only primary action and the only focusable control of the screen, with the status region of `signin-refusal-1` right after it in reading order.
4. Who can use the product today: `account.access` (open question 2, on its default).

Reading order: part 1 first, then part 2, then part 3; part 4 sits anywhere after part 1 (the designer's choice). At 360 by 800 and at 1280 by 800, every part lies inside the first 800 px of the page. The designer chooses the composition, the lockup's kind and size, the column, any surface or backdrop and the type sizes; these bounds are the whole of what the spec fixes.

### signin-refusal-1

The status region is a live region (`role="status"`, polite) that is in the screen before any refusal, empty until one. It shows at most one refusal at a time, each a badge `account.problem` with its line: the callback failure (row 3, the message of ORV-286 `signin-message-1`), the limit with its wait (row 4), a failure (row 5), a failure with its reference line (row 6). Which line shows for which state is `sign-in-line.ts`'s `signInLine`, unchanged (W1). A refusal from a press replaces the callback line. The sign-in button does not move when a line appears or goes (ORV-112 design D2a, at most 0.5 px).

### account-landing-1

After a sign-in that succeeds, Google returns the person to `/business`, the list of their businesses (open question 1, on its default). A sign-in that fails still lands on `/account` with its `error` (ORV-286 `signin-failure-1`, set by `onAPIError.errorURL` in `packages/auth/src/config.ts`, unchanged). Sign-out still returns to `/account`.

### auth-unchanged-1

No file under `packages/auth`, `apps/web/server` or `apps/web/proxy.ts` changes. In `apps/web/app/account/actions.ts` only the `callbackURL` literal of `account-landing-1` may change; the `sign-in` limit, its fail-closed path, the log lines, the refusal states and `signOut` stay as they are. In `page.tsx`, the logic of `load` and `signInFailed` keeps its behaviour (it may move, it does not change). Row 16 is the proof from the diff.

### account-copy-1

Every string the account screen shows has one home, the design system's catalog (`packages/design-system/src/i18n/messages/th.ts` and `en.ts`), in one group (`account`, name suggested), because the example that draws the screen reads its words there and its stories need both languages. In the same PR the app's `account` group in `apps/web/i18n/messages.ts` goes away, and the page's title and the e2e line of row 7 read the design system's group (`messagesFor`); no sentence is kept in both catalogs. The values only the server knows are filled into those sentences and are not copy: the email, the workspace name, the wait and the reference line. The app keeps its `wait` and `failure` groups, which other app screens share; the app formats the wait (`formatWait`) and the reference line (`referenceLine`) from them as it does today and hands the screen the filled text. Stories take their filled values (a wait, a reference line, in both languages) from a `-fixtures.ts` file beside them. The header's `app.account` link label stays in the app.

### account-example-1

The screen is one example of the design system (name suggested `AccountScreen`, in `packages/design-system/src/examples/account.tsx`), composed from catalog components; it may use draft components, as an example may (catalog README, "Statuses"). The real page renders that example inside its one `main` and adds no markup of its own; the app keeps the server work and the wiring of the action state (as `IntakeForm.tsx` wires `BusinessIntakeScreen`). The example has one story per state, each in Thai and in English, this closed list of nine: signed out (row 1), signing in (row 2), callback failed (row 3), limited (row 4), failed (row 5), failed with a reference (row 6), not configured (row 7), signed in (row 8), signed in with no workspace name (row 10). Each story renders at 360 px and under both modes (rows 12 and 13).

### Size

One PR. The example, its stories, the page rewiring and the catalog move are one vertical piece; if it runs over about 400 changed lines, the stories file is what grows, and the PR is not split by layer.

## Copy

Every key is in the group of `account-copy-1`. "Kept" means the text is unchanged and only its file moves; "changed" and "new" are this spec's. No middot, no em dash, sentence case.

<!-- prettier-ignore -->
| Key | English | Thai | Status |
| --- | --- | --- | --- |
| `title` | Account, ORIVILO | บัญชี, ORIVILO | Kept |
| `heading` | Account and workspace | บัญชีและเวิร์กสเปซ | Kept; rows 7 and 8 only |
| `signInHeading` | Sign in to ORIVILO | ลงชื่อเข้าใช้ ORIVILO | New; rows 1 and 9 |
| `signedOut` | Signing in gives you your own workspace, where your businesses and their brand work are kept. The first time, it is created for you. | ลงชื่อเข้าใช้แล้วคุณจะได้เวิร์กสเปซของตัวเอง ไว้เก็บธุรกิจและงานแบรนด์ของคุณ ครั้งแรกระบบจะสร้างให้เอง | Changed |
| `signInWithGoogle` | Sign in with Google | ลงชื่อเข้าใช้ด้วย Google | Kept |
| `signingIn` | Taking you to Google sign-in | กำลังพาไปหน้าลงชื่อเข้าใช้ของ Google | New; the Button's `loadingLabel` |
| `access` | Anyone with a Google account can sign in. For now, brand evidence reports and your businesses are open only to approved accounts. | ใครมีบัญชี Google ก็ลงชื่อเข้าใช้ได้ แต่ตอนนี้รายงานหลักฐานแบรนด์และธุรกิจของคุณยังเปิดให้เฉพาะบัญชีที่ได้รับอนุมัติ | New (open question 2) |
| `signedInAs` | Signed in as {email} | ลงชื่อเข้าใช้อยู่ในชื่อ {email} | Kept |
| `workspace` | Your workspace: {name} | เวิร์กสเปซของคุณ: {name} | Kept |
| `workspaceUnnamed` | Your workspace has no name yet. | เวิร์กสเปซของคุณยังไม่มีชื่อ | New |
| `openBusinesses` | Go to your businesses | ไปที่ธุรกิจของคุณ | New |
| `signOut` | Sign out | ออกจากระบบ | Kept |
| `notConfigured` | Sign-in is not available here yet: Google and the database are not set up. | ยังลงชื่อเข้าใช้ในสภาพแวดล้อมนี้ไม่ได้ เพราะยังไม่ได้ตั้งค่า Google และฐานข้อมูล | Kept |
| `problem` | Not done | ทำไม่สำเร็จ | Kept |
| `failed` | You cannot sign in right now. Try again. | ตอนนี้ยังลงชื่อเข้าใช้ไม่ได้ ลองใหม่อีกครั้ง | Kept |
| `limitReason` | Too many sign-in attempts from this network. | มีการลงชื่อเข้าใช้จากเครือข่ายนี้ถี่เกินไป | Kept |
| `limitRetry` | Try again in {wait}. | ลองใหม่ได้ในอีก {wait} | Kept; `{wait}` filled by the app |
| `callbackFailed` | Sign-in with Google did not finish, so you are not signed in. Press "Sign in with Google" to try again. | ลงชื่อเข้าใช้ด้วย Google ไม่สำเร็จ คุณจึงยังไม่ได้ลงชื่อเข้าใช้ กดปุ่ม "ลงชื่อเข้าใช้ด้วย Google" เพื่อลองอีกครั้ง | Kept |

Read as they are, in the app: `wait.seconds`, `wait.minutes`, `wait.hours` and `failure.reference` ("Reference: {requestId}" / "รหัสอ้างอิง: {requestId}"), filled by the app (`account-copy-1`); `app.account`, the header link.

## Worked examples

Both are not run: this role has no shell. Each copies its method from the file it names.

- **W1, the line `signin-refusal-1` shows, from `signInLine` in `apps/web/app/account/sign-in-line.ts` lines 33 to 43 and `referenceLine` in `apps/web/i18n/wait.ts` lines 39 to 46.** `node -e 'const pick=(s,cb)=>s===null?(cb?"callbackFailed":"none"):s.error==="rate-limited"&&Number.isFinite(s.retryAfter)&&s.retryAfter>0?"limitReason+limitRetry":s.code==="INTERNAL_ERROR"?"failed+reference":"failed";for(const [s,cb] of [[null,false],[null,true],[{error:"rate-limited",code:"RATE_LIMITED",retryAfter:300},true],[{error:"rate-limited",code:"RATE_LIMITED",retryAfter:0},false],[{error:"failed",code:"SERVICE_UNAVAILABLE"},false],[{error:"failed",code:"INTERNAL_ERROR"},false]])console.log(pick(s,cb))'` prints, one per line: `none`, `callbackFailed`, `limitReason+limitRetry`, `failed`, `failed`, `failed+reference` (rows 1, 3, 4, a limit with no usable wait, 5, 6). No rounding.
- **W2, the wait of row 4, from `formatWait` in `apps/web/i18n/wait.ts` lines 11 to 19.** `node -e 'const w=(s)=>s<60?["seconds",Math.ceil(s)]:s<=3540?["minutes",Math.ceil(s/60)]:["hours",Math.ceil(s/3600)];for(const s of [45,300,3541])console.log(JSON.stringify(w(s)))'` prints `["seconds",45]`, `["minutes",5]`, `["hours",1]`. Rounding: up to the next whole unit (`Math.ceil`). So 300 seconds is "5 minutes" / "5 นาที" (`wait.minutes.other`).

## Out of scope

- A network failure while the sign-in form posts, which shows the framework's error page (ruling in comment 11189).
- The landing page at `/` and every other screen: the brand evidence report, the business screens, the directions studio, the header (rulings in comment 11189).
- Any change to authentication, authorization, the `sign-in` limit, the callback failure address or the approved list (`auth-unchanged-1`); sign-in methods other than Google (open question 3).
- Telling a signed-in person whether their own account is on the approved list; the business list says so when they open it.
- A new token, a profile change or a new shared component; if the designer needs one, it is a proposal in the PR with its scope (DESIGN.md section 6), and a token is L lane.

## Open questions

Each has a default the work follows if the owner does not answer.

1. **Where a person lands after signing in.** Options: (a) the business list, `/business`; (b) `/account`, as today. Default: (a). What changes: in `apps/web/app/account/actions.ts` line 69, `callbackURL: "/account"` becomes `callbackURL: "/business"`; nothing else. Which tests pin the current target: none in `apps/web` (`actions.test.ts` does not read `signInSocial`'s body today; row 2 adds that assertion on the new value); `packages/auth/src/auth.integration.test.ts` lines 74, 94, 243 and 395 call the auth API with their own `"/account"` and do not change; `packages/auth/src/config.test.ts` and `config.ts` line 46 pin the failure address `/account`, which does not change. A person not on the approved list lands on the business list's own not-allowed line ("This is open only to approved accounts for now, and this account is not one of them.").
2. **Whether the sign-in screen says the product is open to approved accounts for now.** Options: (a) yes, one line, `account.access`; (b) no line. Default: (a). With (b), part 4 of `signin-screen-1` and the key go away.
3. **Sign-in methods.** Options: (a) Google only, unchanged; (b) add another method. Default: (a); (b) changes authentication and would be its own L-lane story.

## Depends on

- ORV-347 comment 11189: the owner's order and the main session's six scope rulings.
- `docs/specs/ORV-286/spec.md`: `signin-failure-1` and `signin-message-1` (row 3, `account-landing-1`).
- `docs/specs/ORV-112/design.md` D2 and D2a (the notice under the button, the button that does not move), `docs/specs/ORV-122/spec.md` and `docs/specs/ORV-123/spec.md` (the limit and its fail-closed path), ORV-144 (the reference line).
- `docs/specs/ORV-159/spec.md` (a denied workspace shows the sign-in view), `docs/specs/ORV-195/spec.md` rows 15 and 16 and `docs/specs/ORV-118/spec.md` open question 12 (the lockup on `/account`, whose kind and size are now the designer's).
- `docs/specs/ORV-281/spec.md` (the business list at `/business` and its access states).
- `DESIGN.md` sections 6, 7, 9, 10 and 11; `packages/design-system/catalog/README.md` ("Statuses"); `.claude/rules/design-system.md`.
- ADR 0012 decision 4 (G1 and G2 under the owner's POC delegation); ADR 0003 (Storybook is the catalog's visual half).

## Changelog

- v1.0 (2026-12-08): first version, task ORV-347-spec. Seventeen rows; rows 15, 16 and 17 render nothing. Rules `account-view-1`, `signin-screen-1`, `signin-refusal-1`, `account-landing-1`, `auth-unchanged-1`, `account-copy-1`, `account-example-1`. Copy: `account.signedOut` changes; `signInHeading`, `signingIn`, `access`, `workspaceUnnamed` and `openBusinesses` are new; the whole `account` group moves from `apps/web/i18n/messages.ts` to the design system's catalog. Three open questions with defaults. No Jira tool call and no shell in this role: the owner's comment is taken from the envelope's facts. Review downstream: the designer's envelope (composition inside `signin-screen-1`); the builder envelope; `apps/web/app/account/page.test.tsx` (the `h1` of the ORV-159 block and the ORV-112 and ORV-195 blocks that pin the column and the lockup), `SignInForm.test.tsx`, `sign-in-line.test.ts`, `actions.test.ts`, `apps/web/e2e/pages.a11y.spec.ts` line 155; the reviewer and qa envelopes of the PR.
