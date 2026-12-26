import { z } from "zod";

import type { Complete } from "./llm-interpreter";
import { sumToMicroUsd, toMicroUsd } from "./money";

/**
 * The one way the product calls a model (ADR 0009): OpenRouter's chat completions endpoint, one
 * pinned model per job. Pure: the key and `fetch` are passed in, so only the server module that
 * wires them ever holds the key, and the tests pass a recorded response instead of the network.
 */

/** One pinned model per job (ADR 0009 point 2). Changing one is a contract change. */
export const AI_MODELS = {
  chat: "anthropic/claude-sonnet-5.5",
  instant: "anthropic/claude-haiku-5.5",
  interpret: "anthropic/claude-sonnet-5.5",
  see: "anthropic/claude-sonnet-5.5",
  "logo-vector": "anthropic/claude-opus-5.5",
  "logo-image": "google/gemini-nano-banana-2.1",
  // ORV-281, ADR 0009 addition of 2026-11-18: read only by `business/read.ts`.
  "business-read": "anthropic/claude-sonnet-5.5",
  // ORV-292, ADR 0009 addition for the positioning-draft job: read only by `business/positioning-draft.ts`.
  "positioning-draft": "anthropic/claude-sonnet-5.5",
  // ORV-362, ADR 0009 addition of 2026-12-24: read only by `business/brand-draft.ts`.
  "brand-draft": "anthropic/claude-sonnet-5.5",
  // ORV-363, ADR 0009 addition of 2026-12-24: read only by `business/color-draft.ts`.
  "color-draft": "anthropic/claude-sonnet-5.5",
  // ORV-376, ADR 0009 addition of 2026-12-24: read only by `business/verbal-draft.ts`.
  "verbal-draft": "anthropic/claude-sonnet-5.5",
} as const;
export type AiJob = keyof typeof AI_MODELS;

/**
 * What a person reads for each pinned model (ORV-385). A new pin with no name here does not compile.
 * The id itself is never shown.
 */
export const AI_MODEL_NAMES: Readonly<Record<(typeof AI_MODELS)[AiJob], string>> = {
  "anthropic/claude-sonnet-5.5": "Claude Sonnet 5.5",
  "anthropic/claude-haiku-5.5": "Claude Haiku 5.5",
  "anthropic/claude-opus-5.5": "Claude Opus 5.5",
  "google/gemini-nano-banana-2.1": "Gemini Nano Banana 2.1",
};

/**
 * Price constants of the image jobs, beside the pinned id (ADR 0018 decision 4, ORV-339
 * `logo-estimate-1`). A job with no entry, or an entry naming another model than the pin, has no
 * price: the round is refused (fail closed).
 */
export const AI_IMAGE_PRICES = {
  "logo-image": {
    model: AI_MODELS["logo-image"],
    /** 30 millionths of a US dollar per output image token. K-0074, fact, read 2026-10-26. */
    outputMicroUsdPerToken: 30,
    /**
     * 1,864 tokens per 1K image, measured on one run of 16 images (`logo-eval-2`,
     * `logo-eval/results.json`) by the rule of ADR 0018 addition of 2026-12-07 (ORV-342),
     * decision 2, section 2: the highest reported cost of one image, 55,893, divided by 30 and
     * rounded up. An effective count that folds in whatever the reported cost holds beyond output
     * image tokens, not a token count read from an answer.
     */
    tokensPerImage: 1_864,
    tokensPerImageIs: "measured",
  },
} as const;

/**
 * The one provider each image job may use, with no fallback (ADR 0018 decision 4). `logo-image` is
 * the one endpoint `google-vertex/global`, by its full slug (ADR 0018 addition of 2026-12-07
 * (ORV-342), section 2): the account's zero data retention removes the AI Studio endpoint.
 */
export const AI_IMAGE_PROVIDERS = { "logo-image": "google-vertex/global" } as const;

export const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

/** The part of `fetch` this module uses, so the engine needs no DOM or Node types. */
export type FetchLike = (
  url: string,
  init: { method: "POST"; headers: Record<string, string>; body: string; signal?: unknown },
) => Promise<{ ok: boolean; status: number; body: ResponseBody | null }>;

