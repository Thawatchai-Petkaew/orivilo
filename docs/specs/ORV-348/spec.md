---
issue: ORV-348 (https://tpetkaew.atlassian.net/browse/ORV-348)
lane: L (risk flag, the semantic token contract by value; no name changes)
mode: POC mode short spec (`.claude/skills/ovl/SKILL.md`, section "POC mode")
version: 1.2
---

# ORV-348: the Studio's grey has no hue, set once at the primitive so every screen follows

## Acceptance criteria

Rows are proven on the token sources, the scripts and Storybook stories; no row needs a signed-in session. A cell names a rule for its outcome; each rule is defined once, in "Rules and bounds". "The base commit" is the `develop` commit the branch starts from.

<!-- prettier-ignore -->
| # | Given | When | User sees | Data effect | Check |
| --- | --- | --- | --- | --- | --- |
| 1 | The branch's `primitives.json` | The token tests run | Nothing | Every step of `color.gray` meets `orv348-hueless-1` | A test in `tokens.test.ts` over the closed list of `orv348-steps-1`; red on a sample with one channel of one step moved by 1 |
| 2 | The branch's `primitives.json` and the old values of `orv348-steps-1` | The token tests run | Nothing | Every step of `color.gray` meets `orv348-lightness-1` | A test in `tokens.test.ts` that holds the old values as a closed table; red on a sample step moved past the bound and on a sample that swaps two neighbours |
| 3 | The four sets of `CONTRAST_SETS` (neutral, professional, friendly, orivilo), light and dark | `pnpm contrast` and `contrast-pairs.test.ts` run | Nothing | Every declared pair holds its floor in every set and mode; the surface ladder of ORV-322 `uil-layer-1` holds; the number of pairs the script prints on the branch equals the number it prints on the base commit | Both script outputs, with their pair counts, pasted in the PR; ratios that `contrast-pairs.test.ts` pins as exact numbers are updated to the branch's values and named in the PR |
| 4 | The branch's token sources | The token tests run | Nothing | `orv348-readers-1` and `orv348-one-grey-1` hold | `grep -c "color.neutral" packages/design-system/src/tokens/source/semantic.json` gives 0; `grep -c "{color.gray." packages/design-system/src/tokens/source/semantic.json` gives 72; a test of the ten readers |
| 5 | The PR diff | The reviewer reads it | Nothing | `orv348-names-1` holds for token names; `primitives.json` loses exactly the six names of the `color.neutral` ramp and gains none | The sorted token-name lists of the three files on the base commit and on the branch, diffed and pasted in the PR: empty for `semantic.json` and `component.json`, the six `color.neutral` names for `primitives.json` |
| 6 | The PR diff | The reviewer reads `git diff --name-only` against the base commit | Nothing | `orv348-names-1` holds for files: every changed path is on its list of allowed paths | The name-only list pasted in the PR, each path matched to the allowed list |
| 7 | The edited JSON | `pnpm --filter @orivilo/design-system tokens` runs | Nothing | `src/tokens/generated.css` holds the fourteen new `--op-color-gray-*` values, no `--op-color-neutral-*` line, and the ten tokens of `orv348-readers-1` read `var(--op-color-gray-*)` in light; `src/profiles/generated.css` does not change, since the token build writes no brand profile into it; the brand profile's change of `orv348-brand-1` is in the CSS that `Profile.emitCss` emits for `orivilo` at runtime | The stale-file test passes on the branch and goes red when a JSON value is changed without a rerun; `git diff --name-only` lists no `src/profiles/generated.css`; an `orivilo.test.ts` assertion on `orivilo.emitCss()` (tech notes section 10.2) |
| 8 | The brand profile `orivilo` | `orivilo.test.ts` runs | Nothing | `orv348-brand-1` holds; the departure list of ORV-52 `orv52-match-1` is unchanged | A test that compares every semantic colour token under `orivilo`, both modes, with a closed table taken from the base commit, in which the ten cells of the five locked readers of `orv348-brand-1` take the new values in PR 2; the existing row 7 test of `orivilo.test.ts` unchanged |
| 9 | The colour node's palettes | The engine tests run | Nothing | `orv348-palette-1` holds | `git diff --name-only` shows no path under `packages/intent-engine`; `color-palette.test.ts` unchanged and passing |
| 10 | Storybook in light mode under neutral: Foundations/Primitives, Examples/Application: Business board, Examples/Application: Business list | A person compares screenshots of the base commit and the branch | Text, ink buttons, grounds, fills, the hover hairline and the board read as plain grey, with no yellow or purple cast; layout and spacing do not move | None | One screenshot pair per story, named `orv348-<story>-light-before.png` and `-after.png`; the computed `--ds-text-primary`, `--ds-surface-canvas` and `--ds-surface-sunken` in light each give an `rgb()` with three equal channels |
| 11 | The same three stories in dark mode | A person compares screenshots of the base commit and the branch | The dark grounds (canvas, card, board, the sunken fill, hover) and the light text read as plain grey, with no purple cast; the violet signature, the lime intent and the feedback colours are as before | None | One screenshot pair per story, named `orv348-<story>-dark-before.png` and `-after.png`; the computed `--ds-surface-canvas`, `--ds-surface-card` and `--ds-text-primary` in dark each give an `rgb()` with three equal channels |
| 12 | Examples/Prototype: ORIVILO canvas, the brand book pages 08 and 30, light and dark | A person compares screenshots of the base commit and the branch | The brand's paper, ink and the dark set's six colours look as before (default of open question 1); the one difference is the one `orv348-brand-1` names | None | The plays `playBookPaper` and `expectDarkSetPage` of `orivilo-canvas.stories.tsx` pass with no edit; one screenshot pair per page and mode, named `orv348-<page>-<mode>-before.png` and `-after.png` |
| 13 | `DESIGN.md`, `primitives.json` and Foundations/Primitives | A reader opens them | Foundations/Primitives shows seven colour ramps and no empty "neutral" heading | `DESIGN.md` section 3.1 names the new hex in every cell that reads `color.gray` and no `neutral.*` cell; section 3.2 says seven ramps, the gray ramp hue-less with fourteen steps, and no neutral ramp; `DESIGN.md` gets a version and a change log line; the `$description` of the colour ramps in `primitives.json` drops "warm ink" and the neutral ramp | `grep -n "neutral\.[0-9]" DESIGN.md` shows no line in sections 3.1 and 3.2 (change log lines are history and stay); story Foundations/Primitives renders |
| 14 | The branch | The gate runs | Nothing | None | `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm contrast` and `pnpm build` pass with real output; the reviewer walks `DESIGN.md` section 11 line by line |

## Rows that render nothing

Rows whose proof is a test, a script or a diff, with no screen to look at.

- Rows: 1-9, 13-14

## Rows per PR

This spec is walked over two PRs (tech notes D5 and section 9). The first PR, the brand profile's own ramp with no visible change, proves rows 7 (its brand half: `Profile.emitCss`, and neither `generated.css` changing), 8, 12 (its two plays; the brand book pages look as before) and 14. The second PR, where the grey loses its hue, proves rows 1 to 14, since it changes row 8's table (the ten cells of the five locked readers) and takes row 12's screenshot pairs; it gets its own line in this section once its number exists.

- PR 295: rows 7-8, 12, 14

## Why

On 2026-12-08 the owner asked whether the Studio's grey was now a plain grey, neither yellowish nor purplish. It is only partly: ORV-322 (owner decision of 2026-12-02) added a second ramp, `color.neutral`, with no hue, and pointed the light value of a few surface tokens at it, while the warm and violet-tinted `color.gray` ramp kept every dark value and all the text. The owner's point (ORV-348 comment 11193): every designed piece uses the tokens, so changing the main colour at the primitive should change it everywhere at once. He gave his go to change the values of the gray ramp at the primitive, point the re-pointed semantic tokens back at it, and remove the second ramp.

The three layers make that possible: semantic tokens reference primitives only, component tokens reference semantic only, and pages and components use semantic and component names only (`.claude/rules/design-system.md`, "Tokens and layers"). A value change at `color.gray` therefore reaches every Studio screen with no edit to a page or a component.

## Story

As the owner, I want the Studio's one grey to have no hue at every step, in light and dark, so that every screen looks neutral and a later change to the grey is one edit at the primitive.

## What is real

Nothing is simulated. This is a change of token values; the contrast results come from the contrast script, not from the eye. The screenshot rows (10 to 12) are a person's judgement of the look, backed by the computed-style checks in the same rows. The brand profile (outside its locked groups, `orv348-brand-1`) and the colour node's palettes keep their values by the defaults of the open questions, not because the change cannot reach them.

## Rules and bounds

- `orv348-steps-1`: the gray ramp's steps, a closed list of fourteen, with the old values copied from `primitives.json` on the base commit: 25 `#FCFCFA`, 50 `#F4F4F0`, 100 `#F2F1EC`, 150 `#EBEAE4`, 200 `#E3E2DC`, 300 `#C6C5CC`, 400 `#A9A7B3`, 500 `#85838F`, 600 `#5B5A66`, 700 `#2B2A36`, 750 `#25242E`, 800 `#1E1D26`, 900 `#16151D`, 950 `#060509`. The neutral ramp's old values: 25 `#FCFCFC`, 50 `#F4F4F4`, 100 `#F1F1F1`, 150 `#EAEAEA`, 200 `#E2E2E2`, 300 `#C6C6C6`. No step is added or removed.
- `orv348-hueless-1`: each step's value is an upper-case six-digit hex `#RRGGBB` whose three channels are equal (`RR` = `GG` = `BB`), exactly, with no tolerance, because an 8-bit grey always exists. Worked example 1.
- `orv348-lightness-1`: each step keeps its lightness. (a) The contrast ratio between the new value and the old value of the same step, by WCAG 2.x relative luminance, unrounded and then rounded to 4 decimals, is at most 1.0050 (tech notes D2). (b) For the six steps that the neutral ramp also holds (25 to 300), the same bound holds against the old neutral value, so the light surfaces the person sees today do not move. (c) Relative luminance strictly falls from step 25 to step 950. The contrast floors of row 3 decide in any case. Worked example 2.
- `orv348-readers-1`: the ten semantic tokens whose light value reads `color.neutral` on the base commit, each pointed back at `color.gray` at the same step number: `surface.canvas` (50), `surface.raised` (25), `surface.board` (100), `surface.sunken` (150), `surface.hover` (200), `surface.disabled` (200), `surface.panel-tile-fill` (150), `border.control-hover` (300), `action.primary-disabled` (300), `backdrop.ground` (150). Their dark values do not change.
- `orv348-one-grey-1`: after the change the primitives hold one grey ramp, `color.gray`, and no token source, profile file or token test references a `color.neutral.<step>` primitive. Two other uses of the word are different things and stay: the profile id `neutral` (the Studio's own set) and the colour node's rule ids such as `color.neutral.warm`.
- `orv348-names-1`: only values change. No semantic or component token name is added or removed; no recipe and no component code changes. The allowed paths: `packages/design-system/src/tokens/source/primitives.json`, `.../tokens/source/semantic.json`, `.../tokens/generated.css`, `.../profiles/source/orivilo.json`, test files under `.../src/tokens/` and `.../src/profiles/`, `.../src/foundations/primitives.stories.tsx` (its list of ramps and its reference ink literal), `.../src/foundations/profiles.stories.tsx` (its reference ink literal), `DESIGN.md`, and the docs of this issue. A story or test file elsewhere that types the neutral set's grey as a literal is allowed only to change that literal, and the PR names each with the reason; the ones known today are in "Impact". No file under `packages/design-system/src/recipes/`, no component `.tsx` that is not a story, and no file under `apps/web/` changes.
- `orv348-brand-1` (default of open question 1, with the reading of ORV-348 comment 11196): under the brand profile `orivilo`, every semantic token of `$type` color outside `LOCKED_GROUPS` (the groups `canvas`, `port`, `edge`, `status` and `feedback` of `packages/design-system/src/profiles/model.ts`, which no profile may override) resolves to the same hex in light and in dark as on the base commit, Studio-scoped tokens through `STUDIO_REMAP`. The five tokens in locked groups that read the grey, `canvas.grid`, `port.text`, `edge.stroke`, `edge.stroke-hover` and `status.locked`, follow the Studio's grey under `orivilo` as under every other set (tech notes D6). What a person sees of that: in dark, the dot grid of the brand book's page 30 mini screen takes the new `gray.700` in place of the old one. The profile reaches the rest through its own primitive ramp `color.ink` holding the fourteen old values of `orv348-steps-1` (tech notes D4; a profile may add its own ramp and never changes a base primitive, and a ramp named `gray` is refused, since `color.gray.*` already exists).
- `orv348-palette-1` (default of open question 2): the colour node's palettes keep their values: no cell of `NEUTRAL_CELLS` or `SIGNATURE_CELLS` in `packages/intent-engine/src/color-palette.ts` changes.
- Size: two PRs (tech notes D5, ORV-348 comment 11196), split vertically: the first gives `orivilo` its own ramp and restates its tokens with no visible change anywhere; the second changes the gray values and removes the second ramp. The rows each one proves are in "Rows per PR".

## Impact

Found by reading the token sources on the base commit and checked by the ds-architect (`docs/specs/ORV-348/tech.md`); the builder re-checks each list before editing.

- Semantic tokens that read `color.gray` (42 tokens, 62 lines of `semantic.json`): surface (11) `canvas`, `card`, `raised`, `sunken`, `hover`, `disabled`, `inverse`, `row-current`, `panel-tile`, `panel-tile-fill`, `board`; text (12) `primary`, `secondary`, `tertiary`, `placeholder`, `disabled`, `on-action`, `on-intent`, `on-destructive`, `on-inverse`, `on-inverse-secondary`, `on-row-current`, `on-row-current-secondary`; border (2) `control-hover`, `strong`; action (4) `primary`, `primary-hover`, `primary-press`, `primary-disabled`; `brand.ink`; rim (6) `container.end`, `control.start`, `control.end`, `check.start`, `check.end`, `float.end`; `backdrop.ground`; `canvas.grid`; `port.text`; edge (2) `stroke`, `stroke-hover`; `status.locked`. All follow the new values. After row 4 the ten of `orv348-readers-1` add one `color.gray` line each, so the file holds 72.
- Semantic tokens that read `color.neutral`: the ten of `orv348-readers-1`. The owner's comment says eight: those are the eight of ORV-322 rework R1-B; `backdrop.ground` (ORV-322 round 2) and `surface.panel-tile-fill` (round 3) joined later, and `tokens.test.ts` already names them as the ninth and tenth readers. This spec moves all ten, so the Studio has one grey.
- Component tokens: none reads a primitive, so none changes; each follows its semantic token.
- Primitives typed from the gray ramp: `shadow.overlay` holds `rgba(22, 21, 29, 0.16)`, the old `gray.900` written as channels; its channels take the new `gray.900` (tech notes D3).
- Profiles and brand ramps: Professional (`slate`, `navy`) and Friendly (`cream`, `coral`, `teal`) have their own ramps and restate their surface and text tokens in them; each reads `color.gray.950` for the dark `surface.board` and falls back to the base set for the tokens it does not restate (for Professional, read from its file: `canvas.grid`, `port.text`, `edge.stroke`, `edge.stroke-hover`, `status.locked`, `text.on-destructive` and the rim colours other than `rim.check`), so those follow the new grey; row 3 covers them. The brand profile `orivilo` reads `color.gray` for eleven overrides today (`surface.raised`, `canvas`, `board`, `sunken`, `hover`, `disabled`, `panel-tile`, `panel-tile-fill`, `brand.ink`, `action.primary-disabled`, `border.control-hover`) and falls back to the base set for the rest. Under `orv348-brand-1` those eleven re-point to its own ramp, and 21 more tokens that resolve through `color.gray` under it are restated (tech notes section 4.3): `surface.card`, `inverse`, `row-current`; the eleven text tokens other than `on-intent`; `border.strong`; the six rim colours. The five locked readers of `orv348-brand-1` are not restated. `orivilo.json` gains the ramp, these overrides and a new `$description`. In `orivilo.test.ts` (tech notes section 7.3), PR 1 changes the `ownPrimitives` and override-count assertions, the dark references of `SURFACE_TOKENS`, the raw assertions of the panel tokens and the dark comparison of lines 207-210, and adds the row 8 table; PR 2 changes the ten locked cells of that table and the ORV-52 row 3 check of `brand.ink` in dark.
- Places that show grey values as content: Foundations/Primitives and Foundations/Semantic render from the token source (no typed values) and follow by themselves, except the `families` list of `primitives.stories.tsx`, which names `neutral`. The brand book in Examples/Prototype: ORIVILO canvas reads tokens under the brand profile for its grounds (`INK`, `PAPER`) and holds typed brand values for its palette sheet, dark set and image prompts (`orivilo-canvas.data.ts`); both stay as they are under `orv348-brand-1`. Examples/Application: Brand guidebook shows the colour decisions as words with no colour value, so it holds nothing to keep. The logo SVG files and `apps/web/app/icon1.svg` type the brand's ink; they are brand content and stay.
- Tests and stories that type the neutral set's grey and change with it (tech notes section 7.1 gives the lines): `tokens.test.ts` (the ORV-322 "flip" and "neutral grey" blocks), `orivilo.test.ts` (the brand profile line above), `profiles.test.ts` (a test name and one hex), `contrast-pairs.test.ts` (a sample that reads `color.neutral.100`, the pinned ladder ratios, and the pinned rim and translucent figures of tech notes section 7.2), `components/logo/Logo.stories.tsx` (`NEUTRAL_LIGHT`, `NEUTRAL_DARK` and `GROUND`, the neutral set's ink and canvas), `foundations/primitives.stories.tsx` and `foundations/profiles.stories.tsx` (`INK`, the reference ink each page measures against). The two checks in `orivilo.test.ts` that the Studio's light canvas is `#F4F4F4`, and `examples/orivilo-canvas.test.ts` line 1358, stay: the new `gray.50` is that same value (tech notes section 2).
- Not blocked: the sign-in card of ORV-347 names semantic tokens only, so it follows without an edit.

## Worked examples

The main session ran both on 2026-12-08, and each printed the expected output below.

Worked example 1, `orv348-hueless-1`, inputs copied from `primitives.json` (`neutral.50`, `gray.50`, `gray.900`, `gray.300`). Expected output `true false false false`.

```sh
node -e 'const ok=h=>/^#([0-9A-F]{2})\1\1$/.test(h);console.log(["#F4F4F4","#F4F4F0","#16151D","#C6C5CC"].map(ok).join(" "))'
```

Worked example 2, `orv348-lightness-1` (a), the method on two real pairs from `primitives.json`: `gray.50` against `neutral.50`, and `gray.300` against `neutral.300`. Expected output `1.0025 1.0028` (unrounded ratio, then 4 decimals); both are inside the bound of `orv348-lightness-1`.

```sh
node -e 'const L=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2]};const r=(a,b)=>{const[x,y]=[L(a),L(b)].sort((p,q)=>q-p);return((x+0.05)/(y+0.05)).toFixed(4)};console.log(r("#F4F4F0","#F4F4F4"),r("#C6C5CC","#C6C6C6"))'
```

## Needs the ds-architect (tech notes, before a builder starts)

Settled in `docs/specs/ORV-348/tech.md` section 1, decisions D1 to D7: the fourteen values (D1), the bound of `orv348-lightness-1` (D2), `shadow.overlay` (D3), the brand profile's ramp and its restated tokens (D4), the two PRs (D5), the locked groups under the brand profile (D6, as ruled in ORV-348 comment 11196) and no new ADR (D7). Nothing is left open.

## Open questions for the owner (option, impact, default)

1. ORIVILO's own brand profile and the brand book's specimens. (a) They keep the brand spec's documented ink and paper (`#16151D`, `#F4F4F0` and the rest of `orv348-steps-1`): the profile gets its own ramp and restates the tokens listed in "Impact", and the brand book looks as before apart from the one difference `orv348-brand-1` names. (b) They follow the hue-less grey: no profile ramp, but the brand's paper and ink change, the ORV-52 departure list grows, and the brand book's plays and typed values change. Default (a), because they are the sample brand's content and only the Studio's own greys change. A profile may not override a group in `LOCKED_GROUPS`, so under (a) the five locked readers named in `orv348-brand-1` follow the Studio's grey; letting a brand profile override them would be a change to the profile model with its own ADR, which this spec does not make (ORV-348 comment 11196).
2. Customer palettes built by the colour node. (a) Untouched: the 35 roles the node sets keep their typed values. (b) Its `near` neutral set, whose cells are steps of the old gray ramp typed as hex, is moved to hue-less values too. Default (a), because they are the customer's values. Under (a) a token a palette does not set (for example `canvas.grid` or the rim colours) already falls back to the Studio's base set inside a preview, and follows the new grey there.

## Out of scope

Any change to a token name, a recipe, a component, a page or the app; the profile model and its `LOCKED_GROUPS`; the violet, lime, feedback and graphic ramps; the light `surface.card` (white); the hex values themselves (the ds-architect's tech notes); the brand spec v1.1 document; the colour node's rules and palettes (open question 2); Professional's and Friendly's own ramps; decided ADRs and other issues' specs, which stay as records.

## Depends on

- Owner: ORV-348 comment 11193 (the go for this change, 2026-12-08); ORV-322 comment 10942 and rule `uil-brand-1` (the neutral ramp this replaces).
- Main session under the owner's delegation for the POC: ORV-348 comment 11196 (the reading of D6, the bound of D2, the two PRs of D5, and the rows each PR proves).
- Tech notes `docs/specs/ORV-348/tech.md` (decisions D1 to D7, the build order of section 9).
- ORV-322 `uil-layer-1` (the surface ladder), ORV-323 `book-paper-1` (the brand's paper), ORV-52 `orv52-tokens-1` and `orv52-match-1` (the brand profile and its departures).
- ADR 0024 (boundary contrast reported, not floored), ADR 0025 (the Studio's action in ink), ADR 0026 (rims and the backdrop), ADR 0003 (our own visual layer).
- `DESIGN.md` sections 3 and 11; `.claude/rules/design-system.md`.

## Changelog

- v1.0 (2026-12-08): first version, from the owner's go in ORV-348 comment 11193.
- v1.1 (2026-12-08): task ORV-348-spec-v1-1. The spec agrees with the sources as the tech notes found them (section 11 items 1 to 6, decisions D2, D5 and D6) and with ORV-348 comment 11196: `orv348-brand-1` and row 8 cover every colour token outside `LOCKED_GROUPS`, and the five locked readers follow the Studio's grey (page 30's dot grid; the ten cells change in PR 2); 21 restated tokens, not 26; row 7 finds the brand half in `Profile.emitCss`, and `src/profiles/generated.css` leaves the allowed paths of `orv348-names-1`, which gain `src/foundations/profiles.stories.tsx`; the Impact lines on `orivilo.test.ts`, `profiles.test.ts` and `contrast-pairs.test.ts`; the bound of `orv348-lightness-1` tightened (D2); two PRs and a "Rows per PR" section; "Needs the ds-architect" points to D1 to D7; row 12 points to the one difference. No new requirement, no row added or renumbered. Review downstream: the builder, reviewer and qa envelopes of ORV-348, and the `spec:` line of the tech notes' front matter (v1.0).
- v1.2 (2026-12-08): task ORV-348-spec-v1-2. "Rows per PR" gains the line for the first PR, PR 295 (rows 7-8, 12, 14), and its sentence now has the first PR prove row 7 by its brand half too, and the second PR prove rows 1 to 14, since it changes row 8's table and takes row 12's screenshot pairs. No row, rule or requirement changes. Review downstream: the reviewer and qa envelopes of PR 295, and the row lists in the headings of tech notes sections 9.1 and 9.2.
