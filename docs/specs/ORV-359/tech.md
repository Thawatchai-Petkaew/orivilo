---
issue: ORV-359 (https://tpetkaew.atlassian.net/browse/ORV-359)
spec: docs/specs/ORV-359/spec.md v1.1
adr: docs/adr/0009-ai-through-openrouter.md, addition of 2026-12-23 (ORV-359), proposed
version: 1.1
task: ORV-359-architect-2
author: architect
date: 2026-12-23
---

# ORV-359 tech notes: a recorder-only adapter for the Anthropic Messages API

These notes turn the spec's rules (`direct-scope-1`, `direct-key-1`, `direct-adapter-1`, `direct-provider-1`, `direct-model-1`, `direct-cost-1`, `direct-output-1`, `direct-run-1`) into a design a builder can follow. They rest on K-0457 (0.8, Anthropic's own docs, read 2026-12-23), K-0412 and K-0413, ADR 0009 and its additions, `.claude/rules/security.md`, and the code on this branch at `a542855`: the three recorders under `scripts/probe/`, `packages/intent-engine/src/openrouter.ts`, `llm-interpreter.ts` and `money.ts`.

Open question 5 of the spec is answered by K-0457, the request headers included (K-0457, "Request headers for a direct call"). Open questions 1 to 4 stay on their defaults until the owner answers. The ADR 0009 addition these notes need is written as proposed, for the owner's G2.

## 1. Decisions in short

| Point                                 | Choice                                                                                                                                                                                 | Section |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Model of this story's runs            | `claude-sonnet-5-5`, the Messages API id that matches the app's pin `anthropic/claude-sonnet-5.5` for all three jobs (K-0457). A run may name another of the three ids with `--model`  | 4, 5    |
| Ids a run may request                 | Three, closed: `claude-sonnet-5-5`, `claude-opus-5-5`, `claude-haiku-5-5`. Opus and Haiku are reached only through `--model`, for a later comparison run; this story runs none on them | 4       |
| Request form for a strict JSON answer | `output_config.format` = `{ type: "json_schema", schema }`, no beta header (K-0457)                                                                                                    | 3.1     |
| API version header                    | `anthropic-version: 2026-10-21`, the value in K-0457's sample request                                                                                                                  | 3.1     |
| Key header                            | `x-api-key`, as the spec's row 1 has it. K-0457 lines 91-92 record it as the legacy header beside `Authorization: Bearer`, either one accepted, only one sent                          | 3.1     |
| Workspace header                      | `anthropic-workspace-id` from the optional `ANTHROPIC_WORKSPACE_ID` in `.env.recorder`, sent only when set, for an organization-scoped key (K-0457 line 93)                            | 3.1, 5  |
| Stop reason                           | Read from the answer's `stop_reason`, passed with the usage and written per case as `stopReason`; never acted on (`direct-adapter-1`, `direct-output-1`)                               | 3.2, 6  |
| List prices                           | From K-0457, held as integers in millionths of a US dollar per million tokens; `priceSource` is `"K-0457"`                                                                             | 7       |
| What 5.5 models do not give           | No `schema_enforcement_failed`, no guaranteed `enum` case, an optional property may be skipped (K-0457). The engine's own checks stay the judge; no new handling in the adapter        | 8       |
| Where the code lives                  | One new module `scripts/probe/anthropic-direct.mjs`, its test `scripts/anthropic-direct.test.mjs`, and a small change to each recorder. Nothing under `apps/` or `packages/` changes   | 2       |
| ADR                                   | ADR 0009, addition of 2026-12-23 (ORV-359), proposed: the recorders alone may call Anthropic directly; the app, staging and production keep OpenRouter                                 | 10      |

## 2. Shape and impact list

```
scripts/probe/anthropic-direct.mjs           new: adapter, model mapping, prices, cost, argument parsing, summary
scripts/probe/openrouter-interpret-record.mjs         + argv, + --provider branch
scripts/probe/openrouter-business-read-record.mjs     + --provider branch
scripts/probe/openrouter-positioning-draft-record.mjs + --provider branch
scripts/anthropic-direct.test.mjs            new: rows 1 to 3, 11, 12, 16
scripts/openrouter-*-record.test.mjs (3)     + rows 5 to 10 and 15, existing tests unchanged (row 4)
```

Impact list:

