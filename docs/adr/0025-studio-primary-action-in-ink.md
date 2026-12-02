# ADR 0025: The system's own UI takes its primary action in ink

- Status: proposed, on spec ORV-322 v1. It becomes accepted when the ORV-322 round 1 PR, which changes the `action.primary` values and the two tests named below, is merged into `develop`; what confirms it has not run yet (see the Confirmation line).
- Date: 2026-12-02
- Decided by: the owner. The mock-ups of ORV-322 show the primary action in ink (white in dark) and keep violet for the emphasis card, links and the focus ring; the owner approved their direction in ORV-322 comment 10929 (2026-12-02) with the words "อย่างที่คุณส่งมาให้ตอนที่จะปรับ อันนี้โอเคเลย ลุยได้เลย" ("as you sent it for the change, this one is fine, go ahead"). By that approval he replaces two earlier rules of his own, named in the Context. The main session decided, under the owner's POC delegation (ADR 0012 decision 4), that the ink action gets its own ADR beside ADR 0024 (ORV-322 comment 10930). The `ds-architect` role wrote this ADR (task `ORV-322-adr-ink`) from `docs/specs/ORV-322/tech.md` section 11 and section 21 point 4.
- Builds on: ADR 0003 (our own visual layer over shadcn behaviour), ADR 0021 (the colour node sets `focus.ring` for a customer), ADR 0024 (the system's own UI relaxes the boundary floor, the same round). None is superseded or amended: ADR 0021's decisions stand as written, and its Context quotes the `focus.ring` description as it read before this ADR.
- Replaces: two owner rules that no ADR records, each held by a test, on the owner's approval above:
  - ORV-118 (comment 10336), its shared-value half: `brand.signature` and `action.primary` share one value under the neutral set. The signature half, violet is ORIVILO's signature, stands.
  - ORV-192 row 9 (comment 10403), its tie: `focus.ring` is the primitive of `action.primary` in every set. The rule itself, focus takes the profile's brand hue through its own `focus.*` tokens and keeps its own shape, stands.

## Context

The neutral set is the Studio's own look: the Studio shell, Storybook and the docs pages. Today its primary action is violet (`action.primary` `violet.600` #7A22C7 light, `violet.400` #B07FEE dark), the same value as the signature (`brand.signature`) and the focus ring (`focus.ring`). Two owner rules hold that sameness, and two tests enforce them:

- ORV-118 (comment 10336) says violet is the signature and that `brand.signature` and `action.primary` share one value under neutral while staying two tokens. DESIGN.md §2 ("Spend boldness once") and §8 (the paragraph under the colour roles table) say so, and `packages/design-system/src/tokens/tokens.test.ts` › "the violet signature (ORV-118, comment 10336)" › "shares one value with action.primary under neutral, in both modes" fails when they drift apart.
- ORV-192 row 9 (comment 10403) says focus takes the profile's brand hue. The contract wrote that as "the primitive of `action.primary` in every set" (the `focus.ring` description in `semantic.json`, DESIGN.md §3.1), and `packages/design-system/src/profiles/profiles.test.ts` › "focus.ring is the action.primary primitive under every set and mode (ORV-192 row 9)" fails when the ring's value or chain differs from the action's under neutral or any profile.

The owner's reference look for ORV-322 asks for a calm primary action and keeps strong colour for state and one emphasis card (the spec's principle P6, rule `uil-action-1`, open question Q1). With the action in ink, the action and the signature can no longer share a value, and a focus ring tied to the action would turn ink under neutral: the same colour as the button it rings, and no longer the brand hue the owner chose for focus. Both rules have to be restated, and the owner's approval of the mock-ups is the decision that restates them.

## Decision

### 1. Under the neutral set the primary action is ink

The values of `docs/specs/ORV-322/tech.md` section 3 and section 11:

| Token                     | Light                             | Dark                                 |
| ------------------------- | --------------------------------- | ------------------------------------ |
| `action.primary`          | `gray.900` #16151D                | `gray.100` #F2F1EC                   |
| `action.primary-hover`    | `gray.700` #2B2A36                | `white` #FFFFFF                      |
| `action.primary-press`    | `gray.950` #060509                | `gray.200` #E3E2DC                   |
| `action.primary-disabled` | unchanged, `gray.300`             | unchanged, `gray.700`                |
| `text.on-action`          | unchanged, `white` (18.1 on rest) | unchanged, `gray.900` (16.0 on rest) |

Every text pair on the action keeps its floor of 4.5 and the filled action keeps its floor of 3 against its ground (section 11 gives the ratios; ADR 0024 decision 2 keeps both). Hover moves toward the ground and press away from hover, in both modes.

### 2. The signature stays violet and stands apart from the action

`brand.signature` keeps `violet.600` #7A22C7 light and `violet.400` #B07FEE dark, and reaches its primitive directly, never through an action token. Under neutral the signature and the action are two values; no component reads both. `brand.dot-small`, `text.link`, `text.brand`, `selection.*` and round 3's emphasis surface stay violet. This replaces the shared-value half of ORV-118.

### 3. `focus.ring` is the profile's brand hue

- Under the neutral set, `focus.ring` is the primitive of `brand.signature`: `violet.600` light, `violet.400` dark, its values today.
- Under every shipped profile (orivilo, Professional, Friendly) and every brand profile, `focus.ring` is the primitive of that profile's `action.primary`, as today.
- The customer palette rule of ADR 0021 does not change: the colour node sets `focus.ring` to the set's `action.primary` (`packages/intent-engine/src/color-palette.ts`), and `PALETTE_PAIRS` and `PALETTE_ROLES` do not move.
- Focus keeps its own shape, a 1 px line with a 3 px halo touching it, so it never reads as selection (DESIGN.md §7 and §8). The owner's rule that focus takes the brand hue stands; only the way the contract states the hue changes. This replaces the tie of ORV-192 row 9.

