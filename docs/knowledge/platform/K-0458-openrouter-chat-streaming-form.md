---
id: K-0458
topic: platform
claim: With stream true, OpenRouter's chat completions endpoint sends server-sent events whose data lines are chat.completion.chunk objects with the text in choices[0].delta.content, plus comment lines to skip, then usage with its cost just before a final [DONE] with no request option; an error before the response is committed is a JSON body with an HTTP status, and a later one is a chunk with a top-level error and finish_reason error under status 200; aborting stops processing and billing on supported providers (Anthropic is listed, AWS Bedrock and Google are not), and OpenRouter's own pages disagree on what is charged on the others.
source: "https://openrouter.ai/docs/api/reference/streaming.md; https://openrouter.ai/docs/api/reference/overview.md; https://openrouter.ai/docs/api/reference/errors-and-debugging.md; https://openrouter.ai/docs/api/api-reference/chat/send-chat-completion-request.md; https://openrouter.ai/docs/guides/administration/usage-accounting.md; https://openrouter.ai/docs/api/api-reference/generations/get-generation.md; https://openrouter.ai/docs/guides/features/broadcast/generation-metadata.md; https://openrouter.ai/docs/guides/best-practices/prompt-caching.md; https://openrouter.ai/docs/guides/features/zero-completion-insurance.md; https://openrouter.ai/docs/guides/overview/multimodal/image-generation.md; https://openrouter.ai/blog/insights/reliability-failover/; https://learn.openrouter.ai/courses/first-request/stream-it; docs/knowledge/platform/K-0413-openrouter-anthropic-models-prices-and-endpoints.md; packages/intent-engine/src/openrouter.ts"
retrieved: 2026-12-24
confidence: 0.75
applies_to: [ORV-369, ADR-0009]
license: own-words
---

## Evidence

Every https URL in `source:` is OpenRouter's own (docs, blog, course), so together they count as one source (cap 0.8). The entry sits at 0.75 because those pages disagree on two points, both set out below: which chunk carries the usage, and the charge after a cancel on a provider that cannot be stopped. All were read on 2026-12-24 through a fetch tool that returns page text to a reading model, treated as untrusted data; the quotes are the excerpts it returned. **No call was made: nothing here was measured on a real stream.** The pages carry no reuse license that we saw, so the rest is in our words.

From the streaming page:

> If you parse the stream by hand, skip lines that start with `:` before calling `JSON.parse`.

> Any error after that point arrives as an SSE event rather than as an HTTP status.

From the API overview:

> When streaming, usage is returned exactly once in the final chunk before the [DONE] message.

## Chunk form and text (fact)

- **Transport.** Server-sent events, `text/event-stream`: each event is a `data:` line with one JSON object (chat completions reference, streaming page).
- **Chunk.** `ChatStreamChunk` requires `id`, `object` (always `chat.completion.chunk`), `created`, `model` and `choices`; `usage`, `error`, `service_tier` and others are optional (reference).
- **Choice.** Requires `index`, `delta` and `finish_reason`; `finish_reason` may be null (reference).
- **Text.** The new piece of text is in `choices[0].delta.content`, a string or null. No field of `delta` is required; the others are `role` (`assistant`), `reasoning`, `reasoning_details`, `refusal`, `tool_calls` and `audio` (reference). So a chunk can carry no text.
- **Generation id.** Also in the `X-Generation-Id` response header "for all endpoints" (streaming page), so it is known before the first chunk.

## Comment lines (fact)

- "OpenRouter occasionally sends comments to prevent connection timeouts." The example is `: OPENROUTER PROCESSING`; it "can be safely ignored" (streaming page).
- Not stated: how often they come, or whether other comment texts exist.

## Finish reason (fact)

- Normalised values: `tool_calls`, `stop`, `length`, `content_filter`, `error`. The provider's own value is in `native_finish_reason` (overview).
- **It appears twice**, "once on the last content-bearing chunk and again on the usage chunk"; the page says to treat the usage chunk "as an accounting frame" "rather than a second terminal event" (streaming page).
- An answer that meets the token limit ends with `length` (streaming page, errors page).

## Usage and cost (fact, with one disagreement)

- **Where.** "every stream ends with an extra chunk that carries the `usage` object for the request", "sent just before the `[DONE]` message" (streaming page).
- **Its form.** One choice with a delta free of content, not the empty `choices` array of OpenAI's form (streaming page, overview). The sample delta is `{"content":"","role":"assistant"}`.
- **Disagreement.** The "illustrative example" of OpenRouter's course puts `usage` on the same chunk as the first and only `finish_reason: "stop"`, with an empty `delta`, and shows no extra chunk. Both forms place it in the last chunk before `[DONE]`.
- **Cost.** `usage.cost`, a number or null and not a required field, described as "Cost of the completion"; `prompt_tokens`, `completion_tokens` and `total_tokens` are required in `usage` (reference). Unit and meaning are in [[K-0091-openrouter-chat-completions-usage-cost]].
- **No option is needed.** `stream_options.include_usage`: "Deprecated: This field has no effect. Full usage details are always included." (reference). The usage accounting page says the same of `usage: { include: true }`.

