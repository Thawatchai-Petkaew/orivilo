# ADR 0021: The color node sets `focus.ring`

- Status: proposed, on spec ORV-125 v3. It becomes accepted when the ORV-125 PR that adds `buildColorPalette` is merged into `develop`; what confirms it has not run yet (see the Confirmation line). The last two bullets of decision 3 (all four signature values, and the teal limit) are superseded by [ADR 0022](0022-teal-leaves-signature-candidates.md); the rest of this ADR stands.
- Date: 2026-12-01
- Decided by: the owner decided that focus takes the profile's brand hue through its own `focus.*` tokens and keeps its own shape (ORV-192 comment 10403, ORV-192 row 9). The owner started this work in ORV-125 comment 10878, where G1 and G2 pass under the owner's POC delegation (ADR 0012 decision 4). The `ds-architect` role wrote this ADR (task `ORV-125-adr-focus`) from `docs/specs/ORV-125/spec.md`.
- Builds on: ADR 0007 (status words, fingerprint, curated values over generated ones). Not superseded.
- Supersedes: ADR 0017 decision 6, and only that decision. ADR 0017 decisions 1 to 5 and 7 stand as written.

## Context

ADR 0017 decision 6 says the color node never sets locked groups, names feedback and focus as those groups, and has `contractRoles` name `feedback` and `focus` as owned by the contract. It was true when ORV-20 was written.

Two facts on `develop` have changed since:

- **Focus is no longer a locked group.** `LOCKED_GROUPS` in `packages/design-system/src/profiles/model.ts` holds `feedback`, `canvas`, `port`, `edge` and `status`, and not `focus`. Its comment says focus follows the profile through `focus.ring` (ORV-192 row 9).
- **`focus.ring` is identity-scoped.** In `packages/design-system/src/tokens/source/semantic.json` it carries `scope: "identity"`, and its description ties it to the primitive of `action.primary` in every set. The profile model rejects a profile that does not override an identity-scoped token (`model.ts`, "carries ORIVILO's identity and must be overridden by every profile"). DESIGN.md §5 (the Profile row) says every profile restates it, and DESIGN.md §8 gives Focused as `focus.ring`, the profile's brand hue, line plus halo, not interchangeable with selection or error.

So a palette that leaves `focus.ring` to the contract cannot become a valid runtime profile, and if it could, a customer's brand would show ORIVILO's own focus hue. Decision 6 as written can no longer be met, and ORV-125, slice B of ORV-20, is where the palette's roles are fixed.

## Decision

### 1. The node sets `focus.ring`

- `focus.ring` is a palette role. It is in the signature set, and its value in each mode is the one the spec's rule `swatch-sets-1` gives it. That rule keeps focus on the profile's brand hue, as the contract's own `focus.ring` description asks.
- Its trace is the one `swatch-sets-1` builds for a signature-set role, including the knowledge id that rule adds to its `because`. A person sees why focus has its color the same way as for every other role.
- The value is looked up from the curated swatch set, never computed from another role at run time (ADR 0007, "Not chosen: generating token values"). The fingerprint covers it like every other role (ADR 0017 decision 4).
- Focus keeps its own shape, a line with a halo, from the design system's recipes. The node decides a color only; it never changes how focus is drawn, so focus never reads as selection even where it shares a hue with the action.

### 2. Which paths are roles, and what `contractRoles` names

- The palette's roles are the paths of the spec's rule `palette-roles-1`: the semantic color paths a profile may override, less the paths that rule keeps at the contract value. Every identity-scoped token is a role, so every palette makes a valid runtime profile.
- `contractRoles` names what the contract still owns, exactly as `palette-roles-1` lists it, each entry with the `because` that rule gives. Feedback is among them. Focus is not.
- This sentence of ADR 0017 decision 6 is replaced: "The palette's roles are exactly the semantic color paths a profile may override. `contractRoles` names `feedback` and `focus` as owned by the contract".

### 3. What decision 6 said that still holds

