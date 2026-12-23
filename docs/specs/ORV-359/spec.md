---
issue: ORV-359 (https://tpetkaew.atlassian.net/browse/ORV-359)
lane: M
version: 1
mode: POC, short spec
---

# ORV-359: the evaluation recorders can run on the Anthropic Messages API with the owner's own key, on made-up data only

<!-- prettier-ignore -->
| # | Given | When | User sees | Data effect | Check |
| --- | --- | --- | --- | --- | --- |
| 1 | The Anthropic adapter in `scripts/probe/`, a fake `fetch` and the stand-in key `test-key` | One request of each recorder's job (`interpret`, `business-read`, `positioning-draft`) is sent through it | No UI | Exactly one POST to `https://api.anthropic.com/v1/messages`; the key only in the `x-api-key` header; the model is the pinned id mapped by `direct-model-1`; the system prompt, the user message, the job's JSON Schema and `max_tokens` (2000 for `interpret`, 3000 for the other two) are the ones the engine's adapter builds today (`direct-adapter-1`) | `scripts/anthropic-direct.test.mjs` "sends the engine's request" |
| 2 | The same adapter and a fake `fetch` answering 200 with an answer in the shape the tech notes fix | The call returns | No UI | The answer's text is handed to the recorder as `raw`, as `openRouterComplete` hands it today; the answer's `model` and token counts are kept for the summary (`direct-output-1`) | Same file, "returns the text and the usage" |
| 3 | A fake `fetch` answering 429, then 401, then 500, then 200 with more than 65,536 bytes | One call each | No UI | Each call throws; exactly one request each, no retry, no other model, no OpenRouter request (`direct-adapter-1`) | Same file, "a failed answer ends the call" |
| 4 | Each of the three recorders run with no `--provider` flag | The existing recorder tests run | No UI | Behaviour unchanged: every request goes to OpenRouter as today; the existing tests of the three recorders pass without edits to their expected values (`direct-provider-1`) | `scripts/openrouter-interpret-record.test.mjs`, `scripts/openrouter-business-read-record.test.mjs`, `scripts/openrouter-positioning-draft-record.test.mjs` |
| 5 | Each of the three recorders run with `--provider=anthropic --confirm --out <path>`, a fake `fetch` and `ANTHROPIC_API_KEY=test-key` | The recorder runs | No UI | Every request goes to `https://api.anthropic.com/v1/messages`; none goes to OpenRouter's URL; one request per selected case (`direct-provider-1`) | The three recorder test files, "anthropic provider" |
| 6 | A recorder run with `--provider=bedrock`, then with `--provider=` (empty) | The recorder starts | No UI; the run prints `Unknown provider "<value>": use openrouter or anthropic. No call made.` | Exit 1; no request; no file written (`direct-provider-1`) | The three recorder test files, "unknown provider" |
| 7 | A recorder run with `--provider=anthropic --confirm --out <path>` and no `ANTHROPIC_API_KEY`, with `OPENROUTER_API_KEY` set | The recorder starts | No UI; the run prints `ANTHROPIC_API_KEY is not set; no call made.` | Exit 1; no request; no file written; the OpenRouter key never stands in (`direct-key-1`) | The three recorder test files, "anthropic key missing" |
| 8 | A recorder run with `--provider=anthropic` and no `--confirm` (the `interpret` recorder included, which has no `--confirm` today), then with `--confirm` and no `--out` | The recorder starts | No UI; the run prints its bound line (`direct-run-1`), then `The owner has not confirmed the bound and the cost: pass --confirm. No call made.` or `Pass --out <path> for the run summary. No call made.` | Exit 1; no request; no file written | The three recorder test files, "anthropic needs confirm and out" |
| 9 | A recorder run with `--provider=anthropic --cases <ids>` naming one id the set holds, then one it does not hold | The recorder starts | No UI; for the unknown id the run prints `Unknown case "<id>". No call made.` | Known id: exactly one request. Unknown id: exit 1, no request, no file (`direct-run-1`) | The three recorder test files, "case selection" |
| 10 | A run of row 5 with the stand-in key `test-key` | The summary file is written | No UI | The file at `--out` holds the fields of `direct-output-1` and no other; the text `test-key` appears nowhere in it; it holds no `raw`, no case input text and no answer text; the committed set files (`llm-recorded.json`, `business/eval/recorded.json`, `business/positioning-eval/recorded.json`) are not written | The three recorder test files, "summary shape" |
| 11 | Answers whose usage is `{ input_tokens: 1579, output_tokens: 430 }`, then a usage with `output_tokens` missing, then `null`, then the string `"430"` | The summary computes each case's cost | No UI | 7458 for the first (W2); null, never 0, for each of the other three; the run total sums the numbers only and states how many cases are not reported (`direct-cost-1`) | `scripts/anthropic-direct.test.mjs` "computed cost" |
| 12 | The PR head | A test reads every file under `apps/` and `packages/` (the path rule of `direct-scope-1`) | No UI | No such file contains `api.anthropic.com`, `ANTHROPIC_API_KEY` or an import of the adapter module (`direct-scope-1`) | `scripts/anthropic-direct.test.mjs` "recorder only" |
| 13 | The owner confirmed, in a Jira comment on ORV-359, the bound and the estimate of the confirmation run (`direct-run-1`) | The main session hands the run to a builder, who runs the three commands of `direct-run-1` | No UI | Three summary files exist; the builder's report quotes them; a `research` task records, in a knowledge entry, the requested and answered model, the tokens, the computed cost and the outcome per case, with no key, no case text and no answer text (`direct-output-1`) | Owner's Jira comment; the builder's report; the knowledge entry diff; `node scripts/check-knowledge.mjs` |
| 14 | The PR head | The gate runs | No UI | `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm test:scripts && pnpm build` pass; no key, token or email in any changed file; `node scripts/check-knowledge.mjs` passes | Gate output |

Every row above renders nothing. Tests use a fake `fetch` and the stand-in key `test-key`; none reaches a model (ADR 0009 point 8) except the run of row 13. Amounts are US dollars; counted amounts are millionths of a US dollar. Test names are suggestions.

## The whole structure

- **Recorders: 3**, each with a committed evaluation set: `scripts/probe/openrouter-interpret-record.mjs` (9 cases, `CASES` in the script), `scripts/probe/openrouter-business-read-record.mjs` (22 cases, `packages/intent-engine/src/business/eval/cases.json`), `scripts/probe/openrouter-positioning-draft-record.mjs` (18 cases, `packages/intent-engine/src/business/positioning-eval/cases.json`). 49 cases in all.
- **Providers a recorder can choose: 2**, `openrouter` (today, the default) and `anthropic` (new).
- **Rules: 8** (`direct-scope-1`, `direct-key-1`, `direct-adapter-1`, `direct-provider-1`, `direct-model-1`, `direct-cost-1`, `direct-output-1`, `direct-run-1`, which holds the paid run). **Acceptance rows: 14**, none renders a screen. **Rows with a paid call: 1** (row 13). **Open questions: 5.**

## Why

The owner holds an Anthropic API key. ORV-284 row 9 showed that a request through OpenRouter with zero retention on does not reach that key (`is_byok` false, provider Google, K-0412), and ORV-284 tech notes section 4.6 leaves the route to the key as the owner's choice. ORV-359 proposes a narrow way to use the key now: only the three evaluation recorders, which a person runs by hand on the committed made-up cases, may call the Anthropic Messages API directly. The app, staging and production keep calling OpenRouter exactly as ADR 0009 says.

The main session recommends option B of ORV-359 (open question 1), which this spec writes. The owner has not chosen yet; if the owner picks A or C, this spec is replaced, not built.

**Frame.** This is not a hook that judges a tool call's text. `direct-scope-1` and `direct-key-1` are guard rails for agents and people who follow the rules: a test fails when the adapter or the key name appears in app or package code (row 12), and the recorders refuse to call without the key, `--confirm` and `--out` (rows 7, 8). The boundary that keeps the direct path off staging and production is outside the session: the owner keeps `ANTHROPIC_API_KEY` only in the uncommitted `.env.recorder` on the owner's machine and never in a Vercel environment, and the spend limit on the owner's Anthropic account bounds any run (open question 4). Neither is checked by this repo.

**What is real and what is not.** The cases are made up and committed (`direct-scope-1`). The cost in each summary is computed from the answer's token counts and a list price (`direct-cost-1`); it is not the amount Anthropic bills, which only the owner's Anthropic console shows. The run does not measure reading quality beyond what each recorder already reports per case.

## Story

As the owner, I want to run the evaluation sets of `interpret`, `business-read` and `positioning-draft` against Anthropic directly with my own key, on made-up data only, so that I can check the models my analysis jobs use without spending OpenRouter credits and without changing how the app calls a model.

## Rules

Each rule below is the one home of its outcome. Other sections name the rule only.

### direct-scope-1

The direct path exists only for the three recorders of "The whole structure". The adapter module lives under `scripts/probe/`. No file under `apps/` or `packages/` contains `api.anthropic.com`, `ANTHROPIC_API_KEY`, or an import of the adapter. A recorder sends only the cases of its committed set (the files named in "The whole structure"); no flag, argument or environment variable supplies another input. The run is outside `pnpm test` and outside turbo, as each recorder is today.

### direct-key-1

The `anthropic` provider reads its key only from `process.env.ANTHROPIC_API_KEY`, reaching the run only through `node --env-file=.env.recorder`. `.env.*` is ignored by git (`.gitignore` line 9). A missing or empty key ends the run before any request, with the line row 7 quotes. `OPENROUTER_API_KEY` never stands in for it. The key is never printed, logged, written to the summary, or put in a command, a chat or a fixture.

### direct-adapter-1

The adapter is a `Complete` (the engine's type in `packages/intent-engine/src/llm-interpreter.ts`) that sends one request to `https://api.anthropic.com/v1/messages` with the request each engine adapter builds today (`interpretBrief`, `readBusiness`, `draftPositioning`): the same system prompt, user message, JSON Schema held strict, and `max_tokens`. The Anthropic request form for a strict JSON Schema answer and the API version header are the architect's, from a knowledge entry (open question 5). It never retries, never changes model, never calls OpenRouter, aborts at 20 s (`AbortSignal.timeout(20_000)`), reads at most 65,536 bytes of the answer, and throws on any status other than 2xx, on an oversize answer and on an answer with no text. The recorder's handling of a thrown call is unchanged (`raw` null, the run goes on).

### direct-provider-1

Each recorder takes `--provider=openrouter` or `--provider=anthropic`. Without the flag it is `openrouter`, and the recorder behaves exactly as today. Any other value, an empty one included, ends the run before any request with the line row 6 quotes.

### direct-model-1

The Anthropic model id of a run is derived from the job's pinned id in `AI_MODELS` (`packages/intent-engine/src/openrouter.ts`, lines 14, 19 and 21, all `anthropic/claude-sonnet-5.5` on this branch): drop the `anthropic/` prefix and replace each `.` with `-` (W1, `claude-sonnet-5-5`). That this is the id Anthropic's API accepts is our reading, not a fact in any knowledge entry; the knowledge entry of open question 5 confirms it before row 13. A pinned id that does not start with `anthropic/` ends the run before any request. The summary records both the requested id and the `model` the answer reports.

### direct-cost-1

The computed cost of one case, in millionths of a US dollar, is `input_tokens` times the input price plus `output_tokens` times the output price, the prices in US dollars per million tokens, rounded half to even by the engine's `toMicroUsd` (W2). The prices come from a knowledge entry that records Anthropic's list price for the model (open question 5); until that entry exists, estimates in this spec use K-0413's OpenRouter base price for `anthropic/claude-sonnet-5.5`, 2 / 10, labelled as a stand-in. A case whose token counts are missing, null or not numbers has its cost recorded as null, never 0. The summary labels every cost "computed from list price, not billed".

### direct-output-1

The `anthropic` provider writes one JSON summary to the path given by `--out`, with `JSON.stringify`, and nothing else. Its fields, and no others: `provider` (`"anthropic"`), `job`, `requestedModel`, `date`, `priceSource` (the knowledge entry id, or `"stand-in K-0413"`), `cases` (per case: `caseId`, `answeredModel`, `outcome` in the recorder's own words (`ok` or the error kind for `interpret`; `recorded`, `refused (<clause>)` or `no answer` for the other two), `durationMs`, `inputTokens`, `outputTokens`, `costMicroUsd`), `totalMicroUsd` (the sum of the non-null costs) and `notReported` (the count of null costs). It holds no key, no `raw`, no case input text and no answer text. Under the `anthropic` provider the committed set files are never written (open question 2).

### direct-run-1

A run with the `anthropic` provider sends real requests and costs money. It first prints `This run makes <n> calls to <model> on Anthropic directly, one per case, no retry, about <estimate> US dollars (computed, not billed).`, then calls only with `--confirm`, which stands for the owner's Jira confirmation on ORV-359 of that bound and estimate. `--cases <id>,<id>` limits a run to those ids of the set; an id the set does not hold ends the run before any request with the line row 9 quotes.

The one paid run of this story, the confirmation run of row 13: three invocations, one call each, no retry, 20 s abort per call, about 4.0 US cents in all (W3), at most 8 US cents of output tokens (W4) plus input:

```bash
node --env-file=.env.recorder scripts/probe/openrouter-interpret-record.mjs --provider=anthropic --cases row-31 --confirm --out <scratch>/interpret.json
node --env-file=.env.recorder scripts/probe/openrouter-business-read-record.mjs --provider=anthropic --cases en-01 --confirm --out <scratch>/business-read.json
node --env-file=.env.recorder scripts/probe/openrouter-positioning-draft-record.mjs --provider=anthropic --cases en-01 --confirm --out <scratch>/positioning-draft.json
```

`<scratch>` is a folder outside the repo. A run of a whole set (49 calls across the three, about 0.75 US dollars, W5) is not part of this story and needs its own owner confirmation (open question 3).

## Strings

None in the UI. The run's console lines are quoted in rows 6 to 9 and `direct-run-1`; they are developer output, English only, and not in a locale catalog.

## Rules and bounds

- **Delivery.** One PR into `develop` with rows 1 to 12 and 14 and no real call, likely near 400 changed lines; if the builder's estimate is above that, split vertically: PR 1 the adapter and the `interpret` recorder, PR 2 the other two recorders. Then the owner confirms row 13, it runs, and the `research` task records it.
- **ADR.** ADR 0009 point 1 ("One provider: OpenRouter") and its "Not chosen" ("Calling a vendor API directly") need an addition by the architect, saying the recorders alone may call Anthropic directly under this spec's rules, before the PR merges. This spec writes no ADR.
- **Data.** The direct requests carry no zero-retention setting; Anthropic's retention terms for API requests are in no knowledge entry. Only made-up committed cases are sent (`direct-scope-1`), which is why that is acceptable here.
- **Security review.** The diff touches no path of `.claude/rules/security.md`; the main session still sends it to `security`, as it holds a key path and a paid call.

## Out of scope

- Any call from `apps/web`, any server action, staging, production or preview; any change to `openRouterComplete`, `openRouterBody`, `AI_MODELS` or the spend cap.
- Re-recording a committed set from the direct path (open question 2), and any change to a replay test.
- The route of ORV-284 tech notes section 4.6 (the owner's key through OpenRouter).
- Recorders of other jobs (`logo-image`, `logo-vector`).
- Billing reconciliation with the owner's Anthropic console.

## Open questions for the owner (one round, with defaults)

1. **Option A, B or C of ORV-359.** B is the recorder-only direct path this spec writes. A and C are as the issue writes them; this task had no Jira tool, so their text is not copied here. **Default: B, the main session's recommendation; the owner has not chosen.**
2. **May a direct run write a committed set file?** (a) No: the summary only, the sets stay OpenRouter recordings and ORV-284 row 11's model check stays true; (b) yes, behind a further flag, which needs the replay tests to accept the direct model id and an ADR 0009 addition. **Default: (a).**
3. **Per-run bounds.** (a) The confirmation run of `direct-run-1` only (3 calls, about 4.0 US cents, W3); a whole-set run later, each with its own Jira confirmation (49 calls, about 0.75 US dollars, at most about 1.47 by the recorders' own stated maximum, W5); (b) confirm the three whole sets now. **Default: (a).**
4. **Outer bound.** (a) The owner sets a monthly spend limit on the Anthropic account that holds the key before row 13; (b) none. **Default: (a), 5 US dollars, the same figure as the workspace cap (`AI_SPEND_CAP_MICRO_USD`).**
5. **Facts the build needs first.** Anthropic's API id for the pinned model (`direct-model-1`), its list price (`direct-cost-1`), and its request form for a strict JSON Schema answer (`direct-adapter-1`) are in no knowledge entry. (a) A `research` task records them in one knowledge entry before the builder starts; (b) the builder reads Anthropic's docs. **Default: (a).**

## Worked examples

Not run: this task had no shell. Each line runs from the repo root with `node -e`.

W1. `direct-model-1` on the pinned ids copied from `openrouter.ts` lines 14, 19 and 21. Expected `claude-sonnet-5-5,claude-sonnet-5-5,claude-sonnet-5-5`. No rounding.

```bash
node -e 'console.log(["anthropic/claude-sonnet-5.5","anthropic/claude-sonnet-5.5","anthropic/claude-sonnet-5.5"].map(id=>id.replace(/^anthropic\//,"").replace(/\./g,"-")).join())'
```

W2. `direct-cost-1` on the token counts of ORV-284 row 9's real answer (K-0412: `prompt_tokens` 1579, `completion_tokens` 430) at the stand-in price 2 / 10. Expected `7458`, equal to K-0412's 0.007458. Exact integer; no rounding needed.

```bash
node -e 'console.log(1579*2+430*10)'
```

W3. The confirmation run estimate, in millionths: the `interpret` call at K-0412's measured 7458, one `business-read` case at its recorder's stated 0.5 US dollars over 22 cases, one `positioning-draft` case at its recorder's stated 0.18 over 18. Expected `40185`, about 4.0 US cents; `Math.round` on 22727.27 gives 22727.

```bash
node -e 'console.log(7458+Math.round(500000/22)+180000/18)'
```

W4. The output-token ceiling of the confirmation run at the stand-in output price 10: `max_tokens` 2000 (`interpret`, `openrouter.ts` line 144) and 3000 each (`BUSINESS_READ_MAX_TOKENS`, `POSITIONING_DRAFT_MAX_TOKENS`). Expected `80000`, 8 US cents. Exact.

```bash
node -e 'console.log((2000+3000+3000)*10)'
```

W5. A whole-set run of the three recorders: 9 times 7458, plus 0.5 and 0.18 US dollars, then the same with `positioning-draft`'s stated maximum 0.90. Expected `747122 1467122`, about 0.75 and 1.47 US dollars. Exact.

```bash
node -e 'console.log(9*7458+500000+180000, 9*7458+500000+900000)'
```

## Depends on

- [ADR 0009](../../adr/0009-ai-through-openrouter.md): points 1, 2, 4, 8 and "Not chosen"; the additions of 2026-10-30 (the recorder and its key), 2026-11-18 (ORV-281, ORV-284) and 2026-11-21 (ORV-292's set).
- [ORV-284 spec](../ORV-284/spec.md) v1.4: `real-call-1`, `eval-rerecord-1`, row 11; [tech notes](../ORV-284/tech.md) sections 4.5 and 4.6.
- Knowledge: K-0412 (row 9's answer), K-0413 (the stand-in price).
- `.claude/rules/security.md` rules 7, 8 and 12.

## Downstream review if this spec changes

- ADR 0009: the addition named in "Rules and bounds".
- The three recorder scripts and their tests.
- The knowledge entry of open question 5 and the one of row 13.

## Changelog

- v1 (2026-12-23): first version, task ORV-359-spec-1, from the envelope's account of ORV-359 and a read of ORV-284's spec and tech notes, ADR 0009, K-0412, the three recorders, `openrouter.ts` and `.claude/rules/security.md`. No Jira tool and no shell in this task: ORV-359 was not read directly and no worked example was run. Downstream to review: the owner's answers to open questions 1 to 5 and confirmation of row 13; the architect's ADR 0009 addition; the `research` task of open question 5; the builder, `security`, reviewer and qa envelopes.
