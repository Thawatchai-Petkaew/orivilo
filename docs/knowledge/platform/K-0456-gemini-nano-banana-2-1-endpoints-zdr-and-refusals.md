---
id: K-0456
topic: platform
claim: On 2026-12-07 OpenRouter's endpoint record for google/gemini-nano-banana-2.1 lists two endpoints, Google Vertex (slug google-vertex/global) and Google AI Studio (slug google-ai-studio), with the same parameters and the same price of 0.00003 USD per output image token (company-reported); OpenRouter's ZDR endpoint list carries the Vertex endpoint with safety_retention true and, in our chunked read, no AI Studio endpoint; its ZDR guide says ZDR removes AI Studio endpoints and keeps Safety Retention Vertex endpoints only when Safety Retention is allowed; when no provider meets the routing requirements the errors guide gives 503, the routing guide gives 404 when the request's only list and the account's allowed providers share none, and the errors guide gives 403 for a content policy block or a model refusal, both guides written for the chat, Responses and Messages APIs, while the Image API reference names neither case.
source: "https://openrouter.ai/api/v1/images/models/google/gemini-nano-banana-2.1/endpoints; https://openrouter.ai/api/v1/images/models; https://openrouter.ai/google/gemini-nano-banana-2.1/providers; https://openrouter.ai/api/v1/endpoints/zdr; https://openrouter.ai/docs/api/api-reference/endpoints/preview-the-impact-of-zdr-on-the-available-endpoints.md; https://openrouter.ai/docs/guides/features/zdr.md; https://openrouter.ai/docs/guides/privacy/provider-logging.md; https://openrouter.ai/docs/guides/privacy/data-collection.md; https://openrouter.ai/docs/guides/routing/provider-selection.md; https://openrouter.ai/docs/api/api-reference/images/generate-an-image.md; https://openrouter.ai/docs/api_reference/errors-and-debugging.md; https://docs.cloud.google.com/vertex-ai/generative-ai/docs/vertex-ai-zero-data-retention; https://docs.cloud.google.com/vertex-ai/generative-ai/docs/learn/abuse-monitoring; https://aistudio.google.com/docs/zdr; https://aistudio.google.com/docs/usage-policies; docs/adr/0018-image-generation-provider.md; docs/knowledge/platform/K-0073-openrouter-image-api-has-no-data-policy-fields.md; docs/knowledge/platform/K-0074-gemini-nano-banana-2-1-endpoint-and-price.md"
retrieved: 2026-12-07
confidence: 0.75
applies_to: [ORV-342, ORV-339, ADR-0018, ADR-0009]
license: own-words
---

## Evidence

Every URL was read on 2026-12-07 without a key, through a fetch tool that returns page text to a reading model, treated as untrusted data. That tool quotes at most about 125 characters at a time, so the quotes below are the short fragments it returned. The OpenRouter URLs are one publisher and count as one source (cap 0.8); the four Google pages are a second publisher but answer different questions, so they agree with OpenRouter on one point only (the 90 days, section 2). The entry sits at 0.75 because two of its findings are absences read in chunks by a reading model (no AI Studio row in a list of 1,120,079 characters, section 2) and because the error answers the docs give do not match what the main session saw (section 5). **Records, prices and policies change without notice; every point here is as of 2026-12-07 only.**