- **Contracts.** None changes. `Complete`, `openRouterComplete`, `openRouterBody`, `AI_MODELS`, `toMicroUsd`, `readBounded` and the spend cap are read, not edited. The adapter imports `toMicroUsd`, `readBounded` and `BodyTooLargeError` from the engine's index, the way the recorders already import the engine through `ts-resolve-hook.mjs`. The direction is `scripts` to `packages`, never back (`direct-scope-1`).
- **Committed sets.** `llm-recorded.json`, `business/eval/recorded.json` and `business/positioning-eval/recorded.json` are not written under the `anthropic` provider (`direct-output-1`, open question 2 default (a)). Their replay tests and ORV-284 row 11's model check do not change.
- **CI.** `pnpm test:scripts` (`node --test scripts/*.test.mjs ...`) picks up the new test file by its glob. No workflow file changes. CI holds no Anthropic key and needs none: every test uses a fake `fetch` and `test-key`.
- **Environment.** `ANTHROPIC_API_KEY`, and `ANTHROPIC_WORKSPACE_ID` when the owner's key is organization-scoped, exist only in the owner's uncommitted `.env.recorder`. Neither is ever added to Vercel, `.env.local`, `turbo.json`'s env lists or any workflow.
- **ADR 0009.** One proposed addition (section 10).

## 3. The adapter (`direct-adapter-1`)

`anthropicComplete({ apiKey, workspaceId, model, fetch, signal, maxTokens, onAnswer })` returns a `Complete` (`llm-interpreter.ts`, `(request: { system, user, schemaName, schema }) => Promise<string>`). The recorder passes it where it passes `openRouterComplete` today, so each job's engine adapter (`interpretBrief` through `llmInterpreter`, `readBusiness`, `draftPositioning`) builds the system prompt, user message and schema exactly as it does for OpenRouter.

### 3.1 The request

One `fetch` per call, `POST https://api.anthropic.com/v1/messages`, headers:

| Header                   | Value                                                     | Source                                                                                 |
| ------------------------ | --------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `x-api-key`              | the key                                                   | spec row 1; K-0457 lines 91-92, the legacy key header, sent instead of `Authorization` |
| `anthropic-workspace-id` | `ANTHROPIC_WORKSPACE_ID`, only when it is set (section 5) | K-0457 line 93: required with an organization-scoped key, may be left out otherwise    |
| `anthropic-version`      | `2026-10-21`                                              | K-0457, the structured outputs sample and the API versions page                        |
| `content-type`           | `application/json`                                        | K-0457, the structured outputs sample                                                  |

- Exactly one key header: `x-api-key`. No `Authorization` header is sent; K-0457 line 92 says "Send only one."
- `anthropic-workspace-id` is absent when `workspaceId` is `undefined`, never sent empty. A workspace-scoped key (K-0457 line 93) needs no value, so the owner leaves the variable out. With an organization-scoped key and no value, Anthropic answers 400 (`invalid_request_error`), which the adapter reports as `Anthropic answered 400.` (section 3.3), with no tokens spent.
- The workspace id is not a credential, but it names the owner's account: it is treated like the key in every output (never printed, logged, written to the summary or put in an error message).

Body, built before the `try` so a throw while building sends nothing:

```json
{
  "model": "<the mapped id, section 4>",
  "max_tokens": 2000,
  "system": "<request.system>",
  "messages": [{ "role": "user", "content": "<request.user>" }],
  "output_config": { "format": { "type": "json_schema", "schema": "<request.schema>" } }
}
```

- `max_tokens` is the recorder's: 2000 for `interpret` (the default `openRouterComplete` uses), `BUSINESS_READ_MAX_TOKENS` and `POSITIONING_DRAFT_MAX_TOKENS` (3000) for the other two.
- `request.schemaName` is not sent: `output_config.format` has only `type` and `schema` (K-0457). The schema is the engine's strict one (`strictJsonSchema`), sent as it is.
- No `temperature`, `top_p` or `top_k`: under `anthropic-version: 2026-10-21` each returns 400 on every model (K-0457, "What 2026-10-21 changes in Messages"). The engine sends none today.
- No `stream`, no `tools`, no `citations` (400 with `output_config.format`, K-0457), no prefill, no `inference_geo` (default global routing at list price, K-0457), no beta header.
- No retention setting. The Messages API request carries no equivalent of OpenRouter's `zdr`, and Anthropic's retention terms are in no knowledge entry. Acceptable only because the cases are made up and committed (`direct-scope-1`; ADR 0009 addition, "Data").
- `signal` is `AbortSignal.timeout(20_000)`, made per call by the recorder, as today.

### 3.2 The answer

The adapter reads the body with the engine's `readBounded(body, 65_536)` and parses it as JSON. It reads four things and nothing else:

