---
issue: ORV-324 (https://tpetkaew.atlassian.net/browse/ORV-324)
lane: L
mode: POC mode short spec (`.claude/skills/ovl/SKILL.md`, section "POC mode")
version: 1.3
---

# ORV-324: build round 2 of ORV-322, the rim and the glass

## Why

Round 2 gives the Studio's containers, fields and floating layers a thin edge of light in place of a grey line, frosted glass on the board's floating layers, and the fixes the designer found when sweeping round 1, with the same words and the same behaviour. ORV-322 already holds rejecting verdicts from round 1's PR 265, so a builder started on it would count as a rework round, while round 2 is new work in a second PR (comment 10960). This slice card carries that build, its PR and its acceptance walk. It adds no requirement: every rule, value and count stays in the parent spec under its name.

## Parent

- Spec: `docs/specs/ORV-322/spec.md` v2.10. The rules the rows name (`uil-rounds-1`, `uil-edge-1`, `uil-state-edge-1`, `uil-rim-1`, `uil-glass-1`, `uil-translucent-1`, `uil-contrast-1`, `uil-groups-1`, `uil-disabled-1`) are defined there, under "Rules and bounds", and are not restated here. A row, W, Q or O id inside a cell below points to the parent spec.
- Design: `docs/specs/ORV-322/design.md`, the round 2 part (rows R2-A to R2-D, "For the ds-architect", "For the builder").
- Tech notes: `docs/specs/ORV-322/tech.md`, sections 24 to 43 (round 2).
- ADR 0026 (`docs/adr/0026-rim-glass-backdrop-contract-kinds.md`, the rim, translucent and backdrop contract kinds), beside the parent's ADR 0024 and ADR 0025.
- Gate comments on ORV-322: comment 10936 (G1 and G2 on the owner's words and under his POC delegation), comment 10955 (the owner's go for round 2), comment 10957 (round 2's G2 under delegation, with the main session's decisions), comment 10960 (why round 2 runs on this slice card).

## Acceptance criteria

The rows below are the parent's rows of round 2 and its rows 30 to 35, which it gives every round, copied cell for cell with their numbers: row 18 from v2.9 and every other row from v2.8; v2.10 changes no row. "Every set", "both modes" and the fixture text read as the parent's "Acceptance criteria" section defines them.

<!-- prettier-ignore -->
| # | Given | When | User sees | Data effect | Check | Round |
| --- | --- | --- | --- | --- | --- | --- |
| 14 | The 28 surfaces and containers (`uil-groups-1`), every set, both modes, Thai and English | A person opens each one's stories | No grey line; rims per `uil-rim-1`; the five overlay edges of `uil-edge-1` exception 19 gone; text, states and behaviour as today | The `rim` group lands; `menu.border`, `popover.border`, `dialog.border`, `command.border` and `side-sheet.border` read `{border.subtle}` again | Plays read the computed border-box background as the rim gradient and the focus line with no rim beside it; `pnpm contrast` reports the 22 rim pairs of `uil-contrast-1` with no floor; each one's Matrix and existing plays pass, or are updated in the same PR with the reason | 2 |
| 15 | Every recipe in `src/recipes/recipes.css` | The edge test runs | Nothing (the test half of rows 14 and 16) | None | `uil-edge-1` holds with no exemption beyond its closed list; a sample recipe that draws `border.subtle` as a divider fails; exceptions whose round has passed are no longer allowed | 2 |
| 16 | The 16 form controls, every set, both modes, Thai and English | A person uses each, leaves it empty, enters a wrong value | Tonal fields with no grey edge, with rims where `uil-rim-1` places them; an unchecked Checkbox or Radio seen by its fill and its `check` rim, found at least as easily as in round 1 under Professional and Friendly dark (`uil-edge-1` exception 8 ends); checked in the selection colours; invalid and focus as row 10, the state line in place of the rim; disabled and read-only with no rim | `checkbox.border` and `radio.border` read `{border.control}` (design R2-D) | The edge test; the plays of design R2-A.5 on Input, Checkbox and Radio (the rim at rest, the focus line with no rim beside it, one background layer on Input Disabled and ReadOnly); plays per state; Matrix stories | 2 |
| 17 | The 8 actions and pills | A person opens each one's stories | Tonal fills with no outline and no rim (`uil-rim-1`); Badge and Tag keep their feedback meanings (`uil-state-edge-1`); a selected chip keeps its selection edge | version-badge's entry takes the note of `uil-groups-1` | The edge test; existing plays | 2 |
| 18 | The 18 members of `uil-glass-1` | A person opens each in light, in dark, and with reduced transparency | The 7 members glass in round 2 frosted in light; of them TaskBar and MiniMap opaque in dark, the other five as today; the 10 members off the list solid in both modes; every member solid under reduced transparency, its rim kept; text inside on a solid tile where it is running text; the Card top panel waits for round 3 (row 25) | `elevation.glass.opacity` and `elevation.glass.blur` take the values of `uil-translucent-1` | Plays read the computed backdrop filter and ground per mode and under reduced transparency; a test fails when a recipe outside the readers `uil-glass-1` lists reads the glass tokens or the panel share | 2 |
| 19 | The glass members' text pairs | `pnpm contrast` runs | Each pair with its worst-case ratio and the backdrop that gave it | None | `uil-translucent-1` holds through `TRANSLUCENT_RULES`; W2 at the round 2 share | 2 |
| 20 | Alert, with ORV-321 PR 264 (title and description accept a React element) | Round 2 is built | Alert's stories, those of PR 264 included, pass | None | Alert's props are unchanged by this card; if PR 264 is not merged when round 2 is built, Alert moves to round 2's last PR | 2 |
| 21 | The overlays of the surfaces group | Opened inside a profile boundary | The overlay under the trigger's profile | None | Each `InsideProfile` story passes | 2 |
| 22 | The present board | A person opens a present board | From round 1 its nodes show no hairline, set off by their card tone on paper; from round 2 each node has a rim (Q7) | None | Play reads a node's edge on a present board: transparent after round 1, the rim after round 2 | 2 |
| 30 | A round's PR | The reviewer walks it | Nothing | None | `uil-copy-1` holds: the PR adds no image from either reference; each new primitive value has its source line in the tech notes | every |
| 31 | A round's PR | The tests run | Nothing | None | `uil-brand-1` holds: the existing face tests of `profiles.test.ts`, the focus tests of `tokens.test.ts`, a test of the light canvas and light text values and the control radius, and the copy check | every |
| 32 | `apps/web` | `pnpm build` and the e2e suite run | Pages in the new look through the tokens | `apps/web` adds no visual declaration; `globals.css` stays free of visual values | `pnpm build`; e2e (axe's text contrast rule on pages passes); a grep of the PR diff under `apps/web` for colour, radius, shadow and font values finds none | every |
| 33 | The 7 inherit-only entries | Any round lands | Their stories as before, in the round's values | None | Their stories and plays pass, or are updated as tech notes section 15 lists | every |
| 34 | A round's PR | The gate runs | Nothing | None | `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` and `pnpm contrast` pass; DESIGN.md §11 walked line by line | every |
| 35 | ORV-321's open work (PR 264, then its PR B, the change editor of competitor colours) | A round lands while it is open | ORV-321's stories pass | None | The round's impact list names every public prop it adds or changes; round 1 changes none | every |
| 36 | Calendar, Recipes and modes and Default, every set, both modes, 360 px (design R2-C row C1) | A person opens the inline calendar, then a calendar inside a Popover | The inline calendar panel has bounds: the `container` rim on its own ground, where in round 1 it nearly vanished on the page; inside a Popover it shows no rim of its own, the popover's rim is its edge; no day is clipped | `.ds-calendar` gains a 1 px transparent border; the calendar's rim tokens read the rim group | A play reads two background layers on the inline calendar's host, the second a `linear-gradient`, and one background layer on the calendar inside a Popover | 2 |
| 37 | Toast, every story, both modes, Thai and English (design R2-C row C7) | A person reads a toast with an action and points at the action | The action "เลิกทำ" / "Undo" is a soft pill on a fill of the toast's own ink, with no outline; on hover the fill deepens; the close button's hover takes the same fill in place of a line | New `toast.action-fill-opacity` 0.14 and `toast.action-fill-opacity-hover` 0.22 | A play reads the action's `border-top-color` as `rgba(0, 0, 0, 0)` and its background colour as not transparent; Toast's existing plays pass | 2 |
| 38 | FileUpload, Recipes and modes and Empty, every set, both modes (design R2-C row C8) | A person opens the drop zone | The zone's edge is a dashed light hairline that reads as a drop target, not a solid outlined box | `file-upload.zone-border` unchanged; the recipe draws it dashed (`uil-edge-1` exception 10) | A play reads `border-top-style` `dashed` on the zone | 2 |
| 39 | MiniMap, Recipes and modes and Shown, every set, both modes (design R2-C row C9) | A person opens the board with the mini map shown | The mini map reads as its own panel on the board in every set, Professional and Friendly dark included, where in round 1 only its node marks showed; frosted in light, opaque in dark (`uil-glass-1`) | `minimap.bg` reads `{surface.card}` (was `{surface.sunken}`) | The MiniMap play of row 8 (its ground differs from the board's) passes under every set in both modes | 2 |
| 40 | Every board story under Professional and Friendly light (design R2-C row C10) | A person opens the board | The board ground takes the profile's own hue (slate under Professional, cream under Friendly) in place of the hue-free grey; dark as today | Professional restates `surface.board` light `slate.100` #E8EBEF and Friendly `cream.100` #F2ECE3; dark stays `gray.950` | `src/profiles/generated.css` holds the light `surface.board` of each set that takes it; `pnpm contrast` holds every pair at 3.0 on the board (ports and edges) under both sets; a set whose pair falls under keeps #F1F1F1, and the PR's impact list says so | 2 |
| 41 | TopNavigation, parent current, every set, both modes (design R2-C row C11) | A person points at the active item of an open marked group | The active item's ink under the pointer takes the link hover ink and stays readable | New `nav-item.fg-active-hover` reading `{text.link-hover}`; the recipe's active ink on hover reads it, and so does a marked row under the pointer, which keeps its active ground (`nav-item.bg-active`) | `pnpm contrast` holds the recipe pair "active ink on hover", reading the new token (Professional dark 5.83, was 4.481), and the new pair "current on hover" (the new token on `nav-item.bg-active`, tech notes section 34.4), each at its text floor in every set and both modes | 2 |
| 42 | Tag, Disabled and Recipes and modes (design R2-C row C12) | The edge test of row 15 runs | Nothing: the edge was drawn in the tag's own fill, so it never showed | The disabled tag's border reads `tag.border` (`border.subtle`, transparent) | The edge test passes on the disabled tag with no exception for it | 2 |
| 43 | The tag recipe pairs (design R2-C row C14) | `pnpm contrast` runs | Nothing | `RECIPE_PAIRS` gains `{ recipe: "tag", slot: "disabled", fg: "tag.fg-disabled", bg: "tag.bg-disabled", floor: UI }`; the floored recipe pairs go from 334 to 336 per set and mode (the tag's disabled pair and the nav item's "current on hover", row 41) | `pnpm contrast` prints the pair at 3.0 or more in every set and both modes; `recipes.test.ts` passes with the new pair | 2 |

## Rows that render nothing

- Rows: 15, 19, 30, 31, 33-35, 42, 43

## Out of scope

- Round 3, the patterns and the screens: the parent's rows 23 to 28 and the round 3 part of `uil-rounds-1`, the build of the Card top panel and the tinted backdrop included.
- Round 1, the token flip: the parent's rows 1 to 13, merged in PR 265.
- Row 29, the designer's sweep and sign-off of round 2's built components: it stays with the designer and the main session, as row 13, the owner's walk, did in round 1, and is not walked from this file.
- Anything the parent's "Out of scope" section lists.

## Open question

- Q11 of the parent (menus and popovers: solid with the edge of light, or glass) is the owner's. Default in force unless the owner says otherwise: solid with the edge of light (the designer's recommendation, comment 10957).

## Changelog

- v1 (2026-12-02): first version, the slice card of round 2 of ORV-322 (comment 10960): the parent's rows 14 to 22 and 36 to 43 copied from spec v2.8 with their numbers, rows 15, 19, 42 and 43 rendering nothing; no new requirement. Review downstream: the round 2 builder envelopes and the qa envelope of round 2's PR, which name ORV-324.
- v1.1 (2026-12-02): the parent's rows 30 to 35, which it gives every round, copied cell for cell from spec v2.8 with their numbers, so the acceptance walk of round 2's PR covers them as PR 265's walk did in round 1 (main session decision); rows 30, 31 and 33 to 35 join the rows that render nothing; the Out of scope item that kept them out goes; no new requirement. Review downstream: the qa envelope of round 2's PR and the round 2 builder envelopes, which name ORV-324.
- v1.2 (2026-12-03): the parent moves to spec v2.9 (ORV-324 comment 10966, design R2-A.2a and R2-B.5 row G1: CommandMenu comes off the glass list, and the rim is drawn on the border area on a translucent ground); row 18, the one copied row whose cells changed there, is copied again cell for cell from v2.9 (7 members glass in round 2, the other five as today, 10 off); every other row and the `- Rows:` line are unchanged; no new requirement. Review downstream: the rework builder envelope of PR 269 and the qa envelope of round 2's PR.
- v1.3 (2026-12-03): the parent moves to spec v2.10 (task ORV-324-tech-g1, tech notes section 34.2: two sentences of `uil-translucent-1`, no row changed); the sentence above the table says row 18 is copied from v2.9 and every other row from v2.8 (was "from v2.8" for all); no row, the `- Rows:` line or any requirement changes. Review downstream: the qa envelope of round 2's PR.
