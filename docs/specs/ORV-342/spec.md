---
issue: ORV-342 (https://tpetkaew.atlassian.net/browse/ORV-342)
parent: ORV-339 (https://tpetkaew.atlassian.net/browse/ORV-339), docs/specs/ORV-339/spec.md v1.5
lane: L (the parent's lane; the risk flags this slice carries: a model call, the 16 paid image requests of the evaluation run and the request body's provider object with its data fields; a path under `packages/intent-engine`, the image request and its tests, and the evaluation files)
mode: POC mode short spec (`.claude/skills/ovl/SKILL.md`, section "POC mode"), a slice spec
version: 1.0
---

# ORV-342: the evaluation run of the logo mark node, with the pin on `google-vertex/global` (rows 5 and 8 to 10 of ORV-339)

## Acceptance criteria

Rows 5, 8, 9 and 10 below are copied from `docs/specs/ORV-339/spec.md` v1.5 with their numbers, under the parent's table header. Rows 9 and 10 keep every cell of the parent. Rows 5 and 8 keep every cell of the parent but the changes "Changes from the parent" lists, which come from ADR 0018's addition of 2026-12-07 (ORV-342) and from the card. Tests use fixtures, a fake network and typed or recorded answers; none reaches a model or the internet (ADR 0009 point 8). A cell names a rule for its outcome; the rule is defined once, in the parent's "Rules and bounds" ("How to read the copied rows").

<!-- prettier-ignore -->
| # | Given | When | User sees | Data effect | Check |
| --- | --- | --- | --- | --- | --- |
| 5 | A spy `fetch` and one prompt of frame (a) | One image request is sent (`logo-request-1`) | No UI | One POST to `https://openrouter.ai/api/v1/images`; the body's keys are exactly `model`, `prompt`, `n`, `resolution`, `aspect_ratio`, `provider`, with `google/gemini-nano-banana-2.1`, the prompt, `1`, `"1K"`, `"1:1"` and `{ only: ["google-vertex/global"], allow_fallbacks: false, zdr: true, data_collection: "deny" }`; no `user`, `session_id`, `seed`, `output_format` or `stream`; the key only in the `Authorization` header | `openrouter-image.test.ts` "the request" |
| 8 | The evaluation files of `logo-eval-1` on the branch after the recorder run | `logo-eval.test.ts` runs | No UI | Four cases, E1 to E4, with the frames of the table in `logo-eval-1`; each case's four prompts equal what `logoPromptsOf` gives at the head, so a changed template goes red until the set is run again; four results per case, each with its status, media type, byte count, SHA-256 and cost or null; each result whose request was not answered with a 2xx also carries `httpStatus`, `errorCode` and the cleaned `errorMessage` of ADR 0018's addition of 2026-12-07 (ORV-342), section 4, and a result whose request was answered with a 2xx carries null for all three; each score names a result and carries `scoredBy` `person` or `ai-agent`; the scores hold exactly one score for each result that returned an image and one for each round, so a missing or extra score turns `logo-eval.test.ts` red; no image file in the repo | `logo-eval.test.ts`; `scripts/openrouter-logo-image-record.test.mjs` for the recorder's fields |
| 9 | The recorder run of `logo-eval-1`, after the main session stated its count to the owner | Its first request returns | No UI | The live check of `logo-live-check-1` is recorded as a dated addition to ADR 0018 decision 4 | `grep -n "Live check" docs/adr/0018-image-generation-provider.md` |
| 10 | The scores of the run | The architect records the result | No UI | A dated addition to ADR 0018 decision 2 with the counts of `logo-eval-1`, who scored, and the Thai outcome by the Thai threshold of `logo-eval-1`; ADR 0018's Status becomes accepted only when the tests of rows 1, 2, 4 to 8 and 16 are in `develop` (S1 and S2 merged) and rows 9 and 10 are recorded | `grep -n "Exit test result" docs/adr/0018-image-generation-provider.md`; G3 packet of slice S3 |

### How to read the copied rows

- The rules the rows name are the parent's, each defined once under a heading of its own in the parent's "Rules and bounds": `logo-request-1` (row 5), `logo-eval-1` (rows 8, 9 and 10, with its cases, its recorder, its scores, its Thai threshold and its result), `logo-live-check-1` (row 9). This slice adds no rule. The provider object of row 5 and the three fields of row 8 are ADR 0018's addition of 2026-12-07 (ORV-342), sections 3 and 4; this spec points to them and does not restate their definitions.
- How a refusal is read is ADR 0018's addition of 2026-12-07 (ORV-342), section 4. The engine keeps the one clause `http` with a null cost for every answer that is not a 2xx, so row 5's adapter reads no provider message. A model refusal counts as a draft that did not come back, never as a pass, and the result of row 10 gives its count apart (section 4, "In the result"). Which statuses and messages the rerun must not show is section 3, "What the rerun must show".
- No image file and no key enters the repo: the images go on the contact sheet outside the repo (`logo-eval-1`, "The recorder"), row 8 keeps an image file out of `logo-eval/`, and the cleaned `errorMessage` replaces the key's value by `[key]` (section 4).
- The parent's row 30, the gate, holds for this slice too; it stays in the parent and is not copied here. `DONE` and the cases E1 to E4 are those of the parent's "Acceptance criteria" and `logo-eval-1`.
- Row 5 was walked with PR 282 of slice S1 on the parent's provider object; this slice changes its Data effect cell, so it is walked again here.

## Rows that render nothing

Every row of this slice is an engine, recorder or ADR row proven by a test or a search; nothing in it is reachable by a person (parent `logo-exposure-1`).

- Rows: 5, 8-10

## Why

This is a slice. ORV-339 draws four AI logo drafts inside the frame the board decided and shows the picked one in the guidebook, in four PRs (parent spec, "Slices in build order"): S1, the image job in the engine (merged as PR 282); the evaluation run; S2, the server and the data (ORV-340, PR 284); S3, the screens. This card, ORV-342, is the evaluation run: parent rows 8, 9 and 10, which measure the pinned model on the four cases of `logo-eval-1`, record the live check of `logo-live-check-1` and give ADR 0018 the exit test result its Status waits for (parent row 10). The parent holds rejecting verdicts from round 0 of S1, so this later work runs on a card of its own with this slice spec, as the parent's "Slices in build order" item 2 sets it (ORV-339 comments 11114 and 11115).

The owner gave his go on 2026-12-07 for the 16 image requests of `logo-eval-1`, with himself as the scorer, so the scores carry `scoredBy` `person` (card ORV-342). His words are not copied here: this task had no Jira tool and took the go from its envelope. The go settles the parent's open question 1 for this run in favour of its default.

The first run of the 16 requests, with the parent's body `only: ["google-ai-studio"]`, answered HTTP 404 on every request, with no image and no cost (ADR 0018 addition of 2026-12-07 (ORV-342), section 1, row 1). Two diagnostic requests showed why: the owner's account enforces zero data retention, which removes the AI Studio endpoint, and the model's Vertex endpoint `google-vertex/global` passes routing (section 1, rows 2 and 3; K-0456). The main session ruled to keep the owner's zero data retention setting and move the pin (ORV-342 comment 11128), and the architect recorded that ruling as the addition. It brings three changes to this slice's rows: the provider object of row 5 (section 3), the three fields the recorder keeps on each failed row (section 4), both in row 8, and, from the code review of slice S1 (finding R1-2, on the card), one score for each returned image and one for each round. So row 5 comes back into this slice, and the rerun of the 16 requests tests the pin and the two data fields together (section 3, "The risk, weighed").

Before the rerun the main session states the count to the owner on the card, as `logo-eval-1` "Before any real call" orders for any real call.

Gates. G1 and G2 are the parent's, passed under the owner's POC delegation (ADR 0012 decision 4): the G1 rulings are ORV-339 comment 11110; the G2 rulings, with the tech notes and the design, are comment 11114; the rulings on S1's report, which make the evaluation run a PR of its own on a slice card after the owner's go and his scores, are comment 11115. The pin move is ORV-342 comment 11128 and the ADR addition of 2026-12-07 (ORV-342).

This spec is not a guard on a tool call, so the guard frame does not apply. The test of row 8 checks the evaluation files in the repo; it is a test, not a guard.

### What is real and what is not

- **Real calls, by the main session only:** the rerun makes 16 real paid calls to the pinned model through OpenRouter, run by the main session with the recorder script (manual, outside `pnpm test`, ADR 0009 point 8) after the owner's go and the count stated on the card. No builder, reviewer or test makes a real call.
- **Real once built:** the provider object of row 5 in the engine's request; the recorder's three fields on each failed row; the test of row 8, with its count of scores.
- **One person's reading:** the scores are the owner's reading of the returned images on one contact sheet, `scoredBy` `person`. They are not a measurement and not a panel.
- **Observed, labelled as observed, and nothing beyond it:** ADR 0018's addition of 2026-12-07 (ORV-342), section 5 labels as observed only that an account-level zero data retention setting filters the endpoints of the Image API. That the account allows Safety Retention for Google is an inference; nothing is observed about the training setting or prompt logging. The rest of the live check waits for the rerun and the owner's reading of the settings page (row 9). Nothing in this slice claims a data setting applies beyond that.
- **Not claimed:** that the model draws Thai correctly. Only the Thai outcome by the Thai threshold of `logo-eval-1`, recorded in row 10, may speak to it, and only for the four cases.
- **Nothing reaches a person:** nothing in the product draws a logo for a person until ADR 0018 is accepted (`logo-exposure-1`).
- **Simulated:** nothing in the product. The tests of rows 5 and 8 use a spy `fetch`, typed bodies and the evaluation files, and never call a model.

## Changes from the parent

Each changed cell, with its old text in parent v1.5, its new text here and its source. No other cell of rows 5, 8, 9 and 10 changed.

<!-- prettier-ignore -->
| Row and cell | Old text (parent v1.5) | New text (this spec) | Source |
| --- | --- | --- | --- |
| 5, Data effect | `{ only: ["google-ai-studio"], allow_fallbacks: false }` | `{ only: ["google-vertex/global"], allow_fallbacks: false, zdr: true, data_collection: "deny" }` | ADR 0018 addition of 2026-12-07 (ORV-342), sections 2 and 3 |
| 8, Data effect | (none, after "each with its status, media type, byte count, SHA-256 and cost or null;") | "each result whose request was not answered with a 2xx also carries `httpStatus`, `errorCode` and the cleaned `errorMessage` of ADR 0018's addition of 2026-12-07 (ORV-342), section 4, and a result whose request was answered with a 2xx carries null for all three;" | ADR 0018 addition of 2026-12-07 (ORV-342), section 4 |
| 8, Data effect | (none, after "each score names a result and carries `scoredBy` `person` or `ai-agent`;") | "the scores hold exactly one score for each result that returned an image and one for each round, so a missing or extra score turns `logo-eval.test.ts` red;" | The card ORV-342, finding R1-2 of the code review of slice S1 |
| 8, Check | `logo-eval.test.ts` | `logo-eval.test.ts`; `scripts/openrouter-logo-image-record.test.mjs` for the recorder's fields | ADR 0018 addition of 2026-12-07 (ORV-342), "What the builder changes for this addition" |

The parent takes these cells in its next version, on the branch of slice S3 (ORV-341), where its v1.6 already sits; this task does not edit the parent. With them the parent takes two sentences that the ADR addition's reading table ("How the lines that name `google-ai-studio` or the missing fields read from this date") implies:

- `logo-request-1`, its last sentence. Old: "ADR 0009 point 4's per-request data fields do not exist on this endpoint (K-0073); `logo-live-check-1` covers the account settings." New, proposed: "The `provider` object also sends `zdr: true` and `data_collection: "deny"` (ADR 0018 addition of 2026-12-07 (ORV-342), section 3; K-0456 section 3); prompt logging and Safety Retention for Google stay account settings, which `logo-live-check-1` covers." The same rule's "the one provider with no fallback" reads as `google-vertex/global` (section 2).
- "What is real and what is not", the line on `logo-live-check-1`. Old: "**An inference, checked once on a live call (`logo-live-check-1`):** that the OpenRouter account's privacy settings apply to image calls (ADR 0018 owner question 1, K-0073)." New, proposed: "**Observed for zero retention only, the rest still an inference (`logo-live-check-1`):** an account-level zero data retention setting filters the endpoints of the Image API (ADR 0018 addition of 2026-12-07 (ORV-342), section 5); that the account allows Safety Retention for Google is an inference, and nothing is observed about the training setting or prompt logging until the rerun's live check is recorded (row 9)."

Two more sentences of the parent's `logo-eval-1` say what the changed row 8 now says, and are listed for the parent's next version as my reading, not as a new requirement: "The recorder" lists the fields of `results.json` per request without the three fields of section 4; "Scores" says "one per image", where row 8 now says one for each result that returned an image.

## Modules

From ADR 0018's addition of 2026-12-07 (ORV-342), "What the builder changes for this addition", and the parent's "Slices in build order" item 2:

- `packages/intent-engine/src/openrouter.ts` and `openrouter.test.ts`: `AI_IMAGE_PROVIDERS["logo-image"]` becomes `google-vertex/global`.
- `packages/intent-engine/src/openrouter-image.ts` and `openrouter-image.test.ts` "the request" (row 5): the `provider` object gains `zdr: true` and `data_collection: "deny"`; the body keeps its six top-level keys; how an answer is read does not change.
- `packages/intent-engine/src/business/logo-image.test.ts`: the round's body check pins the same `provider` object.
- `scripts/probe/openrouter-logo-image-record.mjs` and `scripts/openrouter-logo-image-record.test.mjs` (row 8): the three fields of section 4, read in the recorder's own fetch wrapper.
- `packages/intent-engine/src/business/logo-eval.test.ts` (row 8): results that accept the three fields as section 4 sets them, and the count of scores.
- `packages/intent-engine/src/business/logo-eval/cases.json`, `results.json` and `scores.json`: written by the rerun and the owner's scores.
- `docs/adr/0018-image-generation-provider.md`: the two dated additions of rows 9 and 10, by the architect.

Reviews: `security` (the model call and the request body, a path under `packages/intent-engine`, ADR 0015 decision 2), reviewer, qa.

## Out of scope

- S2 (parent rows 11 to 18 and 31, ORV-340) and S3 (parent rows 19 to 29, its own card).
- A clause or a message per kind of refusal in the engine, and any copy key for it: a later card (ADR 0018 addition of 2026-12-07 (ORV-342), section 4).
- The spend cap reservation point, the privacy notice text of section 6, and the owner's other way of section 2 (relaxing the account setting), each a further decision.
- A second evaluation run beyond the rerun of the same 16 requests, and any change of model or template (parent "Out of scope").
- Changing ADR 0018's Status line other than as row 10 states.
- Editing the parent spec, the tech notes or the ADR in this task.
- Everything the parent's "Out of scope" lists.

## Depends on

- `docs/specs/ORV-339/spec.md` v1.5: rows 5, 8, 9 and 10, row 30 (the gate), "Slices in build order" item 2, open question 1; the rules `logo-request-1`, `logo-eval-1`, `logo-live-check-1` and `logo-exposure-1`.
- [ADR 0018](../../adr/0018-image-generation-provider.md), decisions 2 and 4, and its addition of 2026-12-07 (ORV-342), sections 1 to 6, its reading table and "What the builder changes for this addition"; K-0456 (`docs/knowledge/platform/K-0456-gemini-nano-banana-2-1-endpoints-zdr-and-refusals.md`); K-0072 and K-0073, as dated facts the addition reads.
- PR 282 (S1) merged into `develop`: `requestImage`, `logoPromptsOf`, the recorder script and `logo-eval.test.ts` this slice changes.
- ORV-339 comments 11110 (G1), 11114 (G2) and 11115 (the evaluation run as its own PR); ORV-342 comment 11128 (the pin move); the card ORV-342 (the owner's go, finding R1-2).
- ADR 0009 points 4 and 8; ADR 0012 decision 4; ADR 0015 decision 2.
- `scripts/ovl/result-recorder.mjs`: the walk reads this spec's acceptance table and "Rows that render nothing".

## Worked examples

Each line runs from the repo root with `node -e`. Not run: this role has no shell.

WE1. Row 8, the count of scores (R1-2). Inputs: the made-up full run of `packages/intent-engine/src/business/logo-eval.test.ts` lines 204 to 215 (16 results, `http` for E3 variation 3, `ok` for the rest) and the first run's `logo-eval/results.json` (16 results, all `http`). Counts, no rounding. My reading: a round holds a score even when none of its drafts came back. Expected `[{"images":15,"rounds":4},{"images":0,"rounds":4}]`.

```bash
node -e 'const ids=["E1","E2","E3","E4"];const full=ids.flatMap(id=>[0,1,2,3].map(v=>({case:id,variation:v,status:id==="E3"&&v===3?"http":"ok"})));const first=ids.flatMap(id=>[0,1,2,3].map(v=>({case:id,variation:v,status:"http"})));const want=r=>({images:r.filter(x=>x.status==="ok").length,rounds:ids.length});console.log(JSON.stringify([want(full),want(first)]))'
```

WE2. Row 8, the cleaned `errorMessage` of ADR 0018's addition of 2026-12-07 (ORV-342), section 4. Inputs: the model refusal's message of section 1, row 3, "Gemini blocked this request: it was flagged for copyrighted or trademarked material" (83 characters); the same message with a line break and a stand-in key value `sk-or-v1-test` (not a real key); the message four times, joined by line breaks (335 characters after cleaning); a missing field. The cut counts UTF-16 code units, my reading of "characters". Expected `["Gemini blocked this request: it was flagged for copyrighted or trademarked material","Gemini blocked this request: it was flagged for copyrighted or trademarked material [key]",300,null]`.

```bash
node -e 'const key="sk-or-v1-test";const clean=m=>typeof m!=="string"?null:m.replace(/[\u0000-\u001f\u007f]/g," ").replace(/\s+/g," ").split(key).join("[key]").slice(0,300);const m="Gemini blocked this request: it was flagged for copyrighted or trademarked material";console.log(JSON.stringify([clean(m),clean(m+"\n"+key),clean([m,m,m,m].join("\n")).length,clean(undefined)]))'
```

## Changelog

- v1.0 (2026-12-07): first version, task ORV-342-spec. The slice spec of the evaluation run of ORV-339: rows 5, 8, 9 and 10 from the parent spec v1.5 with their numbers, under the parent's table header, first in the file; rows 9 and 10 word for word; row 5 with the provider object of ADR 0018's addition of 2026-12-07 (ORV-342), section 3; row 8 with the recorder's three fields of section 4, the count of scores of finding R1-2, and the recorder's test in its Check. "Rows that render nothing" reads `5, 8-10`; no "Rows per PR" until a PR number exists. No rule added. WE1 and WE2, not run. No Jira tool and no shell in this role: the owner's go, the card and comment 11128 were taken from the envelope's facts. Review downstream: the parent spec's next version on the S3 branch (rows 5 and 8, `logo-request-1`, the "What is real and what is not" line, and `logo-eval-1` "The recorder" and "Scores"); the tech notes `docs/specs/ORV-339/tech.md` lines 239 and 562 (`google-ai-studio`), 501 (the fields of `results.json`) and 508 (one score per image); the builder envelope of this slice, and the `security`, reviewer and qa envelopes of its PR.
