---
issue: ORV-321 (https://tpetkaew.atlassian.net/browse/ORV-321)
spec: docs/specs/ORV-321/spec.md v1.0, slice 3 of docs/specs/ORV-314/spec.md v2.0
adr: ADR 0023 (new, proposed), a lineup saved again with the newest row read; otherwise the design stays inside ADR 0002, ADR 0007, ADR 0015 decisions 9 and 10, and ADR 0017 (the colour rules are called, never changed)
task: ORV-321-tech
author: ds-architect
date: 2026-12-02
---

# ORV-321 tech notes: the owner's own colour, the Thai culture caution, both candidates crowded, and changing the competitors' colours

These notes design what the slice spec leaves to the architect (its "Open points for the tech notes", points 1, 2 and 4, and the storage open point of the parent's `lineup-change-1`): the stored entry of the owner's colour, how the foundation table holds a lineup saved again with its migration, the engine shapes of the owner's colour, its four checks, the culture caution and the both-crowded step, what the board's Colour node gains, the service change, the build order, the tests per row, the impact list and the notes for the `security` review. The place, variant and focus of the change control are the designer's (open point 3); section 8 gives the designer the engine contract only.

**What is real.** Nothing here is built yet. Every file, table change and test below is a design for the builder. No part calls a model, and no test reaches a model or the internet.

**The base.** `feature/ORV-321-own-colour` at `057dfa2`, which is `develop` after PR 262 (slice 2) plus the slice spec. The code read for these notes: `packages/intent-engine/src/business/foundation.ts`, `foundation-marks.ts`, `expression.ts`, `view.ts`, `guidebook.ts`; `color-audit.ts`, `color-palette.ts`, `measures/page.ts`, `evidence.ts`; `packages/db/src/schema/business.ts`, migrations `0016_foundation_entry_access.sql` and `0017_lineup_entry.sql`, `access.test.ts`; `packages/auth/src/foundation.ts`, `positioning.ts` (`readChoice`); `apps/web/app/business/foundation-actions.ts`, `[projectId]/ProjectBoard.tsx`; `packages/design-system/src/examples/color-view.tsx`, `foundation-view.tsx`, `expression-fixtures.ts`. The newest migration is `0021_business_draft_access.sql`.

**One rule holds the design together, ORV-291's rule kept.** Nothing about a decision, a check or a mark is stored. The table holds what the person gave, one row per act; the owner's colour outcome, its checks, the culture flags and every control are computed from the newest rows each time the view is built, by engine functions the view and the server door both call. A lineup saved again is one more act, and the newest one is the only one any read returns.

## 1. Decisions in short

<!-- prettier-ignore -->
| # | Question | Choice | Why not the other way | Confirmed by |
| --- | --- | --- | --- | --- |
| F1 | How a lineup saved again is stored | Shape (a): the constraint `business_foundation_entry_one_per_kind` becomes a unique index of the same name and columns with `WHERE kind <> 'lineup'`. A new lineup is a new row; earlier rows are kept and never read. The app role keeps SELECT and INSERT only (ADR 0023) | Shape (b), an update or a delete of the one row, needs UPDATE or DELETE for `orivilo_app`, a second policy and a changed access migration, and loses the append-only history. The repo already has this pattern: `business_positioning_choice_one_agreed` lets skips repeat (section 3.1) | `access.test.ts`; `foundation.integration.test.ts` › "the newest lineup is the one read" |
| F2 | What `readFoundation` returns | The newest row of each (`node`, `kind`) pair, newest first, limit 24 (section 3.5). At most ten rows per project, whatever number of lineup rows it holds | The newest 24 rows of a project with 24 saved lineups would hold no personality, and the view would show it as never given | `foundation.integration.test.ts` › "the newest lineup is the one read" |
| F3 | A lineup equal to the stored one | The view makes no call and closes the editor as Cancel does; the door answers it as saved and inserts nothing (main session, ORV-314 comment 10925 point 2) | Inserting it changes no view and adds a row per press | `foundation-actions.test.ts`, `foundation.integration.test.ts` › "the newest lineup is the one read" |
| F4 | The owner's colour as an entry | Node `color`, kind `own`, payload `{ hex }`; the pair check gains (`color`, `own`); a new check `business_foundation_entry_own_hex`; one per project through the partial unique index of F1, which covers every kind but `lineup` | The parent's `own-colour-1` names the node, kind and payload; the unique index keeps "one, kept" in the database as well as at the door | `access.test.ts` › "own colour entry shape"; `foundation.integration.test.ts` › "an own colour is one per project and stays in its workspace" |
| F5 | "Allowed when" of `color` `own` | `newest.color === null`, no block cause on `color`, and at least one colour decision made (section 4.3) | Design B3 offers `own.give` only in a decided or partly state; a door wider than the view would accept what no control sends | `foundation-marks.test.ts` › "entry allowed" |
| F6 | "Allowed when" of `competitive-frame` `lineup` | Always (the first give and every change) | The parent's `lineup-change-1` puts the change control in every state that shows a stored lineup, and the first give was already "whatever the marks" | `foundation-marks.test.ts` › "entry allowed" |
| F7 | Where the owner's colour is judged | `ownColourOf` in `business/expression.ts`, called by `colorOf` after the palette is built, from the stored hex and the palette's audit and decisions. `buildColorPalette` still gets `facts` and `lineup` only (ORV-314 comment 10919) | Passing the colour into the palette would let it change the rules' result, which `own-colour-1` forbids, and would change the fingerprint | `expression.test.ts` › "the owner's colour is checked and replaces nothing", "colorOf gives the palette facts and lineup only" |
| F8 | Where the culture check lives | `cultureFlagsOf` and the closed list `CULTURE_FLAGS` in `color-audit.ts`, beside `classifyHex` | The parent's slice table names the file; `color-audit.ts` imports only `zod`, so the purity scans stay as they are | `color-audit.test.ts` › "Thai culture flags are cautions" |
| F9 | The canvas of the page check | `surfaceCanvasOf(neutral, canvas)`, a new export of `color-palette.ts` that `rolesOf` uses too, so the curated canvas has one home; the check runs whenever both decisions are made, in the gated state too | Reading `roles["surface.canvas"]` would give nothing in the gated state, where the gate empties `roles`, though both decisions are made (section 13, point 2) | `color-palette.test.ts` › "the canvas helper gives every palette's surface.canvas" |
| F10 | What `ColorOutcome` gains | `fingerprint`, `signatureCulture`, `own` (section 5.4) | Rows 20, 40 and 41 compare the palette "fingerprint included", which the outcome does not carry today | `expression.test.ts` |
| F11 | The Colour node's controls | `controls: Array<"give" \| "change" \| "giveOwn">`, each from `entryAllowed` and whether a lineup is stored (section 6) | Controls from one engine function keep the view and the door on one rule; they never read the rule result, so a fixture that patches the outcome keeps them true | `view.test.ts`; `expression.test.ts` › "the lineup can be changed wherever one is stored" |
| F12 | Migrations and PRs | Two migrations, one per PR: the owner's colour with rows 19 to 23, the lineup saved again with rows 37 to 46 (section 9) | The slice passes about 400 changed lines, so the parent's slice table puts rows 37 to 46 in a PR of their own | Section 9 |
| F13 | Action, route, service | No change to `foundation-actions.ts` or its route `business/enterFoundation`; the new arm reaches it through `checkEntry`. `packages/auth/src/foundation.ts` changes the read (F2) and the equal-lineup skip (F3) | ORV-291 D8 and ORV-298 E5: one route for every node and kind | `foundation-actions.test.ts` |
| F14 | New dependency, env var, service, table, column or model job | None | | Section 11 |

## 2. Where each part lives

<!-- prettier-ignore -->
| File | What changes | PR |
| --- | --- | --- |
| `packages/db/src/schema/business.ts` | The pair check gains (`color`, `own`); new check `business_foundation_entry_own_hex` | A |
| `packages/db/migrations/NNNN_foundation_entry_own_colour.sql` and `meta/` | Generated from the schema change above | A |
| `packages/intent-engine/src/business/foundation.ts` | The `color` `own` arm of the entry union and of `storedEntrySchema`; the `color` slot of `newestByNode`; the comment on `isNewer` | A (comment: B) |
| `packages/intent-engine/src/business/foundation-marks.ts` | `entryAllowed` case `color` (A); case `competitive-frame` becomes `true` (B); the state it takes may carry `expression` | A, B |
| `packages/intent-engine/src/color-audit.ts` | `CULTURE_FLAGS`, `CultureFlag`, `cultureFlagsOf` | A |
| `packages/intent-engine/src/color-palette.ts` | Exports `FEEDBACK_FAMILIES` (E5's list, which `checksOf` reads) and `surfaceCanvasOf` (which `rolesOf` uses); no value, check or fingerprint changes | A |
| `packages/intent-engine/src/business/expression.ts` | `OwnColour`, `OwnCheck`, `OWN_CHECK_IDS`, `OWN_NOT_RUN`, `OWN_INKS`, `meetsFloor`, `ownColourOf`, `checkOwnHex`; `ColorOutcome` gains three members; `colorOf` adds `own` (A); `sameLineup` (B) | A, B |
| `packages/intent-engine/src/business/view.ts` | The `color` node gains `own`, `signatureCulture`, and the controls `giveOwn` (A) and `change` (B) | A, B |
| `packages/auth/src/foundation.ts` | `readFoundation` reads the newest row per pair; `enter` skips the insert of an equal lineup; the `READ_LIMIT` comment | B |
| `packages/db/src/schema/business.ts` and `NNNN_foundation_entry_lineup_again.sql` with `meta/` | The unique constraint becomes the partial unique index | B |
| `packages/design-system/src/examples/color-view.tsx`, `foundation-view.tsx` (`FoundationEditor`), `business-text.ts`, `expression-fixtures.ts`, `expression.stories.tsx`; `src/i18n/messages/en.ts`, `th.ts`, `src/i18n/business-strings.test.ts` | The owner's colour block, its field, the culture cautions and the both-crowded step (A); the change control and the change editor (B) | A, B |
| `apps/web/app/business/foundation-actions.ts`, `[projectId]/ProjectBoard.tsx`, `data.ts` | None; tests only | A, B |

`packages/intent-engine/src/index.ts` re-exports `color-audit`, `color-palette` and `business/expression` with `export *`, so the new names reach `@orivilo/intent-engine` with no edit; none collides with a name the engine exports today (searched).

## 3. Storage

### 3.1 The changed lineup: two shapes weighed

The parent's `lineup-change-1` asks that the newest saved lineup is the one every read returns, and leaves the table shape, D5, the grant and the migration to these notes.

- **(a) Narrow the unique key; keep every row.** UNIQUE (`project_id`, `node`, `kind`) becomes a partial unique index that leaves the kind `lineup` out. A change inserts a new row; the read returns the newest row of each pair. Grants, row security, the policy and the access migration stay. The history of what the person gave stays, as the append-only table always kept it. Cost: rows grow per change; the read must be bounded per pair (section 3.5).
- **(b) Update or delete the one row.** The app role needs UPDATE (or DELETE and INSERT), so migration `0016`'s "may not change or delete one" goes, row security needs a `USING` and `WITH CHECK` for the new command, the access test that pins SELECT and INSERT only changes, and a row is no longer a record of what the person did. Its one gain, one row per project, is not needed: (a) bounds the read instead.

**Chosen: (a).** It keeps the app role without UPDATE and DELETE, which the envelope prefers and nothing here outweighs, and it repeats a pattern the repo already runs: `business_positioning_choice_one_agreed` (migration `0012_positioning_choice.sql`) is a partial unique index `WHERE kind <> 'skipped'` and `readChoice` reads the newest choice. It changes ORV-291 tech notes D5, a decided contract, for one pair, so ADR 0023 records it. The ORV-291 spec sentences on append-only rows, SELECT and INSERT only and "the newest entry of a node wins" stay true as written.

The exact constraint, as Drizzle declares it (the pattern of `business_positioning_choice_one_agreed`):

```ts
// One row per kind for every kind but the lineup, which a person can save again (ADR 0023): given
// stays given, a skip may come before a given entry but never twice, and the owner's colour is one.
uniqueIndex("business_foundation_entry_one_per_kind")
  .on(t.projectId, t.node, t.kind)
  .where(sql`${t.kind} <> 'lineup'`),
```

The pair check ties the kind `lineup` to `competitive-frame` alone, so the predicate needs no node.

### 3.2 The owner's colour in the table

- **Pair.** `business_foundation_entry_pair` is dropped and added with the nine pairs it holds today and (`color`, `own`).
- **Form.** A new check, `business_foundation_entry_own_hex`:

```sql
kind <> 'own' or (
  jsonb_typeof(payload->'hex') = 'string'
  and (payload->>'hex') ~ '^#[0-9A-F]{6}$'
  and (payload - 'hex') = '{}'::jsonb
) is true
```

- The regular expression is POSIX, immutable, so a check may use it; it is not newline-sensitive, so `$` ends only the string and `#7A22C7` with a line break after it fails. Upper case only: the app stores the form `hexSchema` gives. A missing `hex` makes the inner test null and `is true` refuses it, as the lineup check does.
- `(payload - 'hex') = '{}'` refuses any second key. The ORV-291 and ORV-298 checks leave strict keys to the app schema; here one key is the whole payload, so the database holds it too and no text can ride beside the colour past a missed check.
- **One per project.** The partial unique index of section 3.1 covers (`color`, `own`). Until PR B lands, the full unique key of today covers it the same way.
- `payload_shape` holds as it is: `own` is not `skipped` and its payload is not empty.
- Row 19's direct insert of `{"hex":"7A22C7"}` fails `business_foundation_entry_own_hex` with 23514; a second (`color`, `own`) row fails the unique index with 23505.

### 3.3 The migrations, named by content

<!-- prettier-ignore -->
| PR | File (number taken at build time) | Content | How made |
| --- | --- | --- | --- |
| A | `NNNN_foundation_entry_own_colour.sql` | Drop and add `business_foundation_entry_pair` with (`color`, `own`); add `business_foundation_entry_own_hex` | Edit the `check(...)` calls in `schema/business.ts`, then `pnpm --filter @orivilo/db generate`. If the generator emits no statement for a changed check, write the statements by hand in the generated file and say so in the report (ORV-298 tech notes section 4) |
| B | `NNNN_foundation_entry_lineup_again.sql` | `ALTER TABLE "business_foundation_entry" DROP CONSTRAINT "business_foundation_entry_one_per_kind"`, then `CREATE UNIQUE INDEX "business_foundation_entry_one_per_kind" ON "business_foundation_entry" USING btree ("project_id","node","kind") WHERE "business_foundation_entry"."kind" <> 'lineup'` | Replace `unique(...)` with `uniqueIndex(...).where(...)` in the schema and generate. The drop comes first: the constraint's own index holds the name |

- **Numbers.** `develop` ends at 0021. Each builder reads `packages/db/migrations/` and `meta/_journal.json` on the branch base and numbers its file after the last. If another story's migration merges first, the later branch deletes its own migration and snapshot and generates again on the new base, so the snapshot's `prevId` points at the right parent (ORV-298 tech notes section 4).
- **No access migration.** No grant, policy, revoke or row security setting changes with a check or an index.

### 3.4 Row security, grants and classification

- Row security, the `workspace_rows` policy (`USING` and `WITH CHECK` on `app.workspace_id`), the revokes and `GRANT SELECT, INSERT ... TO orivilo_app` stay as migration `0016` set them. The app role still cannot update or delete a row.
- **No new column**, so no new classification tag. `payload` stays `personal` and covers the owner's colour and every saved lineup; `created_by` stays `personal`. `TENANT_TABLES` and `CLASSIFICATION` do not change, and `classification.test.ts` does not change.

### 3.5 `readFoundation` and its bound

```sql
select * from (
  select distinct on (node, kind) *
  from business_foundation_entry
  where project_id = $p and workspace_id = $ws
  order by node, kind, created_at desc, id desc
) newest
order by created_at desc, id desc
limit 24
```

- One row per (`node`, `kind`): with the ten pairs of this slice a project yields at most ten rows, so `READ_LIMIT` (24) stays a guard, and its comment says "one row per pair, ten pairs". The order of the result is today's, so the tests of `open` that pin "newest first by time, then by id" keep passing.
- The newest lineup is chosen in the database by `created_at` in microseconds, then `id`. `created_at` is `clock_timestamp()` after the project row lock (ORV-291 D6), so the later save carries the later time. The engine never sees two lineup rows from the service, and `newestByNode`'s tie rule never meets two rows of one kind from storage.
- Drizzle: an inner `selectDistinctOn([node, kind])` with the four-key `orderBy`, wrapped as a subquery (`.as("newest")`) and read with the outer order and limit; or the same text through `sql`. Both keep the workspace condition beside row security (security rule 2). Each row is still parsed by `storedEntrySchema`, and a failure still throws `invalid-stored`.
- **Rows held.** The table does not cap the lineup rows of a project. Their number is bounded by the `write` limit (60 per 10 minutes per person), the approved list, and F3's equal-lineup skip; each row holds at most 20 entries of a 60-character name and a 7-character colour. The existing index on (`project_id`, `created_at`) serves the read at these sizes; no new index.

### 3.6 Staging on migrate, and the way back

- **Migration A.** The widened pair check and the new hex check validate the rows that exist: the pair set only grows, and no row has the kind `own`, so `kind <> 'own'` holds for every row. No row is changed.
- **Migration B.** Dropping the constraint and creating the partial index of the same name runs in the migrator's transaction, so no moment exists with neither. The index is built over rows that the full unique key already held unique, so it cannot fail on them. No row is changed. Nothing in the staging database is changed by hand.
- **The way back.** Forward only, as every migration here. Restoring one lineup per project would be a later migration that first removes each project's older lineup rows, then the full unique key; ADR 0023 records it.

## 4. The entry contract and the door's rule

### 4.1 The `color` `own` arm (`business/foundation.ts`)

```ts
// own-colour-1: the owner's own colour, one per project, kept. `hexSchema` takes `#RRGGBB` in
// either case and gives it upper case; anything else is refused at the door (ORV-314 comment 10919).
const ownEntry = z.discriminatedUnion("kind", [
  z
    .object({
      projectId,
      node: z.literal("color"),
      kind: z.literal("own"),
      payload: z.object({ hex: hexSchema }).strict(),
    })
    .strict(),
]);
```

- `entryInputSchema` gains `ownEntry`. `hexSchema` is imported from `../color-audit`, as `lineupSchema` is.
- **The mapper.** No new clause: a wrong form on `payload.hex` is `invalid_format`, which falls to the `valueAt` branch and gives `invalid`; a missing `hex` gives `required`; another key gives `unknown-key`. A problem carries the path and the kind, never the value.
- **Cap.** The regular expression is anchored, so a long string fails at its eighth character. The body of a server action is bounded by Next.js before the action runs.
- **Stored arm.** `storedEntrySchema` gains the same node and kind with `base` and `payload: z.object({ hex: storedHex }).strict()`, where `storedHex` is `z.string().regex(/^#[0-9A-F]{6}$/)` with no transform: a stored colour is already upper case, and a row changed outside the app to another form fails as `invalid-stored`, never as a colour.
- **`newestByNode`** gains the slot `color`, `null` at the start. `NewestByNode["color"]` is the own entry.
- **`isNewer`'s comment** (PR B) says that two rows of one kind can exist for the lineup only, and that the service hands the engine one row per pair; the rule itself does not change.
- **`EntryRequest`** follows `EntryInput`.

### 4.2 `checkOwnHex` and `sameLineup` (`business/expression.ts`)

```ts
/** The own colour field's check before any call (design B3): the text trimmed, then `checkEntry`. */
export function checkOwnHex(
  text: string,
  projectId: string,
):
  | { ok: true; request: Extract<EntryRequest, { node: "color" }> }
  | { ok: false; problem: "hexInvalid" };

/**
 * F3: true when `next` holds the same entries as `stored`, in the same order, each name and colour
 * equal as `checkEntry` gives them (names trimmed, colours upper case). A name that differs only in
 * case is a change. False with no stored lineup.
 */
export function sameLineup(
  next: readonly LineupEntry[],
  stored: readonly LineupEntry[] | null,
): boolean;
```

`checkOwnHex` throws on a problem at `projectId`, as `checkLineupRows` does: a value that is no UUID is a bug, not input. Every other problem is `hexInvalid`, the one line of design B3.

### 4.3 "Allowed when" (`business/foundation-marks.ts`)

<!-- prettier-ignore -->
| Entry | Allowed when | PR |
| --- | --- | --- |
| `color` `own` | `newest.color === null`, and `blockCause("color", roots, own)` is empty, and `expression.color.decided > 0` | A |
| `competitive-frame` `lineup` | `true` | B |
| Every other entry | As today | |

- `entryAllowed(entry, state)` takes `state: { roots; newest; expression?: ExpressionOutcomes }`: `foundationState` passes the expression it computed once, and the function computes it only when it is absent, so the view does not build the palette once per control.
- `decided > 0` is the decided or partly state of design B3, both crowded included (two decisions made). With a given personality the colour is never blocked, and with no given personality no decision is made, so the block clause is defence in depth.
- `ownStatus` does not change: the owner's colour never makes the `color` node `given` or `derived`, and no mark reads it (`own-colour-1`, "never a silent override").

## 5. Engine shapes

All of it is pure TypeScript: no `Date`, no random value, no network, no environment, the same input gives the same output. Every person-given value is parsed before it is used.

### 5.1 The culture caution (`color-audit.ts`, `color-culture-1`)

```ts
/** color-culture-1: the evidence contract's flag keys (`FLAG_KEYS`), in the order the board shows them. */
export const CULTURE_FLAGS = Object.freeze(["culture.yellow", "culture.political"] as const);
export type CultureFlag = (typeof CULTURE_FLAGS)[number];

/**
 * The cautions of one colour read as the brand's only dominant colour: yellow gives both flags, red
 * gives `culture.political`, every other family none. A caution, never a check: nothing reads it to
 * pass, fail, hide or change a value. Throws a ZodError on a value `hexSchema` refuses, as
 * `classifyHex` does.
 */
export function cultureFlagsOf(hex: string): CultureFlag[];
```

- `color-audit.ts` gains no import (`evidence.ts` imports `color-audit.ts`, so the list cannot be read from `FLAG_KEYS`; a test pins that each member is one).
- The colours judged are the owner's colour (`OwnColour.culture`) and the light `brand.signature` of the rules' palette (`ColorOutcome.signatureCulture`).

### 5.2 Two exports of `color-palette.ts`

```ts
/** E5's families (`palette-checks-1`): the signature never sits in one; the owner's colour is checked against them. */
export const FEEDBACK_FAMILIES: readonly HueFamily[] = deepFreeze([
  "red",
  "orange",
  "yellow",
  "green",
  "blue",
]);

/** The curated `surface.canvas` of a neutral and a canvas decision (`swatch-sets-1`): the neutral set's, with the bright light value. */
export function surfaceCanvasOf(
  neutral: ColorDecisionValue<"neutral">,
  canvas: ColorDecisionValue<"canvas">,
  swatches: Swatches = COLOR_SWATCHES,
): SwatchValue;
```

`checksOf` reads `FEEDBACK_FAMILIES` in place of its private `E5_FAMILIES`, and `rolesOf` reads `surfaceCanvasOf` for `surface.canvas`, so neither list nor rule has a second home. No swatch value changes: the swatch fingerprint test (`302861f9`) and every palette fingerprint stay.

### 5.3 The owner's colour (`business/expression.ts`, `own-colour-1`, `own-colour-checks-1`)

```ts
/** The four checks of `own-colour-checks-1`, in order; `page` runs once per mode, light first. */
export const OWN_CHECK_IDS = Object.freeze(["crowd", "feedback", "text", "page"] as const);
/** Why a check did not run: `own.notRunNoLineup`, `own.notRunNoCanvas`. */
export const OWN_NOT_RUN = Object.freeze(["noLineup", "noCanvas"] as const);
/** The two `brand.ink` values the curated sets use (ORV-125 tech.md section 2.1), `own.ink.*`. */
export const OWN_INKS = Object.freeze({ light: "#FFFFFF", dark: "#16151D" } as const);

type Mode = "light" | "dark";

export type OwnCheck =
  | { id: "crowd"; result: "pass" | "fail"; family: HueFamily; entries: number }
  | { id: "crowd"; result: "not-run"; why: "noLineup" }
  | { id: "feedback"; result: "pass" | "fail"; family: HueFamily }
  | { id: "text"; result: "pass" | "fail"; ink: Mode; inkHex: string; ratio: number; floor: number }
  | {
      id: "page";
      mode: Mode;
      result: "pass" | "fail";
      canvasHex: string;
      ratio: number;
      floor: number;
    }
  | { id: "page"; mode: Mode; result: "not-run"; why: "noCanvas" };

export type OwnColour = {
  /** The stored colour, `#RRGGBB` upper case. */
  hex: string;
  /** `classifyHex`'s family. */
  family: HueFamily;
  /** `own.label`: the person chose it; the rules did not, and it replaces nothing. */
  label: "own";
  /** Five checks: crowd, feedback, text, page light, page dark. */
  checks: OwnCheck[];
  /** `color-culture-1`, in `CULTURE_FLAGS` order. */
  culture: CultureFlag[];
};

/** A ratio meets its floor only when it is a finite number at or over it (ORV-314 comment 10919). */
export const meetsFloor = (ratio: number, floor: number): boolean =>
  Number.isFinite(ratio) && ratio >= floor;

/**
 * own-colour-checks-1 over a stored colour and the rules' outcome. Null when `hex` is not
 * `^#[0-9A-F]{6}$`: the form is checked before any family or ratio. Never builds a palette.
 */
export function ownColourOf(
  hex: string,
  outcome: Pick<ColorOutcome, "audit" | "neutral" | "canvas">,
): OwnColour | null;
```

What each check does, in the order of `own-colour-checks-1` (the parent spec's rule text, its numbers):

1. **Crowd.** "passes when E1 of `palette-checks-1` would pass for the colour's family against `audit.entries`; not run with no lineup." `entries` is the count of `audit.entries` in the family; the result is `fail` when `audit.crowded` holds the family, the audit's own rule of two or more, which E1 shares. With `audit === null`, `not-run`, `noLineup`. Row 20: violet, 3 entries, `fail`; row 40: violet, 1 entry, `pass`.
2. **Feedback.** "passes when the family is none of the families E5 names." `fail` when `FEEDBACK_FAMILIES` holds the family. Row 20: violet, `pass`.
3. **Text.** "the pair `brand.ink` on `brand.signature` of `palette-pairs-1`, with the colour as the signature and the better of the two `brand.ink` values the curated sets use, `#16151D` and `#FFFFFF`." The floor is read from `PALETTE_PAIRS` (4.5). Both ratios are taken with `contrastRatio` on the six digits after `#`; `ink` is `light` only when white's ratio is strictly greater, so a tie or a ratio that is not a number keeps `dark`. `result` is `meetsFloor(ratio, floor)`. Row 20: white, 7.289, `pass` (W2).
4. **Page.** "the pair `brand.dot-small` on `surface.canvas` of `palette-pairs-1`, with the colour as the dot and the palette's light and dark `surface.canvas`; not run while the neutral or canvas decision is open." The floor is read from `PALETTE_PAIRS` (3); the canvas is `surfaceCanvasOf(outcome.neutral.value, outcome.canvas.value)`; one check per mode, light first. With either decision null, both are `not-run`, `noCanvas`. Row 20: light 6.611 on `#F4F4F0`, `pass`; dark 2.486 on `#16151D`, `fail` (W2).

`hex` is parsed with the upper-case pattern before `classifyHex`, `contrastRatio` or `cultureFlagsOf` sees it, so a value of another form never reaches a ratio. "A failed check is shown and keeps the colour": `ownColourOf` never returns null for a failed check.

### 5.4 `ColorOutcome` and `colorOf`

`ColorOutcome` gains three members; every member it holds today keeps its meaning:

```ts
  /** The palette's fingerprint, the same with and without an owner's colour (own-colour-1). */
  fingerprint: string;
  /** color-culture-1 on the light `brand.signature` of `roles`; [] when no signature value shows. */
  signatureCulture: CultureFlag[];
  /** own-colour-1: the owner's colour and its checks; null with none stored. The palette never reads it. */
  own: OwnColour | null;
```

- `colorOutcome(result, axes)` keeps its two parameters (the gated fixture of slice 2 calls it) and returns `own: null`, `fingerprint: result.fingerprint` and `signatureCulture` from `roles["brand.signature"]?.light`.
- `colorOf(newest)` builds the palette exactly as today, from `facts` and `lineup` only, then sets `own` to `ownColourOf(newest.color.payload.hex, outcome)` when an own entry is stored. The palette, its checks, the gate and the fingerprint are the same as for the same project with no own entry (row 20).
- `signatureCulture` is empty in every state the rules reach today: the three candidates are lime, cyan and magenta, and a yellow or red signature would fail E5 and be gated, so its value would not show (section 13, point 3).
- `expressionOf` and `guidebook.ts` do not change: the guidebook reads the view's `decisions`, `signatureOpen` and state, never `own` (`own-colour-1`, "nothing downstream reads it").

### 5.5 Both candidates crowded (`crowded-path-1`)

No new engine shape. The outcome already says it: `signatureOpen: { why: "bothCrowded", first, second }`, from `colorCandidates`, with no crowded candidate offered. The next step is the control `giveOwn`, which `entryAllowed` gives in that state (two decisions made, no own colour stored). The view adds `bothCrowdedNext` before it and makes it the one primary button (design B3, B6).

### 5.6 The closed lists and their tests

<!-- prettier-ignore -->
| List | Home | Members map to | Test that fails on a new member without its line |
| --- | --- | --- | --- |
| `CULTURE_FLAGS` | `color-audit.ts` | `culture.yellow`, `culture.political` (each with `culture.source`) | `color-audit.test.ts` › "the culture flags are the evidence contract's flag keys"; `business-strings.test.ts` › "every own check, not-run reason and culture flag has its line in both locales" |
| `OWN_CHECK_IDS` | `expression.ts` | `own.check.crowd`, `own.check.feedback`, `own.check.text`, `own.check.page` | `business-strings.test.ts`, the same test |
| `OWN_NOT_RUN` | `expression.ts` | `own.notRunNoLineup`, `own.notRunNoCanvas`, through `checks.notRun` | `business-strings.test.ts`, the same test |
| Colour node controls | `view.ts` (`"give" \| "change" \| "giveOwn"`) | `business.color.give`, `lineupChange.open`, `own.give` | `business-strings.test.ts` and the plays of rows 19, 37, 38 |

The text helpers in `business-text.ts` throw on a key they do not hold, as `palette.group.*` does today, so a member the strings test missed fails the Colour view's stories, never shows a raw key, and leaves the other nodes alone.

## 6. What the board's Colour node gains (`view.ts`)

```ts
      /** own-colour-1: the owner's colour and its checks, shown in every state that holds one; null with none. */
      own: OwnColour | null;
      /** color-culture-1 on the rules' signature; [] while blocked or with no signature value. */
      signatureCulture: CultureFlag[];
      /** `give`: no lineup stored. `change`: a lineup stored (`lineup-change-1`). `giveOwn`: `own.give`. */
      controls: Array<"give" | "change" | "giveOwn">;
```

```ts
const lineupStored = state.newest["competitive-frame"] !== null;
controls: [
  ...(entryAllowed({ node: "competitive-frame", kind: "lineup" }, state)
    ? [lineupStored ? ("change" as const) : ("give" as const)]
    : []),
  ...(entryAllowed({ node: "color", kind: "own" }, state) ? (["giveOwn"] as const) : []),
],
```

- The controls read `entryAllowed` and the stored lineup only, never the rule result. So `change` shows in each of the eight states of `lineup-change-1` that hold a lineup, whatever the outcome, and `give` only with no lineup (row 38). The read-only view gets no `controls` prop and shows neither, as today.
- `own` is the outcome's `own`. A blocked colour cannot hold one (`own` needs a decision, which needs a given personality, which is never blocked), so no state hides it.
- `decisions`, `roles`, `checks`, `lineup`, `crowded` and `lineupThin` keep their sources: the newest lineup row is the only one the service returns, so after a change every one of them follows it (rows 40 to 42).

## 7. The server action and the service

- **`apps/web/app/business/foundation-actions.ts`: no change.** The order of `foundation-door-1` (session, approved list, `write` limit, `checkEntry`, then `foundationService.enter` inside `withWorkspace`) holds for the owner's colour and for a lineup saved again. A refused colour or lineup is `invalid-input` with its problems at step 4; a second own colour is `out-of-order`, answered as `invalid-input` with no problems, the existing failure line (row 19); another workspace's project is `not-found` with the one body (rows 19 and 44). The log line holds the route and the outcome only.
- **`packages/auth/src/foundation.ts`.** `readFoundation` as section 3.5. In `enter`, after `entryAllowed` passes:

```ts
// F3, ADR 0023: a lineup equal to the newest one is answered as saved and writes nothing.
const state = foundationState(gate, entries);
if (!entryAllowed(entry, state)) throw new BusinessError("out-of-order");
if (
  entry.node === "competitive-frame" &&
  sameLineup(entry.payload.lineup, state.newest["competitive-frame"]?.payload.lineup ?? null)
) {
  return { node: entry.node, kind: entry.kind };
}
```

- The `write` limit was spent at step 3 before the skip, as for every call. `businessService.open` and `loadProject` are unchanged: opening writes nothing, consumes no limit and calls no model (row 45).

## 8. The screens (`packages/design-system`)

Part A is design part B (B1 to B6, "Common"); the design of the change control is design part D (D1 to D10, "Part D states"), done at `4c096f1` (open point 3). These notes fix only what the view reads and sends:

- **`FoundationEditor`.** The `color` arm becomes two: `{ node: "color"; part: "lineup"; rows }` and `{ node: "color"; part: "own"; hex: string }`. One editor at a time, as now. The lineup editor is the change editor when `node.controls` holds `change`; the editor carries no mode of its own, so it cannot disagree with the stored state.
- **The owner's colour.** `own.give` (`[data-choice="giveOwn"]`) shows when `node.controls` holds `giveOwn`. Save runs `checkOwnHex` and calls `onEnter` with its request; `hexInvalid` shows with no call. The swatch is drawn through the existing `Swatch` with `hexFill` as the second guard, at the lead size, `data-swatch="own"`. The checks, the culture cautions and their source lines come from `node.own`; `node.signatureCulture` uses the same caution block after the signature's reason lines.
- **The change editor.** `lineupChange.open` (`[data-choice="change"]`) opens the editor filled from `node.lineup` in the stored order. Save runs `checkLineupRows`; when `sameLineup(request.payload.lineup, node.lineup)` holds, the view makes no call and closes as Cancel does (F3). Cancel drops the edits; reopening fills from `node.lineup` again (row 39). The effect that closes an editor when its control goes keeps the lineup editor while either `give` or `change` is offered.
- **No lineup hex is drawn.** The editor's fields and the view's lineup are text; no lineup hex reaches `Swatch`, a strip or a `style` (`colour-swatch-1`, row 46).
- `ProjectBoard.tsx` passes every request through `checkEntry` and `enterFoundation` as now; it needs no change.

## 9. Build order

The slice passes about 400 changed lines: PR A's engine, view, stories and tests alone pass it. So rows 37 to 46 go in a PR of their own on ORV-321, as the parent's slice table allows. Two PRs; rows 21 and 22 stay in PR A, since the culture cautions share the owner's colour block and its tests, and a third PR would add a review round for about 60 lines.

<!-- prettier-ignore -->
| PR | Rows | Migration | Waits on |
| --- | --- | --- | --- |
| A | 19 to 23 | `NNNN_foundation_entry_own_colour.sql` | Nothing: design part B (B1 to B6) is done |
| B | 37 to 46 | `NNNN_foundation_entry_lineup_again.sql` | PR A merged into `develop`; the designer's part D for the change control (D1 to D10, done at `4c096f1`, open point 3) before task B2 |

Builder tasks, one deliverable each. Every task runs `pnpm format:check`, `pnpm lint`, `pnpm typecheck` and the affected tests, and `vitest run --testTimeout=400` on its packages (`.claude/rules/testing.md`).

**A1: the owner's colour as a stored entry.** Writes `packages/db/src/schema/business.ts`, the generated migration and `meta/`, `packages/db/src/access.test.ts`; `packages/intent-engine/src/business/foundation.ts`, `foundation.test.ts`, `foundation-marks.ts` (case `color`, the optional `expression`), `foundation-marks.test.ts`; `packages/auth/src/foundation.integration.test.ts`; `apps/web/app/business/foundation-actions.test.ts` (the hostile colour). Closes row 19's data effect and condition C1 (section 10.2). Context pointers: `docs/specs/ORV-321/tech.md` sections 3.2, 3.3, 4 and 10; `docs/specs/ORV-321/spec.md` row 19; `packages/db/src/schema/business.ts`; `packages/db/migrations/0017_lineup_entry.sql`; `packages/intent-engine/src/business/foundation.ts`; `packages/intent-engine/src/business/foundation-marks.ts`; `packages/auth/src/foundation.integration.test.ts`; `apps/web/app/business/foundation-actions.test.ts`.

**A2: the engine half.** Writes `packages/intent-engine/src/color-audit.ts` and its test, `color-palette.ts` and its test (the two exports), `business/expression.ts` and `expression.test.ts`, `business/view.ts` and `view.test.ts`. Closes rows 20 and 22 and conditions C2 to C4 on the engine side. Context pointers: tech.md sections 4.2, 5, 6 and 10; spec rows 19 to 23 and the parent's `own-colour-checks-1`, `color-culture-1`, `crowded-path-1`; `packages/intent-engine/src/business/expression.ts`; `color-palette.ts`; `color-audit.ts`; `business/view.ts`; `docs/specs/ORV-314/spec.md` "Worked examples" (W2, W3).

**A3: the view half.** Writes `packages/design-system/src/examples/color-view.tsx`, `foundation-view.tsx` (the editor arm), `business-text.ts`, `expression-fixtures.ts`, `expression.stories.tsx`; `src/i18n/messages/en.ts`, `th.ts`, `src/i18n/business-strings.test.ts`. Closes row 19's view half, rows 21 and 23, condition C4's strings and C5. Context pointers: tech.md sections 6, 8 and 10; spec rows 19, 21, 23; `docs/specs/ORV-314/design.md` part B and "Common"; the parent's "Copy" table; `color-view.tsx`; `expression-fixtures.ts`; `expression.stories.tsx`; `DESIGN.md`.

**B1: a lineup saved again, read newest.** Writes `packages/db/src/schema/business.ts`, the generated migration and `meta/`, `access.test.ts`; `packages/auth/src/foundation.ts`, `foundation.integration.test.ts`; `packages/intent-engine/src/business/foundation.ts` (the `isNewer` comment), `foundation-marks.ts` and its test, `expression.ts` (`sameLineup`) and `expression.test.ts`, `view.ts` and `view.test.ts`; `apps/web/app/business/foundation-actions.test.ts`, `data.test.ts`. Closes the engine, door and storage halves of rows 38, 40, 41, 43, 44, 45 and 46. Context pointers: tech.md sections 3, 4.3, 6, 7 and 10; `docs/adr/0023-lineup-saved-again-newest-read.md`; spec rows 37 to 46 and the parent's `lineup-change-1`; `packages/auth/src/foundation.ts`; `packages/db/src/schema/business.ts`; `packages/intent-engine/src/business/foundation-marks.ts`; `apps/web/app/business/foundation-actions.test.ts`; `packages/auth/src/foundation.integration.test.ts`.

**B2: the change editor on the view.** Writes `color-view.tsx`, `foundation-view.tsx`, `expression-fixtures.ts` (the ten fixtures of row 38), `expression.stories.tsx`, `en.ts`, `th.ts`, `business-strings.test.ts`. Closes rows 37, 39, 42 and the view halves of rows 38, 40, 41, 43 and 46. Context pointers: tech.md sections 6, 8 and 10; spec rows 37 to 46; `docs/specs/ORV-314/design.md` part D with the change control (D1 to D10, done at `4c096f1`); the parent's "Copy" table (`lineupChange.*`); `color-view.tsx`; `expression-fixtures.ts`; `expression.stories.tsx`; `DESIGN.md`.

A1 and A2 touch different files except `foundation.ts`, which A2 only reads; they may run as one builder task if the main session prefers fewer tasks. B1 needs no design and may start once PR A is merged.

## 10. Tests

### 10.1 One line per acceptance row

<!-- prettier-ignore -->
| Row | Test file › name (the spec's Check cell) | What it asserts, beyond the cell | Task |
| --- | --- | --- | --- |
| 19 | `packages/intent-engine/src/business/foundation.test.ts` › "the owner's colour entry" | `#7a22c7` gives `{ hex: "#7A22C7" }`; `7A22C7` gives `payload.hex` `invalid`; a missing hex `required`; another key `unknown-key`; the stored arm refuses `#7a22c7`; `newestByNode` fills `color` | A1 |
| 19 | `packages/auth/src/foundation.integration.test.ts` › "an own colour is one per project and stays in its workspace" | One row `color`, `own`, `{"hex":"#7A22C7"}`; a second colour is `out-of-order` and the first stays; a member of another workspace gets the one `not-found`; a direct insert of `{"hex":"7A22C7"}` fails 23514 | A1 |
| 19 | `packages/db/src/access.test.ts` › "foundation entry shape (T10)" and new "own colour entry shape" | The pair (`color`, `own`) is taken; the hex check refuses `7A22C7`, `#7a22c7`, `#7A22C7` with a line break, a payload with a second key and a hex that is a number; a second own row fails 23505 | A1 |
| 19 | Play "Colour with the owner's colour" (design B3 asserts) | `7A22C7` shows `hexInvalid` with the input focused and no call; `#7a22c7` saves and shows `#7A22C7` | A3 |
| 20 | `expression.test.ts` › "the owner's colour is checked and replaces nothing" | The own outcome of the cell (W2's digits); the outcome with the own entry equals the one without it in every member but `own`, and its `fingerprint` equals `buildColorPalette`'s for the same facts and lineup | A2 |
| 21 | Play "Colour with the owner's colour" | Design B2's asserts; five `[data-check]` in `[data-own]` | A3 |
| 22 | `packages/intent-engine/src/color-audit.test.ts` › "Thai culture flags are cautions" | The cell's three colours (W3); every light `brand.signature` of the 18 palettes of `COLOR_PALETTE_INPUTS` gives none. With an own `#785A00` stored, every member of the outcome but `own` equals the one with no own colour; and with `cultureFlagsOf` mocked to give no flag, `ownColourOf("#785A00", ...)` gives the same hex, family and checks, so no check reads a flag | A2 |
| 23 | Plays "Colour with a Thai culture caution" and "Colour when both candidates are crowded" | Design B5 and B6's asserts | A3 |
| 37 | Play "Change the competitors' colours", both locales | The cell; the editor's seven rows from the fixture's stored lineup | B2 |
| 38 | The plays of rows 13, 14, 15, 16 and 23; `expression.test.ts` › "the lineup can be changed wherever one is stored" | For the ten fixtures, `controls` holds `change` and not `give` with a lineup stored, `give` and not `change` with none; the three fixtures built by patching the outcome (gated, partly, not decided) keep the controls of their stored entries | B1, B2 |
| 39 | Play "Change the competitors' colours" | The save mock is not called; focus on `lineupChange.open`; reopening shows the seven | B2 |
| 40 | `expression.test.ts` › "a changed lineup is the one the rules read"; play "Change the competitors' colours, saved" | Entries holding the seven, then the five at a later `createdAt`: the cell's node (W9), the own crowd check `pass` with 1 entry, no name or hex of `stand-in-b` or `stand-in-c` anywhere in the node | B1, B2 |
| 41 | `expression.test.ts` › "the signature follows a changed lineup"; play "Change the competitors' colours, signature follows" | The cell (W9); E1 `pass` | B1, B2 |
| 42 | Play "Change the competitors' colours, thin lineup" | The cell | B2 |
| 43 | Play "Change the competitors' colours, refused"; `foundation-actions.test.ts` › "a changed lineup is checked as the first one is" | Past the editor: `7A22C7`, 21 entries and a repeated name are `invalid-input` with problems, the fake service's stored lineup stays the seven | B1, B2 |
| 44 | `foundation-actions.test.ts` › "a lineup change counts against the write limit"; `foundation.integration.test.ts` › "a changed lineup stays in its workspace" | Over the limit: `rate-limited`, nothing saved; another workspace: `not-found`, the stored lineup unchanged and unread | B1 |
| 45 | `foundation.integration.test.ts` › "the newest lineup is the one read"; `apps/web/app/business/data.test.ts` › "a changed lineup loaded twice gives the same view" | Three saves: `open` returns one lineup row, the third, with every other entry; saving the third again inserts no row (F3); 25 saved lineups leave the personality in the read (F2). The data test reads twice with the clock moved a day by `vi.setSystemTime`, the fake service holding the three lineup rows: the same view, built from the newest, no write, no limit, no model | B1 |
| 46 | The No AI plays of row 18; play "Change the competitors' colours"; `foundation-actions.test.ts` › "a lineup change calls no model" | No element holds a lineup hex as an inline `background-color`. The door's import graph holds no model client, so the test stubs the global `fetch`, the only route to a model, and asserts it is never called | B1, B2 |

### 10.2 The conditions of ORV-314 comment 10919

<!-- prettier-ignore -->
| # | Condition | Test | Task |
| --- | --- | --- | --- |
| C1 | Every colour a person gives is parsed with `hexSchema` at the stored-entry door, with one test that saves a hostile own colour and sees it refused | `foundation-actions.test.ts` › "a hostile own colour is refused before any save", over a closed list: `7A22C7`, `#FFF`, `#7A22C7FF`, `#7A22C7;background:url(x)`, `red`, `url(javascript:alert(1))`, `#7A22C7` with a line break, `#7A22C7` after a leading space, the number `7938759`, `{}`, `null`, a string of 10,000 characters. Each is `invalid-input` with its problem at `payload.hex`, nothing is saved, and neither the value nor any part of it is in the outcome or the log line. `foundation.test.ts` runs the same list through `checkEntry` | A1 |
| C2 | A caller of `contrastRatio` with a person's colour checks the form first and treats a non-finite ratio as a failure | `expression.test.ts` › "the owner's colour checks its form before any ratio, and a ratio that is not a number fails": `ownColourOf` returns null for the hostile list's strings; `meetsFloor(NaN, 3)` and `meetsFloor(Infinity, 3)` are false, `meetsFloor(3, 3)` is true | A2 |
| C3 | `colorOf` keeps passing only facts and lineup | `expression.test.ts` › "colorOf gives the palette facts and lineup only", through the existing `buildColorPalette` spy, with an own colour stored: one call, its argument's keys exactly `facts` and `lineup`, `facts`' keys exactly `personality`, `industry`, `audiences`, `avoid` | A2 |
| C4 | A new role segment or not-run reason joins the closed lists with a test, or the node degrades alone | Section 5.6: `color-audit.test.ts` › "the culture flags are the evidence contract's flag keys" (each member of `CULTURE_FLAGS` is in `FLAG_KEYS`); `business-strings.test.ts` › "every own check, not-run reason and culture flag has its line in both locales" | A2, A3 |
| C5 | `hexFill` stays the second guard where a colour is drawn | The existing `business-text.test.ts` › "hexFill" stays; the own swatch goes through `Swatch`, and the row 21 play reads its computed `background-color` | A3 |

### 10.3 Other tests this design needs

- `color-palette.test.ts` › "the canvas helper gives every palette's surface.canvas": for each of the 18 inputs of `COLOR_PALETTE_INPUTS`, `surfaceCanvasOf` of its neutral and canvas decisions equals the palette's `roles["surface.canvas"]`, light and dark. And `FEEDBACK_FAMILIES` is frozen and equals the families E5 names.
- `expression.test.ts` › "the text check's two inks are the curated sets' brand.ink values": the distinct `brand.ink` values over `COLOR_SWATCHES.signature`, both modes, equal `OWN_INKS`' two.
- `expression.test.ts` › "sameLineup": equal in order is true; another order, one entry fewer, a name differing only in case, and a stored `null` are false.
- `foundation-marks.test.ts` › "entry allowed": `color` `own` is false with an own entry, with no given personality, and with a skipped personality, and true in the decided, partly, waits-for-lineup and both-crowded states; `competitive-frame` `lineup` is true with and without a stored lineup.
- `view.test.ts`: the colour controls (section 11 lists the asserts that change).
- **Mutation proofs** (`.claude/rules/testing.md`, L-0042): one mutant per clause, each seen red and restored, one `verified` row each: the own arm's hex form and its strict key; the stored arm's upper case; each of the three halves of `business_foundation_entry_own_hex` and the pair (`color`, `own`); the partial index's predicate (drop the `where`, and widen it to `kind <> 'own'`); the `distinct on` of the read; the equal-lineup skip; each clause of `entryAllowed`'s `color` row; each of the five own checks' pass rule; `meetsFloor`'s finite clause; each member of the three closed lists.
- **Time.** No test waits a fixed time. Engine tests build at most the 18 palettes and stay well under the 400 ms run. Each play stays under about 5 s on the Mac, so it holds at the CI ratio of about 4 (row 43 adds rows with `business.color.add` and types with `userEvent.setup({ delay: null })`). The integration tests run in the file's existing hooks and add no time limit.

## 11. Impact list

<!-- prettier-ignore -->
| Artifact | Change | Review needed |
| --- | --- | --- |
| `business_foundation_entry` (`schema/business.ts`, two migrations) | The pair (`color`, `own`) and its hex check (A); the unique key becomes a partial unique index leaving `lineup` out (B). No column, grant or policy change | `security` (data access, migration); ADR 0023 |
| `packages/db/src/access.test.ts` | "foundation entry shape (T10)" gains (`color`, `own`) in the taken pairs; "refuses a second lineup for one project (the unique index)" becomes "takes a second lineup for one project"; a block "own colour entry shape" | The builder of A1 and B1 |
| `packages/auth/src/foundation.ts` | `readFoundation` per pair; the equal-lineup skip; the `READ_LIMIT` comment | `security`; `business.integration.test.ts` (`open` returns `foundation`, unchanged order) |
| `packages/auth/src/foundation.integration.test.ts` | "one lineup per project" › "refuses a second lineup as out-of-order and keeps the stored one unchanged" becomes rows 44 and 45's tests; new tests of rows 19, 44, 45 | The builder of A1 and B1 |
| `apps/web/app/business/foundation-actions.test.ts` | "lineup door" › "a second lineup: invalid-input with no problems, the first one kept" becomes a saved change; the fake service's rule follows `entryAllowed`; new tests of rows 43, 44, 46 and C1 | The builder of A1 and B1 |
| `packages/intent-engine/src/business/foundation.ts`, `foundation-marks.ts` | The `color` `own` arm, stored arm and slot; `entryAllowed` for `own` and `lineup`; the comments on `isNewer` and on the lineup case ("given once") | ORV-291 and ORV-298 entry contract |
| `packages/intent-engine/src/business/expression.ts` | `ColorOutcome` gains `fingerprint`, `signatureCulture`, `own`; new exports of section 5 | `guidebook.ts` (reads the view, unchanged); `expression-fixtures.ts` (the gated fixture calls `colorOutcome`, unchanged signature) |
| `expression.test.ts` › "the guard turns red on a second call, a call outside colorOf, and a call in another file" | It anchors on the line `return colorOutcome(result, axes);` of `colorOf`, with its two-space indent; if `colorOf`'s last line changes, the builder moves the anchor in the same commit and shows the guard still red | The builder of A2 |
| `packages/intent-engine/src/business/view.ts` and `view.test.ts` | The `color` node gains `own`, `signatureCulture`, `giveOwn`, `change`. The colour control asserts of `view.test.ts` (today `["give"]` or `[]`) gain `giveOwn` in a decided or partly state with no own colour, and `change` with a lineup stored | The builder of A2 and B1 |
| `packages/intent-engine/src/color-audit.ts`, `color-palette.ts` | `cultureFlagsOf`, `CULTURE_FLAGS`; `FEEDBACK_FAMILIES`, `surfaceCanvasOf`. No value, rule, check or fingerprint changes | The purity and import scans of `color-palette.test.ts` stay green with no edit |
| `packages/design-system` Colour view, fixtures, stories, `en.ts`, `th.ts` | The owner's colour block and field, the cautions, the both-crowded step; the change control and editor; the parent's "Copy" keys of rows 19 to 23 and 37 to 46. ORV-298 and slice 2 plays that assert "no button" in a decided or partly state gain `own.give` (design "Impact on what exists") and, with a lineup, `lineupChange.open` | Designer, `check-i18n`, qa |
| `docs/specs/ORV-291/tech.md` D5, sections 4.1, 8, 11 (row 9); `docs/specs/ORV-298/spec.md` and `tech.md` lines on a lineup given once | Stale under ADR 0023 for the lineup | One bookkeeping task before the merge (ORV-314 comment 10925 point 3); the report of this task lists each line |
| `docs/specs/ORV-314/spec.md` (`lineup-change-1`, open question 3, `own-colour-checks-1`), `docs/specs/ORV-321/spec.md` (row 38, Modules) | Section 14 | One product task after these notes |
| Not changed | `foundation-actions.ts`, its route and log names, `ProjectBoard.tsx`, `data.ts`, `business.ts`, `guidebook.ts`, `TENANT_TABLES`, `CLASSIFICATION`, `LIMITS`, `decideColor`, `COLOR_RULES`, `COLOR_SWATCHES`, `PALETTE_PAIRS`, every token, recipe and shared component | |

## 12. For the `security` review

**Inputs a person controls in this slice.**

<!-- prettier-ignore -->
| Input | Parsed where | Cap | What reaches a style, a query or a log |
| --- | --- | --- | --- |
| The owner's colour (`payload.hex`) | The view (`checkOwnHex`), the action's step 4 and the service (`checkEntry`, `hexSchema`), the table (`business_foundation_entry_own_hex`, upper case, one key); read back by the stored arm's upper-case pattern; `ownColourOf` checks the form again before any ratio | 7 characters by the pattern; one per project by the unique index | **Style:** the own swatch's inline `backgroundColor`, only through `hexFill` (`^#[0-9A-F]{6}$`). **Query:** a bound `jsonb` parameter of the insert, never SQL text. **Log:** nothing; a problem carries `payload.hex` and a kind |
| A changed lineup (names and hexes) | The editor (`checkLineupRows`), step 4 and the service (`checkEntry`: `lineupSchema` with U+0000 dropped, 1 to 20 entries, names 1 to 60 code points and once ignoring case, `hexSchema`), the table's lineup check; read back by `lineupSchema` | 20 entries, 60 code points per name, 7 per colour; rows held bounded by the `write` limit and F3 (section 3.5) | **Style:** nothing; names and hexes render as text nodes only (`colour-swatch-1`), asserted by row 46's play. **Query:** a bound parameter; `sameLineup` compares parsed values in memory. **Log:** nothing; problems hold paths and kinds |
| The project id | `checkEntry` (UUID) | UUID | A bound parameter beside the workspace from the session |

- **Access.** One route, `business/enterFoundation`, behind the session, the ORV-268 approved list and `LIMITS.write`, then `withWorkspace` with the workspace from the session, never the client's (rules 1, 2, 6). The read keeps the workspace condition beside row security (section 3.5). Another workspace's project and an unknown id answer the one `not-found` body (rule 9; rows 19, 44).
- **Grants.** `orivilo_app` keeps SELECT and INSERT only on `business_foundation_entry`; no update or delete path is added (rule 4; ADR 0023).
- **Migration.** Both are generated, change no row, and validate against the rows that exist (section 3.6).
- **Kept data.** An earlier lineup stays in the table after a change, never returned by any read, and goes with its project by the cascade. `lineupChange.note` says the earlier list is no longer used, not that it is deleted. `payload` stays `personal` (rule 11).
- **The equal-lineup skip** answers ok with no insert; it changes nothing stored, and the limit was spent before it.
- **No model.** No module of this slice imports `openrouter` or `llm-interpreter`; row 46's test mocks the model client and sees no call.
- **The engine** parses the owner's colour before `classifyHex`, `contrastRatio` and `cultureFlagsOf`, and fails a ratio that is not finite (C2). `buildColorPalette` gets `facts` and `lineup` only (C3).

## 13. Spec points this design reads one way

1. **Where `own.give` shows (row 19, design B3, "decided or partly").** Read as `decided > 0` with no own colour stored (section 4.3): the decided state, every partly state (waits for the lineup, both crowded, a decision open), and the gated state of a fixture, whose three decisions make it a decided state by its state line. Not in needs-answer, not decided, or waiting.
2. **The page check in the gated state (`own-colour-checks-1` item 4).** The rule says "not run while the neutral or canvas decision is open". In the gated state both are made but the gate empties `roles`, so the check reads the canvas from the curated sets by the two decisions (`surfaceCanvasOf`) and runs. No canvas value is shown: `own.check.page` carries the ratio only.
3. **The culture caution on the rules' signature (`color-culture-1`).** Computed from the shown light `brand.signature`. With E5 in force a yellow or red signature fails and is gated, so it shows no value; the list is empty in every reachable state, as the rule's last sentence expects. The view still renders it through the owner's caution block.
4. **Row 38's fixtures.** A given personality always holds all five axes, so "no premium point" and a conflicted result with a stored lineup cannot be built from stored entries, and the gated state is a fixture already (row 15). These three are built as row 15's is, by patching the outcome into a view of stored entries. Their controls come from the stored entries, which the patch does not touch, so the engine test asserts the controls of all ten; the outcome never decides them (F11).
5. **Row 45's "a day apart on a fake clock".** No read takes a time input; the integration test proves the newest-row read and the data test moves the app's clock a day between two loads. The database orders saves by `clock_timestamp()`.
6. **"Equal" lineup (comment 10925 point 2).** The same entries in the same order, names and colours as `checkEntry` gives them; a name differing only in case, or a new order, is a change.
7. **`bothCrowdedNext` with an owner's colour stored.** Design B1 places the own block after `bothCrowdedNext`, so the line stays and `own.give` goes. Read as written.
8. **Row 19's second colour.** The view offers no `own.give` once a colour is stored, so the refusal is reached from a stale view or a direct call; it is proven at the door (`out-of-order`, the existing failure line, ORV-291's mapping) and in the integration test.
9. **Row 38's Check file.** The spec names `expression.test.ts` for the controls, which `view.ts` builds; the test builds views through `toBusinessView` inside `expression.test.ts` as named.
10. **The text check's tie.** `own-colour-checks-1` says "the better of the two"; on an equal ratio the near-black ink is kept.

## 14. Spec sentences the design needs changed

For one product task after these notes:

- **Parent `lineup-change-1`, "What it needs from storage"**, after its first sentence: "The newest lineup row of a project is the one every read returns; earlier rows are kept and never read (ADR 0023; tech notes section 3). Saving a lineup equal to the stored one writes nothing and closes the editor as Cancel does." Replace "Open point for ds-architect: ..." with "Decided in the ORV-321 tech notes section 3."
- **Parent open question 3**, "The entry table allows one entry per kind, so the first colour is kept." becomes "The entry table allows one entry per kind, the lineup excepted (ADR 0023), so the first colour is kept."
- **Parent `own-colour-checks-1` item 4**, add: "The canvas is the curated `surface.canvas` of the two decisions, so the check runs in the gated state too."
- **Row 38, Given**, "row 12's lineup with points expressive 4 and warm 4 and no premium point (partly)" becomes "a partly fixture built as row 15's is, with row 12's lineup and the canvas decision open (partly)", and "a conflicted rule result with row 12's lineup (not decided)" gains "built as row 15's is". The same words in the slice spec's copy of row 38.
- **Slice spec "Modules"**, "`packages/auth/src/foundation.ts` and `apps/web/app/business/foundation-actions.ts`, read first, changed only if they list entry kinds" becomes "`packages/auth/src/foundation.ts` (the read of the newest row per pair and the equal-lineup skip); `apps/web/app/business/foundation-actions.ts` unchanged".
- **Slice spec "Rows per PR"**, once the numbers exist: PR A rows 19 to 23, PR B rows 37 to 46.

## Changelog

- 2026-12-02, task ORV-321-tech: first version. Storage shape (a) with ADR 0023; the owner's colour entry and its checks; the engine shapes; the view's controls; the service read per pair and the equal-lineup skip; two PRs and five builder tasks; the tests per row and the conditions of ORV-314 comment 10919; the impact list; the `security` notes; ten points read one way and six spec sentences to change.
- 2026-12-02, task ORV-321-spec-v1-3: the three places that waited on the designer's part B for the change control (section 8's first paragraph, PR B's row of the table in section 9, task B2's context pointers) name design part D (D1 to D10, done at `4c096f1`); section 10.1 row 46 says what task B1 built: the door imports no model client, so the test stubs the global `fetch` and asserts it is never called. No design decision, task or test name changes.