- **Text.** The `text` of the first element of `content` whose `type` is `"text"`. K-0457: "Claude returns JSON that follows your schema in the response's text content block." That string is returned as `raw`, as `openRouterComplete` returns `choices[0].message.content`.
- **Answered model.** `body.model` when it is a string, else `null`. That the answer carries `model` is our reading of the Messages API answer, not a line of K-0457; a missing field gives `answeredModel: null` in the summary and no failure. The adapter does not refuse a different model: the request names one fixed id and Anthropic does not route between models, so the check `pinnedModel` makes for OpenRouter has no counterpart here. The summary shows both ids (`direct-model-1`).
- **Stop reason.** `body.stop_reason` when it is a string, else `null`. It is passed on for the summary only (`direct-adapter-1`): the adapter returns or throws exactly as it would without it, and the engine's checks stay the judge of the text. K-0457 lists eight values (`end_turn`, `max_tokens`, `refusal` and others); the adapter does not check the value against that list, so a value not in it is still written as it came. It shows a truncated (`max_tokens`) or refused (`refusal`) answer apart from a schema miss.
- **Usage.** `usage.input_tokens` and `usage.output_tokens` as they are, whatever their type. The cost function judges them (section 7). K-0457 lists 10 usage fields and no cost field; the others are not read.

`onAnswer({ answeredModel, stopReason, inputTokens, outputTokens })` is called exactly once for every request that got a 2xx answer whose body parsed, before the call returns or throws on missing text, so an answer that fails later still has its tokens counted. It is not called when `fetch` was never invoked, on a non-2xx status, on an oversize body or on a body that is not JSON: those cases have no usage to report, and the summary records `null` for `answeredModel`, `stopReason`, the tokens and the cost of that case, and the null cost counts in `notReported`.

### 3.3 Failures

Each throws an `Error` whose message names the class only, never the key, the body or the answer text:

