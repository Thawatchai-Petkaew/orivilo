---
issue: ORV-368
spec: docs/specs/ORV-368/spec.md v1
adr: docs/adr/0009-ai-through-openrouter.md and docs/adr/0018-image-generation-provider.md, additions of 2026-12-24 (ORV-368), proposed
version: 1
author: architect
date: 2026-12-24
---

# ORV-368 tech notes: the run after the form

Built on `4e3f5d4` and on the code of ORV-362 tasks S1 to S4, read on its own branch and not yet merged. "Draft notes" means `docs/specs/ORV-362/tech.md`; "panel design" means `docs/specs/ORV-367/design.md`.

## 1. Decisions in short

| #   | Point                   | Choice                                                                                                                                                                                         |
| --- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | Steps                   | A closed list of three paid steps: positioning, brand, logo. Name, architecture, logo type, colour and typography are worked out on each read and need no step (section 2)                     |
| R2  | What drives it          | The open page starts one step at a time through one server action. The action claims the step, answers at once, and the work goes on after the answer (section 3)                              |
| R3  | What is stored          | One new insert-only table, `business_run_event`: the run started or stopped, a step claimed, a step ended. The run's state is worked out from it (section 4)                                   |
| R4  | Never twice             | The run may claim a step once per set of answers, by a unique index. A failed step waits for a press, also after a reload                                                                      |
| R5  | Values from drafts      | A second reading of the same rules with stand-ins for what is not answered. It never changes the fields that hold a person's answers, so the guidebook and the gates read as today (section 5) |
| R6  | Architecture, logo type | Stand-in "no sub-brands", and "a symbol with the name" for every name, long or short. Both are marked as drafts and the questions stay open (changed on 2026-12-24, section 5)                 |
| R7  | Colour and logo         | `colour-carry-1` and `logo-carry-1`, fixed rules in code (section 6). A carried logo is never saved as a pick                                                                                  |
| R8  | Answering early         | A step takes an answer when it holds a draft, or when all that blocks it is a stored draft (section 7)                                                                                         |
| R9  | Out of date             | `node-standing-1` of the draft notes, built here. A brand draft can be made again when what it rests on has changed (section 8)                                                                |
| R10 | Cost line               | Worked out from the step list: about US$0.25 today (section 9)                                                                                                                                 |
| R11 | Limits                  | No number changes. One brand uses 3 of 10 `ai-read` units and 1 of 2 `logo-image` units an hour (section 9)                                                                                    |

## 2. The steps, `run-steps-1`

New pure module `packages/intent-engine/src/business/run.ts`. The list, in run order:

| Step          | Fills                  | Rests on                   | Job, limit                     | Its door           |
| ------------- | ---------------------- | -------------------------- | ------------------------------ | ------------------ |
| `positioning` | Positioning            | the answers                | `positioning-draft`, `ai-read` | `draftPositioning` |
| `brand`       | Personality, core idea | Positioning                | `brand-draft`, `ai-read`       | `draftBrand`       |
| `logo`        | Logo mark              | Core idea, name, logo type | `logo-image`, `logo-image`     | `drawLogoDrafts`   |

Each entry also has `holdFor`, the gates a person must agree before the run may start it. It is empty on all three. That is the "stop per node" of the spec's bounds: a later choice by the owner is one word in this list.

**State of a step**, worked out, first match wins (order changed on 2026-12-24, ORV-374 comment 11514: a live claim comes first):

| State     | When                                                                                                                                                                      |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `running` | A claim younger than 120 s with no end, also while a filled step is made again                                                                                            |
| `filled`  | Every node it fills holds a draft or an answer, or was skipped. For the logo: a pick, or a round with at least one picture. A step the person did first is never paid for |
| `failed`  | Its newest claim ended with a reason, or is older than 120 s with no end                                                                                                  |
| `waiting` | A node it rests on has no value, or holds an AI draft that is out of date; a gate in `holdFor` is not agreed; or it is `positioning` and the "value" answer is missing    |
| `ready`   | None of the above                                                                                                                                                         |

