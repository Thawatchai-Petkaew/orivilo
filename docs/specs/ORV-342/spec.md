---
issue: ORV-342 (https://tpetkaew.atlassian.net/browse/ORV-342)
parent: ORV-339 (https://tpetkaew.atlassian.net/browse/ORV-339), docs/specs/ORV-339/spec.md v1.5
lane: L (the parent's lane; the risk flags this slice carries: a model call, the 16 paid image requests of the evaluation run and the request body's provider object with its data fields; a path under `packages/intent-engine`, the image request and its tests, and the evaluation files)
mode: POC mode short spec (`.claude/skills/ovl/SKILL.md`, section "POC mode"), a slice spec
version: 1.1
---

# ORV-342: the evaluation run of the logo mark node, with the pin on `google-vertex/global` (rows 4, 5 and 8 to 11 of ORV-339)

## Acceptance criteria

Rows 4, 5, 8, 9, 10 and 11 below are copied from `docs/specs/ORV-339/spec.md` v1.5 with their numbers, under the parent's table header. Rows 9 and 10 keep every cell of the parent. Rows 4, 5, 8 and 11 keep every cell of the parent but the changes "Changes from the parent" lists, which come from ADR 0018's additions of 2026-12-07 (ORV-342) and from the card. Tests use fixtures, a fake network and typed or recorded answers; none reaches a model or the internet (ADR 0009 point 8). A cell names a rule for its outcome; the rule is defined once, in the parent's "Rules and bounds" ("How to read the copied rows").

<!-- prettier-ignore -->
| # | Given | When | User sees | Data effect | Check |
| --- | --- | --- | --- | --- | --- |
| 4 | The pinned `logo-image` model with its price constants; a fixture job whose model has no price constant | `estimateRound` runs (`logo-estimate-1`) for a round of 4 | No UI | 213,600 millionths of a US dollar for the pinned model (W1); the fixture job is refused with the reason `no-price` and no estimate | `logo-image.test.ts` "the estimate" |
| 5 | A spy `fetch` and one prompt of frame (a) | One image request is sent (`logo-request-1`) | No UI | One POST to `https://openrouter.ai/api/v1/images`; the body's keys are exactly `model`, `prompt`, `n`, `resolution`, `aspect_ratio`, `provider`, with `google/gemini-nano-banana-2.1`, the prompt, `1`, `"1K"`, `"1:1"` and `{ only: ["google-vertex/global"], allow_fallbacks: false, zdr: true, data_collection: "deny" }`; no `user`, `session_id`, `seed`, `output_format` or `stream`; the key only in the `Authorization` header | `openrouter-image.test.ts` "the request" |
| 8 | The evaluation files of `logo-eval-1` on the branch after the recorder run | `logo-eval.test.ts` runs | No UI | Four cases, E1 to E4, with the frames of the table in `logo-eval-1`; each case's four prompts equal what `logoPromptsOf` gives at the head, so a changed template goes red until the set is run again; four results per case, each with its status, media type, byte count, SHA-256 and cost or null; each result whose request was not answered with a 2xx also carries `httpStatus`, `errorCode` and the cleaned `errorMessage` of ADR 0018's addition of 2026-12-07 (ORV-342), section 4, and a result whose request was answered with a 2xx carries null for all three; each score names a result and carries `scoredBy` `person` or `ai-agent`; the scores hold exactly one score for each result that returned an image and one for each round, so a missing or extra score turns `logo-eval.test.ts` red; no image file in the repo | `logo-eval.test.ts`; `scripts/openrouter-logo-image-record.test.mjs` for the recorder's fields |
| 9 | The recorder run of `logo-eval-1`, after the main session stated its count to the owner | Its first request returns | No UI | The live check of `logo-live-check-1` is recorded as a dated addition to ADR 0018 decision 4 | `grep -n "Live check" docs/adr/0018-image-generation-provider.md` |
| 10 | The scores of the run | The architect records the result | No UI | A dated addition to ADR 0018 decision 2 with the counts of `logo-eval-1`, who scored, and the Thai outcome by the Thai threshold of `logo-eval-1`; ADR 0018's Status becomes accepted only when the tests of rows 1, 2, 4 to 8 and 16 are in `develop` (S1 and S2 merged) and rows 9 and 10 are recorded | `grep -n "Exit test result" docs/adr/0018-image-generation-provider.md`; G3 packet of slice S3 |
| 11 | A signed-in member, project `DONE` saved, a key set, a fake network with four valid answers, a fake Storage | `drawLogoDrafts({ projectId })` is called | No UI | The call order of `logo-round-1` (W7, last case); one `consume` of `logo-image` before the first `fetch`; the spend check given 213,600; four objects stored under `<workspaceId>/<random id>`; one `logo_round` row (requested 4, returned 4, the estimate, the reported sum, the frame, model id, adapter version, `promptVersion`); four `logo_draft` rows; four `ai_usage` rows with the job `logo-image`; the answer lists the four draft ids | `logo-actions.test.ts` "a round, in order" |

### How to read the copied rows

- The rules the rows name are the parent's, each defined once under a heading of its own in the parent's "Rules and bounds": `logo-estimate-1` (rows 4 and 11), `logo-request-1` (row 5), `logo-eval-1` (rows 8, 9 and 10, with its cases, its recorder, its scores, its Thai threshold and its result), `logo-live-check-1` (row 9), `logo-round-1` (row 11). This slice adds no rule. The provider object of row 5 and the three fields of row 8 are ADR 0018's addition of 2026-12-07 (ORV-342), sections 3 and 4; the figure of rows 4 and 11 is ADR 0018's addition of 2026-12-07 (ORV-342), "decision 2: Exit test result", section 2. This spec points to them and does not restate their definitions.
- How a refusal is read is ADR 0018's addition of 2026-12-07 (ORV-342), section 4. The engine keeps the one clause `http` with a null cost for every answer that is not a 2xx, so row 5's adapter reads no provider message. A model refusal counts as a draft that did not come back, never as a pass, and the result of row 10 gives its count apart (section 4, "In the result"). Which statuses and messages the rerun must not show is section 3, "What the rerun must show".
- No image file and no key enters the repo: the images go on the contact sheet outside the repo (`logo-eval-1`, "The recorder"), row 8 keeps an image file out of `logo-eval/`, and the cleaned `errorMessage` replaces the key's value by `[key]` (section 4).
- The parent's row 30, the gate, holds for this slice too; it stays in the parent and is not copied here. `DONE` and the cases E1 to E4 are those of the parent's "Acceptance criteria" and `logo-eval-1`.
- Row 5 was walked with PR 282 of slice S1 on the parent's provider object; this slice changes its Data effect cell, so it is walked again here.
- Rows 4 and 11 join this slice in v1.1. Row 4 was walked with PR 282 of slice S1 and row 11 with PR 284 of slice S2 (ORV-340), both on the figure 134,400; this slice changes only that figure, so each is walked again here. The cells name the parent's W1 and the parent's `logo-round-1`; until the parent's next version takes the new figures, the parent's W1 and W2 still print the old ones, and this spec's WE3 gives the new figure.
- The abort deadline of a round is 65,320 ms from this slice on (ADR 0018 addition of 2026-12-07 (ORV-342), "decision 2: Exit test result", section 4), proven by the test that pins `LOGO_ROUND_ABORT_MS`; the tech notes name no such test, and the ADR addition's Confirmation line places the abort tests in `logo-image.test.ts` and `logo-actions.test.ts`. No row of this slice names the deadline; the parent's `logo-round-1` step 9 takes it in its next version (WE4).

## Rows that render nothing

Every row of this slice is an engine, server action, recorder or ADR row proven by a test or a search; nothing in it is reachable by a person (parent `logo-exposure-1`).

- Rows: 4-5, 8-11

## Why

This is a slice. ORV-339 draws four AI logo drafts inside the frame the board decided and shows the picked one in the guidebook, in four PRs (parent spec, "Slices in build order"): S1, the image job in the engine (merged as PR 282); the evaluation run; S2, the server and the data (ORV-340, PR 284); S3, the screens. This card, ORV-342, is the evaluation run: parent rows 8, 9 and 10, which measure the pinned model on the four cases of `logo-eval-1`, record the live check of `logo-live-check-1` and give ADR 0018 the exit test result its Status waits for (parent row 10). The parent holds rejecting verdicts from round 0 of S1, so this later work runs on a card of its own with this slice spec, as the parent's "Slices in build order" item 2 sets it (ORV-339 comments 11114 and 11115).

The owner gave his go on 2026-12-07 in the working thread, recorded in ORV-342 comment 11133, word for word: "รันภาพทดสอบ 16 ภาพได้ ผมให้คะแนนเอง" (in English: "You may run the 16 test images; I will score them myself"). So the scores carry `scoredBy` `person`. The go settles the parent's open question 1 for this run in favour of its default. The main session ruled in the same comment that the go covers the rerun of the same 16 requests.

The first run of the 16 requests, with the parent's body `only: ["google-ai-studio"]`, answered HTTP 404 on every request, with no image and no cost (ADR 0018 addition of 2026-12-07 (ORV-342), section 1, row 1). Two diagnostic requests showed why: the owner's account enforces zero data retention, which removes the AI Studio endpoint, and the model's Vertex endpoint `google-vertex/global` passes routing (section 1, rows 2 and 3; K-0456). The main session ruled to keep the owner's zero data retention setting and move the pin (ORV-342 comment 11128), and the architect recorded that ruling as the addition. It brings three changes to this slice's rows: the provider object of row 5 (section 3), the three fields the recorder keeps on each failed row (section 4), both in row 8, and, from the code review of slice S1 (finding R1-2, on the card), one score for each returned image and one for each round. So row 5 comes back into this slice, and the rerun of the 16 requests tests the pin and the two data fields together (section 3, "The risk, weighed").

The rerun returned 14 of the 16 drafts, the other two answered HTTP 402 for the account's credits, and asked whether to draw the two missing drafts first, the owner chose to score the 14, and did (ORV-342 comment 11137).

On that run the architect recorded rows 9 and 10 as ADR 0018's additions of 2026-12-07 (ORV-342), "decision 4: Live check" and "decision 2: Exit test result". The second also decides, from the same run, that the estimate of a round becomes 213,600 millionths (section 2), that the POC keeps no spend cap reservation, with a stated bound (section 3), and that the abort deadline of a round becomes 65,320 ms (section 4). The new estimate changes a figure in parent rows 4 and 11, whose tests change with the constant on this branch, so those two rows join this slice in v1.1.

Before the rerun the main session states the count to the owner on the card, as `logo-eval-1` "Before any real call" orders for any real call.

Gates. G1 and G2 are the parent's, passed under the owner's POC delegation (ADR 0012 decision 4): the G1 rulings are ORV-339 comment 11110; the G2 rulings, with the tech notes and the design, are comment 11114; the rulings on S1's report, which make the evaluation run a PR of its own on a slice card after the owner's go and his scores, are comment 11115. The pin move is ORV-342 comment 11128 and the ADR addition of 2026-12-07 (ORV-342). The go, and the main session's rulings on it, are ORV-342 comment 11133; the owner's choice to score the 14 is comment 11137.

This spec is not a guard on a tool call, so the guard frame does not apply. The test of row 8 checks the evaluation files in the repo; it is a test, not a guard.

### What is real and what is not

- **Real calls, by the main session only:** the rerun made 16 real paid calls to the pinned model through OpenRouter, run by the main session with the recorder script (manual, outside `pnpm test`, ADR 0009 point 8) after the owner's go and the count stated on the card. No builder, reviewer or test makes a real call.
- **Real once built:** the provider object of row 5 in the engine's request; the recorder's three fields on each failed row; the test of row 8, with its count of scores; the estimate constant of rows 4 and 11 and the abort constant.
- **Measured on one run, and labelled so:** the estimate's tokens per image, 1,780, is the highest cost reported for one image on the rerun divided by the output price and rounded up (WE3). It is measured on one run of 14 images from a developer machine, labelled `"measured"` in code, and folds in whatever the reported cost holds beyond output image tokens; it is not a token count read from an answer, and nothing here claims it is exact. The abort's 65,320 ms is twice the slowest request of the same run (WE4), measured from a developer machine, not from a Vercel function.
- **One person's reading:** the scores are the owner's reading of the returned images on one contact sheet, `scoredBy` `person`. They are not a measurement and not a panel.
- **Observed, labelled as observed, and nothing beyond it:** ADR 0018's addition of 2026-12-07 (ORV-342), section 5 labels as observed only that an account-level zero data retention setting filters the endpoints of the Image API. That the account allows Safety Retention for Google is an inference. The live check of row 9 (ADR 0018 addition of 2026-12-07 (ORV-342), "decision 4: Live check") reads "not shown" for training off, Google Safety Retention allowed and prompt logging off, until the owner reads the settings page and the activity record. Nothing in this slice claims a data setting applies beyond that.
- **Not claimed:** that the model draws Thai correctly, or that a round gives four distinct drafts. Only the Thai outcome by the Thai threshold of `logo-eval-1`, recorded in row 10, may speak to Thai, and only for the four cases.
- **Nothing reaches a person:** nothing in the product draws a logo for a person until ADR 0018 is accepted (`logo-exposure-1`).
- **Simulated:** nothing in the product. The tests of rows 4, 5, 8 and 11 use a spy or fake `fetch`, typed bodies, fakes and the evaluation files, and never call a model.

## Changes from the parent

Each changed cell, with its old text in parent v1.5, its new text here and its source. No other cell of rows 4, 5, 8, 9, 10 and 11 changed.

<!-- prettier-ignore -->
| Row and cell | Old text (parent v1.5) | New text (this spec) | Source |
| --- | --- | --- | --- |
| 4, Data effect | "134,400 millionths of a US dollar for the pinned model (W1)" | "213,600 millionths of a US dollar for the pinned model (W1)" | ADR 0018 addition of 2026-12-07 (ORV-342), "decision 2: Exit test result", section 2 |
| 5, Data effect | `{ only: ["google-ai-studio"], allow_fallbacks: false }` | `{ only: ["google-vertex/global"], allow_fallbacks: false, zdr: true, data_collection: "deny" }` | ADR 0018 addition of 2026-12-07 (ORV-342), sections 2 and 3 |
| 8, Data effect | (none, after "each with its status, media type, byte count, SHA-256 and cost or null;") | "each result whose request was not answered with a 2xx also carries `httpStatus`, `errorCode` and the cleaned `errorMessage` of ADR 0018's addition of 2026-12-07 (ORV-342), section 4, and a result whose request was answered with a 2xx carries null for all three;" | ADR 0018 addition of 2026-12-07 (ORV-342), section 4 |
| 8, Data effect | (none, after "each score names a result and carries `scoredBy` `person` or `ai-agent`;") | "the scores hold exactly one score for each result that returned an image and one for each round, so a missing or extra score turns `logo-eval.test.ts` red;" | The card ORV-342, finding R1-2 of the code review of slice S1 |
| 8, Check | `logo-eval.test.ts` | `logo-eval.test.ts`; `scripts/openrouter-logo-image-record.test.mjs` for the recorder's fields | ADR 0018 addition of 2026-12-07 (ORV-342), "What the builder changes for this addition" |
| 11, Data effect | "the spend check given 134,400" | "the spend check given 213,600" | ADR 0018 addition of 2026-12-07 (ORV-342), "decision 2: Exit test result", section 2 |

The parent takes these cells in its next version, on the branch of slice S3 (ORV-341), where its v1.6 already sits; this task does not edit the parent. With them the parent takes two sentences that the ADR addition's reading table ("How the lines that name `google-ai-studio` or the missing fields read from this date") implies:

- `logo-request-1`, its last sentence. Old: "ADR 0009 point 4's per-request data fields do not exist on this endpoint (K-0073); `logo-live-check-1` covers the account settings." New, proposed: "The `provider` object also sends `zdr: true` and `data_collection: "deny"` (ADR 0018 addition of 2026-12-07 (ORV-342), section 3; K-0456 section 3); prompt logging and Safety Retention for Google stay account settings, which `logo-live-check-1` covers." The same rule's "the one provider with no fallback" reads as `google-vertex/global` (section 2).
- "What is real and what is not", the line on `logo-live-check-1`. Old: "**An inference, checked once on a live call (`logo-live-check-1`):** that the OpenRouter account's privacy settings apply to image calls (ADR 0018 owner question 1, K-0073)." New, proposed: "**Observed for zero retention only, the rest still an inference (`logo-live-check-1`):** an account-level zero data retention setting filters the endpoints of the Image API (ADR 0018 addition of 2026-12-07 (ORV-342), section 5); that the account allows Safety Retention for Google is an inference, and the live check of 2026-12-07 reads "not shown" for training off, Google Safety Retention allowed and prompt logging off until the owner reads them (ADR 0018 addition of 2026-12-07 (ORV-342), "decision 4: Live check")."

Two more sentences of the parent's `logo-eval-1` say what the changed row 8 now says, and are listed for the parent's next version as my reading, not as a new requirement: "The recorder" lists the fields of `results.json` per request without the three fields of section 4; "Scores" says "one per image", where row 8 now says one for each result that returned an image.

From the ADR addition's list for the product role ("What the builder and the product role change for this addition"), the parent's next version also takes, each with its source in ADR 0018 addition of 2026-12-07 (ORV-342), "decision 2: Exit test result":

- `logo-estimate-1`, the tokens per image. Old: "1,120 tokens per 1K image, K-0074, inference". New: "1,780, measured on one run (ADR 0018 addition of 2026-12-07 (ORV-342), decision 2)" (section 2).
- `logo-round-1` step 9, the abort. Old: "abort at 60 seconds, with a `maxDuration` of 90 seconds on the route, until the evaluation run measures four parallel requests; then the abort is twice the slowest measured request, kept below `maxDuration` (ADR 0018 decision 4)". New: the abort at 65,320 ms, twice the slowest measured request, measured; `maxDuration` 90 seconds unchanged (section 4).
- Row 20, User sees, the estimate copy: "$0.13" and "US$0.13" become "$0.21" and "US$0.21"; the note's words ("It leaves out the charge for the request text, which the provider does not list.") get new words in both locales from the designer, since the estimate now folds in the input charge measured on one run; row 22 shows the same two keys (section 2, "The note beside the estimate").
- W1. Old expected: `134400 537600 0.1344 0.5376 20 8 $0.13 US$0.13`. New expected: `213600 854400 0.2136 0.8544 20 8 $0.21 US$0.21`.
- W2. Old inputs: the estimate 134,400, month totals 4,865,600, 4,865,601, 5,000,000 and 0. New inputs: the estimate 213,600, month totals 4,786,400, 4,786,401, 5,000,000 and 0. The expected `run refused refused run` does not change.
- `logo-eval-1`, the table's column "Estimate, US dollars" (0.1344 a round, 0.5376 in total) and "Before any real call" (about 0.54 US dollars). My decision as the product role, which the ADR addition leaves to it: they stay as the estimate quoted for this run, and the parent's next version adds that a later run quotes 213,600 a round and 854,400 for 16 requests.
- My addition, not in the ADR addition's list: parent row 12, Given, "a total of 4,865,601 (W2)" becomes "a total of 4,786,401 (W2)", to stay with W2's new boundary (the builder's change to `logo-actions.test.ts`, W2, in the ADR addition's list). Row 12 is not copied into this slice.

## Modules

From ADR 0018's additions of 2026-12-07 (ORV-342), "What the builder changes for this addition" and "What the builder and the product role change for this addition", and the parent's "Slices in build order" item 2:

- `packages/intent-engine/src/openrouter.ts` and `openrouter.test.ts`: `AI_IMAGE_PROVIDERS["logo-image"]` becomes `google-vertex/global`; `AI_IMAGE_PRICES["logo-image"].tokensPerImage` becomes 1,780 with `tokensPerImageIs` `"measured"` (T10).
- `packages/intent-engine/src/openrouter-image.ts` and `openrouter-image.test.ts` "the request" (row 5): the `provider` object gains `zdr: true` and `data_collection: "deny"`; the body keeps its six top-level keys; how an answer is read does not change.
- `packages/intent-engine/src/business/logo-image.ts` and `logo-image.test.ts`: `LOGO_ROUND_ABORT_MS` becomes 65,320; "the estimate" (row 4) pins 213,600 a round; the round's body check pins the same `provider` object.
- `apps/web/app/business/logo-actions.test.ts` "a round, in order" (row 11): the spend check given 213,600; the abort 65,320; W2's totals.
- `scripts/probe/openrouter-logo-image-record.mjs` and `scripts/openrouter-logo-image-record.test.mjs` (row 8): the three fields of section 4, read in the recorder's own fetch wrapper.
- `packages/intent-engine/src/business/logo-eval.test.ts` (row 8): results that accept the three fields as section 4 sets them, and the count of scores.
- `packages/intent-engine/src/business/logo-eval/cases.json`, `results.json` and `scores.json`: written by the rerun and the owner's scores.
- `docs/adr/0018-image-generation-provider.md`: the two dated additions of rows 9 and 10, by the architect.

Reviews: `security` (the model call and the request body, a path under `packages/intent-engine`, ADR 0015 decision 2), reviewer, qa.

## Out of scope

- S2 (parent rows 12 to 18 and 31, ORV-340; row 11 is walked again here for its figure only) and S3 (parent rows 19 to 29, its own card), with row 20's estimate copy and its note's new words.
- A clause or a message per kind of refusal in the engine, and any copy key for it: a later card (ADR 0018 addition of 2026-12-07 (ORV-342), section 4).
- Reopening the spend cap reservation point, which ADR 0018's addition of 2026-12-07 (ORV-342), "decision 2: Exit test result", section 3 decides for the POC and reopens by a further addition; the privacy notice text of section 6 of the pin addition, and the owner's other way of its section 2 (relaxing the account setting), each a further decision.
- A second evaluation run beyond the rerun of the same 16 requests, drawing the two drafts that did not come back, and any change of model or template (parent "Out of scope").
- Changing ADR 0018's Status line other than as row 10 states.
- Editing the parent spec, the tech notes, the design or the ADRs in this task.
- Everything the parent's "Out of scope" lists.

## Depends on

- `docs/specs/ORV-339/spec.md` v1.5: rows 4, 5, 8, 9, 10 and 11, row 30 (the gate), "Slices in build order" item 2, open question 1, W1 and W2; the rules `logo-estimate-1`, `logo-request-1`, `logo-round-1`, `logo-eval-1`, `logo-live-check-1` and `logo-exposure-1`.
- [ADR 0018](../../adr/0018-image-generation-provider.md), decisions 2 and 4; its addition of 2026-12-07 (ORV-342), sections 1 to 6, its reading table and "What the builder changes for this addition"; its addition of 2026-12-07 (ORV-342), "decision 4: Live check"; its addition of 2026-12-07 (ORV-342), "decision 2: Exit test result", sections 1 to 5 and "What the builder and the product role change for this addition"; K-0456 (`docs/knowledge/platform/K-0456-gemini-nano-banana-2-1-endpoints-zdr-and-refusals.md`); K-0072, K-0073 and K-0074, as dated facts the additions read.
- PR 282 (S1) and PR 284 (S2) merged into `develop`: `requestImage`, `estimateRound`, `logoPromptsOf`, the recorder script, `logo-eval.test.ts` and `drawLogoDrafts` with its tests, which this slice changes.
- ORV-339 comments 11110 (G1), 11114 (G2) and 11115 (the evaluation run as its own PR); ORV-342 comments 11128 (the pin move), 11133 (the owner's go and the main session's three rulings), 11134 (the rerun's report) and 11137 (the owner scored the 14); the card ORV-342 (finding R1-2).
- ADR 0009 points 4 and 8; ADR 0012 decision 4; ADR 0015 decision 2.
- `scripts/ovl/result-recorder.mjs`: the walk reads this spec's acceptance table and "Rows that render nothing".

## Worked examples

Each line runs from the repo root with `node -e`. WE1 and WE2 were run by the main session on 2026-12-07 and printed the expected output. WE3 and WE4 are not run: this role has no shell.

WE1. Row 8, the count of scores (R1-2). Inputs: the made-up full run of `packages/intent-engine/src/business/logo-eval.test.ts` lines 204 to 215 (16 results, `http` for E3 variation 3, `ok` for the rest) and the first run's `logo-eval/results.json` (16 results, all `http`). Counts, no rounding. A round holds a score even when none of its drafts came back, as the main session ruled (ORV-342 comment 11133). Expected `[{"images":15,"rounds":4},{"images":0,"rounds":4}]`.

```bash
node -e 'const ids=["E1","E2","E3","E4"];const full=ids.flatMap(id=>[0,1,2,3].map(v=>({case:id,variation:v,status:id==="E3"&&v===3?"http":"ok"})));const first=ids.flatMap(id=>[0,1,2,3].map(v=>({case:id,variation:v,status:"http"})));const want=r=>({images:r.filter(x=>x.status==="ok").length,rounds:ids.length});console.log(JSON.stringify([want(full),want(first)]))'
```

WE2. Row 8, the cleaned `errorMessage` of ADR 0018's addition of 2026-12-07 (ORV-342), section 4. Inputs: the model refusal's message of section 1, row 3, "Gemini blocked this request: it was flagged for copyrighted or trademarked material" (83 characters); the same message with a line break and a stand-in key value `sk-or-v1-test` (not a real key); the message four times, joined by line breaks (335 characters after cleaning); a missing field. The cut counts UTF-16 code units, as the main session ruled (ORV-342 comment 11133). Expected `["Gemini blocked this request: it was flagged for copyrighted or trademarked material","Gemini blocked this request: it was flagged for copyrighted or trademarked material [key]",300,null]`.

```bash
node -e 'const key="sk-or-v1-test";const clean=m=>typeof m!=="string"?null:m.replace(/[\u0000-\u001f\u007f]/g," ").replace(/\s+/g," ").split(key).join("[key]").slice(0,300);const m="Gemini blocked this request: it was flagged for copyrighted or trademarked material";console.log(JSON.stringify([clean(m),clean(m+"\n"+key),clean([m,m,m,m].join("\n")).length,clean(undefined)]))'
```

WE3. Rows 4 and 11, the new estimate of a round (ADR 0018 addition of 2026-12-07 (ORV-342), "decision 2: Exit test result", section 2). Inputs: the reported costs of `packages/intent-engine/src/business/logo-eval/results.json` (the highest is 53,378 millionths, line 100), the output price of 30 millionths per token (ADR 0018 decision 4, K-0074), a round of 4 requests. The tokens per image are rounded up to a whole token; the round is an integer in millionths, no rounding; the display rounds by `Intl.NumberFormat` to two decimals (0.2136 to 0.21). Expected `53378 1780 213600 $0.21 US$0.21`, which is 4 x 1,780 x 30 = 213,600, shown as "$0.21" in English and "US$0.21" in Thai.

```bash
node -e 'const r=require("./packages/intent-engine/src/business/logo-eval/results.json");const hi=Math.max(...r.filter(x=>x.costMicroUsd!==null).map(x=>x.costMicroUsd));const t=Math.ceil(hi/30);const e=4*t*30;const f=l=>new Intl.NumberFormat(l,{style:"currency",currency:"USD"}).format(e/1e6);console.log(hi,t,e,f("en-US"),f("th-TH"))'
```

WE4. The abort deadline of a round (ADR 0018 addition of 2026-12-07 (ORV-342), "decision 2: Exit test result", section 4). Inputs: the time taken by each request of `packages/intent-engine/src/business/logo-eval/results.json` that returned an image (the slowest is 32,660 ms, line 88; the two 402 answers are left out, as section 4 leaves them out), `maxDuration` 90 seconds less the 20 seconds of the tech notes, section 6.5. Integers in milliseconds, no rounding. Expected `32660 65320 true`.

```bash
node -e 'const r=require("./packages/intent-engine/src/business/logo-eval/results.json");const slow=Math.max(...r.filter(x=>x.status==="ok").map(x=>x.ms));const a=2*slow;console.log(slow,a,a<=(90-20)*1000)'
```

## Changelog

- v1.0 (2026-12-07): first version, task ORV-342-spec. The slice spec of the evaluation run of ORV-339: rows 5, 8, 9 and 10 from the parent spec v1.5 with their numbers, under the parent's table header, first in the file; rows 9 and 10 word for word; row 5 with the provider object of ADR 0018's addition of 2026-12-07 (ORV-342), section 3; row 8 with the recorder's three fields of section 4, the count of scores of finding R1-2, and the recorder's test in its Check. "Rows that render nothing" reads `5, 8-10`; no "Rows per PR" until a PR number exists. No rule added. WE1 and WE2, not run. No Jira tool and no shell in this role: the owner's go, the card and comment 11128 were taken from the envelope's facts. Review downstream: the parent spec's next version on the S3 branch (rows 5 and 8, `logo-request-1`, the "What is real and what is not" line, and `logo-eval-1` "The recorder" and "Scores"); the tech notes `docs/specs/ORV-339/tech.md` lines 239 and 562 (`google-ai-studio`), 501 (the fields of `results.json`) and 508 (one score per image); the builder envelope of this slice, and the `security`, reviewer and qa envelopes of its PR.
- v1.1 (2026-12-07): task ORV-342-spec-v1-1, after ADR 0018's addition of 2026-12-07 (ORV-342), "decision 2: Exit test result". Parent rows 4 and 11 join the slice with the estimate 213,600 (1,780 tokens per image, measured on one run of 14 images); "Rows that render nothing" reads `4-5, 8-11`; the abort of a round is 65,320 ms from this slice on; the owner's go is quoted word for word (ORV-342 comment 11133), with the main session's three rulings replacing my readings in Why, WE1 and WE2; the rerun's 14 of 16 drafts and the owner's scores of the 14 (comment 11137); the live check's "not shown" in "What is real and what is not"; WE1 and WE2 marked as run by the main session; WE3 (the estimate) and WE4 (the abort) added, not run. No rule added. Review downstream: the parent spec's next version on the S3 branch (rows 4, 11, 12 and 20, `logo-estimate-1`, `logo-round-1` step 9, `logo-eval-1`'s estimate lines, W1 and W2); `docs/specs/ORV-339/design.md` line 158 and the copy key `business.logoMark.estimateNote` (the designer); `docs/specs/ORV-340/spec.md` lines 18 and 19 (rows 11 and 12 at 134,400 and 4,865,601); the tech notes sections 5.1, 5.2, 6.5, T4, T10, T11 and W-T2; ADR 0015 lines 135, 137 and 139; the builder envelope of this slice, and the `security`, reviewer and qa envelopes of its PR.
