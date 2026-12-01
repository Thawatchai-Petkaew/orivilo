---
issue: ORV-314 (https://tpetkaew.atlassian.net/browse/ORV-314)
spec: docs/specs/ORV-314/spec.md v1.5
frame: docs/specs/ORV-298/design.md sections 4 and 5 (the view frame and the Colour view)
task: ORV-314-design-colour-view
author: designer
date: 2026-12-01
---

# ORV-314 design: the board's Colour view with the palette, the owner's colour and a colour read from an image

Three parts, one per slice that renders: A is slice 2 (rows 13 to 16 and 18; `palette-board-1`, `lineup-thin-1`, `honest-colour-1`; open questions 4 and 5), B is slice 3 (rows 19, 21 and 23), C is slice 4 (rows 26, 27 and 29). Each part's builder reads the shared part, its own part and "Common". Every design row is numbered per part (A1, B1, C1) and says what to build and how a play holds it.

## The ask and the decision

A customer opens Colour and must see, at first look, which colours the rules chose for the brand, why, and that they passed the checks; the 35 values with their traces and the seven check lines are there for whoever wants them, never as a wall.

Decision: the view keeps the ORV-298 frame (one column, 42rem at most, one start edge) and its three decisions as the spine. Each decision gains a pair of colour strips under its value word, light over dark, one segment per role the decision sets: the colours read at first look, next to the words that name them and above the reason and the rule that explain them. The seven checks become one framed disclosure at the top of the fields, whose closed face is the verdict, a success badge "Passed" when every check passed. The 35 roles, each with its path, its light and dark value as a swatch and hex, and its trace, sit one press away in a second framed disclosure, "Colours by role", grouped exactly as the engine's data groups them: by the decision that sets a role, then by identical trace. A check that did not pass, or did not run, opens the checks at first look; a failed check also replaces every colour with the gate line.

Order of reading, top to bottom: state line (and the thin-lineup line), the checks with their verdict, Signature, Greys, Background (each: field name, value word, strips, reason, rule), Colours by role, the honesty lines, the competitors' colours, the crowded families, the one control.

What is visible at once and what is one choice away:

<!-- prettier-ignore -->
| Content | At once | One press away |
| --- | --- | --- |
| The verdict (`checks.pass` as a success badge, only when all seven passed) | yes | |
| The seven check names with their results | when any check failed or did not run | when all passed (under "Checks run before any colour is shown") |
| The colours of each decision, light and dark | yes, as strips | |
| Each decision's value word, reason and rule | yes (ORV-298, unchanged) | |
| Each of the 35 roles with path, two swatches, two hexes, and its trace | | yes (under "Colours by role") |
| The honesty lines (`business.label.byRule`, `palette.curated`, `business.color.hypothesis`) | yes | |

Proof: rendered in headed Google Chrome from the catalog components and text helpers of this worktree, part A with values from `buildColorPalette` (section "The proof").

## 1. Open questions 4 and 5, decided

### Open question 4: how a value is drawn. Decision: a data swatch, as the ORV-317 page draws it

A value is drawn as an element whose inline `background-color` is the engine's hex, beside the hex as text (`palette-board-1` values are curated data from `COLOR_SWATCHES`, never the person's text). Reasons, from what a customer needs to read:

- Hex as text only fails the owner's first-look test: nobody reads `#4A6108` as a colour. The colour itself is the answer the customer asked for.
- A sample through `DesignProfileBoundary` with the palette as a runtime profile draws the same colour at a much higher cost: one boundary per mode per swatch (a boundary has one mode, and light and dark of one role sit side by side), each boundary emitting the profile's whole token CSS in its own `style` element (`DesignProfileBoundary.tsx`, `runtime.emitCss()`), and a `Profile` built from a source that must override every identity-scoped token while the palette sets 35 roles. It also turns a list of values into a themed preview, which is a different thing (the spec keeps the palette from the guidebook and from any preview in this card).
- The inline style from data has precedent in the catalog's own examples (`src/foundations/profiles.stories.tsx`, `src/examples/orivilo-canvas.tsx`) and is the rule of ORV-317 (`palette-page-swatch-1`), so the board and the reference page draw one role the same way.