- A `filled` step also carries the reason and the retry time of its newest claim, when that claim failed and at least one node it fills is a draft or out of date. So a failed "draw again" says why on a node that still shows its old picture. When every node it fills is the person's own, there is no reason to show.
- The run takes the first `ready` step, and none while another step of the run is `running`.
- A positioning that is out of date and has no statement to send (no draft of the newest intake) still holds `brand`: its door would refuse. A node that is running or waits, whatever its own nodes hold, offers no `draft`, `draw` or `again`.
- A person's press claims nothing on a `waiting` step whose `holdFor` is empty: its door would refuse it, and the failed claim would keep the run from that step for good.
- **What the view offers and what a press may claim are one rule** (review R1, SEC-1). A press claims a step only when the view offers that act now: the `draft` or `draw` control of a node it fills, or `again`. Every control and every `again` that is offered is taken, and anything else answers `not-now`. So a settled step cannot be claimed again and again. Changed by ADR 0031 (ORV-381, 2026-12-26): the view also offers a new set beside a draft and beside an answer (`draftAgain`), so a press over a settled step is taken, under the limit of `ai-read` and the spend cap each time.
- **`again` for the logo** is null while the newest round with a picture already rests on the frame of now: the pick stays marked out of date, and the way on is to pick one of those drafts (review R4).
- A failed step does not stop the others. If `brand` fails, architecture, name and logo type still show; personality, core idea, colour, typography and logo wait and name the cause.
- **No "value" answer.** The form requires only the name and the idea, and a positioning cannot be drafted without the value answer. The run then goes on as after a skip: `brand` is drafted from the answers alone (`draft-chain-2`, one more line in the door of ORV-362), and Positioning shows its open question. Without this rule a short form would stop the run at its first node.
- The logo is not drawn on a drafted core idea that is out of date; the person drafts again first. The run then never pays for a picture that is wrong when it arrives. **An answer of the person's own holds nothing back,** also when it is marked out of date: it is their decision, the mark stays, and the logo may be drawn on it (review R1).
- 120 s is longer than the board page's `maxDuration`, so an older claim can no longer be working.
- **A failed step can always be tried again** (review R6). When nothing it rests on holds it, the view offers its `draft`, `draw` or `again` and `runStep` takes the press. That includes the short form: with no "value" answer and no positioning chosen, a failed `brand` offers `draft` on personality and core idea, although Positioning still shows its open question. A limit and the spend cap count as a failure here. Each carries the time it ends, worked out on each read from the claim's end: a limit's own time, and for the cap 00:00 on the first of the next month in Bangkok; from then on the reason reads `failed` with no time (ORV-374 D32). The screen holds the button back until then; the server takes an early press, which ends at the same limit and pays nothing. Each step of the view also says `held`: what it rests on is missing or out of date, so a failed step waits for an earlier one instead of offering a try (D31).
- **A signature the rules have not decided is a draft in the frame** (review R2): the logo's frame names `color` in `drafts` whenever `decisions.signature` is null, with an own colour beside it or not, and no line says the colour is decided. A frame drawn black on white names no `color`: it holds no family to mark, and `madeWithout` already says so. ORV-363 replaces this: there an own colour is the brand's signature.
- **Accepted until ORV-363** (review S9): the run may draw the logo while the drafted personality that gives it its colour family is out of date. From ORV-363 on the logo rests on the colour, and an outdated colour draft holds the run.

**Left to right.** Rule-made nodes follow the arrows on the board: each shows a value once the nodes its arrows come from hold one. Positioning fills first; architecture, name and logo type follow; then personality, core idea, colour and typography; then the logo.

**How a later card joins.** A paid node adds one entry to the list, one door to `RUN_DOORS` in `apps/web/server/run-step.ts`, and one estimate. Both maps are typed `satisfies Record<RunStepId, ...>`, so a missing one fails `pnpm typecheck`. A rule-made node adds only a stand-in and a row in the standing table. The cost line and the progress count follow by themselves. A project whose run was agreed before the new step never pays for it without a press (section 4).

## 3. What drives it

**The client.** One hook, `useBrandRun`, in the board's wrapper. It keeps no list of its own and reads `view.run`:

1. The run is on and a step is `ready`: call `runStep({ projectId, step, by: "run" })`, then refresh the page's data.
2. A step is `running`, here or in another tab: ask `readRun` every 3 s, and refresh the page's data only when the number of events has changed.
3. Otherwise: do nothing.

Closing, reloading and a second tab need no code of their own: each page reads the same state and applies the same three lines. If a call or an ask gets no answer three times in a row, the hook stops and the line says the server cannot be reached, whatever state the run is in; the button after a lost ask only asks (ORV-374 D19, D21). An ask answered `failed` counts as no answer. It also asks once when the browser is online again or its tab comes back into view (D20). A stop with no answer is sent up to three times; one the server did not take leaves this page starting no step (D21). The page is read again only after an answer that was taken (D22).

