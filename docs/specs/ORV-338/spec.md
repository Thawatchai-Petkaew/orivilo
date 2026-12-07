---
issue: ORV-338 (https://tpetkaew.atlassian.net/browse/ORV-338)
parent: ORV-314 (https://tpetkaew.atlassian.net/browse/ORV-314), docs/specs/ORV-314/spec.md v2.5
lane: L (the parent's lane; the risk flag this slice carries: user input that reaches `packages/intent-engine`, a path in `.claude/rules/security.md`: an image the person picks, untrusted input, is decoded in their browser and its pixels reach `colourAreasOf` and the pure function of the parent's `icon-colour-1`)
mode: POC mode short spec (`.claude/skills/ovl/SKILL.md`, section "POC mode"), a slice spec
version: 1.2
---

# ORV-338: a competitor's colour measured from an image the person picks (slice 4 of ORV-314)

## Acceptance criteria

Every row has a check a test or a walk can run. Engine tests sit beside the module they test; view checks are Storybook plays in `expression.stories.tsx` unless the row names another file. A row names a copy key; the parent's "Copy" table gives its Thai and English ("Copy keys" below). The rule a row names is defined once, in the parent section its name points to ("How to read the copied rows").

<!-- prettier-ignore -->
| # | Given | When | User sees | Data effect | Check | Slice |
| --- | --- | --- | --- | --- | --- | --- |
| 24 | Colour areas copied from the know-how document's icon table: Canva, Lovable, Relume, Framer | `iconColourOf` (`icon-colour-1`) | Nothing (engine) | None | Families `cyan`, `orange`, `magenta`, `ink` (W1); the same areas in any order give the same result; an empty list gives `null`. `colour.test.ts` › "one colour per icon" | 4 |
| 25 | The PNG fixture of the slice, 512 by 512 px, in a real browser | The image is read as `image-local-1` says | Nothing yet (the measure under row 26) | None | The raster handed to `colourAreasOf` is at most 128 px on its long edge (W4); the proposal's hex and family equal the ones the test records for the fixture in the PR. Story play "Lineup colour from an image" | 4 |
| 26 | The lineup editor with one row named `Canva` and an empty colour | The person presses `image.choose` and picks the fixture | `image.hint` and `image.limits` (filled from `IMAGE_UPLOAD_LIMITS`) once in the editor's head before the pick, as its last line; after it, together: `image.proposal` with the hex, its family and its share, `image.shares` listing each family's share, `image.rule`, `business.label.byRule`, and `image.use`. The row's colour field stays empty until the person presses `image.use`, then holds the hex and stays editable | None until the person saves the lineup through `business.color.save` | Same play, both locales: each row holds one `image.choose` button and the editor holds no `FileUpload`, in the change editor of `lineup-change-1` too (design C7); the head's last line is `image.hint`, one space and the filled `image.limits` (design C6, W12); the proposal shows in the picked row, under its button (design C8). Play "Lineup colour from an image, narrow" (name suggested), at 360, 390 and 414: no line of the head, the proposal or a refusal (row 27) ends on ORIVILO, and no count is split from its unit (design C12). `business-text.test.ts`, beside A20's test: `phraseParts` splits on ASCII white space only, and in the Thai `image.hint`, `image.rule` and `business.color.givenByYou` the part holding ORIVILO also holds the word after it (design C12, W11) | 4 |
| 27 | Three files: `logo.svg`; a PNG of 4,000,001 bytes; a text file named `icon.png` | The person picks each in turn | The SVG and the large PNG: the refusal lines of `fileUpload.rejectType` and `fileUpload.rejectSize`, filled as `FileUpload` fills them, as that row's own error line under its `image.choose` button. The text file: `image.unreadable` on the same line. No row's colour changes | None | Play "Lineup colour from an image, refused": each line shows in the picked row under its `image.choose` button, the button's `aria-describedby` names the line, no proposal shows, and a good pick after it takes the line away (design C9); the narrow play of row 26 holds the refusal lines at 360, 390 and 414 | 4 |
| 28 | The fixture picked, `image.use` pressed, the lineup saved | Watching requests and the stored entry | No change on screen beyond row 26 | No request leaves the browser between the pick and the save; the saved entry equals one with the same name and hex typed by hand: `{"lineup":[{"name":"Canva","hex":<the kept hex>}]}`, with no file name, image or share in it | The play counts `fetch` and `XMLHttpRequest` calls between the pick and the save (0); `foundation-actions.test.ts` › "a measured colour saves as a typed one" (`image-local-1`) | 4 |
| 29 | A fixture image of five colour families of about a fifth each and no near-black or near-white area | The person picks it | `image.unsure`; the row's colour field unchanged | None | Play "Lineup colour from an image, not sure" | 4 |
| 30 | Every key of "Copy" | Reading its text | Each has non-empty Thai and English; neither holds a middot or an em dash; `check-i18n` passes | None | `business-strings.test.ts`, `check-i18n` | each |
| 31 | Each slice's PR head | `pnpm lint && pnpm typecheck && pnpm test && pnpm contrast && pnpm build`, and CI | All pass; `pnpm contrast` output unchanged from `develop` (no token, no profile change) | None | Quality gate output in the G3 packet | each |

### How to read the copied rows

- The rules the rows name are the parent's, each defined once in a section of the parent's "Rules and bounds": `icon-colour-1` (row 24) in "One colour per icon" and `image-local-1` (rows 25 and 28) in "The image stays in the browser". Two more parent rules hold for what these rows show without being named in them: `honest-colour-1` in "Honesty" (the labels of row 26) and `colour-swatch-1` in "How a colour is drawn" (how a measured colour shows).
- Rules of other specs this slice meets: ORV-298 `lineup-input-1` and `color-node-1` (the lineup editor of rows 26 to 28) in `docs/specs/ORV-298/spec.md`; ORV-128 `competitor-not-read-1` in `docs/specs/ORV-128/spec.md`; ORV-227 `upload-server-1` and `FileUpload` (row 27) in `docs/specs/ORV-227/spec.md`.
- W1, W4, W11 and W12 are the parent's worked examples: W1 and W4 run by the main session at `edffb9a` (ORV-314 comment 10888), W11 and W12 not run (parent v2.5); this slice does not restate them. The "know-how document's icon table" (row 24) is the source W1 names.
- "design C6" to "design C12" in rows 26 and 27 are rows of the parent's design, part C, section "C6 to C13: rework after the sign-off of PR 287" (`docs/specs/ORV-314/design.md` at `957906e`).
- "Copy" in row 30 is the parent's "Copy" table: the row holds for every key in it, and this slice builds the `image.*` keys and the `business.color.givenByYou` and `business.label.byRule` texts ("Copy keys"). "Each slice's PR head" in row 31 is this slice's PR head.
- The column "Slice" is the parent's: rows 24 to 29 are slice 4, and rows 30 and 31 read "each" because they hold for every slice (parent, the sentence under "Slices, in build order").

### Copy keys

The rows name these keys; the Thai and the English of each are in the parent spec's "Copy" table, with its notes on `{family}` and the number format, and its v2.5 paragraph on the `\u00a0` escape, the `image.limits` fill, the two view rules on `image.shares` and the lower-case English family words. None is restated here.

- From the parent's "Copy" table, rows 24 to 29: `image.choose`, `image.hint`, `image.limits` (new in parent v2.5), `image.proposal`, `image.shares`, `image.rule`, `image.use`, `image.unreadable`, `image.unsure`.
- From the parent's "Copy" table, by its open question 11 (decided in parent v2.4): `business.color.givenByYou`, an existing key whose text changes in both locales, and changes again in Thai in parent v2.5; the Colour view shows it with the stored lineup under `business.field.lineup` (parent row 40).
- From the parent's "Copy" table, v2.5: `business.label.byRule`, an existing key shared with the views the parent's v2.5 paragraph names, whose text changes in both locales.
- Keys that exist already and are read as they are: `business.color.save`, `business.color.crowdRule` (design C6 places the image line after it, and after `lineupChange.note` in the change editor), `business.color.family.*` (the `{family}` of `image.proposal` and the family words of `image.shares`).
- `fileUpload.rejectType` and `fileUpload.rejectSize` (row 27), ORV-227's, read as they are and filled as `FileUpload` fills them; the English singular `fileUpload.*` lines of the parent's open question 10 (decided in parent v2.4) stay, though the view renders no `FileUpload` (design C13).

## Rows that render nothing

- Rows: 24, 25, 28, 30, 31

## Rows per PR

- PR 287: rows 24-31

## Why

This is a slice. ORV-314 closes the colour node's loop in four PRs (parent spec, "Slices, in build order"). Slice 1 (rows 1 to 11 and 32 to 36) is PR 258; slice 2 (rows 12 to 18) is PR 262 on ORV-320; slice 3 (rows 19 to 23 and 37 to 46) is PRs 264 and 266 on ORV-321. All three are in the tree this card starts from (`7a4a90d`). This card, ORV-338, is slice 4: a competitor's colour measured from an image the person picks, offered for one row of the lineup editor (parent rows 24 to 29). Rows 30 and 31 hold for every slice, so this spec copies them too.

The parent holds a rejecting verdict from the review of its slice 1 (PR 258, fixed and merged), so each later slice runs on a card of its own with its own slice spec, as slice 2 did on ORV-320 and slice 3 on ORV-321.

The master plan the owner approved on 2026-12-07 puts this slice in horizon A as the last slice of the colour work (ORV-337 comment 11108).

What a person gets: in the lineup editor of the Colour node, a way to give a competitor's colour by picking an image they hold, such as the brand's app icon, instead of typing a hex code. ORIVILO measures the image on the person's own device and shows the colour it found with its family, its share of the image and the rule it used; the colour goes into the row only when the person presses `image.use`, and the row is then saved as a typed colour is.

Rows 24 to 31 above are copied from `docs/specs/ORV-314/spec.md` v2.5 with their numbers and every cell, unchanged, under the parent's table header, and the parent stays their source; rows 26 and 27 are as parent v2.5 revised them after the sign-off of PR 287. This slice adds no requirement, no row, no rule and no copy of its own.

Gates. G1 and G2 are the parent's. The owner approved running on the defaults of the know-how document's open decisions in ORV-314 comment 10887, which sets lane L with G1 and G2 passing under the owner's POC delegation (ADR 0012 decision 4). The main session's decisions on the design's first pass are ORV-314 comment 10904, and G2 Design passed under the owner's POC delegation in ORV-314 comment 10905. The conditions the reviews of slice 2 set for slices 3 and 4 are ORV-314 comment 10919. The design of this slice is part C of the parent's design, `docs/specs/ORV-314/design.md` at `647cadd` (C1 to C5), with "Common". The visual sign-off of PR 287 at `c545f3f` requested changes (ORV-338 comment 11131); the designer answered with rows C6 to C13 of part C at `957906e`, which replace C1, C2, C3 and C5 while C4 holds, and the main session accepted every item of the designer's list under the owner's POC delegation (task ORV-338-spec-v1-2, parent v2.5). The parent's open questions 10 and 11 (comment 10904 points 3 and 4) are decided on their defaults by the main session under the owner's POC delegation, on ORV-337 comment 11108, and recorded in parent v2.4.

This spec is not a guard on a tool call, so the guard frame does not apply.

### What is real

- **Real once built:** the measure of an image in the person's browser, by `colourAreasOf` as it is on `develop` and the pure function of the parent's `icon-colour-1` beside it. Deterministic TypeScript with tests and Storybook plays.
- **Rule-based, not AI:** no model is called anywhere in this slice. No image is uploaded or stored and no competitor page is read (parent `image-local-1`, ORV-128 `competitor-not-read-1`). The board says it is rule-based with `business.label.byRule` (parent `honest-colour-1`).
- **A hypothesis, labelled as such:** the family share that makes one colour an icon's colour (parent `icon-colour-1`, the know-how document's D4); the view says so with `image.rule`.
- **A proposal for the person to check:** the measured colour is offered, never saved by itself; browsers resample differently, so one file may measure slightly differently in two browsers (parent `image-local-1`, its honest limit).
- **Simulated:** nothing in the product. Stories run on labelled PNG fixtures and fixture lineups; the design proof's hex `#00C4CC` is typed, not measured (design part C), and so are the rework proof's `#00C8E0` and its shares (design "C6 to C13 proof").
- **Not measured:** whether a measured colour is the brand's real colour; nothing checks an image against the brand it is named for.

## Story

As a founder on the business board, I want to measure a competitor's colour from an image I hold instead of typing a hex code, so that I can give a colour I cannot read by eye, see how it was found, and know the image stayed on my device.

## Modules

The parent's slice 4 cell, with its `FileUpload` part replaced by design C7 and C12 in v1.2: `packages/intent-engine/src/measures/colour.ts` (`colourAreasOf`, used as is) and a pure function beside it (name suggested `iconColourOf`); `color-view.tsx` (the lineup editor), `IMAGE_UPLOAD_LIMITS`, `judgeFiles`, `acceptOf`, `fileSizeText` and `typesText` used as they are; the view renders no `FileUpload`; `phraseParts` in `business-text.ts` splits on ASCII white space only (design C12); the messages and stories of slice 2; one PNG fixture for the stories.

From the parent's open questions 10 and 11, decided in parent v2.4: the English `fileUpload.*` lines of `packages/design-system/src/i18n/messages/en.ts` take a singular form for a count of one, checked against every story that uses `FileUpload` (`packages/design-system/src/components/file-upload/FileUpload.stories.tsx` and this slice's plays), Thai unchanged; `business.color.givenByYou` in `en.ts` and `th.ts` takes the parent's "Copy" text, so `packages/design-system/src/examples/__snapshots__/node-views.test.ts.snap` follows.