Guard: the view draws a fill only for a value matching `^#[0-9A-F]{6}$` (the engine's own `hexValue` form). Any other value (today only the light `border.card`, `transparent`) draws an empty dashed frame and shows the value as text. Nothing is drawn from a competitor's name or hex, from the owner's colour (B, see needs decision 1) or from an image measure (C).

### Open question 5: role names. Decision: the contract path as text (the spec's default)

The first look needs no role names: the strips sit under the decision words, which already name the colours in plain words. A person who opens "Colours by role" is asking for the exact list, and the exact name is the contract path, the same one the ORV-317 page, a developer and a later export use. Plain names for 35 roles would be a copy task of its own (70 strings, Thai written as Thai) for a list that sits one press away; not worth it now. Paths render in the body face at weight 500 (`text-label-md`), not monospace: they are names, not codes to compare digit by digit (as ORV-317 decided).

---

## Part A: slice 2, the palette on the view

### A1 to A16, rows the builder builds

Every colour, line and ground of the view's own is a semantic token named in the row; the only inline styles are data colours (A6, A7). No hex, radius or font value of the view's own. Data attributes named here exist for plays.

<!-- prettier-ignore -->
| # | What | Target | How a play holds it (no Mac-measured number) |
| --- | --- | --- | --- |
| A1 | Frame | Unchanged ORV-298 section 4.1: `div.flex.min-w-0.max-w-[42rem].flex-col.gap-6 [data-node=color]`, head, `[data-fields]` (`flex flex-col gap-6`), the control row. Field order in `[data-fields]`: `[data-gate]` (A11, gated only), `[data-checks]` (A8), signature, neutral, canvas, `[data-roles]` (A9), `[data-labels]` (A12), lineup, crowded. The lineup and crowded fields and the lineup editor are unchanged | `fieldKeys(v)` reads `signature, neutral, canvas, lineup, crowded` in order; `[data-checks]` precedes `[data-field=signature]` in DOM order (`compareDocumentPosition`) |
| A2 | Head | State line as today. When the lineup holds 1 or 2 entries, `lineupThin` with `{count}` as `p.text-body-sm [data-lineup-thin]` (primary ink, a mark line like `[data-marks]`), last in `[data-head]`. Three or more: no line | Row 16 play: with two entries the line's text equals `fill(lineupThin, {count: 2})`; with three, `[data-lineup-thin]` is absent |
| A3 | Decision with strips | `DecisionLine` (`expression-parts.tsx`) gains one optional prop `sample?: ReactNode`, rendered as `div.py-1` right after `p[data-value]` and before the reasons. Typography and Logo type pass nothing, so they do not change. Colour passes the strips (A4) for a decision that has at least one role in `roles`; no strips when `roles` is empty | Each `[data-field=signature|neutral|canvas]` holds one `[data-strips]` exactly when the decision has roles; its previous sibling is `[data-value]` |
| A4 | Strips | `div[data-strips] aria-hidden=true`, `grid max-w-[24rem] grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1`: `palette.light` (`text-body-sm text-text-secondary`), its strip, `palette.dark`, its strip. A strip: `span.flex.h-6.min-w-0.overflow-hidden.rounded-check.border.border-border-control`; one segment per role the decision sets, in `PALETTE_ROLES` order: `span[data-segment=<path>].min-w-0.flex-1.border-s.border-border-control.first:border-s-0`, inline `backgroundColor` the role's value in that mode when it passes the hex guard, no fill otherwise (the view's ground shows: `transparent` reads as no fill). A role belongs to the decision of `role.decisions[0]` (signature 15, neutral 19, canvas 1 with today's data). The light and the dark strip have the same segments, so one role's two values stack. 24 px tall, 384 px wide at most, the column's width below that (282 at 360) | Segment counts: light equals dark equals the decision's role count; one segment's computed `background-color` equals its hex as `rgb()`; a strip's computed `border-top-color` equals that of a probe `span.border.border-border-control` in the same boundary |
| A5 | Why strips and not swatches at first look | A strip shows the whole set of a decision at a glance in 24 px of height at any width, keeps light and dark aligned by role, and names nothing it cannot name (the role names are one press away). It is hidden from assistive technology: the same values are read in A9 with their names, and a strip read aloud would be 35 hexes without names | Covered by A4 and A9 |
| A6 | Swatch (in A9) | `span[data-swatch] aria-hidden=true`, `block h-6 w-10 shrink-0 rounded-check border border-border-control`, inline `backgroundColor` the hex. 40 by 24, the ORV-317 swatch (D8). A value failing the hex guard: `data-swatch=none`, the same box with `border-dashed`, no fill, and the value as text beside it | Two swatches' computed `background-color` equal their hex; the `border.card` light swatch has `data-swatch=none` and no inline style |
| A7 | Edge of every swatch and strip | `border.control`, because it must hold against the view's ground and against the fill. Measured in neutral (W method of the spec): `border.control` `#85838F` on the viewer's ground `surface.raised` 3.624 light (`#FCFCFA`) and 4.48 dark (`#1E1D26`); against a `#FFFFFF` fill 3.723 and a `#16151D` fill 4.866. So a near-white value on the light stage and a near-black value on the dark stage still read as a shape (seen in `a-decided-en-dark.png`, `a-narrow-th-roles-dark-greys.png`). `border.control` on `surface.raised` is not one of the contract's pairs (`contrast-pairs.ts` lists canvas and card); the inputs of this same viewer already draw that edge on that ground, so the builder adds no pair and `pnpm contrast` stays unchanged (row 31) | A computed-style read: the edge colour equals the probe's (A4); no number compared |
| A8 | Checks and verdict | `div[data-checks].flex.min-w-0.flex-col.rounded-container.border.border-border-subtle.p-1` holding one `Collapsible`: `CollapsibleTrigger` (`className="text-balance"`, layout of the label's lines only) labelled `checks.title`; when every check's `result` is `pass`, a `div[data-verdict].flex.ps-[calc(var(--cmp-button-padding-x-md)+1px)].pb-2` with `Badge variant=success size=md dot` `checks.pass`, always on its own line under the trigger (so the shape holds whether the trigger takes one line or two); `CollapsibleContent className="pb-2"` holding the check list (A10). Open at first render (`defaultOpen`) when any check is `fail` or `not-run`; closed when all pass. The 4 px frame padding keeps the trigger's 3 px focus halo inside the frame; the frame sets no `overflow`. Shown only when `roles` holds a value or a check failed (so not in ORV-298's C1, C2, C13) | Row 13 play: `[data-verdict]` text equals `checks.pass` and holds `.ds-badge[data-variant=success]`; the trigger's `aria-expanded` is `false`; after one click the seven `[data-check]` read E1, E2, E3, E4, E5, E7, E8 in order. Row 14 play: `aria-expanded` `true` at first render, no `[data-verdict]` |
| A9 | Colours by role | `div[data-roles]`, the same frame as A8, holding one `Collapsible` (closed at first render) labelled `palette.title`; `CollapsibleContent className="@container pb-3"` holding `div.flex.min-w-0.flex-col.gap-6.pt-2` of groups. A group per decision with roles, in the order signature, neutral, canvas: `section[data-roles-group=<key>].flex.min-w-0.flex-col.gap-3` with `h4.m-0.text-label-md.text-text-primary` the decision's field label (`foundationFieldLabel`), then one run per distinct trace (A13). A run: `div[data-trace-run].flex.min-w-0.flex-col.gap-2`: the trace line (A13), the column head `div aria-hidden` (the row grid, cell 1 empty from the wide layout up, then `palette.light`, `palette.dark` in `text-label-sm text-text-secondary`), then `ul.m-0.list-none.p-0` of rows. A row: `li[data-role=<path>]` with the row grid and `border-t border-border-subtle py-2`. Row grid: `grid min-w-0 grid-cols-2 gap-x-3 gap-y-1`, from a container of `30rem` `@[30rem]:grid-cols-[minmax(0,1fr)_10rem_10rem] @[30rem]:items-center`. Cells: the path (`text-label-md text-text-primary [overflow-wrap:anywhere]`, `col-span-2` below 30rem, so the path is line 1 and the two values line 2); then light and dark, each `span.flex.min-w-0.flex-wrap.items-center.gap-x-2.gap-y-1`: the swatch (A6), then `span.font-mono.text-code-md.tabular-nums.text-text-primary` holding `span.sr-only` with `palette.light` or `palette.dark` and a space, then the value | Row 13 play opens it with one click, then: `[data-role]` count equals `Object.keys(roles).length` (35); the first and last `[data-role]` are `PALETTE_ROLES[0]` and its last entry present; one row's two value texts (without the `sr-only` word) equal the engine's. One query per assertion, no loop over 35 rows |
| A10 | Check list (shared with B) | `ol[data-check-list].m-0.flex.list-none.flex-col.p-0`; each `li[data-check=<id>].flex.min-w-0.flex-col.gap-1.py-3`, every one after the first with `border-t border-border-subtle`, the first `pt-1`. Lines, always in this order: the name (`p.m-0.text-body-sm.text-pretty.text-text-primary[data-check-name]`, through `Phrases`, A15), the result, then each failure line. Result: `pass` is the word `checks.pass` (`text-body-sm text-text-secondary`); `fail` is `Badge variant=danger size=sm` `checks.fail` (wrapped in `span.self-start`); `not-run` is `checks.notRun` filled with `checks.notRunNoSignature` for E1 and E5 and `checks.notRunNoPair` for E7 and E8 (secondary note). Failure lines (`text-body-sm text-text-secondary`): `fail.pair` for a pair failure, `fail.crowded` for E1, `fail.feedback`, `fail.order`, `fail.trace`, `fail.open` or `fail.openRole` for the others; `{mode}` takes `palette.light` or `palette.dark`, numbers go through the catalog's number format. E7 and E8 fill `{judged}` from the check. The result sits under the name at every width, so every check has one shape at any line count; the 95 "Passed" of ORV-317 became a quiet word here too: only the exception gets a badge | Row 13: each `[data-check]` holds `checks.pass` as its second line. Row 15: `[data-check=E7]` holds the `.ds-badge[data-variant=danger]` and six `fail.pair` lines whose texts equal the fills from the engine's failures; no other `[data-check]` holds a badge |
| A11 | Gated (row 15) | `div[data-gate]` first in `[data-fields]`: `Notice variant=danger text=checks.gate live=off` (the state is in the first render, `alert-load-1`). The checks open (A8) with the failures. The three decisions stay as words, reasons and rules, with no strips (`palette-status-1` hides values, not the family words; `business.color.familyOnly` itself says a family is not a value). No `[data-roles]`. `[data-labels]` holds `business.label.byRule` and `business.color.hypothesis`, not `palette.curated` (it speaks of values). The head shows no `business.color.notDecided` (see needs decision 2) | `[data-swatch]` and `[data-segment]` count 0; every match of `/#[0-9A-F]{6}/` in the view's text sits inside `[data-check=E7]`; `[data-gate]` text equals `checks.gate` |
| A12 | Honesty lines | `[data-labels]` holds, in order: `business.label.byRule`, `palette.curated` (only while a role value shows), `business.color.hypothesis`. `business.color.familyOnly` leaves the view (row 13), stays in the guidebook | Row 18: `[data-labels]` texts equal that list; `business.label.byRule` is the only text of the view matching `/\bAI\b/` (Thai: the only one holding `AI`) |
| A13 | Trace (`honest-colour-1`) | A run is the roles of one decision with the same `rules` and the same `because`, in `PALETTE_ROLES` order inside the run; runs in the order their first role appears. With today's data: signature 10 roles, then the 5 action roles (`action.*`, `focus.ring`) whose reasons add `color.action-is-functional`; neutral 19; canvas 1 (`surface.canvas`, its rules and reasons are the union of canvas and neutral). The trace line `p.m-0.text-body-sm.text-text-secondary[data-trace]` is `palette.trace` with `{rules}` and `{because}` each joined with ", " in both languages (they are ids, not words). So every value sits under its own trace, stated once for the run instead of 35 times | For two roles (one plain signature role and `action.primary`) the closest `[data-trace-run] [data-trace]` text equals `fill(palette.trace, ...)` from that role's `rules` and `because` |
| A14 | Waiting (row 14) | Signature field: its `h3`, `business.color.waitsForLineup`, then `palette.signatureRolesOpen` with `{count}` equal to `PALETTE_ROLES.length` less the number of roles present (15 today), both secondary notes. Greys and Background with strips. Checks open, E1 and E5 not run. Colours by role holds the neutral and canvas groups only. The control row keeps "Give competitors' colours" (primary) | Row 14 play: the signature field's lines read those two strings; `[data-field=signature] [data-strips]` absent; E1's and E5's second lines equal `fill(checks.notRun, {why: checks.notRunNoSignature})`; E7 and E8 read `checks.pass` and their names carry their own `judged` |
| A15 | Thai lines | `Phrases`, a local render helper (no copy change): the string splits at its spaces, each part an `inline-block max-w-full` span, so a line breaks between phrases first and a part wider than the line still wraps; a ratio ("6.44 to 1", "6.44 ต่อ 1") is one part. Used on: check names (A10, B4), `own.label` and `own.noPalette` (B2). With `text-pretty` on those blocks no line ends on one short word. In the proof it turned "ข้อมูลเดิมให้สีเดิม ไม่ว่าจะเรียงลำดับแบบ / ไหน" into "ข้อมูลเดิมให้สีเดิม / ไม่ว่าจะเรียงลำดับแบบไหน", "แจ้งเตือน สี / ผิดพลาด" into "แจ้งเตือน / สีผิดพลาด", "ได้ 6.44 ต่อ / 1" into "ได้ / 6.44 ต่อ 1" and "ของคุณไม่ / ได้" into "ของคุณไม่ได้ / จึงแสดง...". Other paragraphs keep the browser's Thai breaks | Narrow plays: `expectNoGlyphClip` on the Thai E5 name and on `own.noPalette`; every element of the view has `letter-spacing` `normal` or `0px` (ORV-298 4.5) |
| A16 | Keyboard and focus | Tab order: the checks trigger, then (when shown) the controls inside the decisions (B3), the Colours by role trigger, then the control row (ORV-298). Each trigger shows its own focus line and halo (`focus.ring`), inside its frame (`a-focus-th-dark-360.png`); an open state shows by the chevron and `aria-expanded`, never by a fill, so focus never reads as selected. No heading takes focus; after a save focus goes to the scroll region (ORV-298 4.4, unchanged) | `expectFocusBorderForm` on the checks trigger; Tab from the region lands on it first |

### Part A states

<!-- prettier-ignore -->
| State (row) | What shows | Proof |
| --- | --- | --- |
| Decided (13) | Checks closed with the success badge; three decisions with strips; Colours by role closed; byRule, curated, hypothesis | `a-decided-en-light.png`, `a-decided-en-dark.png`, `a-decided-th-light.png`, `a-first-look-en-dialog.png` |
| Decided, roles open (13) | Four runs: signature 10 and 5, greys 19, background 1; 41 px rows at 1440 | `a-roles-open-en-light.png` |
| Waiting for the lineup (14) | Checks open, E1 and E5 not run; signature waits with its count; greys and background with strips; Give competitors' colours | `a-waiting-en-light.png`, `a-narrow-th-waiting-dark.png` |
| Gated (15) | Danger notice; checks open with E7's six lines; decisions as words, no strip, no roles | `a-gated-en-light.png`, `a-narrow-th-gated.png` |
| Thin lineup (16) | The `lineupThin` line under the state line; everything else as decided | `a-thin-en-light.png` |
| Narrow Thai, 360 | One column of 282 at x 33; strips 282 wide; trigger and badge on two lines | `a-narrow-th-light.png`, `a-first-look-th-dialog-360.png`; English `a-narrow-en-light.png` |
| Dark | Near-black values keep a visible edge | `a-decided-en-dark.png`, `a-narrow-th-roles-dark-greys.png` |
| Keyboard focus | Line and halo on the checks trigger inside its frame | `a-focus-th-dark-360.png` |
| Personality missing (17), not decided (C13), waits (C1, C2) | ORV-298 states as today: no checks panel, no strips, no roles panel (no role present) | engine rows; ORV-298 plays |
| Empty, loading, error | The view renders from the engine synchronously; a refusal on save stays the ORV-298 `FailureRegion` | unchanged |

### Part A plays (in `expression.stories.tsx`)

- "Colour palette" (row 13, Thai and English): A1, A3, A4, A8 (click the checks trigger, then read the seven), A9 (click Colours by role, then the counts), A12, A13.
- "Colour palette waits for the lineup" (row 14): A14 and A8's open arm.
- "Colour palette gated" (row 15): A10's failure arm, A11. Fixture: the project of row 20's points (expressive 4, warm 3, premium 4) with the stand-in lineup, so the decisions read lime, near and soft, as the palette of ORV-125 row 30's E7 input does; its palette is `buildColorPalette` with that input and the near set's light `text.secondary` `#9A99A3`. The words and the failed hexes then agree (the proof did this).
- "Colour with a thin lineup" (row 16): A2.
- Row 18 is asserted inside the four plays.
- A narrow Thai story and a dark story of "Colour palette" with `expectFitsAt360`, A15, A16.

Each play makes at most two clicks and reads named elements, never a loop over the 35 rows (CI runs plays 4 to 5 times slower).

---

## Part B: slice 3, the owner's colour, the culture caution, both crowded

The owner's colour is a second answer to the signature question, so it lives inside the signature field, under the rules' answer and a divider: the rules' result above stays exactly as in part A, and the owner's colour below says it is the owner's own.

<!-- prettier-ignore -->
| # | What | Target | How a play holds it |
| --- | --- | --- | --- |
| B1 | Place | Inside `[data-field=signature]`, after the rule line (decided) or after `bothCrowdedNext` (both crowded): `div[data-own].mt-4.flex.min-w-0.flex-col.gap-1.border-t.border-border-subtle.pt-4`. The rules' value, strips, reason, rule and everything of part A are unchanged above it (`own-colour-1`) | Row 21: the signature field's `[data-value]`, `[data-strips]` and `[data-rule]` equal those of the same project without an own colour; `[data-own]` follows `[data-rule]` |
| B2 | Lines | In order: `own.label` (`p.m-0.text-label-md.text-pretty.text-text-primary`, through `Phrases`, the block's lead line); the hex (`p.m-0.font-mono.text-code-md.tabular-nums`, primary ink, as stored, upper case); `own.family` with the family word (secondary note); the culture cautions (B5); `own.noPalette` (`text-body-sm text-text-secondary text-pretty`, `Phrases`, `pt-2`); the check list (A10's form) with `own.check.crowd` (failure line `fail.crowded`), `own.check.feedback`, `own.check.text` (`{ink}` `own.ink.light` or `own.ink.dark`), `own.check.page` once per mode, light first. Not run: crowd with no lineup (`own.notRunNoLineup`), page while neutral or canvas is open (`own.notRunNoCanvas`), through `checks.notRun`. A failed check shows its badge and keeps the colour (D7) | Row 21: `[data-own] [data-check]` count 5; the crowd check holds the danger badge and `fail.crowded` with 3; the dark page check holds the danger badge; texts equal the fills from the engine's own outcome |
| B3 | Give and the hex field (row 19) | `own.give`: a `Button size=md` in the signature field, after the rule line and before any `[data-own]`, only while the node allows an own entry and none is stored: `secondary` in a decided or partly state, `primary` in the both-crowded state (it is then the next step, and no other primary shows). Pressing it replaces the button in place with `div[data-own-editor].flex.min-w-0.flex-col.gap-3.pt-3`: `Field label=own.field error=hexInvalid when the form is wrong` holding `Input size=md autoComplete=off spellCheck=false`, then `div.flex.flex-wrap.items-center.gap-2` with `own.save` (primary) and `business.positioning.cancel` (secondary), then the ORV-298 `FailureRegion` for a refusal from the door. Focus: open, the input; a wrong form, the input with the error (one line, `business.color.hexInvalid`); Cancel, `own.give`; saved, the scroll region at its top (ORV-298 4.4). No swatch beside the field: it would draw the person's input before it is checked | Row 19 play: `7A22C7` shows `.ds-field__error` with `hexInvalid` and the input focused, no call; `#7a22c7` saves and the view shows `#7A22C7` in `[data-own]` |
| B4 | Check names | As A10, through `Phrases` with the ratio kept whole | `expectNoGlyphClip` on the Thai `own.check.page` |
| B5 | Culture caution (row 23) | One `Alert variant=warning live=off` per flag, in the order `culture.yellow`, `culture.political`: `title` the flag's line, `description` `culture.source`, so each flag is followed by its source. `div[data-culture].flex.flex-col.gap-2.pt-2` after `own.family`. Warning is the caution kind (DESIGN.md section 8), never danger: nothing is blocked and the colour and its checks stay. For the rules' signature (never yellow or red with today's candidates) the same block sits after the signature's reason lines | Row 23 first play: two `.ds-alert[data-variant=warning]`, titles and descriptions equal the strings; `[data-own-hex]` still shows; no control is disabled |
| B6 | Both crowded (row 23) | Signature field: `h3`, `business.color.bothCrowded` with its two families, `bothCrowdedNext`, then `own.give` (primary, B3). No crowded candidate is offered. Checks open (E1, E5 not run); greys and background with strips | Row 23 second play: those three lines in order and one `[data-choice]` primary button named `own.give`; no radio or candidate button |

Stand-in data, labelled: the proof's owner colour `#7A22C7` and its numbers are typed from row 20 and W2 (crowd 3 entries, white text 7.289, page 6.611 light and 2.486 dark); the culture proof's `#785A00` carries ratios computed by the W2 method in the proof session (white 6.44, page 5.84 light, 2.813 dark), not by the engine.

---

## Part C: slice 4, a competitor's colour from an image

<!-- prettier-ignore -->
| # | What | Target | How a play holds it |
| --- | --- | --- | --- |
| C1 | Hint, once | `image.hint` as a third line of the editor's head, after `business.color.crowdRule`, `p.text-body-sm.text-text-secondary[data-image-hint]`: the privacy promise stated once for the whole editor, before any pick, not twenty times | Row 26: `[data-image-hint]` text equals `image.hint` before the pick |
| C2 | The control, per row | Every lineup row, after its fields grid (ORV-298 5.3): `div[data-image].flex.min-w-0.flex-col.gap-2.pt-1` holding `FileUpload` as it is: `label=image.choose`, `limits={{...IMAGE_UPLOAD_LIMITS, maxFiles: 1}}`, `items=[]` always (no item row: a "done" item would claim an upload that never happens, and the file name is never shown), `onFiles` the local measure, `error` for `image.unreadable`. Every row carries it, so every row has one shape at every count | Row 27 play: `logo.svg` and the 4,000,001-byte PNG show `FileUpload`'s own type and size lines; the text file shows `image.unreadable`; no `[data-proposal]`; the colour inputs keep their values |
| C3 | Proposal | After a measure, in that row: `div[data-proposal] role=status`, `flex min-w-0 flex-col gap-1 border-t border-border-subtle pt-3`: `image.proposal` (`text-body-sm text-text-primary`; `{share}` and the list's shares through `Intl.NumberFormat` percent), `image.shares` (`{list}` the family words with their shares joined by `Intl.ListFormat` unit short), `image.rule`, `business.label.byRule` (secondary notes), then `Button variant=secondary size=md` `image.use` in `div.flex.flex-wrap.items-center.gap-2.pt-2`. Text only: the measured hex is a competitor's colour from the person's own file, so it is never drawn (`color-node-1`) | Row 26 play: after the pick the four lines and the button show; the colour input is still empty; after `image.use` it holds the hex, has focus and stays editable |
| C4 | After use | The colour input takes the hex and focus; `[data-proposal]` leaves; the zone stays for a new pick | as C3 |
| C5 | Not sure (row 29) | In the proposal's place: `p[data-proposal] role=status` with `image.unsure` (`text-body-sm text-text-primary`), no button | Row 29 play: that line, no `image.use`, the colour input unchanged |

Stand-in data, labelled: the proof's proposal hex `#00C4CC` is typed, not measured (the spec records the fixture's hex in the PR's test); its family and shares (cyan 53 percent, violet 22, blue 16) are W1's Canva row.

---

## Common

### Strings

No string of the spec's Copy table is changed. The changed-strings table is empty:

<!-- prettier-ignore -->
| Key | Old | New | Why |
| --- | --- | --- | --- |
| (none) | | | |

Two strings outside this card's Copy need a decision (needs decision 3 and 4): `fileUpload.*` reads "At most 1 files" and "Choose files" with `maxFiles: 1`, and `business.color.givenByYou` ("ORIVILO did not read them from these brands") was written before a colour could be measured from an image (open question 2).

### Widths and heights, measured in the proof (headed Chrome, this Mac)

Plays do not compare these numbers; they are here so a later change knows its margin. The Linux runner draws Latin about 5 percent wider.

- The page never scrolls sideways: `documentElement.scrollWidth` equalled the window width in all 21 shots (360 and 1440); no element of the view clipped its text (the only boxes reporting overflow are the `sr-only` mode words, by design).
- One start edge: the state line, every `h3`, `[data-checks]`, `[data-roles]`, `[data-strips]`, `[data-gate]`, `[data-labels] p` and the control row start at the view's left (x 33 at 360, x 32 or 33 at 1440) in every shot. The triggers' labels sit 22 px inside their frames' outer edge (1 px edge, 4 px padding and the ghost button's 17 px text inset), and the open content starts on the same inset, so the inside of each panel has one edge of its own.
- Checks trigger at 360: Thai one line with 26.1 percent of the panel free; English two lines, balanced ("Checks run before any colour is / shown" became two even lines with `text-balance`). The badge is on its own line in both, so the shape holds at one or two lines.
- Role rows: 41 px at 1440 (one line); 69 px at 360 (path, then the two values); the `border.card` row is 95 px at 360, because the word `transparent` wraps under its empty frame (`flex-wrap`), the one taller row, as on the ORV-317 page.
- Value cells: from the `30rem` container up, a `10rem` column holds the widest value, `transparent`, with 12.1 percent free (8rem cut it: the first proof showed it running out of its cell); a hex leaves far more.
- Strips: 384 px at 1440, 282 at 360; a signature segment is about 13 px at 360 and 22 at 1440.
- View heights (closed panels): decided 1359 (English) and 1312 (Thai) at 1440, 1596 and 1478 at 360; waiting 1482; gated 1778 at 1440 and 2349 at 360 Thai; roles open 3322 at 1440.

### Tokens and components used

Grounds: the viewer's (`surface.raised`, from `ds-dialog`); the view sets none. Edges: `border.subtle` (panel frames, row lines, the own divider), `border.control` (swatch and strip edges and seams). Text: `text.primary`, `text.secondary`. Type: `type.body.sm`, `type.label.md`, `type.label.sm`, `type.code.md` (hexes only), the body face. Shape: `shape.container.radius` (panels), `shape.check.radius` (swatches, strips). Components: `Collapsible`, `Badge` (success md, danger sm), `Alert` (warning; danger through the existing `Notice`), `Button`, `Field`, `Input`, `FileUpload`, `DecisionLine` (one new optional prop), `ByRuleLabel`, `FailureRegion`. No new token, recipe, contrast pair or shared component.

### Impact on what exists

- `expression-parts.tsx`: `DecisionLine` gains `sample?: ReactNode` (A3); Typography and Logo type pass nothing.
- ORV-298 Colour plays in `expression.stories.tsx` that change: `[data-labels]` no longer holds `business.color.familyOnly` and gains `palette.curated` with values (`ColorPartly`, `ColorDecided`, their English twins); the partly signature field gains `palette.signatureRolesOpen` (C3 "only line" asserts); new `[data-checks]` and `[data-roles]` blocks sit in `[data-fields]` (start-edge and field-order asserts); ORV-298 C9's "no button" gains `own.give` from slice 3. ORV-298 design section 5.1 rows C3, C9, C10 read with these additions.
- The guidebook keeps `business.color.familyOnly` (row 13).

### Screens for visual QA

At 1440 and 360, Thai and English, light and dark: "Colour palette" closed (first look) and with both panels open; "Colour palette waits for the lineup"; "Colour palette gated"; "Colour with a thin lineup"; the owner's colour; the culture caution; both crowded with the editor open; the lineup editor after a pick. Look for: one start edge outside the panels and one inside each; strips light over dark with aligned segments and a visible edge on near-white and near-black; the success badge as the only feedback colour on the first look; danger only on a failed check and the gate; warning only on a culture caution; no Thai line ending in a lone short word in a check name; focus line and halo on each trigger, never cut by its frame.

### The proof

A scratch Vite app outside the worktree imported the design system's tokens, fonts, components, locale provider, text helpers and fixtures, and the engine, from this worktree by path, and rendered a mock of the view (labelled "MOCK, not product UI") in headed Google Chrome (Playwright `channel: "chrome"`, `headless: false`, `--window-position=2000,100`), one Chrome per batch, closed after it. Part A's values are `buildColorPalette` results: row 12's facts (every axis at point 4, value 75) with the stand-in lineup (decided), with no lineup (waiting), with two entries (thin); the gated fixture as in "Part A plays". The first-look shots put the view in the real `Dialog size=viewer` with its `ScrollArea`, as the board opens it. Strings of the Copy table came from a local copy of the spec's table; everything else from the catalog.

### Decided against

- **Hex as text only** (the spec's first default): fails the first-look test; nobody reads a hex as a colour.
- **A runtime profile per swatch** (`DesignProfileBoundary`): two boundaries per role, the whole token CSS emitted per boundary, and a preview where a list was asked for (section 1).
- **All 35 roles at first look as rows**: about 2800 px at 1440 and 4200 at 360 of near-identical lines, the wall the owner rejects. The strips give the same colours in 24 px per mode.
- **A lead swatch per decision** (one role standing for Greys): any pick would be the designer's, not the engine's; Greys has no single role that is "the grey".
- **Tabs for light and dark**: one role's two values could no longer be compared side by side, and the hidden tab breaks row 13's "together".
- **Tabs by decision**: three Thai labels with counts do not fit 282 px.
- **The trace on each of the 35 rows**: 35 near-identical lines; a run states it once over exactly the roles it is true for.
- **The verdict badge inside the trigger's label**: at 360 English the label wrapped around the badge and broke the line into three ragged pieces (first proof); on its own line it holds at any line count.
- **Ghost triggers on the bare column**: their labels sat 17 px off the start edge with nothing to explain it (first proof); the frame makes the inset the panel's own edge.
- **A badge on every passed check**: seven green badges would bury the verdict; the exception gets the badge.
- **Check ids (E1 to E8) on the board**: they serve engineers; the ORV-317 page shows them.
- **A seam drawn by the strip's background**: a `transparent` value then showed as a grey segment; seams are segment edges, so no fill shows the ground.
- **The image hint in every lineup row**: twenty copies of one promise; it is said once in the editor's head.
- **A swatch for the measured competitor colour**: it would draw a value from the person's file (`color-node-1`).
- **A separate own-colour field with its own heading**: needs a new key and splits the comparison the owner asked for; inside the signature field the two answers sit one under the other.

## Changelog

- 2026-12-01, ORV-314-design-colour-view: first version (parts A, B, C), proven on a rendered mock.