### 4. Ink is the Studio's action only

- The orivilo brand profile restates the violet action trio (`violet.600` / `violet.400`, `violet.700` / `violet.300`, `violet.900` / `violet.500`; `tech.md` section 12.1), so ORIVILO's brand as a customer would get it keeps the brand spec's violet action, and its `focus.ring` keeps equalling its action.
- Professional and Friendly keep their own action values. A customer palette keeps the action its colour node gives it.

### 5. What does not change

- `action.intent` (lime, Studio-scoped) and `text.on-intent`: lime is still the one Intent Engine button per screen, and inside a profile boundary it still renders as that profile's primary action (`STUDIO_REMAP`).
- `action.destructive*`, `selection.*`, every feedback and locked group.
- One primary action per view (DESIGN.md §6, "One primary action per view": Button `primary`, everything else `secondary` or `ghost`).
- In dark mode the primary action is light and lime stays at one button, so the screen does not become near black with an acid accent (DESIGN.md §9 item 1).

## Consequences

- DESIGN.md sentences that change in the round 1 PR (line numbers at the branch base 62008e2, as `tech.md` section 14 lists them):
  - §2, "Spend boldness once" (line 21): "the same value as the one primary action (`action.primary`) in the base set (neutral), and still a separate token" becomes violet is the signature, links, focus and selection, and the primary action is ink in the Studio and the brand's action in a profile.
  - §3.1, the `action.primary` rows (lines 65 to 67): the violet values and "Orbit violet" become the values of decision 1 and "One primary action per view, ink".
  - §3.1, the `focus.ring` row (line 77): "the primitive of action.primary in every profile" becomes the statement of decision 3.
  - §8, the Act row (line 216): "`action.primary` (violet)" becomes ink in the Studio, the brand's action in a profile.
  - §8, the paragraph under the table (line 227): "Brand presence and Act share one value in the base set (neutral) ... `tokens.test.ts` fails when they drift apart" becomes: they are two values in neutral, and `tokens.test.ts` keeps the signature on violet and the action on ink.
  - §9 item 1 (line 235): "Mood E keeps violet actions and one lime button" becomes ink actions and one lime button.
- `semantic.json` descriptions that change with the values: `action.primary` ("The one primary action per view: ink in the Studio, the brand's action in a profile"), `focus.ring` (decision 3 in place of "the primitive of action.primary in every set"), and `brand.signature` (it shares violet with `action.primary` in orivilo only, no longer in the base set).
- The two tests that change, in the round 1 PR:
  - `tokens.test.ts` › "the violet signature (ORV-118, comment 10336)": the test "shares one value with action.primary under neutral, in both modes" is replaced by one that asserts `brand.signature` is #7A22C7 / #B07FEE and `action.primary` is #16151D / #F2F1EC through `gray.900` / `gray.100` under neutral. "reaches its primitive directly" and "keeps brand readers and action readers apart" stay.
  - `profiles.test.ts` › "focus.ring is the action.primary primitive under every set and mode (ORV-192 row 9)": under neutral, `focus.ring`'s value and chain equal `brand.signature`'s; under every shipped profile they equal that profile's `action.primary`, as today. The title follows the new statement.
- A checked checkbox moves from the action colour to the selection colour (`tech.md` section 7 rows 7 and 8), so checkbox, radio and switch mark "on" in one colour while the action is ink. The runtime probe of the Foundations › Profiles page (`focus.ring` equals the probe's `action.primary`) reads a profile, so it holds unchanged.
- Every screen of the Studio, every story under neutral and the board's views show the primary action in ink. Customer previews under orivilo, Professional, Friendly or a colour node palette keep their own action colour.
- `.claude/rules/design-system.md` keeps its focus line ("Focus takes the profile's brand hue through its own `focus.*` tokens"): it states the owner's rule, which stands.

## Alternatives considered

- **Keep the violet action.** The guideline as it is, and more colour on every screen. Not chosen: the owner approved the ink mock-ups (comment 10929).
- **Ink in every hand-made set, orivilo included.** The orivilo profile is ORIVILO's brand as a customer would get it, and the brand spec gives it a violet action (`tech.md` section 12.1). Not chosen.
- **Keep `focus.ring` tied to `action.primary` under neutral.** The ring would turn ink, the colour of the button it rings, and focus would leave the brand hue the owner chose (ORV-192 comment 10403). Not chosen.
- **Point `focus.ring` at `brand.signature` by reference.** In the token grammar a semantic value references a primitive, never another semantic name (`semantic.json`, its top description), as ADR 0021 already found for the action. Not chosen; the ring keeps its own primitive, and the test holds the tie.
- **Record the ink action inside ADR 0024.** ADR 0024 is a contrast rule and becomes accepted on its own lists; the ink action replaces two owner rules and has its own tests. Not chosen (ORV-322 comment 10930).

## Confirmation

Confirmation: not confirmed yet; follow-up: the ORV-322 round 1 PR. `packages/design-system/src/tokens/tokens.test.ts` › "the violet signature" fails when `brand.signature` under neutral is not #7A22C7 light and #B07FEE dark through `violet.600` and `violet.400` directly, when `action.primary` under neutral is not #16151D light and #F2F1EC dark through `gray.900` and `gray.100`, or when a component reads both. `packages/design-system/src/profiles/profiles.test.ts` › the `focus.ring` describe fails when, under neutral, `focus.ring`'s value or chain differs from `brand.signature`'s, or when, under any shipped profile, it differs from that profile's `action.primary`. `packages/design-system/src/tokens/color-node-contrast.test.ts` and `packages/intent-engine/src/color-palette.test.ts` keep the customer palette rule of ADR 0021 and do not change.