From the ZDR guide (https://openrouter.ai/docs/guides/features/zdr.md), row of the Google model group:

> Removes AI Studio endpoints. Vertex endpoints that use Safety Retention remain available only if Safety Retention is allowed

From the ZDR endpoint list (https://openrouter.ai/api/v1/endpoints/zdr), the one entry for this model, as returned:

```text
"name":"Google | google/gemini-nano-banana-2.1-20261006"
"provider_name":"Google"  "tag":"google-vertex/global"  "safety_retention":true
```

## 1. The endpoints of the model (fact, live record)

- The model list `GET https://openrouter.ai/api/v1/images/models` holds an object with `"id":"google/gemini-nano-banana-2.1"`, `"name":"Google: Nano Banana 2.1"` and `"endpoints":"/api/v1/images/models/google/gemini-nano-banana-2.1/endpoints"`. No object or top-level key of that list concerns ZDR, data policy or retention.
- The endpoint record has top-level keys `id` and `endpoints`, and two endpoint objects. Each has the keys, in order: `provider_name`, `provider_slug`, `provider_tag`, `supported_parameters`, `input_image_role`, `allowed_passthrough_parameters`, `supports_streaming`, `pricing`, `input_modalities`, `output_modalities`. No key of either endpoint concerns ZDR, data policy, retention, status or uptime.

| Field                            | Endpoint 1                         | Endpoint 2                         |
| -------------------------------- | ---------------------------------- | ---------------------------------- |
| `provider_name`                  | `"Google Vertex"`                  | `"Google AI Studio"`               |
| `provider_slug` / `provider_tag` | `"google-vertex/global"`           | `"google-ai-studio"`               |
| `allowed_passthrough_parameters` | `[]`                               | `["cachedContent"]`                |
| `supports_streaming`             | `false`                            | `false`                            |
| Price line                       | `output_image`, `token`, `0.00003` | `output_image`, `token`, `0.00003` |

- **Parameters, the same on both endpoints.** `"n":{"type":"range","min":1,"max":1}`; `"input_references":{"type":"range","min":0,"max":14}`; `"resolution":{"type":"enum","values":["1K","2K","4K"]}`; `aspect_ratio` with the 14 values `1:1`, `1:4`, `1:8`, `2:3`, `3:2`, `3:4`, `4:1`, `4:3`, `4:5`, `5:4`, `8:1`, `9:16`, `16:9`, `21:9`. Neither lists `seed`, `output_format`, `quality`, `background` or `size`. `input_image_role` is `edit` on both.
- **Prices (company-reported).** The record's one price line per endpoint is 0.00003 US dollars per output image token. The model's providers page shows the same two lines for each provider, "$1.50/M tokens input" and "$30/M tokens image output", followed by "(plus 1 more; see the model page for the full price list)"; the third line was not read. The ZDR list's pricing object for the Vertex endpoint is `{"prompt":"0.0000015","completion":"0.0000075","image_output":"0.00003","web_search":"0.014","discount":0}`; the list does not state the units of these fields.
- The providers page also says "`google/gemini-nano-banana-2.1` is not currently available through EU in-region routing." It shows no data policy text for either provider.
- **Against K-0074.** [[K-0074-gemini-nano-banana-2-1-endpoint-and-price]] recorded one endpoint, `google-ai-studio`, on 2026-10-26. The record read today lists two; the parameters and the output price K-0074 recorded are unchanged on both. K-0074 stays true for its date; this entry records the later state.

## 2. Zero data retention for each endpoint (fact, pages)

- **What the ZDR list is.** The API reference calls `GET /endpoints/zdr` "Preview the impact of ZDR on the available endpoints". The ZDR guide says "The following endpoints are eligible when ZDR is enforced." and "Note that this list is also available programmatically via https://openrouter.ai/api/v1/endpoints/zdr." Each item carries a required boolean `safety_retention`, described as "Whether the endpoint uses Safety Retention", "prompts are not retained by default, but the provider may retain prompts its safety classifiers flag." and "A ZDR-enforced request reaches these endpoints only when the account allows Safety Retention" (reference page).
- **The Vertex endpoint of this model is on the list.** One entry has `"model_id":"google/gemini-nano-banana-2.1"`, `"name":"Google | google/gemini-nano-banana-2.1-20261006"`, `"model_name":"Google: Nano Banana 2.1"`, `"provider_name":"Google"`, `"tag":"google-vertex/global"`, `"service_tier":null`, `"status":-5`, `"safety_retention":true`. The list writes the provider name as `Google`, where the endpoint record writes `Google Vertex`; the tag matches the record's `google-vertex/global`. No page read says what `"status":-5` means.
- **The AI Studio endpoint is not on the list (absence, our read).** The list was read in 12 slices of 100,000 characters (0 to 1,120,079); in each slice the reading model was asked for entries whose `model_id` holds `nano-banana` and for entries whose `tag` starts with `google-ai-studio`. It found the one Vertex entry above, in the slice from 200,000 to 300,000, and no `google-ai-studio` tag in any slice. An entry split across a slice boundary could be missed in both slices, so this absence is weaker than a stated fact.
- **The ZDR guide's rule for Google.** "Starting October 18, 2026, Google requires Safety Retention for Google models served through Vertex." Google "may retain prompts that its safety classifiers flag, for up to 90 days, for abuse monitoring." For the Google model group, ZDR "Removes AI Studio endpoints. Vertex endpoints that use Safety Retention remain available only if Safety Retention is allowed". Under the "ZDR only" choice: "Most Google models become unavailable." Defaults: "If you don't choose, enterprise accounts default to ZDR only and all other accounts default to Allow Safety Retention." Model pages mark such endpoints "ZDR compatible: Only with Safety Retention allowed". Guardrails carry `allow_safety_retention_google` and `allow_safety_retention_other`, and a guardrail cannot allow Safety Retention when the account is set to ZDR only (guide, as summarised by the reading model).
- **Unknown policies.** The ZDR guide: "we take a conservative stance and assume that the endpoint both retains and trains on data" (fragment as returned).
- **Provider logging guide.** "If you opt out of training in your account settings, OpenRouter will not route to providers that train." and "You can restrict individual requests to only use providers with a certain data policy." The page refers to a table of provider retention policies, but the fetched text did not include it, so no Google row was read there.
- **Data collection guide.** Safety Retention endpoints can be excluded "with **ZDR only** in your [privacy settings](https://openrouter.ai/settings/privacy)." It does not mention images or Google.

**Answer to the envelope's question.** The ZDR endpoint list, read today, states that the Vertex endpoint of this model (`google-vertex/global`) is eligible when ZDR is enforced, as a Safety Retention endpoint, so a ZDR-enforced request reaches it only when the account allows Safety Retention. That rests on page text, not only on the observation that routing passed. No page read names this model's AI Studio endpoint as eligible, and the ZDR guide says ZDR removes AI Studio endpoints for Google models.

## 3. How the account's ZDR setting reaches the Image API (fact and not stated)

- **The Image API reference now lists `zdr` and `data_collection`.** The schema `ImageGenerationProviderPreferences` has `allow_fallbacks`, `data_collection`, `ignore`, `only`, `options`, `order`, `sort` and `zdr`. `zdr` is boolean or null: "Whether to restrict routing to only ZDR (Zero Data Retention)" "endpoints." `data_collection` is `deny`, `allow` or null, default `allow`: "If no available model provider meets the requirement, your request will return an error." [[K-0073-openrouter-image-api-has-no-data-policy-fields]] read the same reference on 2026-10-26 and found neither field; the reference has changed since (open point below).
- **The reference names the account setting for image requests.** On `response_format`: "The response falls back to `b64_json` when a URL cannot be issued: streaming responses," "zero-data-retention requests (account settings, guardrails or `provider.zdr`) or endpoints, or storage being unavailable." The ZDR guide says the same for image output: "When Zero Data Retention (ZDR) applies, OpenRouter returns the output inline instead, with no error."
- **Scope of ZDR enforcement.** ZDR guide: "ZDR enforcement only applies to provider routing for inference requests." and "You can enforce ZDR globally, per model group, per guardrail, or per request." Routing guide: the per-request `zdr` "operates as an 'OR' with your account-wide and guardrail ZDR settings", and "The request-level parameter can only ensure ZDR is enabled, not override account-wide or guardrail enforcement."
- **Not stated.** No page read says in so many words that the account-wide ZDR setting filters the endpoints of `POST /api/v1/images`. The `response_format` sentence names "zero-data-retention requests (account settings ...)" on the Image API, which is the nearest statement; the routing guide scopes its `provider` object to "Responses, Chat Completions, and Messages" and does not name the Image API.

## 4. Pinning the Vertex endpoint (fact plus inference)

- **Routing guide (written for Responses, Chat Completions and Messages).** `only`: "List of provider slugs to allow for this request." `allow_fallbacks` (default `true`): "Whether to allow backup providers when the primary is unavailable." Slugs: "When you use a base provider slug (e.g. `"google-vertex"`) in any provider routing field (`order`, `only`, or `ignore`), it matches **all** eligible endpoints for that provider, including any variants or regions." and "To target a specific variant or region, use the full slug including the suffix", with the row `"google-vertex/us-east5"`: "Only the `us-east5` region endpoint". "A base slug does not by itself opt into a service tier endpoint (e.g. `openai/fast`, `google-vertex/flex`)."
- **Image API reference.** `only`: "List of provider slugs to allow." "If provided, this list is merged with your account-wide allowed provider settings for this request." `allow_fallbacks` false: "use only the primary/custom provider, and return the upstream error if it's unavailable."
- **What the pages give for this model.** The endpoint record's slug is `google-vertex/global`; by the routing guide's full-slug rule, `provider: { only: ["google-vertex/global"], allow_fallbacks: false }` targets only that endpoint, while `"google-vertex"` would match every Google Vertex endpoint of the model (today there is one). That the full-slug rule holds on the Image API is our inference: the rule is written on a page scoped to the other APIs, and the main session's diagnostic call with `google-vertex/global` passing routing is the only support for it on images (see below).

## 5. What a refused request returns (fact, pages)

- **Image API reference, error list.** 400 "Bad Request - Invalid request parameters or malformed input", 401, 402, 403 "Forbidden - Authentication successful but insufficient permissions", 404 "Not Found - Resource does not exist", 413, 429, 500, 502 "Bad Gateway - Provider/upstream API failure", 524, 529. The error body has `error` with `code` (integer), `message` (string) and `metadata` (object or null, not required), and top-level `openrouter_metadata` and `user_id`. It lists no 503, and nothing on moderation, refused prompts or safety blocks.
- **No endpoint can serve the request.** Errors guide, HTTP list: 503 "There is no available model provider that meets your routing requirements". Routing guide, under "Allowing Only Specific Providers": "If no provider satisfies both, the request fails with a 404." (both being the account-wide allowed providers and the request's `only`). The ZDR guide describes no error for a request no endpoint qualifies for. No page read gives the message text.
- **The model refuses.** Errors guide, section "Content policy": `content_policy_violation`, 403, "The input or output was flagged by a content filter that runs separately from the model (provider- or OpenRouter-level), such as Gemini's `SAFETY` block."; `refusal`, "The provider reported a model refusal as an error rather than as output"; "Both policy types share one status."; "`metadata.provider_name`, `metadata.provider_code`, and `metadata.raw` identify who declined and carry the provider's verbatim payload." For Chat Completions the type sits in `error.metadata.error_type`. The guide covers "three API skins" (Chat Completions, Responses, Anthropic Messages) and does not describe the Image API. It does not mention copyright.
- **Moderation errors (errors guide).** "If your input was flagged, the `error.metadata` will contain information about the issue", with `reasons`, `flagged_input`, `provider_name` and `model_slug`; 403 covers "guardrail block, or moderation flag".

## Google's own pages (fact)

- **Vertex AI, abuse monitoring.** For Google models, prompts flagged by classifiers are "stored securely for up to 90 days"; "This data won't be used to train or fine-tune any AI/ML models."; "customers with a Google Cloud Master Agreement are exempt from prompt logging for this abuse monitoring by default." The page states no effective date and nothing on image models. The 90 days agree with OpenRouter's ZDR guide.
- **Vertex AI, zero data retention.** In-memory caching: "It's stored only in memory, not at rest." "It's deleted no later than 24 hours after it's written." Google "may log prompts to detect potential abuse"; the page names no period for Google models and nothing on image models; customers "must take specific actions within each of these areas" to reach ZDR.
- **Gemini API (AI Studio), zero data retention.** On Paid Services Google "logs prompts and responses for a limited period of time solely for detecting violations of the" Prohibited Use Policy, and "If your workload requires guaranteed zero data retention or enterprise data processing agreements, use Vertex AI."
- **Gemini API, usage policies (abuse monitoring).** "Google retains the following data for fifty-five (55) days." (prompts, contextual information, output). Its scope is the "Gemini API and AI Studio"; it does not say whether this covers Paid Services, and it mentions neither an exception nor zero data retention.
- None of the four Google pages says how these terms apply to calls made through OpenRouter, nor what OpenRouter's agreement with Google is.

## Open points

- **K-0073 no longer matches the Image API reference.** K-0073 (2026-10-26) records no `zdr` and no `data_collection` in `ImageGenerationProviderPreferences`; the reference read today lists both. Whether K-0073 is superseded is left to the main session; this entry does not change it.
- **The docs' codes differ from what the main session saw.** The docs give 503 or 404 for no usable endpoint and 403 for a content policy block or refusal, for the chat skins; the main session saw 404 for the routing refusal and 400 for the Gemini block on the Image API (claims below). No page read explains the 400.
- **`"status":-5`** on the Vertex entry of the ZDR list is unexplained by any page read.

## Inference (not grounds for a decision)

- The AI Studio exclusion fits Google's pages (Paid Services logs for 55 days or "a limited period", and "use Vertex AI" for guaranteed ZDR), but OpenRouter's guide gives no reason for removing AI Studio endpoints; the link is ours.
- The routing refusal the main session saw ("ZDR violation (account settings): 1 endpoint excluded") and the Vertex call passing routing fit the pages if the owner's account is set to allow Safety Retention for Google (ADR 0018 decision 4 relies on "safety retention allowed for Google"); the account setting itself was not read in this task.
- From the two observed answers, a caller could tell the two refusals apart by status (404 against 400) and by the message's start ("0 endpoints out of ..." against "Gemini blocked this request"). The docs do not promise either status or either text for the Image API, so a check on them rests on two observations, not on a documented contract.

### Claims that did not re-check

These come from the task envelope (ORV-342 comment 11128, not read in this task) and are observations of the main session on the owner's account, not page text. They carry no confidence. The OpenRouter pages in `source:` were searched for each message text and for the 400 status on a refusal: the errors guide (no "copyright", no message text for routing), the routing guide (no "no endpoints", no message text), the ZDR guide (no error described) and the Image API reference (no moderation or refusal text); none states them.

- The evaluation run's 16 requests, pinned to `google-ai-studio`, answered HTTP 404.
- A diagnostic request with provider `google-ai-studio` answered 404 with: "0 endpoints out of 1 requested are available matching your guardrail restrictions and data policy ... ZDR violation (account settings): 1 endpoint excluded; configurable at https://openrouter.ai/settings/privacy".
- A diagnostic request with provider `google-vertex/global` passed routing and answered 400 with: "Gemini blocked this request: it was flagged for copyrighted or trademarked material".
- The main session ruled to keep the owner's zero-retention setting and move the pin to the endpoint it allows. That is a ruling, recorded here only as context.

## Why it matters for ORIVILO

ADR 0018 decision 4 pins `provider: { only: ["google-ai-studio"], allow_fallbacks: false }`, and the pages read today say a ZDR setting removes AI Studio endpoints for Google models while the model's Vertex endpoint, `google-vertex/global`, is on the ZDR list as a Safety Retention endpoint. Which endpoint to pin, how the adapter tells a routing refusal from a model refusal when the documented codes differ from the observed ones, and what the privacy notice says about Vertex's 90-day flagged-prompt retention are for the architect and the owner.