| Case                                      | Message                                                                                                                                     |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| status not 2xx (429, 401, 500, any)       | `Anthropic answered <status>.`                                                                                                              |
| body over 65,536 bytes                    | `Anthropic answered with more than 65536 bytes.` (the engine's `BodyTooLargeError` is caught and replaced, since its text names OpenRouter) |
| body not JSON                             | `Anthropic answered with a body that is not JSON.`                                                                                          |
| no text block, or its `text` not a string | `Anthropic returned no text.`                                                                                                               |
| abort at 20 s                             | the `fetch` rejection, rethrown as it is                                                                                                    |

No error body is read on a non-2xx status: the status is enough for the recorder's outcome, and nothing from the body can reach a log. No retry, no second model, no OpenRouter request in any branch. The recorder's handling of a thrown call is unchanged: `raw` stays `null` and the run goes on to the next case.

`stop_reason` is read and passed with the usage (section 3.2), never acted on. A truncated (`max_tokens`) or refused (`refusal`) answer still reaches the engine's checks, which refuse it and give the recorder its usual outcome; the summary's `stopReason` tells the reader why (`direct-output-1`). The OpenRouter path is unchanged and still does not read `finish_reason`.

## 4. Model mapping (`direct-model-1`)

`anthropicModel(pinned)` gives the requested id of a run without `--model` (the flag is section 5, step 2 and 3):

1. `pinned` must start with `anthropic/`. Else the run ends before any request with `Model "<pinned>" is not an Anthropic model. No call made.` and exit 1.
2. Drop the prefix and replace each `.` with `-` (spec W1).
3. The result must be one of the three ids K-0457 records. Else the run ends the same way with `Model "<pinned>" has no Anthropic id in K-0457. No call made.` and exit 1.

| App pin (`AI_MODELS`, OpenRouter) | Messages API id     | K-0457 status   | Used in this story                                                                     |
| --------------------------------- | ------------------- | --------------- | -------------------------------------------------------------------------------------- |
| `anthropic/claude-sonnet-5.5`     | `claude-sonnet-5-5` | Active (legacy) | Yes: `interpret`, `business-read`, `positioning-draft` all pin it                      |
| `anthropic/claude-opus-5.5`       | `claude-opus-5-5`   | Active (legacy) | No. Reached only with `--model=claude-opus-5-5` or `--model=claude-haiku-5-5` (row 15) |
| `anthropic/claude-haiku-5.5`      | `claude-haiku-5-5`  | Active (latest) | No. Reached only with `--model=claude-opus-5-5` or `--model=claude-haiku-5-5` (row 15) |

Step 3 is the closed list of `direct-model-1`, with the two lines row 16 quotes. It means a future pin such as `anthropic/claude-sonnet-5.6` cannot reach a direct call with no price in the table (section 7) and no knowledge entry behind it; adding an id is a change to this table, the price table, K-0457 and the spec's rows 15 and 16 together. The `--model` flag checks its value against the same three ids (section 5), so both ways to name a model share one list, exported once from the module.

The matching of OpenRouter's slugs to Anthropic's ids is by name; K-0457 labels it our reading, and the equal list prices in K-0413 and K-0457 support it. Row 13's summary shows the answered `model` for the one id this story calls.

**Why Sonnet 5.5 and not 5.6.** K-0457 marks Sonnet 5.5 and Opus 5.5 "Active (legacy)" (retirement not sooner than 2027-09-28 and 2027-09-22) and names Sonnet 5.6 and Opus 5.6 as current. The purpose of the direct path is to check the models the app's jobs use, and the app pins 5.5. Running 5.6 directly would measure a model the app does not call. Moving the app to 5.6 is a pin change under ADR 0009 point 2 (a contract change with its own sets recorded again) and belongs to its own story.

**A comparison run on Opus or Haiku.** The spec's `direct-model-1` and row 15 add `--model=<id>`, limited to the three ids, under `--provider=anthropic` only. With it the pin is not read. The flag is built and tested in this story; a run with `--model=claude-opus-5-5` or `--model=claude-haiku-5-5` is not made here, and each such run needs its own owner confirmation of its bound and cost (`direct-run-1`).

## 5. The recorders (`direct-provider-1`, `direct-key-1`, `direct-run-1`)

Each recorder's `record({...})` takes `argv` (the `interpret` recorder gains it, default `[]`, so its existing tests, which pass no `argv`, keep the `openrouter` path: row 4). The new module exports `parseDirectArgs(argv, caseIds)`; the three recorders share it. Under `--provider=openrouter` or no flag, and with no `--model`, the recorder runs the code it runs today, line for line, after the checks of steps 1 and 2 below.

The checks run in this order, each one ending the run with exit 1, no request and no file when it fails. Steps 1 and 2 run under every provider; steps 3 to 10 run only under `--provider=anthropic`:

| Step | Check                                                                                | Line printed                                                                                                                             | Row |
| ---- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | --- |
| 1    | `--provider` is `openrouter` or `anthropic`                                          | `Unknown provider "<value>": use openrouter or anthropic. No call made.`                                                                 | 6   |
| 2    | under `openrouter`, named or by default, no `--model` is given                       | `--model works only with --provider=anthropic. No call made.`                                                                            | 15  |
| 3    | with `--model=<id>`: the value is one of the three ids of section 4                  | `Unknown model "<id>": use claude-sonnet-5-5, claude-opus-5-5 or claude-haiku-5-5. No call made.`                                        | 15  |
| 4    | without `--model`: the pin maps (section 4)                                          | the two lines of section 4                                                                                                               | 16  |
| 5    | each `--cases` id is in the committed set                                            | `Unknown case "<id>". No call made.`                                                                                                     | 9   |
| 6    | (always printed)                                                                     | `This run makes <n> calls to <model> on Anthropic directly, one per case, no retry, about <estimate> US dollars (computed, not billed).` | 8   |
| 7    | `--confirm` present                                                                  | `The owner has not confirmed the bound and the cost: pass --confirm. No call made.`                                                      | 8   |
| 8    | `--out <path>` present                                                               | `Pass --out <path> for the run summary. No call made.`                                                                                   | 8   |
| 9    | `ANTHROPIC_API_KEY` set and not empty                                                | `ANTHROPIC_API_KEY is not set; no call made.`                                                                                            | 7   |
| 10   | `ANTHROPIC_WORKSPACE_ID`, when set and not empty, holds only characters 0x21 to 0x7E | `ANTHROPIC_WORKSPACE_ID is not a valid header value; no call made.`                                                                      | -   |

- Step 1 runs under every provider value, so `--provider=` (empty) and `--provider=bedrock` fail before anything else.
- Step 2 is the one line the `openrouter` path gains. Without `--model` that path runs the code it runs today, line for line, so row 4 holds; with `--model` it stops before any request (row 15). The flag is read as `--model=<value>`; `--model=` (empty) is an unknown model at step 3 under `anthropic`, and a `--model` flag of any value under `openrouter` fails step 2.
- `<n>` is the number of selected cases (all of the set without `--cases`). `<model>` is the requested id: the flag's value, else the mapped id.
- `<estimate>` is `n` times the recorder's per-case estimate for the requested id, printed as US dollars with four decimals. The per-case estimate for `claude-sonnet-5-5` is, in millionths: 7458 for `interpret` (K-0412's measured answer at 2 / 10), 22727 for `business-read` (its recorder's stated 0.5 over 22 cases) and 10000 for `positioning-draft` (0.18 over 18). For another id it is `Math.round(sonnetEstimate * inputPrice / 2_000_000)`, the prices of section 7 in millionths per million tokens, so the scale is 2 for `claude-opus-5-5` and 0.05 for `claude-haiku-5-5`, the same ratio as their output prices (`direct-run-1`, spec W6):

| Recorder            | `claude-sonnet-5-5` | `claude-opus-5-5` | `claude-haiku-5-5` |
| ------------------- | ------------------- | ----------------- | ------------------ |
| `interpret`         | 7458                | 14916             | 373                |
| `business-read`     | 22727               | 45454             | 1136               |
| `positioning-draft` | 10000               | 20000             | 500                |

- The key is read only from `env.ANTHROPIC_API_KEY`. `OPENROUTER_API_KEY` is never read under this provider, so it cannot stand in (row 7). The key goes to `anthropicComplete` and nowhere else: not into a line, the summary or an error.
- The workspace id is read only from `env.ANTHROPIC_WORKSPACE_ID`, optional. Unset or empty: `workspaceId` is `undefined` and no `anthropic-workspace-id` header is sent. Set: it goes to `anthropicComplete` and nowhere else. Step 10 checks it before any request because an invalid header value would make `fetch` throw a `TypeError` whose text may quote the value; the line names the variable, never its value. The id selects which workspace of the owner's account is billed and logged; it supplies no input to the model, so `direct-scope-1` holds.
- `--cases` takes one comma-separated list; the cases run in the set's order, each at most once.

Then, per selected case: one `anthropicComplete` with a fresh `AbortSignal.timeout(20_000)`, the same engine call and the same outcome words the recorder prints today, the duration measured as today, and the `onAnswer` values (answered model, stop reason, tokens) kept for the summary. The case's line is printed as today (`<id>: <outcome> in <ms> ms`). After the last case the summary is written (section 6) and the recorder prints `Costs are computed from list price, not billed.`, then `Wrote the summary of <n> cases to <path>.`, and exits 0.

The OpenRouter `tapFetch` wrapper is not used under this provider: `onAnswer` gives the answered model.

## 6. The summary (`direct-output-1`)

Written once, with `writeFileSync(out, JSON.stringify(summary, null, 2) + "\n")`, after the last case. Its fields, and no others:

```json
{
  "provider": "anthropic",
  "job": "interpret",
  "requestedModel": "claude-sonnet-5-5",
  "date": "2026-12-23",
  "priceSource": "K-0457",
  "cases": [
    {
      "caseId": "row-31",
      "answeredModel": "claude-sonnet-5-5",
      "stopReason": "end_turn",
      "outcome": "ok",
      "durationMs": 4120,
      "inputTokens": 1579,
      "outputTokens": 430,
      "costMicroUsd": 7458
    }
  ],
  "totalMicroUsd": 7458,
  "notReported": 0
}
```

(The values are an example, not a recorded answer.)

- **The label.** Settled by `direct-cost-1` and row 10: the label is a console line, `Costs are computed from list price, not billed.`, printed after the case lines and before `Wrote the summary of <n> cases to <path>.`. The summary holds no label field.
- `stopReason` is the value `onAnswer` passed (section 3.2): the answer's `stop_reason` when it is a string, else `null`; `null` when no 2xx answer parsed.
- `inputTokens` and `outputTokens` are the numbers the answer gave, or `null` when the answer gave none or no answer came.
- `totalMicroUsd` sums the non-null costs with plain integer addition (each is already a safe integer); `notReported` counts the null ones.
- No key, no workspace id, no `raw`, no case input text, no answer text, no error message. The summary is model-derived metadata only, written by `JSON.stringify`, never parsed back by any test or code path that acts on it.

## 7. Computed cost (`direct-cost-1`)

Prices, K-0457, company-reported, held in the module as integers in millionths of a US dollar per million tokens:

| Messages API id     | Input     | Output     |
| ------------------- | --------- | ---------- |
| `claude-sonnet-5-5` | 2,000,000 | 10,000,000 |
| `claude-opus-5-5`   | 4,000,000 | 20,000,000 |
| `claude-haiku-5-5`  | 100,000   | 500,000    |

`computedCostMicroUsd(id, inputTokens, outputTokens)`:

1. Each count must be a non-negative safe integer (`Number.isSafeInteger(x) && x >= 0`). Anything else (missing, `null`, a string such as `"430"`, a fraction) gives `null`, never 0.
2. Haiku's price is its rate for prompts up to 100,000 tokens. A Haiku answer with `inputTokens` over 100,000 gives `null`: the table does not hold the higher rate's use, and our prompts are far below it.
3. `n = inputTokens * inputPrice + outputTokens * outputPrice`, an exact integer while counts stay under about 450 million tokens (`n` below 2^53).
4. The cost is `toMicroUsd(n / 1e12)`: the engine's half-to-even rounding at the millionth. `n / 1e12` is the correctly rounded double of a decimal with at most 15 significant digits for any count below that bound, so `String()` gives that decimal back and `toMicroUsd` rounds it exactly.

Worked examples, run on this branch with the engine's `toMicroUsd`:

| Model  | Tokens in / out | `n`            | Cost (millionths) | Note                                |
| ------ | --------------- | -------------- | ----------------- | ----------------------------------- |
| Sonnet | 1579 / 430      | 7,458,000,000  | 7458              | spec W2, equal to K-0412's 0.007458 |
| Opus   | 1579 / 430      | 14,916,000,000 | 14916             |                                     |
| Haiku  | 1579 / 430      | 372,900,000    | 373               | 372.9 rounds up                     |
| Haiku  | 5 / 0           | 500,000        | 0                 | 0.5 rounds half to even, to 0       |
| Haiku  | 1 / 1           | 600,000        | 1                 | 0.6 rounds up                       |

The structured outputs system prompt raises the input token count slightly (K-0457); it is in `input_tokens`, so the computed cost includes it. The cost is never what Anthropic bills: only the owner's console shows that.

## 8. What 5.5 models do not do for structured outputs

K-0457's earlier-models page covers every model at 5.5 or lower, so all three ids of section 4:

- **No `schema_enforcement_failed`.** The stop reason that later models give when the answer could not match the schema never comes. An answer that does not match reaches us as text and fails the engine's own parsing and zod checks, which are the judge on both paths today. The adapter adds no check of its own.
- **`enum` and `const` case is not guaranteed.** A miscased value fails the engine's zod enum check and is recorded as a refused answer, which is the honest outcome for a measure of the model.
- **An optional property may be skipped.** `strictJsonSchema` already lists every property as required, as OpenRouter's strict mode asks, so no property is optional.
- **Limits per request:** 24 optional parameters and 16 parameters with union types across all strict schemas. Every property is required, so the first holds. The second depends on how many `anyOf` nodes and type arrays each job's schema has. A test counts them (section 11, test "schemas fit the 5.5 limits") so a schema that would be refused with 400 is caught before the paid run, not by it.
- **Billing on a mismatch.** "You might be billed in the rare case when Claude isn't able to match your schema" (K-0457). The summary counts every 2xx answer's tokens, so such a case is in the computed total.

## 9. The confirmation run (`direct-run-1`, row 13)

The three commands of `direct-run-1`, run by a builder only after the owner's Jira comment on ORV-359 confirms this bound:

| Recorder            | Case     | Calls | Model               | Estimate (millionths)                   | Output ceiling (millionths)                 |
| ------------------- | -------- | ----- | ------------------- | --------------------------------------- | ------------------------------------------- |
| `interpret`         | `row-31` | 1     | `claude-sonnet-5-5` | 7458                                    | 20,000 (2000 tokens)                        |
| `business-read`     | `en-01`  | 1     | `claude-sonnet-5-5` | 22727                                   | 30,000 (3000 tokens)                        |
| `positioning-draft` | `en-01`  | 1     | `claude-sonnet-5-5` | 10000                                   | 30,000 (3000 tokens)                        |
| **Total**           |          | **3** |                     | **40185** (about 4.0 US cents, spec W3) | **80,000** (8 US cents, spec W4) plus input |

- The prices are K-0457's (section 7); W3 and W4 use the Sonnet 5.5 price 2 / 10, and the summary's `priceSource` is `"K-0457"`.
- If the owner's key is scoped to the organization, `ANTHROPIC_WORKSPACE_ID` goes in `.env.recorder` before the run (section 5); without it each call gets a 400 and no tokens (K-0457 line 93). A workspace-scoped key needs nothing more.
- No retry, a 20 s abort per call, one request per case. A failure ends that case, not the run; each failure is still one request.
- The bound holds for this run only. A whole-set run (49 calls, about 0.75 US dollars, spec W5) and any run with `--model=claude-opus-5-5` or `--model=claude-haiku-5-5` each need their own confirmation (`direct-run-1`, open question 3 default (a)).
- Which account pays is the owner's: K-0457 says a Max, Ultra or Team plan's monthly API credits pay for Claude API calls with no payment method and are spent before purchased credits, and that a new account gets no free credits. The spend limit of open question 4 is set on that account before row 13.
- Afterwards a `research` task records, per case, the requested and answered model, the tokens, the computed cost, the stop reason and the outcome in a knowledge entry (row 13), and states whether `x-api-key` was accepted in practice (a 2xx, or a 401 on a correct key, settles it; K-0457 lines 91-92 already record the header).

## 10. The ADR

ADR 0009 gains a dated addition, **2026-12-23 (ORV-359)**, status proposed until the owner's G2 (under the POC delegation). It says:

- the three recorders, and only they, may call `https://api.anthropic.com/v1/messages` directly, on their committed made-up cases, with `ANTHROPIC_API_KEY` from `.env.recorder` only;
- point 1 ("One provider: OpenRouter") and "Not chosen" ("Calling a vendor API directly") hold, unchanged, for every call from `apps/` and `packages/`, staging, preview and production;
- the model mapping of section 4, the `--model` flag limited to the same three ids, and the 5.5 limits of section 8;
- the key headers: `x-api-key`, and `anthropic-workspace-id` from `ANTHROPIC_WORKSPACE_ID` only when set (K-0457);
- the summary: model ids, stop reason, token counts, computed cost, outcome and duration per case;
- the data position: no retention setting on the direct request, acceptable only on made-up data;
- its confirmation: the row 12 test, the security review of the PR and the row 13 run; a run on `claude-opus-5-5` or `claude-haiku-5-5` through `--model` is outside that and needs its own owner confirmation.

## 11. Tests that prove it

All use a fake `fetch` and `test-key`; none reaches the network (ADR 0009 point 8). File names follow the spec.

| Test (suggested name)           | File                                | Proves                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Row |
| ------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| sends the engine's request      | `scripts/anthropic-direct.test.mjs` | One POST to the Messages URL per job; `x-api-key: test-key` and no `Authorization` header; with `workspaceId` `undefined` no `anthropic-workspace-id` header, with `workspaceId: "test-workspace"` that header equals it; `anthropic-version: 2026-10-21`; body `model` `claude-sonnet-5-5`; `system`, `messages[0].content` and `output_config.format.schema` deep-equal what `openRouterBody` puts in `messages[0]`, `messages[1]` and `response_format.json_schema.schema` for the same request; `max_tokens` 2000 / 3000 / 3000; no `temperature`, `provider`, `response_format` or `stream` key; the key appears in no other header or the body; the workspace id in no header but its own and not in the body | 1   |
| returns the text and the usage  | same                                | 200 with `content: [{ type: "text", text }]`, `model`, `stop_reason: "end_turn"`, `usage`: the call returns `text`; `onAnswer` gets the model, the stop reason and the two counts, once. A body with no `stop_reason`, and one with a number there, gives `stopReason: null` and the same return                                                                                                                                                                                                                                                                                                                                                                                                                    | 2   |
| a failed answer ends the call   | same                                | 429, 401, 500 and a 200 body over 65,536 bytes each throw; `fetch` called once each; no URL other than the Messages URL; the thrown message holds no `test-key`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | 3   |
| no text block                   | same                                | 200 with `content: []`, and with only a non-text block: throws `Anthropic returned no text.`; `onAnswer` was still called once                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | 3   |
| model mapping                   | same                                | The three pins of row 16 give the three ids of section 4; `google/test-model` and `anthropic/claude-sonnet-5.6` each give no id and the line row 16 quotes, with no request                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | 16  |
| computed cost                   | same                                | 7458 for 1579 / 430; null for missing `output_tokens`, `null`, `"430"`; the section 7 Haiku rows; a total that skips nulls and a `notReported` count                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | 11  |
| schemas fit the 5.5 limits      | same                                | For each of the three jobs' JSON Schemas: count of `anyOf` nodes plus type arrays is at most 16; every object's `properties` keys all appear in its `required`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | -   |
| recorder only                   | same                                | Over `git ls-files apps packages`: no file contains `api.anthropic.com`, `ANTHROPIC_API_KEY`, `ANTHROPIC_WORKSPACE_ID` or `anthropic-direct`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | 12  |
| (existing tests, unedited)      | the three recorder tests            | The `openrouter` path is unchanged                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | 4   |
| anthropic provider              | the three recorder tests            | `--provider=anthropic --confirm --out <tmp>`: every request to the Messages URL, none to `OPENROUTER_URL`, one per case                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | 5   |
| unknown provider                | same                                | `bedrock` and empty: the line, exit 1, no request, no file                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | 6   |
| anthropic key missing           | same                                | `OPENROUTER_API_KEY` set, `ANTHROPIC_API_KEY` unset: the line, exit 1, no request, no file                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | 7   |
| anthropic needs confirm and out | same                                | The bound line, then the confirm line; then the out line; exit 1, no request, no file each                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | 8   |
| case selection                  | same                                | A known id: one request. An unknown id: the line, exit 1, no request, no file                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | 9   |
| summary shape                   | same                                | The summary's keys are exactly section 6's, per case exactly section 6's (`stopReason` among them, equal to the fake answer's `stop_reason`); `test-key`, `test-workspace`, every case input and the fake answer text appear nowhere in it; the two console lines of row 10 come last, in order; the committed set file's bytes are unchanged after the run                                                                                                                                                                                                                                                                                                                                                         | 10  |
| model flag                      | same                                | No `--model`: every request's `model` is `claude-sonnet-5-5`. `--model=claude-opus-5-5` and `--model=claude-haiku-5-5`: every request's `model` and the summary's `requestedModel` are that id, and the bound line names it with the section 5 estimate. `--model=claude-sonnet-5-6`: the unknown-model line, exit 1, no request, no file. `--provider=openrouter --model=claude-opus-5-5`: the openrouter line, exit 1, no request, no file                                                                                                                                                                                                                                                                        | 15  |
| workspace header                | same                                | `ANTHROPIC_WORKSPACE_ID=test-workspace`: every request carries `anthropic-workspace-id: test-workspace`. Unset and empty: no such header. A value with a newline: the step 10 line, exit 1, no request, no file, and the value appears in no printed line                                                                                                                                                                                                                                                                                                                                                                                                                                                           | -   |