export interface OpenRouterOptions {
  apiKey: string;
  model: string;
  fetch: FetchLike;
  /** An abort signal from the caller, which sets the timeout and then falls back (ADR 0009 point 3). */
  signal?: () => unknown;
  maxTokens?: number;
  /**
   * Called exactly once for every request sent, before the call returns or throws, with the cost
   * OpenRouter reported (ORV-121). Not called when `fetch` was never invoked. Must not throw.
   */
  onCall?: (call: OpenRouterCall) => void;
}

/** What one request cost: millionths of a US dollar, or null when OpenRouter reported none. */
export interface OpenRouterCall {
  costMicroUsd: number | null;
}

/**
 * What a 200 chat completions answer cost in total (K-0091, ORV-284 `byok-cost-1`), in millionths
 * of a US dollar. `usage.is_byok` false: `usage.cost`. True: `usage.cost` (OpenRouter's fee) plus
 * the provider's charge, `usage.cost_details.upstream_inference_cost`, only when that is above 0
 * and above the fee. `null` for anything else: never 0 for "not reported". A reported 0 on a
 * `is_byok` false answer stays 0.
 */
export function reportedCostMicroUsd(body: unknown): number | null {
  if (typeof body !== "object" || body === null) return null;
  const usage = (body as { usage?: unknown }).usage;
  if (typeof usage !== "object" || usage === null) return null;
  const {
    cost,
    is_byok: isByok,
    cost_details: details,
  } = usage as { cost?: unknown; is_byok?: unknown; cost_details?: unknown };
  if (typeof cost !== "number") return null;
  if (isByok === false) return toMicroUsd(cost);
  if (isByok !== true || typeof details !== "object" || details === null) return null;
  const upstream = (details as { upstream_inference_cost?: unknown }).upstream_inference_cost;
  // A fee at or above the charge means `cost` may already hold it. A negative fee is refused by the
  // sum, and a charge of 0 or less can never be above a fee the sum accepts.
  if (typeof upstream !== "number" || !(cost < upstream)) return null;
  return sumToMicroUsd([cost, upstream]);
}

/** The request body for one structured call. Zero retention and no training on every request. */
export function openRouterBody(model: string, request: Parameters<Complete>[0], maxTokens: number) {
  return {
    model,
    messages: [
      { role: "system", content: request.system },
      { role: "user", content: request.user },
    ],
    response_format: {
      type: "json_schema",
      json_schema: { name: request.schemaName, strict: true, schema: request.schema },
    },
    // No `temperature`: the interpret model's endpoints do not list it, and with
    // `require_parameters` an unsupported parameter leaves no endpoint, so the call fails.
    max_tokens: maxTokens,
    provider: { ...PROVIDER },
  };
}

/** No fallback to another model or to an endpoint that keeps data (ADR 0009 points 3 and 4). */
const PROVIDER = {
  zdr: true,
  data_collection: "deny",
  require_parameters: true,
  allow_fallbacks: false,
} as const;

function requestInit(options: OpenRouterOptions, body: unknown) {
  return {
    method: "POST" as const,
    headers: {
      Authorization: `Bearer ${options.apiKey}`,
      "Content-Type": "application/json",
      "X-Title": "ORIVILO",
    },
    body: JSON.stringify(body),
    ...(options.signal ? { signal: options.signal() } : {}),
  };
}

/** OpenRouter's own message says why (no endpoint, bad schema, no credit); kept short. */
function shortMessage(error: unknown): string {
  const message = (error as { message?: unknown } | null | undefined)?.message;
  return typeof message === "string" ? message.slice(0, 200) : "";
}

async function statusError(response: { status: number; body: ResponseBody | null }) {
  const body = (await readBoundedJson(response.body).catch(() => null)) as {
    error?: unknown;
  } | null;
  return new Error(`OpenRouter answered ${response.status}. ${shortMessage(body?.error)}`.trim());
}