## Errors (fact)

- **Before the response is committed.** An ordinary JSON body, `{"error": {"code": 400, "message": "..."}}`, "with the appropriate HTTP status code". The streaming page lists 400, 401, 402, 429, 502 and 503; the reference documents also 403, 404, 408, 413, 422, 500, 524 and 529.
- **When it is committed.** "Once the provider has returned response headers, the `200 OK` status is committed even if no token has been produced yet." "The error can be the first and only event in the stream." A 200 with an `error` chunk and no content is to be treated "as a failure, not a success" (streaming page).
- **In the stream.** A chunk with a top-level `error` beside `choices`; `error` holds `code` (integer), `message`, and optional `metadata` with `error_type` and `provider_code` (reference). The streaming page's sample:

```text
data: {"id":"cmpl-abc123","object":"chat.completion.chunk","created":1234567890,"model":"openai/gpt-4o","provider":"openai","error":{"code":502,"message":"Provider disconnected unexpectedly"},"choices":[{"index":0,"delta":{"content":""},"finish_reason":"error"}]}
```

- **After it.** "The stream is terminated after this unified error event" (streaming page). Not stated on the streaming or errors page: whether a usage chunk or `[DONE]` still follows.
- **Charge.** The zero completion insurance page says tokens are not billed when "The response has an error finish reason", or with zero completion tokens and a blank finish reason. It does not speak of streams that broke after some text. OpenRouter's blog says users "have reported cases" where "partial outputs were counted despite an error" (reports, not measured).

## Final marker (fact)

- `data: [DONE]`, which is not JSON. It comes after the usage chunk (streaming page, overview, course).

## Cancel and the charge

- **How.** "Streaming requests can be cancelled by aborting the connection." (streaming page).
- **Supported providers.** "this immediately stops model processing and billing." The list includes **Anthropic** and Azure (streaming page). The text already produced is still charged: "a cancelled stream still bills for the tokens produced before cancellation" (image generation guide, on chat completions). The prompt is billed "at the uncached input rate", because the provider's final usage never arrives (prompt caching guide).
- **Not supported.** The list includes **AWS Bedrock**, Google and Google AI Studio (streaming page). Google Vertex is not named, and the page does not say whether "Google" covers it. Claude Platform on AWS did not appear in either list as returned.
- **OpenRouter's pages disagree on the charge there:**
  - Streaming page: "the model will continue processing" and "you will be billed for the complete response."
  - Blog on failover (updated 2026-09-24): on Bedrock, Groq, Google and Mistral "the model keeps generating (and billing)".
  - Broadcast metadata page, chat row for an upstream that cannot be aborted: OpenRouter bills "Output delivered before the disconnect."; the provider finishes in the background and "may bill your provider key for more output than OpenRouter billed."
  - Prompt caching guide, with no provider exception for the output: "you are not billed for output you never receive."
- **For Anthropic models** the provider that serves the call decides, not the model name: no page read gives a rule per model.
- **Learning the cost after a cancel.** The usage is in the last chunk, so a client that left has not read it (our reading). `GET /api/v1/generation` has a required `total_cost` and a `cancelled` flag (nullable), and takes the generation id. Not stated: that a cancelled generation can be fetched, or how soon. The broadcast page says `cancelled` stays `false` when the upstream could not be aborted, and such rows "look the same as completed generations".

## Our reading, not a stated fact

- Our calls send `zdr: true` and `allow_fallbacks: false` (`packages/intent-engine/src/openrouter.ts`). [[K-0413-openrouter-anthropic-models-prices-and-endpoints]] found only Amazon Bedrock and Google endpoints for Anthropic models in the ZDR list on 2026-11-18. Read together, our chat would be served by providers on the "not supported" side (Bedrock by name, Vertex not stated), so the Anthropic line above would not apply to it. The provider lists were not re-read for this entry.
- A reader that takes `usage` from any chunk that has it, and does not stop at the first `finish_reason`, fits both forms of the usage chunk.

## Why it matters for ORIVILO

The streaming client of ORV-369 needs this form before it is built. For the tech notes' choice to read a stopped answer to its end: that is the one path where the docs say the cost arrives in the stream; the charge after a cancel on Bedrock or Google is an open point only a real call can settle. The choice stays the architect's.
