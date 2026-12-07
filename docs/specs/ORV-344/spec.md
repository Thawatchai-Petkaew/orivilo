---
issue: ORV-344 (https://tpetkaew.atlassian.net/browse/ORV-344)
lane: S (a docs chore, one docs-only PR)
version: 1.1
---

# ORV-344: the master plan file in step with the artifact of 2026-12-08

## Why

On 2026-12-07 the owner ruled that the Master Plan means the artifact [ORIVILO Master Plan](https://claude.ai/artifact/HjFtHmc1rUdisC2H4zMjkZ) (the main copy) plus `docs/plans/master-plan.md`, updated together. The file was last changed by ORV-337 (PR 281) and holds the Jira counts of 2026-12-07 13:52 +07. Since then release PR 289 put three cards on staging on 2026-12-07 at 22:43 +07 (ORV-338, ORV-342, ORV-340), the owner approved AI image generation for the logo, and the artifact moved to version 9 of 2026-12-08. A session that reads git would see the old counts and, as open, a decision the owner has made.

## Goal

`docs/plans/master-plan.md` says in English, with the issue keys, what version 9 of the artifact says in the places that moved between 2026-12-07 13:52 +07 and 2026-12-08 01:47 +07: the counts, node 14, the third model call, day 48 and the 2026-12-07 entry, horizon A, the owner's decisions and the "Last updated" line. Every other sentence of the file stays word for word.

## Acceptance criteria

| #   | Check                                                                                                                                                                                                                                                                                                                                                   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Section 2 holds the Jira counts of 2026-12-08 01:47 +07, epics not counted: Done 14, Staging 186, Build 13, Design 3, Backlog 116, in all 332; every other "182" that means the cards on staging reads 186; the heading and the lead sentence of section 2 carry the new date and time.                                                                 |
| 2   | Node 14 (logo mark) in the table of section 3 and in the bullet under it: drawing tested on 2026-12-07 (ORV-342), the server part on staging (ORV-340), the screens built and passed by review, sign-off, gate and qa (ORV-341, PR 290), held closed to people until ADR 0018 is accepted, which waits for the owner's reading of the account settings. |
| 3   | Section 3 "What is real": a third model call is named, the image model of the logo drafts, labelled on every draft, not reachable by a person yet.                                                                                                                                                                                                      |
| 4   | Section 4: day 48 on 2026-12-08, and an entry for 2026-12-07 (a competitor's colour from an image on staging, ORV-338; the logo evaluation run, 14 of 16 images, scored by the owner, ORV-342).                                                                                                                                                         |
| 5   | Section 6 horizon A: the two product lines and a new knowledge line (the logo method library, five methods read, the know-how document drafted, ORV-343) as the artifact states them; the owner's list names the reading of the provider's account settings in place of the approval of image generation, and 186 in place of 182.                      |
| 6   | Section 7: "Two decided, five open"; decision 2 decided by the owner on 2026-12-07 with the image count and the estimated cost stated before each real run; decision 3 reads 186.                                                                                                                                                                       |
| 7   | The intro's "Last updated" line names ORV-344, 2026-12-08 and the count time; no sentence states anything this brief does not give; no middot and no em dash; `pnpm exec prettier --check docs/plans/master-plan.md docs/specs/ORV-344/spec.md` passes.                                                                                                 |

The brief named in row 7 is the ORV-344 brief of 2026-12-08, which holds the facts these rows refer to; the counts are the ones the main session read from Jira and recorded in ORV-344 comment 11162.

## Out of scope

Any change to code, to a spec of another issue, to section 1 of the file, to the four layers of section 2, to horizons B to D, or to the artifact itself.

## Changelog

- v1.0 (2026-12-08): first version, from the ORV-344 acceptance rows.
- v1.1 (2026-12-08): the record of the Jira counts now reads ORV-344 comment 11162, the comment that holds them (review ORV-344-review-1, finding F1); no row changes, so no downstream artifact needs review.
