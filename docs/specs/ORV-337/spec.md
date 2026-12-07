---
issue: ORV-337 (https://tpetkaew.atlassian.net/browse/ORV-337)
lane: S (a docs chore, one docs-only PR)
version: 1.0
---

# ORV-337: the master plan file follows the artifact

## Why

On 2026-12-07 the owner made the artifact [ORIVILO Master Plan](https://claude.ai/artifact/HjFtHmc1rUdisC2H4zMjkZ) (private, in Thai) the main copy of the plan, approved its order A to D, and asked that the `.md` master plan stay related to it and current (ORV-337 comment 11108). `docs/plans/master-plan.md` was last changed on 2026-10-24, so every session that reads git saw a plan from before the product-first decision of 2026-11-07, the brand path and the first acceptance. Daily detail stays in the progress doc.

## Goal

`docs/plans/master-plan.md` gives, in English with the issue keys, the structure, status, brand path, order A to D and owner decisions of the artifact, and `docs/plans/README.md` and `docs/context/artifacts.md` name the artifact as the main copy.

## Acceptance criteria

| #   | Check                                                                                                                                                                                                                                                                                                |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | The file opens by saying the artifact "ORIVILO Master Plan" (the URL above) is the main copy, the owner approved the order A to D on 2026-12-07, and both are updated together when a horizon ends, the order changes, the owner rules on an open decision, or the counts move after a release batch |
| 2   | Structure: the six modules (Discover, Brand, Design System, Product, Build, Review) with the Intent Engine as the shared core, each with its state on 2026-12-07 as the facts give it                                                                                                                |
| 3   | Status: the card counts of 2026-12-07 13:52 +07 (Done 14, Staging 182, Build 11, Design 3, Backlog 115, 325 in all, epics not counted), and the four layers with the epic counts (E0 6 of 6, E1 3 of 7, E2 17 of 17 with E2-13 superseded, E4 5 of 9 with 1 in Build, E3 1 of 5)                     |
| 4   | The brand path: 6 stages, 22 nodes, 3 gates; the 14 POC nodes with 13 on staging and node 14 (logo mark) waiting for the owner's approval of image generation; the 8 nodes outside the POC named (2, 10, 12, 17, 18, 19, 20, 22)                                                                     |
| 5   | The order: horizons A to D, each with its work per lane (product, knowledge and AI, system and look, the owner decides) and its exit criterion, as in the facts                                                                                                                                      |
| 6   | The owner's decisions: one decided (the order), six open, each with the default                                                                                                                                                                                                                      |
| 7   | Honest labels kept: most nodes run on rules, AI reads the business answers and drafts positioning options only; the customer's guidebook is one page while the 51-page brand book is a prototype on sample data; the name is a working name with no trademark screening                              |
| 8   | The principles that set the order are kept, with the product-first decision of 2026-11-07 added; "Not in the MVP" is kept                                                                                                                                                                            |
| 9   | The AI team section of the old file is cut to a short state summary with a pointer to the `ovl` skill and ADR 0013; nothing in it is stated as current that the repo no longer does                                                                                                                  |
| 10  | No em dash and no middot; `pnpm exec prettier --check docs/plans/master-plan.md` passes; `docs/plans/README.md` and `docs/context/artifacts.md` name the artifact as the main copy                                                                                                                   |

The facts these rows refer to are ORV-337 comment 11108.

## Out of scope

Any change to code, to a spec of another issue, or to the artifact itself.

## Changelog

- v1.0 (2026-12-07): first version, from the ORV-337 acceptance criteria and comment 11108.