**Why it asks before it refreshes** (added 2026-12-24, from the report of ORV-374's first task). `router.refresh()` on a server that gives no answer becomes a full navigation: `next/dist/client/components/router-reducer/fetch-server-response.js`, version 16.4.6, "Falling back to browser navigation". A refresh every 3 s would then turn a short loss of connection into the browser's error page, and what the person typed would be gone. A rejected `readRun` is one more call with no answer, and three in a row stop the hook.

**The actions**, in `apps/web/app/business/run-actions.ts`:

- `runStep({ projectId, step, by, seen })`, where `seen` is `view.run.events` of the page that asks, for a press too: another number answers `not-now`, so a press on an old view never pays for a second round (review S1): session, approved list, `write` limit, strict input, for the run the number of events, open the project, step state, claim, then `after(...)` from `next/server`, and the answer `started` or `not-now`. The work inside `after` calls the step's door and writes the end with a closed word.
- `readRun({ projectId })`: session, approved list, the project, then `{ ok: true, events: n }`, the number of the run's events on the newest answers. One small read, no limit counted and nothing written. `view.run.events` holds the same number, so the two can be compared.
- `setRun({ projectId, to: "on" | "stopped", offered? })`: the same checks, then one event. **Going on keeps the steps of the newest `started`.** `offered` is sent by the offer only, with the steps whose cost it showed; the server takes them when its own view offers the same steps now, and adds them to the consent. An `offered` that no longer holds, or an event that landed since the server's view, writes nothing and answers `not-now`. `on` with no earlier start and no `offered`, a stop with no start, and a press that changes nothing write nothing (review SEC-1, SEC-2).

**Why the work goes on after the answer.** Next.js sends a page's server actions one at a time (its own guide, `node_modules/next/dist/docs/01-app/02-guides/server-actions.md`, "Sequential dispatch on the client", version 16.4.6). A logo round takes up to 65 s. If the run awaited it, a person's save in the panel would wait behind it and row 6 would fail. With `after`, the action answers in the time of a few queries, and a step under way finishes even when the page closes. It is not a queue or a worker: nothing starts a next step without an open page.

- `after` runs within the route's `maxDuration` and may read `headers()` in a server action (same docs, `03-api-reference/04-functions/after.md`). The page's `maxDuration` is not changed by this card.
- The doors are the functions that exist. They check session, workspace, limit, cap and preconditions again, so the claim alone never guards data or money.
- Not chosen: awaiting the action (above); a route handler called with `fetch`, which needs its own check of the caller's origin and an error mapping. It is the fallback if the check on the preview (section 13) fails.

**Every AI button of a step goes through `runStep`** with `by: "person"`: draft, draft again, draw, try again. A press and the run can then never pay for the same step at the same moment. The view, not the answer, says "running" or why it stopped, and replaces the panel's own "drawing" state.

**Stop.** "Stop" writes `stopped`. The step under way ends as usual, no next one starts, and "go on" writes `started` again. A person's own press works while the run is stopped and does not start it.

## 4. Storage

**Settled in the second review (2026-12-25).** A press with `offered` that does not match the offer of now writes nothing and answers `not-now`, and a stopped run has no offer: go on comes first (SEC-3). The count of events and the events are read in one statement, or the count first (S6). For each step the newest two claims are read, so a person's second try does not hide that the run's claim failed (S7). Migration 0028 gains two partial indexes, on the started and stopped rows and on the claims, so the newest rows are found without reading the rest (SEC-4).

`business_run_event`, insert only, workspace data, on the pattern of `business_positioning_choice`:

| Column                                                        | Note                                                                                                                                                    |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`, `workspace_id`, `intake_id`, `created_by`, `created_at` | The key `(intake_id, workspace_id)` points at `business_intake`; the time is `clock_timestamp()`                                                        |
| `kind`                                                        | `started`, `stopped`, `claimed`, `ended`                                                                                                                |
| `steps`                                                       | On `started` only: the step ids whose cost was shown, as JSON                                                                                           |
| `step`, `by`                                                  | On `claimed` only; `by` is `run` or `person`. `step` is a short text the app schema closes, so a later step needs no migration                          |
| `claim_id`, `outcome`, `retry_at`                             | On `ended` only. Outcome: `done`, `ai-failed`, `ai-not-configured`, `ai-rate-limited`, `ai-spend-cap`, `failed`. `retry_at` only with `ai-rate-limited` |

- Unique: `(intake_id, step)` where `kind = 'claimed' and by = 'run'`; and `claim_id` where `kind = 'ended'`. A shape check holds which columns go with which kind.
- **The run reads on for its own work only** (2026-12-24). `on` is a live claim of the run, or a step the run would take once the person's own live claims are set aside. So a person's own draft or draw, while the run is not under way, leaves the run's state as it was (`ended`, `stopped` or `none`), and the step still reads `running`. A person drafting the very step the run was about to take leaves it `on`.
- `packages/auth/src/run.ts`: `readRun(tx, ...)`, and `runService` with `claim`, `end` and `set`. `claim` locks the project row and reads the events again. The run's claim also carries the number of events read before the project was opened, and another number is `not-now`: a step a person made between the view and the claim is never paid for again. For the run it needs: the newest of `started` and `stopped` is `started`, the step is in its `steps`, and no claim of the run is live. For anyone it needs that no claim of this step is live. Anything else answers `not-now`.
- The run belongs to one set of answers. New answers from the board make a new intake, which has no `started`, so nothing runs; the board offers a run with its cost.
- **Consent.** `createProject` gains a second argument, `{ run: true }`, sent by the form only when it shows the cost line. The `started` event is written in the transaction that saves the project. A project without it never starts by itself (row 12), and `steps` keeps that true for steps added later.
- Not chosen: the stop in the browser's storage. Another device would go on and spend after a stop.

**The brand draft can be made more than once.** `business_draft_one_per_job` becomes a unique index on `(intake_id, job, md5 of brand.on)`; `on` is what a brand draft rested on, and a positioning draft has none. So a brand draft is one per basis, and a positioning draft stays one per intake. `readBrandDraft` and the door take the draft whose basis is the one now, else the newest. Going back to an earlier choice finds the earlier draft with no call. **One function of the engine says whether a brand draft rests on what is now,** and the read, the door and the standing all use it: a draft made with no personality rests on its own, so taking that personality word for word keeps it current; two stored personalities are compared the same way on both sides, so a value always equals itself, whatever characters an older app stored (review R3, R5). A stored draft that no longer parses stops the door only when it rests on the basis of now (review S3). ORV-369 slice b (a draft changed by an instruction) needs a wider key again: the instruction then joins `on`.

One migration, the next free number after ORV-362's, holds the table, its access rules, that index, and the size check of `brand` raised from 4,000 to 12,000 characters (section 8). It only widens what is allowed, so every stored row passes. An app rolled back past this card cannot read a logo frame that holds the new key of section 6.

## 5. Values from drafts, `draft-values-1`

New pure module `business/standing.ts`. It fills what is missing and runs `foundationState` a second time over the result. No rule is written twice.

| Node         | Stand-in when the person has not answered                                                                                                                                                                                                           |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Positioning  | `positioningNow` of ORV-362. With no "value" answer: as a skip                                                                                                                                                                                      |
| Personality  | The stored draft's words, feeling and five points                                                                                                                                                                                                   |
| Core idea    | Option 1 of the stored draft                                                                                                                                                                                                                        |
| Name         | The form's name when it fits 60 characters; else none, and the logo waits for a name                                                                                                                                                                |
| Architecture | `subBrands: false`, so "single brand"                                                                                                                                                                                                               |
| Logo type    | A symbol with the name, for every name. Its reason is a new one, `book`: the Brand Book and an app icon use a symbol. The question stays unanswered. For a long name the reason is `longName` alone, because there the answer no gives a symbol too |
| Typography   | `scripts-draft-1`: Thai and Latin when the name or any answer holds a Thai letter, else Latin                                                                                                                                                       |
| Colour       | Worked out by today's rules from the personality above; then `colour-carry-1`                                                                                                                                                                       |

- A stand-in never replaces an answer, nor a skip by the person.
- **Architecture** has no draft to store and no words by AI: the common case is assumed, and the node says so and still asks. "Yes, sub-brands" gives today's "not in this version"; the logo type and an undrawn logo then wait on it. A logo already drawn stays.
- `architecture-derive-1` gives a value only for "no", so its stand-in agrees with today's rule. The logo type's goes past `logo-type-1`, which names the name alone as the default: since 2026-12-24 the Brand Book has 51 pages (ORV-361), and its cover, its chapter pages, the versions and the app icon stand on a symbol. The reason never reads as if the person had asked for a small square mark. A person who answers "no, the name is enough" gets the name alone, and no symbol is made for them.
- **Where the results go.** Each rule-made node gains one field, `drafted`, of the same value type as its own field; it is null once the value comes from answers alone. `value`, `decision`, `faces` and `decisions` keep their meaning. So nothing that reads them today, the guidebook first, can show a draft as decided.

## 6. Colour and logo carried forward

**`colour-carry-1`**, first match:

1. The person's own colour, for the board.
2. The signature family the rules decided against the competitors' colours.
3. With no competitors' colours: the first of the two families `colorCandidates` names for the personality, with its light value from `COLOR_SWATCHES`, marked "not compared with competitors yet".
4. None, when both families are crowded. The logo is then drawn in black on white.

The other family waits in the panel. ORV-363 replaces lines 2 to 4 with option 1 of its own draft. The logo's prompt takes a family and not a hex until ORV-364, so an own colour does not reach the picture before that card. No rule, token or palette of the design system changes.

**`logo-carry-1`:** the pick; else the picture with the lowest variation number in the newest round that has one. It is worked out on read and not saved in `logo_pick`: a pick is the person's act.

**The round the board shows** (2026-12-24). `readLogo` gives the newest round that holds a picture, and the newest round only when none does. So a later round that came back with no picture never hides drafts the person already has: the carried picture, the pick control and the marks stay with the older round, and why the later one failed is said by the logo step's reason (section 2). The round's stored failure line shows only where no round has a picture.

**The frame of a round.** `logoFrameOf` takes a person's value first, and a value of section 5 where there is none. It gains one optional key, `drafts`: the nodes whose value was still a draft. **What the screens say about a drafted value** (review R2): `signature` and `madeWithout` no longer mean "decided", so today's Logo screen and the guidebook read `drafts` beside them. "Colour is decided now" shows only when the frame of now does not name `color` in `drafts`, and a value under "Drawn from" that was a draft is marked "ร่าง" / "draft". The four prompts, the prompt version and the pinned model do not change, so there is no new evaluation run: the image job receives the same kinds of values, only sooner. The only AI text that may enter is one core idea, checked by the draft's own schema and at most 300 characters. ADR 0018's addition records it.

## 7. Answering while a source is still a draft, `foundation-entry-2`

`entryAllowed` drops a block cause when the node itself, or the node named as the cause, holds a stored draft for the newest intake. The service passes the stored drafts into the state it already works out (today it passes `draftOfNewest: false`). For the person's own colour, "at least one colour decision" is read from the values of section 5. Every other line of `foundation-entry-1` stays.

- **The length of the statement rested on** is counted as the choice counts it, at most 300 code points, in a stored brand draft and in a stored entry alike. A count in UTF-16 units refused a statement the person had saved, after the brand call was paid, and closed the project when an entry rested on it.
- The entry records what it rested on (`on`, ORV-362): the drafted statement. If the person later agrees to another one, the answer is marked out of date and never changed.
- **No "value" answer.** No positioning can be drafted then, and the run goes on as after a skip (section 2). So a stored brand draft also lifts Positioning as a block cause: a person who filled only the name and the idea can still give an own colour (decided 2026-12-24 on the report of task T1b).
- The mark `unchecked` stays as today: an answer over a positioning not yet agreed says so.

## 8. What the view gives the screens

**Each of the nine nodes:** `standing: { is, by, waitsFor, again }`.

| Key        | Values                                                                                                                                                                                                                                                           |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `is`       | `none`, `draft`, `person`, `changed`, by the table of the draft notes, section 6                                                                                                                                                                                 |
| `by`       | `ai`, `rules`, `form` (the name as typed in the form), `person`, or null                                                                                                                                                                                         |
| `waitsFor` | The gates before it, Positioning or Core idea, that are not agreed. A draft shows them as "waits for you to agree". A gate the person skipped is not listed. A node the person skipped reads as skipped while the gate before it still holds a draft (review S5) |
| `again`    | `brand` or `logo`, the step that makes it again; null when there is none                                                                                                                                                                                         |

Added to that table for the rule-made nodes: `draft` while any value they were worked out from is a stand-in, else `person` with `by: "rules"`. Colour under line 3 of `colour-carry-1` is a `draft` too, until competitors' colours or an own colour are given.

**Out of date, and again:**

| What changed                                       | Marked                                              | Offered                                                                                                                                                         |
| -------------------------------------------------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Another positioning than the one rested on         | Personality and core idea, drafts and answers alike | Draft again: one `brand` call. The new ideas stand beside an answered core idea, to pick or leave; an answered personality is never drafted again (ORV-374 D28) |
| Another personality than the core idea rested on   | Core idea                                           | Draft again, with the person's personality given to the job                                                                                                     |
| Name, core idea, logo type, colour or letter style | Logo: the pick, or the carried picture              | Draw again, with its cost. Colour and letter style count only where the picture was drawn with one, so the new rules do not mark old logos                      |
| A source of a rule-made node                       | Nothing                                             | Nothing to press: it is worked out again on the read                                                                                                            |

**The personality as an input.** Today the brand job makes a personality and ideas together and cannot take a personality the person has settled. Its ideas would then rest on one nobody chose. That happens when the person works ahead of the run (row 6), on an old project (row 12), and after every changed personality (row 10). So the user message gains `personality`: the person's words, feeling and points, or null, with one prompt line that says it is data, that it is settled, and that the ideas rest on it. The draft records it in `on`. This is `brand-prompt-2`, and the evaluation set gains two cases, one of them an attack inside the personality. **It is cheapest inside ORV-362, before its one paid run.** After that run the set must be recorded again: 20 calls, about US$0.30, inferred.

**The board:** `run: { state, filled, total, steps, next, offer }`. `state` is `none`, `on`, `stopped` or `ended`; `on` is for the run's own work only (section 4), so a step a person makes reads `running` under any state. `filled` of `total` counts the nine nodes, for "4 of 9". `steps` holds each step's state, reason and retry time. `asked` is the step the person asked for that is being made, else null (ORV-374 D24). `offer` is null, always so while the run is stopped, or the steps not yet agreed that would fill something, with their cost. A step that waits for something no offered step fills is not in it (review S2).

`toBusinessView` takes the events and the time from the server, so the engine stays pure. ORV-369 reads `standing` to tell the chat what is a draft; ORV-361 reads it to label the Brand Book's pages.

## 9. Cost and limits

`runEstimate(steps)` in `run.ts` adds one number per step, in millionths of a US dollar. A text number names its model; a pin that differs fails a test, and the image price keeps its own check.

| Part                         | Number      | Basis                                                     |
| ---------------------------- | ----------- | --------------------------------------------------------- |
| AI reads the form (as today) | 11,000      | ADR 0009, inferred, not measured                          |
| `positioning`                | 10,000      | ADR 0009, inferred, not measured                          |
| `brand`                      | 15,000      | ADR 0009, addition of 2026-12-24 (ORV-362), inferred      |
| `logo`                       | 213,600     | `estimateRound`, on the highest measured cost of an image |
| **Beside the send button**   | **249,600** | rounded up to the cent: **about US$0.25**                 |

- At the worst text prices the same run is about US$0.42 (50,000 + 50,000 + 100,000 + 213,600 = 413,600). The line says "about", and the first ten runs on staging are compared with `ai_usage` before the text numbers are called measured.
- `offer` adds only the steps that would run, without the form's reading.
- **Limits stay.** In an hour one person can run three brands by `ai-read` and two by `logo-image`, which has five units a day. A person can finish one brand and still draw once more in the same hour. A test adds up the units of the list and fails when one run would take more than half of an hourly window, so a later step cannot break this unseen.
- The spend cap of US$5 a month holds about 20 runs. A run stopped by it says so on the node; what is drafted stays.

## 10. Security notes

- The page sends a project id, a step id from the closed list and `by`. Workspace and person come from the session; drafts, claims and consent from the database. Another workspace's project answers `not-found`.
- Opening a link starts a paid call only on a project whose form showed the cost. The run pays for each step at most once per set of answers, so a loop in the page cannot spend more.
- A teammate who opens the board also drives the run, under their own limits and the one workspace cap.
- The door reads the session again inside `after`. A person who signs out before that leaves the claim with no end, because writing one needs the session too; after 120 s the step reads as failed.
- **The work of one open does not grow with the number of events** (review SEC-1, which lists the routes of this class): `readRun` reads the newest switch and the newest `started`, for each step the run's own claim and the newest two claims with their ends, and the count, read first; the newest rows are found by the two partial indexes of section 4, and only the count walks the rows of the intake; `runViewOf` finds an end by an index and never by a walk; `set` writes no row when nothing changes; a settled step takes no claim (section 2). `readBrandDraft` reads the drafts of one intake, each of which was paid for. A test opens a project with 10,000 events and fails when the work per event grows.
- Events hold ids and closed words only; `created_by` is tagged `personal`, the rest `internal`. New log words: `business/runStep`, `business/setRun` and the step `brand-run`.
- `security` reviews the server PR.

## 11. Impact list

| What                                              | Change                                                                                                                                                                                                                      |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BusinessView`                                    | Gains `run`, and on nodes `standing` and `drafted`. The logo frame's `signature` and `madeWithout` may come from a draft, `round` is the newest that holds a picture, and `controls` offer more; the rest keeps its meaning |
| `LogoFrameReady`                                  | Gains optional `drafts`; a frame can be ready before the answers are                                                                                                                                                        |
| `foundation-entry-1`                              | Reads as section 7. `draft-chain-1` gains the line for a missing "value" answer                                                                                                                                             |
| Draft notes                                       | One draft per intake becomes one per basis; `brand.on` gains `personality`; "draft again" no longer waits for after the MVP Changed by ADR 0031 (ORV-381).                                                                  |
| `createProject`                                   | A second argument                                                                                                                                                                                                           |
| ORV-285, 291, 292, 339                            | "Opening the page never calls a model" and "a draft waits for a press" end for a run the person agreed to                                                                                                                   |
| Tokens, recipes, component APIs, palette resolver | None                                                                                                                                                                                                                        |

## 12. Builder tasks

The server side is PR 1 (T1 to T4) and shows nothing new: no form sends `run: true` yet. The screens are PR 2 (T5, T6), after a short `design.md` for the run line, the words and the marks; the panel design keeps the slot.

| Task                               | Files                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Test files                                                                                                                                               |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **T1. Engine**                     | `packages/intent-engine/src/business/run.ts` (new), `standing.ts` (new), `foundation-marks.ts`, `expression.ts`, `logo-image.ts`, `view.ts`; `src/index.ts`                                                                                                                                                                                                                                                                                                                          | `run.test.ts`, `standing.test.ts` (new), and the four beside the changed files                                                                           |
| **T2. Storage**                    | `packages/db/src/schema/business.ts`, `classification.ts`, `workspace.ts`, `migrations/`; `packages/auth/src/run.ts` (new), `business.ts`, `foundation.ts`, `brand-draft.ts`, `log.ts`, `index.ts`                                                                                                                                                                                                                                                                                   | `packages/db/src/access.test.ts`, `schema/classification.test.ts`; `packages/auth/src/run.integration.test.ts` (new), and those beside the changed files |
| **T3. Doors**                      | `apps/web/app/business/run-actions.ts` (new), `apps/web/server/run-step.ts` (new), `apps/web/app/business/actions.ts`, `brand-draft-actions.ts`, `data.ts`                                                                                                                                                                                                                                                                                                                           | `run-actions.test.ts` (new), `actions.test.ts`, `brand-draft-actions.test.ts`, `data.test.ts`, `logo-actions.test.ts`                                    |
| **T4. The personality as input**   | `packages/intent-engine/src/business/brand-draft.ts`, `brand-eval/cases.json`; `apps/web/server/brand-draft.ts`; `scripts/probe/openrouter-brand-draft-record.mjs`                                                                                                                                                                                                                                                                                                                   | `brand-draft.test.ts`, `brand-eval/cases.test.ts`, `brand-draft-eval.test.ts`, `scripts/openrouter-brand-draft-record.test.mjs`                          |
| **T5. The board**                  | `apps/web/app/business/[projectId]/useBrandRun.ts` (new), `ProjectBoard.tsx`; `packages/design-system/src/examples/run-line.tsx` (new), `business-board.tsx`, `step-panel.tsx`, `foundation-view.tsx`, `identity-frame-view.tsx`, `core-idea-view.tsx`, `name-view.tsx`, `architecture-view.tsx`, `logo-type-view.tsx`, `logo-mark-view.tsx`, `color-view.tsx`, `typography-view.tsx`, `next-step.ts`, `business-text.ts`; `packages/design-system/src/i18n/messages/th.ts`, `en.ts` | `useBrandRun.test.tsx` (new), `ProjectBoard.test.tsx`, `next-step.test.ts`, `business-text.test.ts`, the stories beside them                             |
| **T6. The form and the old board** | In `examples/`: `business-intake.tsx`, `business-board.tsx`, `business-text.ts`; `th.ts`, `en.ts`; `apps/web/app/business/new/IntakeForm.tsx`                                                                                                                                                                                                                                                                                                                                        | `business-intake.stories.tsx`, `business-board.stories.tsx`, `IntakeForm.test.tsx`                                                                       |

| Task | Can start                                                                                                                             | Shares files with                                                                                                                           |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| T1   | `run.ts` **now**: it works on step and standing types only, and the brand number waits for the job's pin. The rest after ORV-362 PR 1 | ORV-362 S3: `foundation-marks.ts`, `view.ts`. ORV-367 B3: `view.ts`                                                                         |
| T2   | The table and `run.ts` **now**. The draft index and the migration last, after ORV-362 PR 1                                            | ORV-362 S2, S3: the schema and `packages/auth` files. ORV-367 B3: `schema/business.ts`, `auth/business.ts`, the migration number            |
| T3   | After T1, T2 and ORV-362 PR 1                                                                                                         | ORV-362 S4: `brand-draft-actions.ts`, `data.ts`. ORV-367 B3: `actions.ts`                                                                   |
| T4   | **Now, best on ORV-362's own branch** before its paid run; else after its PR 1                                                        | ORV-362 S1 and S5: all of them                                                                                                              |
| T5   | `useBrandRun` **now**, tested against a stand-in `view.run`. The rest after PR 1, all of ORV-367, and ORV-362 U1 and U2               | ORV-367 B1 to B4, ORV-362 U1 and U2, ORV-369: the board, the panel, `ProjectBoard.tsx`, `th.ts`, `en.ts`. One after the other, never beside |
| T6   | After T5. Last on purpose: it turns the run on                                                                                        | As T5                                                                                                                                       |

## 13. Tests that prove the rows

| Row | Test                                                                                                                                                                                                                                           |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `run.test.ts`: the four parts give 249,600 and US$0.25; a number whose model is not the pin fails. Story: the line, in both languages                                                                                                          |
| 2   | `run.test.ts`: the first ready step at each stage, and none while one runs. `standing.test.ts`: which nodes hold a value after each step. `run-actions.test.ts`: the action answers before the door has ended                                  |
| 3   | `standing.test.ts`: every node and every `is` and `by`. `guidebook.test.ts`: a project of drafts only has no done item                                                                                                                         |
| 4   | `run.integration.test.ts`: after `stopped` the run gets no claim, the live step can still end, and `on` goes on. `useBrandRun.test.tsx`: a stop during a step                                                                                  |
| 5   | `run.integration.test.ts`: a second claim of the run on a step is refused, also after an end with a reason and after 120 s. `useBrandRun.test.tsx`: mounted on a stopped run, no call                                                          |
| 6   | `run-actions.test.ts`: an entry saved between claim and end stays the node's value. `foundation.integration.test.ts`: a personality is taken over a drafted positioning, and refused with neither draft nor choice                             |
| 7   | `run-actions.test.ts`: each reason is stored, the limit with its retry time, after one door call. `run.test.ts`: with brand failed, architecture, name and logo type still hold a value                                                        |
| 8   | `standing.test.ts`: `waitsFor` with no gate, one gate and both gates agreed, and one skipped                                                                                                                                                   |
| 9   | `foundation.integration.test.ts`: one new entry, all other rows equal. Story per node: agree, change, edit                                                                                                                                     |
| 10  | `standing.test.ts`: each line of the second table of section 8, back to the first value, and an old logo drawn without a colour. `brand-draft-actions.test.ts`: the same basis answers the stored draft, another makes one call                |
| 11  | `expression.test.ts`: the four lines of `colour-carry-1`. `logo-image.test.ts`: the frame of drafts, its `drafts` key, and prompts equal to those of the same values agreed. `standing.test.ts`: `logo-carry-1` with the first picture missing |
| 12  | `actions.test.ts`: no `started` without `run: true`. `run.test.ts`: the offer and its cost for an old project, and for a step added after `started`                                                                                            |
| 13  | `run.integration.test.ts`: two claims at once, one wins. `useBrandRun.test.tsx`: with the step running elsewhere, refresh and no call                                                                                                          |
| All | Once, on the preview of PR 1: a logo step whose page is closed still ends and is stored, and a save on the same page answers while a logo step runs. It costs two rounds, about US$0.43, stated before the run                                 |

## 14. Where this reads the spec its own way

- **Row 2, "one stored draft per node, one server action per step".** Three drafts are stored, not nine: personality and core idea share one, and rule-made nodes store nothing, as row 3 says ("worked out on each read").
- **Row 5, "goes on from the first node with no draft".** A step that failed is not tried again by a reload; it keeps its reason and its button (row 7). Otherwise every reload could pay again.
- **Row 9 for colour.** Before ORV-363 a colour is changed by giving an own colour, or by changing the personality or the competitors' colours. It has no "agree" of its own.
- **"To the Brand Book".** The Brand Book is not a step yet. The run ends at the logo, and the board links to today's guidebook until ORV-361 lands.

## 15. Waits until after the MVP

A run with the page closed; trying again by itself when a limit opens; drafting positioning again for the same answers; choosing which draft is carried forward without agreeing to it; a history of runs. Changed by ADR 0031 (ORV-381, 2026-12-26): drafting positioning again for the same answers is there, on a press of the person.

Confirmation: not confirmed yet; follow-up: the tests of section 13 on PR 1 and PR 2, the `security` review of PR 1, and the check on the preview of PR 1, which settles whether `after` carries a full logo round on Vercel.