/** A `Complete` that calls OpenRouter. Throws on any failure; it never retries with other settings. */
export function openRouterComplete(options: OpenRouterOptions): Complete {
  return async (request) => {
    // Built before the `try`: a throw here (the body, the `signal()` call) sends nothing, so
    // `onCall` records nothing (ORV-121 spend-cap-1).
    const init = requestInit(
      options,
      openRouterBody(options.model, request, options.maxTokens ?? 2000),
    );
    let costMicroUsd: number | null = null;
    try {
      const response = await options.fetch(OPENROUTER_URL, init);
      if (!response.ok) throw await statusError(response);
      const body = (await readBoundedJson(response.body)) as {
        model?: unknown;
        choices?: { message?: { content?: unknown } }[];
      };
      // Read first: an answer refused below still cost what it cost (ORV-121 spend-cap-1).
      costMicroUsd = reportedCostMicroUsd(body);
      // The answer names its model: the pinned id, or it with a dated suffix (pinnedModel).
      if (!pinnedModel(body.model, options.model)) {
        throw new Error("OpenRouter answered with another model.");
      }
      const content = body.choices?.[0]?.message?.content;
      if (typeof content !== "string") throw new Error("OpenRouter returned no text.");
      return content;
    } finally {
      options.onCall?.({ costMicroUsd });
    }
  };
}

/** One event of a streamed answer: words to add, or the end of a whole answer. */
export type StreamPiece =
  | { type: "text"; text: string }
  /** Always the last piece of a whole answer. `cut` is true when it met the token bound. */
  | { type: "end"; cut: boolean };

/** The most bytes of a streamed answer the client reads, comments and framing included. */
const STREAM_MAX_BYTES = 1_048_576;

/** The members read from one `chat.completion.chunk` (K-0458). */
const streamChunk = z.object({
  model: z.unknown().optional(),
  error: z.unknown().optional(),
  choices: z
    .array(
      z.object({
        delta: z.object({ content: z.string().nullish() }).nullish(),
        finish_reason: z.string().nullish(),
      }),
    )
    .nullish(),
});

// A fixed message: the event holds words of the turn, which must not reach a log.
const unreadable = () => new Error("OpenRouter sent an event that cannot be read.");

function parseEvent(data: string) {
  let value: unknown;
  try {
    value = JSON.parse(data);
  } catch {
    throw unreadable();
  }
  const chunk = streamChunk.safeParse(value);
  if (!chunk.success) throw unreadable();
  return { value, chunk: chunk.data };
}

/**
 * The `data:` values of a server-sent event stream, up to `[DONE]`. Comment lines and other fields
 * are skipped, and a last line that never ended is dropped. A letter split over two reads is decoded
 * whole. Past STREAM_MAX_BYTES it throws; leaving early for any reason cancels the body.
 */
async function* eventData(body: ResponseBody | null): AsyncGenerator<string, void, undefined> {
  if (body === null) return;
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let ended = false;
  try {
    let total = 0;
    let rest = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        ended = true;
        return;
      }
      if (value === undefined) continue;
      total += value.byteLength;
      if (total > STREAM_MAX_BYTES) {
        throw new BodyTooLargeError(
          `OpenRouter answered with more than ${STREAM_MAX_BYTES} bytes.`,
        );
      }
      const lines = (rest + decoder.decode(value, { stream: true })).split("\n");
      rest = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const data = line.slice("data:".length).trim();
        if (data === "[DONE]") return;
        yield data;
      }
    }
  } finally {
    if (!ended) void reader.cancel().catch(() => undefined);
  }
}

/**
 * One streamed, plain-text call (ORV-369), on the form of K-0458. The request is sent when the
 * stream is first read. It gives the words as they arrive and then one `end` piece; a failure,
 * an abort included, throws, and there is no retry. A stream is whole only with the finish reason
 * `stop` or `length`. `onCall` has run before `end` or the throw. A caller that leaves the stream
 * early aborts the call, and its cost is then not reported.
 */
