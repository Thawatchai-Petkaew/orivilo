---
id: K-0457
topic: platform
claim: Anthropic's docs give the Messages API ids claude-sonnet-5-5, claude-opus-5-5 and claude-haiku-5-5 for the models named Claude Sonnet 5.5, Claude Opus 5.5 (both now marked Legacy) and Claude Haiku 5.5, at list prices of 2/10, 4/20 and 0.10/0.50 US dollars per million input/output tokens (company-reported; Haiku 0.50/2.50 for prompts over 100,000 tokens); a strict JSON answer is requested with output_config.format of type json_schema and a schema, no beta header; the usage object reports token counts and no cost; a direct HTTP call sends a Developer API key as Authorization: Bearer or in the legacy x-api-key header (only one), with anthropic-version (2026-10-21 is the latest listed) and content-type application/json; new accounts get no free credits, and a subscriber's included credits need no payment method and are spent before purchased credits.
source: "https://platform.claude.com/docs/en/about-claude/models/overview; https://platform.claude.com/docs/en/models/sonnet-5-5/overview; https://platform.claude.com/docs/en/models/opus-5-5/overview; https://platform.claude.com/docs/en/models/haiku-5-5/overview; https://platform.claude.com/docs/en/about-claude/pricing; https://platform.claude.com/docs/en/build-with-claude/structured-outputs; https://platform.claude.com/docs/en/build-with-claude/structured-outputs/earlier-models; https://platform.claude.com/docs/en/api/messages/create; https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers; https://platform.claude.com/docs/en/api/overview; https://platform.claude.com/docs/en/manage-claude/api-keys; https://platform.claude.com/docs/en/api/versioning; docs/knowledge/platform/K-0413-openrouter-anthropic-models-prices-and-endpoints.md"
retrieved: 2026-12-23
confidence: 0.8
applies_to: [ORV-359, ORV-284, ADR-0009]
license: own-words
---

## Evidence

Every https URL in `source:` is Anthropic's own docs site (platform.claude.com), so together they count as one source (cap 0.8). All pages were read on 2026-12-23 through a fetch tool that returns page text to a reading model, treated as untrusted data; the quotes are excerpts it returned. Anthropic's docs carry no reuse license, so the rest is in our words. **Every price below is company-reported by Anthropic, not measured by us.** No API call was made and no key was used; no page needed a sign-in.

From the Claude Sonnet 5.5 model page:

> Model ID: `claude-sonnet-5-5`

> Context window: 1M tokens [,] Max output: 128K tokens [,] Input pricing: $2 / MTok [,] Output pricing: $10 / MTok

From the structured outputs page:

> Send your schema in `output_config.format` with `type: "json_schema"`, and read the JSON from the response.

## Model ids (fact)

| Name on Anthropic's pages | Claude API model id | Status on its model page | Retirement on its model page         |
| ------------------------- | ------------------- | ------------------------ | ------------------------------------ |
| Claude Sonnet 5.5         | `claude-sonnet-5-5` | "Active (legacy)"        | "Not sooner than September 28, 2027" |
| Claude Opus 5.5           | `claude-opus-5-5`   | "Active (legacy)"        | "Not sooner than September 22, 2027" |
| Claude Haiku 5.5          | `claude-haiku-5-5`  | "Active (latest)"        | "Not sooner than October 7, 2027"    |

- Each model page lists the same id under "Claude Platform on AWS", "Microsoft Foundry" and both Google Cloud rows; Amazon Bedrock uses `anthropic.claude-<name>` and bedrock-runtime `global.anthropic.claude-<name>` (each of the three model pages).
- **Legacy.** The Sonnet 5.5 page opens "**Legacy.** Released September 28, 2026." and says "Although Claude Sonnet 5.5 is still available, you should consider migrating to Claude Sonnet 5.6." The Opus 5.5 page says the same of Opus 5.6 (released September 22, 2026). The models overview's latest-models table lists Claude Fable 5.2, Claude Opus 5.6 (`claude-opus-5-6`), Claude Sonnet 5.6 (`claude-sonnet-5-6`) and Claude Haiku 5.5.
- **Pinned.** The overview: "Every Claude model ID is a pinned snapshot, including the dateless IDs used from the 4.6 generation on." and "Dateless IDs are their own pinned snapshot; the alias row repeats them."
- **Mapping from OpenRouter (our reading, not stated).** No Anthropic page read mentions OpenRouter. The ids above are matched to OpenRouter's `anthropic/claude-sonnet-5.5`, `anthropic/claude-opus-5.5` and `anthropic/claude-haiku-5.5` by name only; the base prices OpenRouter reports for those three in [[K-0413-openrouter-anthropic-models-prices-and-endpoints]] (2/10, 4/20, 0.10/0.50, company-reported) equal Anthropic's below.
- Each of the three: context window 1M tokens, max output 128K tokens (300K on the Message Batches API with the `output-300k-2026-03-24` beta header), "Text and images → text" (each model page).