"recorder only" reads tracked files through `git ls-files`, so `node_modules`, `.next` and build output, which may hold third-party SDK text, are outside it; the PR head has every file of the change tracked. The adapter's own file name (`anthropic-direct`) is the import it looks for.

Row 13 is the paid run (section 9); row 14 is the gate.

## 12. Not confirmed yet, and points for the spec

- **The key header in practice.** K-0457 lines 91-92 record `x-api-key` as the legacy key header beside `Authorization: Bearer`; the build rests on that entry. Row 13 shows it works with the owner's key (a 2xx, or a 401 on a correct key).
- **The workspace header.** K-0457 line 93 records that an organization-scoped key needs `anthropic-workspace-id` and a workspace-scoped key does not. Which kind the owner's key is, is the owner's to say before row 13 (section 9). The workspace id's format is in no knowledge entry, so step 10 checks only that it is a valid header value.
- **The answer's `model` and `stop_reason` fields.** `model` is our reading of the Messages API answer; `stop_reason` and its eight values are K-0457's. A missing field gives `null`, so nothing breaks. Row 13 shows both.
- **Points for the spec** (the spec writer's, not changed here): the optional `ANTHROPIC_WORKSPACE_ID` and its header, which no rule names (`direct-key-1` names only `ANTHROPIC_API_KEY`); the step 10 line, which no row quotes; the fourth string `ANTHROPIC_WORKSPACE_ID` in the "recorder only" test, stricter than row 12's three; a row for the "workspace header" test of section 11.

## Changelog

- v1 (2026-12-23): first version, task ORV-359-architect-1, on spec v1 with open question 5 answered by K-0457 and open questions 1 to 4 on their defaults. Cost worked examples run on this branch with the engine's `toMicroUsd`.
- v1.1 (2026-12-23): task ORV-359-architect-2, on the spec's version in the front matter and the product report of ORV-359-spec-2. `stop_reason` read and passed through `onAnswer`, written per case as `stopReason` (sections 3.2, 3.3, 6); the `--model` flag, its two lines and the scaled estimate as steps 2 and 3 of section 5, with the mapping as step 4; the cost label settled as a console line (section 6); no stand-in price (section 9); the key header cited from K-0457 lines 91-92; the optional `anthropic-workspace-id` header from `ANTHROPIC_WORKSPACE_ID` for an organization-scoped key (K-0457 line 93; sections 3.1, 5, 9); tests for rows 15 and 16, the stop reason and the workspace header (section 11); `temperature` cited from the 2026-10-21 version note.