From parent v2.5: the keys whose text changes there (`image.limits` new; `image.hint`, `image.rule`, `image.proposal`, `business.color.givenByYou`, `business.label.byRule`) in `en.ts` and `th.ts`, with the snapshot above and the views the parent's v2.5 "Copy" paragraph names for `business.label.byRule`; `business-text.test.ts` for `phraseParts` (row 26).

The files the rows name for their checks: `packages/intent-engine/src/measures/colour.test.ts` (row 24), `packages/design-system/src/examples/expression.stories.tsx` (rows 25 to 29), `apps/web/app/business/foundation-actions.test.ts` (row 28), `business-strings.test.ts` and `check-i18n` (row 30).

Reviews, from the parent's slice table: security (untrusted image), code review, design, qa.

## Out of scope

- Slices 1 to 3 (rows 1 to 23 and 32 to 46): their own PRs and cards.
- A server upload, storage or a model reading of an image, and reading any brand's page (parent "Out of scope", `image-local-1`, `competitor-not-read-1`).
- A field on a lineup row that records its colour was measured (the parent's open question 2, on its default: no).
- Any new row, rule, copy key or engine bound: the parent stays the source of all of them.
- Everything the parent's "Out of scope" lists.

## Open questions

This slice has none of its own. Rows 24 to 29 are written on the defaults of the parent's open questions 1 (where the image is measured) and 2 (no source field), and its open questions 10 and 11 are decided in parent v2.4. One reading the build keeps, answered in v1.2:

1. **The image control in the change editor.** Parent `lineup-change-1` opens the same editor as the first give, with every control of ORV-298 `lineup-input-1` unchanged. Default: the image control holds in that editor too, so each row carries it and the head holds `image.hint`. Option: the image control only in the editor of the first give. **Answered** by design C6 on its default (v1.2): the button in every row of both editors; head order question, `business.color.crowdRule`, `lineupChange.note`, then the image line. No longer open.

## As built in PR 287

The build (commit `d9dba0a`) shows, as the share in `image.proposal`, the family's total share for a chromatic pick and the picked area's own share for an ink or paper pick, with each family's share in `image.shares`; this is the builder's reading of the parent's `icon-colour-1` ("One colour per icon"), which the main session accepts as built for this PR. The build adds no bound on the pixel count of a decoded image to what the parent's `image-local-1` ("The image stays in the browser") gives, and the main session leaves that point to the security review of this PR.

## Depends on

- `docs/specs/ORV-314/spec.md` v2.5: rows 24 to 31 and the slice table; the rules `icon-colour-1`, `image-local-1`, `honest-colour-1` and `colour-swatch-1`; the "Copy" table and its v2.5 paragraph; worked examples W1, W4, W11 and W12; open questions 1, 2, 10 and 11; the impact list.
- `docs/specs/ORV-314/design.md` at `647cadd`: part C (C1 to C5) and "Common"; at `957906e`, part C rows C6 to C13, which replace C1, C2, C3 and C5 (C4 holds); part D at `4c096f1` for the change editor the image control also sits in (open question 1 above).
- ORV-338 comment 11131: the visual sign-off of PR 287 at `c545f3f`, which requested the changes C6 to C13 answer.
- `docs/specs/ORV-298/spec.md` (`lineup-input-1`, `color-node-1`, the lineup editor), `docs/specs/ORV-227/spec.md` (`FileUpload`, `IMAGE_UPLOAD_LIMITS`, `judgeFiles`, `upload-server-1`), `docs/specs/ORV-128/spec.md` (`competitor-not-read-1`), `docs/specs/ORV-321/spec.md` (the change editor of `lineup-change-1`, in the tree).
- ORV-314 comments 10887 (the owner's defaults, lane L, G1 and G2 under the POC delegation), 10888 (W1 and W4 run), 10904 (the main session's decisions on the design, points 3 and 4), 10905 (G2 Design passed) and 10919 (the conditions for slices 3 and 4); ORV-337 comment 11108 (the master plan names this slice).
- ADR 0012 decision 4 (the owner's POC delegation of G1 and G2); ADR 0015 decision 11 (no upload, so nothing to store or serve).

## Changelog

- v1.0 (2026-12-07): first version, task ORV-338-spec. The slice spec of ORV-314 slice 4: rows 24 to 29, and rows 30 and 31 that hold for every slice, copied from the parent spec v2.4 with their numbers and every cell, under the parent's table header; no requirement, row, rule or copy added, and no row renumbered; rows 24, 25, 28, 30 and 31 under "Rows that render nothing", as the parent lists them. The parent's open questions 10 and 11 are decided in parent v2.4; one reading is recorded as this slice's open question 1 with its default. No "Rows per PR" section until a PR number exists. No Jira tool call and no shell in this role, so the gate comments and the state of the tree were taken from the envelope's facts and the files. Review downstream: the slice 4 builder envelope (rows 24 to 29, the `fileUpload.*` English lines, the `givenByYou` text and its snapshot); the `security`, reviewer, designer sign-off and qa envelopes of this slice's PR; `docs/specs/ORV-314/design.md` line 288.
- v1.1 (2026-12-07): task ORV-338-spec-v1-1. Adds "Rows per PR" with the one line for PR 287 (rows 24 to 31), now that the PR number exists, and "As built in PR 287", which records two points of the builder's report on commit `d9dba0a` as descriptions of the build: the share `image.proposal` shows (parent `icon-colour-1`) and no pixel-count bound on a decoded image (parent `image-local-1`). No requirement, row, rule, copy key or bound changes; the acceptance table stays the first table and no row cell changes. Review downstream: the security review of PR 287 (the pixel-count point); the qa envelope of PR 287 (it reads "Rows per PR").
- v1.2 (2026-12-07): task ORV-338-spec-v1-2, from the visual sign-off of PR 287 (ORV-338 comment 11131) and design rows C6 to C13 (`docs/specs/ORV-314/design.md` at `957906e`), every item of the designer's list accepted by the main session under the owner's POC delegation. Rows 26 and 27 copied again from parent v2.5: row 26 names `image.limits` in the head's last line, row 27 the filled `fileUpload.rejectType` and `fileUpload.rejectSize` lines as the row's own error line under its `image.choose` button, and their Checks name the button per row, the head line, the narrow play at 360, 390 and 414 and the `phraseParts` test (design C6 to C9, C12). "Modules" takes the designer's text: no `FileUpload` in the view, the file-upload functions used as they are, `phraseParts` on ASCII white space. Open question 1 answered by design C6 on its default. "Copy keys" adds `image.limits` and `business.label.byRule`, notes the new `givenByYou` Thai and points to the parent's v2.5 paragraph for the escape and the view rules. "How to read the copied rows", "What is real", the Gates paragraph and "Depends on" name C6 to C13, W11, W12 and parent v2.5. Rows keep their numbers; "Rows per PR" and "Rows that render nothing" do not change; no other row cell and no rule changes. Review downstream: the ORV-338 builder envelope of the rework (rows 26 and 27, the strings, `phraseParts`, the snapshot); the designer sign-off, reviewer and qa envelopes of PR 287 (rows 26 and 27, the narrow play).