## List prices, US dollars per million tokens (fact, company-reported)

Every row the pricing page's model table gives for the three models, and the other price tables on that page that name them:

| Model                                          | Base input | Output | 5m cache write | 1h cache write | Cache hit | Batch input / output |
| ---------------------------------------------- | ---------- | ------ | -------------- | -------------- | --------- | -------------------- |
| Claude Sonnet 5.5                              | 2          | 10     | 2.50           | 4              | 0.10      | 1 / 5                |
| Claude Opus 5.5                                | 4          | 20     | 5              | 8              | 0.20      | 2 / 10               |
| Claude Haiku 5.5, prompts up to 100,000 tokens | 0.10       | 0.50   | 0.125          | 0.20           | 0.01      | 0.05 / 0.25          |
| Claude Haiku 5.5, prompts over 100,000 tokens  | 0.50       | 2.50   | 0.625          | 1              | 0.05      | 0.25 / 1.25          |

- **Fast mode.** Opus 5.5: "$8 USD / MTok" input, "$40 USD / MTok" output. Neither Sonnet 5.5 nor Haiku 5.5 is in the fast mode table.
- **Haiku prompt length.** "A request's prompt length counts all of its input tokens, including cache reads and cache writes. Each request is priced on its own".
- **US-only inference.** "For Claude 4.6 and later models, specifying US-only inference through the `inference_geo` parameter incurs a 1.1x multiplier on all token pricing categories"; "Global routing (the default) uses standard pricing."
- **Structured outputs cost.** The structured outputs page: Claude "automatically receives an additional system prompt that explains the output format. It raises your input token count slightly", and "You might be billed in the rare case when Claude isn't able to match your schema".
- **Tokenizer.** "Claude 4.7 and later models ... use a newer tokenizer ... This tokenizer produces approximately 30% more tokens for the same text." (pricing page).
- The three model pages give the same input, output, cache and batch figures as the table above.

## Strict JSON Schema answer (fact)

- **Request field.** `output_config.format` = `{ "type": "json_schema", "schema": { ... } }`. The Messages API reference: `output_config: optional OutputConfig`, "Configuration options for the model's output, such as the output format."; `format: optional JSONOutputFormat or null`, with `type: "json_schema"` the only value listed and `schema: map[unknown]`, "The JSON schema of the format". The structured outputs page's sample schema carries `"required": [...]` and `"additionalProperties": false`.
- **No beta header.** "Move your schema from the API's `output_format` field to `output_config.format`, which doesn't require a beta header. The `output_format` field is deprecated." With `output_format` but without the `structured-outputs-2025-11-13` beta header, "the API returns a 400 error."
- **Where the answer is.** "Claude returns JSON that follows your schema in the response's text content block."
- **Models.** The page's `supportedModels` list includes `claude-opus-5-5`, `claude-sonnet-5-5` and `claude-haiku-5-5`; the Claude API is "stable" in `supportedPlatforms`.
- **The sample request** posts to `https://api.anthropic.com/v1/messages` with headers `content-type: application/json`, `anthropic-version: 2026-10-21` and an `Authorization: Bearer` CLI access token; the page says "If you have a Developer API key, send the key in place of the token". The header form for a key is under "Request headers" below.
- **What differs on 5.5 and earlier** (the earlier-models page, which "covers ... every model with a version number of 5.5 or lower"): "These models don't return `schema_enforcement_failed`."; "Structured outputs don't guarantee the capitalization of string `enum` and `const` values."; Claude "can skip an optional property that your schema lists before a required one", so "mark all properties as required, and allow `null` for a value that your input might lack"; limits per request of 20 strict tools, 24 optional parameters and 16 parameters with union types, "across all strict schemas"; compiled grammars "are cached for 24 hours from last use".
- **Stop reasons.** The API reference lists `end_turn`, `max_tokens`, `stop_sequence`, `tool_use`, `pause_turn`, `refusal`, `model_context_window_exceeded` and `schema_enforcement_failed` (8 values, own count over the "Possible values" list). The structured outputs page: "Check the stop reason before you parse. A refusal or the token limit can end a response early." A refusal carries `stop_details` of type `refusal` with a `category`.
- **Not compatible.** "The API returns a 400 error if you enable citations with `output_config.format`", and "You can't prefill Claude's response in a request that uses JSON outputs."
- **Model settings that refuse a request.** The Sonnet 5.5 page: "Setting `temperature`, `top_p`, or `top_k` returns a 400 error." The Haiku 5.5 page: "Omit `temperature`, `top_p`, and `top_k`." The Opus 5.5 page does not say this.

## Usage fields an answer reports (fact)