- Feedback (success, warning, danger, info) stays a locked group. A profile never overrides it, and the color node never sets it.
- Selection keeps its own roles and is never the signature hex.
- The decision key `canvas` picks `surface.canvas`. It has nothing to do with the locked `canvas` group or the Studio canvas tokens, and never touches them.
- All four signature values sit outside the families check E5 names (`red`, `orange`, `yellow`, `green`, `blue`), and every palette the node can produce passes the E0-5 contrast contract. The spec's Acceptance criteria rows 23 and 21 prove these, now with `focus.ring` among the roles.
- The limit of that separation, for the teal set (ORV-125 comment 10879): E5's list is not the family `classifyHex` gives every feedback foreground. The contract's light success foreground `#0B6E4F` (hue 161.21) and the teal set's light signature `#0B7570` (hue 177.17) both fall in `teal`, the same band. The teal signature is held apart from success by hue distance inside that band, not by family, so row 23 judges each signature against E5's list. It no longer proves the separation against the contract's real feedback values, which ADR 0017 decision 6 said it would. D9 keeps teal among the signature candidates, and the locked feedback group does not change.

## Consequences

- A runtime profile built from any palette restates `focus.ring`, so the profile model accepts it and the focus inside a customer boundary follows that customer's brand hue.
- The knowledge entry `color.semantics-separate` (`packages/intent-engine/src/color-knowledge.ts`) said the color node never sets feedback or focus, which the node no longer meets. The ORV-125 PR changes that one sentence in English and Thai, as the spec's open question 2 holds: the node never sets feedback, and focus takes the action color as the contract gives it. The id, basis and sources stay.
- ORV-20's spec said the node never sets focus (its knowledge table row for `color.semantics-separate`) and that the contract owns focus values (its Out of scope). Both lines now say focus follows the action color and the node sets `focus.ring`, as ORV-20's changelog records; the ORV-125 spec's Out of scope records the same one change.
- If the contract changes again, the roles follow the contract, not this ADR: a group that becomes locked, or a token that becomes identity-scoped, turns the spec's Acceptance criteria row 32 red until `palette-roles-1` and `PALETTE_ROLES` follow it.
- Nothing else in ADR 0017 moves. The two scopes, the `crowded` condition, the evaluator, determinism, the trace and the vocabulary caps stand.

## Alternatives considered

- **Keep decision 6 and leave `focus.ring` to the contract.** Every palette would fail the profile model's identity check, and a customer boundary would show ORIVILO's focus hue, against the owner's decision in ORV-192 comment 10403. Not chosen.
- **Set `focus.ring` and still name `focus` in `contractRoles`.** A path would be both set by the node and owned by the contract, and the trace would contradict itself. Not chosen.
- **A separate focus decision key in `COLOR_DECISIONS`.** The owner tied focus to the brand hue, so a key that could pick focus apart from the action adds a decision no rule needs and opens a way to break that tie (AGENTS.md, Lean). Not chosen.
- **Emit `focus.ring` as a reference to `action.primary`.** Roles carry a hex value per mode, and in the token grammar every semantic value references a primitive, never another semantic name (`semantic.json`, its top description). Not chosen; the swatch set holds the value instead.
- **Rewrite ADR 0017 decision 6 in place.** Decided ADRs are superseded, never rewritten (AGENTS.md, `docs/adr/`). Not chosen; ADR 0017's Status line points here.

## Confirmation

Confirmation: not confirmed yet; follow-up: the ORV-125 PR that adds `buildColorPalette`. In the spec's Acceptance criteria, `packages/intent-engine/src/color-palette.test.ts` › "every value is traceable" (row 19) fails when the roles stop being the paths of `palette-roles-1` (so when `focus.ring` drops out), when `contractRoles` names `focus` or anything `palette-roles-1` does not list, or when a role loses its `rules` or `because`. `packages/design-system/src/tokens/color-node-contrast.test.ts` › "the node's roles and pairs match the contract" (row 32) fails when the roles drift from `LOCKED_GROUPS` and the semantic color paths. "every palette the color node can produce passes the contrast contract" (row 21) fails when a palette's runtime profile misses an identity-scoped token or a `focus.ring` pair falls under its floor. "brand stays apart from feedback" (row 23) fails when a signature set moves into a family E5 names or the selection foreground takes the signature hex. `color-palette.test.ts` › "every check passes on every palette the node can produce" (row 29) keeps the whole gate green across every palette.
