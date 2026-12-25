# ADR 0031: an agreed positioning can be picked again, and a text draft can be asked for again

- Status: accepted
- Date: 2026-12-25
- Decided by: Claude (main session) under the owner's delegation for the POC (ADR 0012 decision 4), from the canvas design the owner approved on 2026-12-25 (ORV-110 comment 11540) and the owner's direction of the same day (ORV-110 comments 11527 and 11542); the design is `docs/specs/ORV-381/tech.md` sections 1 to 7
- Amends:
  - ADR 0029: the positioning joins the answers that can be saved again. That ends "one agreed choice per intake" (ORV-285 tech notes, D4) and "Changing an agreed positioning is out of scope" (ORV-285 spec, `positioning-choice-1`)
  - ADR 0009: "one draft per intake" in the additions for `positioning-draft` (2026-11-19, ORV-292, "Limits") and `brand-draft` (2026-12-24, ORV-362, "Retention, no fallback, limits"), its reading as "one draft per intake and basis" (2026-12-24, ORV-368, where `positioning-draft` stays at one per intake), and the same clause where the additions of ORV-363 and ORV-376 repeat it for their jobs. From here on they read as decisions 3 and 4 below. "Making anything again always takes a press" (ORV-368) stands
  - ADR 0018: in the addition of 2026-12-24 (ORV-368), "When a value of the frame later differs from the board, the logo is marked out of date". A logo that the person kept is held against the frame of the day it was kept (decision 6)

Number 0030 belongs to ORV-363 (`0030-signature-colour-proposed-by-ai.md`), which was not in `develop` when this was written.

## Context

The approved canvas lets a person change a pick and ask for a new set of drafts on the node itself. The code allows neither.

- The index `business_positioning_choice_one_agreed` refuses a second agreed positioning on the same answers. ORV-285 put it there because changing an agreed positioning was out of its scope.
- The index `business_draft_one_per_basis` refuses a second text draft on the same answers and the same basis. It is there so that a request sent twice is answered from the store and never paid for twice.

ADR 0029 already lets the name, the personality and the core idea be saved again. The chat, when somebody asks it for a change (ORV-388), stores a new draft of a node that has one, and meets the second index too.

## Decision

1. An agreed positioning can be picked, edited or written again. Each is a new row, and the newest row is the value. Earlier rows stay. The unique index goes.
2. On the same answers, the same choice sent again writes no row. On the newest answers, a skip never replaces an agreed positioning.
3. A text draft can be made again on unchanged answers, but only by a person's press. Each is a new row, and the newest one on the present basis is the one the board shows. The unique index becomes a plain one.
4. The run after the form never pays twice for the same basis: its step answers the draft that is stored. The door reads from the stored claim of the step whether a person's press stands behind the call, and has no field of its own for it. The claim holds what the page said when it asked for the step (`by`). So it keeps the run of an honest page from paying twice, and it is no proof against a changed page. What bounds the money in both cases stands under Consequences.
5. What a person picked stays until they pick again. What rested on a changed pick is marked out of date, and nothing is drafted again by itself (ADR 0029, decision 4).
6. An answer that is out of date can stay as it is, at no cost: the same answer saved again is stored with what it rests on now. For that a positioning made on older answers may go on naming the draft it came from, and a logo pick stores the frame it was made against. (Added the same day, before this record was merged.)

Decisions 3 and 4 hold for every text job whose stored draft is what a node shows, also one that comes later. On 2026-12-25 those are the positioning, the personality with the core idea, the colours (ORV-363) and the brand words (ORV-376). The last two answer the stored draft on unchanged inputs until the PR that brings this decision.

They do not hold for `node-change` (ORV-388), whose proposals are rows of the same table. No reader of a node's drafts asks for that job, so a proposal stands on its card in the chat and never on the board before the person presses, however new it is. What holds it instead: one call for each request that a person sends, its own limit beside the spend cap (ADR 0009, addition of ORV-388), and decisions 1 and 2 for the press that uses it, which saves an answer that names the proposal as its draft.

## Consequences

- The guard against paying twice moves from the database to the claim: one live claim per step under the project's lock, the number of events the page had seen, the `ai-read` limit (10 an hour and 50 a Bangkok day for each person) and the workspace's spend cap. The cost stands on the button before the press.
- One migration. It only widens what is allowed, so every stored row passes. The key from a choice to its draft proves the workspace and no longer the answers; the service proves the project. It also lets a row of `business_draft` hold a single option, which a change from the chat is (ORV-388). Going back to one row needs a data step first.
- The number of draft rows on one set of answers is held by the `ai-read` limit and no longer by the database, so the read takes the 20 newest at most.
- An older set of drafts stays in the database and is not shown. Comparing sets comes after the MVP.

Confirmation: not confirmed yet; follow-up: the tests named in `docs/specs/ORV-381/tech.md` section 15 for rows 11, 12 and 13, and the `security` review of the PR that brings the migration.