The Messages API reference lists these fields of `usage: Usage` ("Billing and rate-limit usage."), 10 fields (own count over the top-level field lines under `usage: Usage` on https://platform.claude.com/docs/en/api/messages/create):

- `input_tokens` (number), `output_tokens` (number), `cache_creation_input_tokens` (number or null), `cache_read_input_tokens` (number or null), `cache_creation` (object with `ephemeral_1h_input_tokens` and `ephemeral_5m_input_tokens`, or null), `output_tokens_details` (object with `thinking_tokens`, or null), `server_tool_use` (object with `web_fetch_requests` and `web_search_requests`, or null), `service_tier` (`standard`, `priority`, `batch` or null), `inference_geo` (string or null), `speed` (`standard`, `fast` or null).
- "Total input tokens in a request is the summation of `input_tokens`, `cache_creation_input_tokens`, and `cache_read_input_tokens`."
- `output_tokens_details`: "`output_tokens` remains the inclusive, authoritative total used for billing."; `thinking_tokens` is "Always ≤ `output_tokens`".
- **No cost field.** None of the 10 fields is a price or an amount of money. A cost for one answer is our own arithmetic from the token counts and the list prices above, not a figure the API reports.

## Free or promotional credit and a payment method (fact)

- **New accounts.** The pricing FAQ: "The Claude API has no free tier or self-serve trial, and new accounts don't include free credits." It lists three ways in: buy credits on the Billing page ("The minimum purchase is $5 USD"), claim the monthly API credits of a Claude Max, Ultra or Team plan, or ask sales about an enterprise trial.
- **Subscriber credits need no card.** "You don't need to add a payment method to Claude Platform." and, in its summary table, "Payment method for Claude Platform | Not required" (API credits page). Amounts: "$100 USD (Max), $200 USD (Ultra), up to $500 USD (Team, pooled\*)" a month; "Free, Pro, and Enterprise plans aren't eligible."
- **Order of spending.** "Included credits are spent first, then any credits you've purchased." They "appear in the **Promotional credits** section of the Billing page".
- **When they run out with nothing else.** "If the organization has no credits left, API requests stop until your next monthly API credits arrive. Usage is never charged to your Claude plan." The error text is "Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits."
- **Expiry.** "Unused credits expire at the end of each billing cycle (or monthly for annual plans) and don't roll over."
- **Scope.** "These credits apply only to the Claude API. They aren't available on any cloud platform". The pages read do not say whether these credits pay for a request sent through OpenRouter with a BYOK key; that is not stated.
- **Open point.** The pricing page's Billing section says "Billing is based on actual monthly usage." and "Credit card and invoicing options are available.", while its FAQ describes buying credits first. The pages read do not reconcile the two for a standard account.

## Request headers for a direct call (fact)

- **Header table.** The API overview: "For direct HTTP requests that call Claude, send these headers:" `Authorization`, "`Bearer <token>`, where `<token>` is an access token or a Developer API key", required "Yes, unless `x-api-key` is set"; `x-api-key`, "A Developer API key. Legacy fallback for `Authorization`. Access tokens don't go in this header.", required "No"; `anthropic-workspace-id`, required "With a Developer API key scoped to the organization"; `anthropic-version`, "API version (for example, `2026-10-21`)", required "Yes"; `content-type`, "`application/json`", required "Yes".
- **Key header.** The Developer API keys page: "A direct HTTP request sends the key in the `Authorization` header after `Bearer`. It can send it in the legacy `x-api-key` header instead. Send only one." Its sample request carries `Authorization: Bearer YOUR_API_KEY`, `anthropic-version: 2026-10-21` and `content-type: application/json`; its cURL samples send `-H "x-api-key: $ANTHROPIC_API_KEY"` with the same version.
- **Workspace header.** The Developer API keys page: for a key "Scoped to one workspace", "Requests can leave out the `anthropic-workspace-id` header"; for a key "Scoped to the organization", "Each Claude API request must name a workspace in the `anthropic-workspace-id` header." Leaving it out with an organization-scoped key returns a 400 `invalid_request_error`.
- **Version value.** The API versions page: "When making API requests, you must send an `anthropic-version` request header. For example, `anthropic-version: 2026-10-21`." and "Anthropic recommends using the latest API version whenever possible." Its version history lists `2026-10-21`, `2023-06-01` and `2023-01-01` (3 entries, own count over that list), with `2026-10-21` first.
- **What 2026-10-21 changes in Messages** (API versions page): "The `temperature`, `top_p`, and `top_k` request parameters are removed. A request that sends any of them returns a 400 error on every model." This scopes the model-page notes above: under this version the Opus 5.5 page's silence does not make those parameters usable.
- **SDK.** The API overview: the client SDK "sends the authentication, version, and content-type headers for you"; with an organization-scoped key, "pass `anthropic-workspace-id` yourself."

## Why it matters for ORIVILO

ORV-359's open question 5 needs the direct Anthropic id, list price and strict JSON request form before a builder writes the recorder-only adapter. This entry gives them from Anthropic's own docs, with two points the architect may weigh: Sonnet 5.5 and Opus 5.5 are marked Legacy, and on 5.5 models structured outputs do not return `schema_enforcement_failed`, do not guarantee enum capitalization and may drop an optional property, so the recorder's own validation stays in place. Which model and which form the adapter uses is the architect's decision.