export function openRouterStream(options: OpenRouterOptions) {
  return async function* (request: {
    system: string;
    user: string;
  }): AsyncGenerator<StreamPiece, void, undefined> {
    // Built before the `try`, as in openRouterComplete: a throw here sends nothing.
    const init = requestInit(options, {
      model: options.model,
      messages: [
        { role: "system", content: request.system },
        { role: "user", content: request.user },
      ],
      stream: true,
      max_tokens: options.maxTokens ?? 2000,
      provider: { ...PROVIDER },
    });
    let costMicroUsd: number | null = null;
    let finish: string | undefined;
    try {
      const response = await options.fetch(OPENROUTER_URL, init);
      if (!response.ok) throw await statusError(response);
      let otherModel = false;
      let hasText = false;
      // The finish reason does not end the reading: the usage may come after it.
      for await (const data of eventData(response.body)) {
        const { value, chunk } = parseEvent(data);
        // From any chunk, and before any refusal: a failed answer still cost what it cost.
        costMicroUsd = reportedCostMicroUsd(value) ?? costMicroUsd;
        if (chunk.error != null) {
          throw new Error(`OpenRouter failed in the stream. ${shortMessage(chunk.error)}`.trim());
        }
        // Another model: give none of its words, but read on for the cost.
        otherModel ||= !pinnedModel(chunk.model, options.model);
        const choice = chunk.choices?.[0];
        finish = choice?.finish_reason ?? finish;
        const text = choice?.delta?.content;
        if (text && !otherModel) {
          hasText = true;
          yield { type: "text", text };
        }
      }
      if (otherModel) throw new Error("OpenRouter answered with another model.");
      if (finish === undefined) {
        throw new Error("OpenRouter's stream ended without a finish reason.");
      }
      if (finish !== "stop" && finish !== "length") {
        throw new Error("OpenRouter did not finish the answer.");
      }
      if (!hasText) throw new Error("OpenRouter returned no text.");
    } finally {
      options.onCall?.({ costMicroUsd });
    }
    yield { type: "end", cut: finish === "length" };
  };
}

/** The most bytes of an OpenRouter answer body the client reads (`orv160-bound-response`). */
const RESPONSE_MAX_BYTES = 65_536;

/** The part of a web `ReadableStream<Uint8Array>` this module reads; `Response.body` fits it. */
export interface ResponseBody {
  getReader(): {
    read(): Promise<{ done: boolean; value?: Uint8Array | undefined }>;
    cancel(reason?: unknown): Promise<void>;
  };
}

// The engine's tsconfig has no DOM or Node lib (as in read-page.ts): only the member used here.
declare class TextDecoder {
  decode(input: Uint8Array, options?: { stream: boolean }): string;
}

/** Thrown by `readBounded` once a body passes its bound. */
export class BodyTooLargeError extends Error {}

/**
 * Reads a body into bytes, counting them as they arrive. Once the count passes `max` it stops
 * reading, cancels the stream and throws a `BodyTooLargeError` before anything is parsed.
 * `Content-Length` is never read. A null body reads as no bytes.
 */
export async function readBounded(body: ResponseBody | null, max: number): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  let total = 0;
  if (body !== null) {
    const reader = body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value === undefined) continue;
      total += value.byteLength;
      if (total > max) {
        void reader.cancel().catch(() => undefined);
        throw new BodyTooLargeError(`OpenRouter answered with more than ${max} bytes.`);
      }
      chunks.push(value);
    }
  }
  const all = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) {
    all.set(chunk, at);
    at += chunk.byteLength;
  }
  return all;
}

/**
 * Reads a body as JSON within RESPONSE_MAX_BYTES: past it nothing is parsed, so the cost in that
 * body is never read and `onCall` gets null (a route into `orv160-wallet-gap`). A null body reads
 * as "".
 */
async function readBoundedJson(body: ResponseBody | null): Promise<unknown> {
  return JSON.parse(new TextDecoder().decode(await readBounded(body, RESPONSE_MAX_BYTES)));
}

/** The pinned id, or the pinned id followed by `-` and 8 digits (`orv160-answer-model`). */
function pinnedModel(answered: unknown, pinned: string): boolean {
  return (
    typeof answered === "string" &&
    (answered === pinned ||
      (answered.startsWith(`${pinned}-`) && /^\d{8}$/.test(answered.slice(pinned.length + 1))))
  );
}
