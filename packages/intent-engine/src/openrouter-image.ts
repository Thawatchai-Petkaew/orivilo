import { z } from "zod";
import { toMicroUsd } from "./money";
import { BodyTooLargeError, readBounded, type FetchLike } from "./openrouter";

/**
 * The image request of ADR 0018 decision 4 (ORV-339 `logo-request-1`, `logo-answer-1`): one POST to
 * OpenRouter's Image API for one image, and the checks of its answer. Pure: the key and `fetch` are
 * passed in. The answer is model output, so it is data: bounded, parsed with zod, decoded strictly,
 * typed by its magic bytes, and never executed or parsed as markup.
 */

export const OPENROUTER_IMAGES_URL = "https://openrouter.ai/api/v1/images";

/** `logo-answer-1`: the body bound, read before any parse (12 MiB, W3). */
export const IMAGE_BODY_MAX_BYTES = 12_582_912;

/** The decoded image cap (4 MiB), under the 4.5 MB response body of a Vercel function (K-0081). */
export const IMAGE_MAX_BYTES = 4_194_304;

export type ImageMediaType = "image/png" | "image/jpeg" | "image/webp";

/** Why a request gave no image: the first check that failed, in the order of `requestImage`. */
export type ImageClause =
  "http" | "network" | "timeout" | "bound" | "schema" | "decode" | "type" | "size";

/** A checked answer. `costMicroUsd` is what OpenRouter reported, or null: never 0 for "not reported". */
export type ImageAnswer =
  | { ok: true; bytes: Uint8Array; mediaType: ImageMediaType; costMicroUsd: number | null }
  | { ok: false; clause: ImageClause; costMicroUsd: number | null };

// The engine's tsconfig has no DOM or Node lib (as in openrouter.ts): only the member used here.
declare class TextDecoder {
  decode(input: Uint8Array): string;
}

/** The aspect ratios asked for: the logo's square and the mood board's (ORV-370 section 4). */
export type ImageRatio = "1:1" | "3:2";

/**
 * `logo-request-1`: exactly these six keys, one image per request, one provider, no fallback. The
 * `provider` object also requires zero data retention and denies data collection (ADR 0018
 * addition of 2026-12-07 (ORV-342), section 3); neither field can loosen the account's settings.
 */
export function imageRequestBody(
  model: string,
  prompt: string,
  provider: string,
  ratio: ImageRatio = "1:1",
) {
  return {
    model,
    prompt,
    n: 1 as const,
    resolution: "1K" as const,
    aspect_ratio: ratio,
    provider: {
      only: [provider] as [string],
      allow_fallbacks: false as const,
      zdr: true as const,
      data_collection: "deny" as const,
    },
  };
}

/**
 * ADR 0018 decision 4, the answer: exactly one item with `b64_json`; `usage` and its `cost` are
 * optional, and a cost that is present is a number at or above 0. Unknown keys are dropped, and
 * `media_type` is never read for the type.
 */
const answerSchema = z.object({
  data: z.array(z.object({ b64_json: z.string().min(1) })).length(1),
  usage: z.object({ cost: z.number().min(0).optional() }).optional(),
});

/**
 * An image answer counts `usage.cost` alone (ORV-284 tech notes L10): image jobs do not use the
 * owner's Anthropic key, so the text path's `is_byok` rule does not apply. Null when not reported.
 */
function imageCostMicroUsd(body: unknown): number | null {
  const cost = (body as { usage?: { cost?: unknown } | null } | null)?.usage?.cost;
  return typeof cost === "number" ? toMicroUsd(cost) : null;
}

/** The part of an abort signal read here: whether it fired. */
function aborted(signal: unknown): boolean {
  return (signal as { aborted?: unknown } | null | undefined)?.aborted === true;
}

/**
 * One POST for one image. Headers are Authorization, Content-Type and X-Title only. Never throws:
 * every failure is an answer with its clause, and no provider message, header or key is kept.
 */
export async function requestImage(
  options: {
    apiKey: string;
    model: string;
    provider: string;
    fetch: FetchLike;
    signal?: unknown;
    ratio?: ImageRatio;
  },
  prompt: string,
): Promise<ImageAnswer> {
  const init = {
    method: "POST" as const,
    headers: {
      Authorization: `Bearer ${options.apiKey}`,
      "Content-Type": "application/json",
      "X-Title": "ORIVILO",
    },
    body: JSON.stringify(imageRequestBody(options.model, prompt, options.provider, options.ratio)),
    ...(options.signal !== undefined ? { signal: options.signal } : {}),
  };
  let response;
  try {
    response = await options.fetch(OPENROUTER_IMAGES_URL, init);
  } catch {
    return {
      ok: false,
      clause: aborted(options.signal) ? "timeout" : "network",
      costMicroUsd: null,
    };
  }
  if (!response.ok) {
    // Never read: a provider message is not kept.
    void response.body
      ?.getReader()
      .cancel()
      .catch(() => undefined);
    return { ok: false, clause: "http", costMicroUsd: null };
  }
  let body: Uint8Array;
  try {
    body = await readBounded(response.body, IMAGE_BODY_MAX_BYTES);
  } catch (error) {
    if (error instanceof BodyTooLargeError)
      return { ok: false, clause: "bound", costMicroUsd: null };
    return {
      ok: false,
      clause: aborted(options.signal) ? "timeout" : "network",
      costMicroUsd: null,
    };
  }
  return checkImageAnswer(body);
}

const TIMED_OUT: ImageAnswer = { ok: false, clause: "timeout", costMicroUsd: null };

/**
 * The requests of one round (`logo-round-1` step 9): one for each prompt, all started together,
 * none retried. A request that has not answered when the deadline is reached counts as timed out.
 * `onAnswer` is called exactly once for each, at its answer or at the deadline, and must not throw.
 * Answers come back in the order of the prompts. Not exported from the engine's index: a round
 * builds its own prompts, so no caller can hand it one.
 */
export function requestImages(
  options: {
    apiKey: string;
    model: string;
    provider: string;
    fetch: FetchLike;
    ratio?: ImageRatio;
  },
  deadline: { signal: unknown; reached: Promise<void> },
  prompts: readonly string[],
  onAnswer: (index: number, answer: ImageAnswer) => void,
): Promise<ImageAnswer[]> {
  return Promise.all(
    prompts.map(async (prompt, index) => {
      const answer = await Promise.race([
        requestImage({ ...options, signal: deadline.signal }, prompt),
        deadline.reached.then(() => TIMED_OUT),
      ]);
      onAnswer(index, answer);
      return answer;
    }),
  );
}

/** `logo-answer-1` on a body already read within the bound: JSON, schema, base64, type, size. */
export function checkImageAnswer(body: Uint8Array): ImageAnswer {
  let json: unknown;
  try {
    json = JSON.parse(new TextDecoder().decode(body));
  } catch {
    return { ok: false, clause: "schema", costMicroUsd: null };
  }
  // Read before the checks: an answer refused below still cost what it cost (ORV-121).
  const costMicroUsd = imageCostMicroUsd(json);
  const parsed = answerSchema.safeParse(json);
  if (!parsed.success) return { ok: false, clause: "schema", costMicroUsd };
  const bytes = decodeBase64Strict(parsed.data.data[0]?.b64_json ?? "");
  if (bytes === null) return { ok: false, clause: "decode", costMicroUsd };
  const mediaType = mediaTypeOf(bytes);
  if (mediaType === null) return { ok: false, clause: "type", costMicroUsd };
  if (bytes.byteLength > IMAGE_MAX_BYTES) return { ok: false, clause: "size", costMicroUsd };
  return { ok: true, bytes, mediaType, costMicroUsd };
}

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG = [0xff, 0xd8, 0xff];
const RIFF = [0x52, 0x49, 0x46, 0x46];
const WEBP = [0x57, 0x45, 0x42, 0x50];

const startsWith = (bytes: Uint8Array, signature: number[], at = 0): boolean =>
  signature.every((b, i) => bytes[at + i] === b);

/** W6: the type of an image by its magic bytes only; PNG, JPEG or WebP, else null. */
export function mediaTypeOf(bytes: Uint8Array): ImageMediaType | null {
  if (startsWith(bytes, PNG)) return "image/png";
  if (startsWith(bytes, JPEG)) return "image/jpeg";
  if (startsWith(bytes, RIFF) && startsWith(bytes, WEBP, 8)) return "image/webp";
  return null;
}

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const VALUE_OF = new Map([...ALPHABET].map((char, value) => [char.charCodeAt(0), value]));
const PAD = "=".charCodeAt(0);

/**
 * Strict standard base64: a length that is a multiple of 4, only the standard alphabet, `=` only
 * as the last one or two characters, and zero bits in the unused part of the last character. Null
 * for anything else, and for no text.
 */
export function decodeBase64Strict(text: string): Uint8Array | null {
  if (text.length === 0 || text.length % 4 !== 0) return null;
  let pad = 0;
  if (text.charCodeAt(text.length - 1) === PAD)
    pad = text.charCodeAt(text.length - 2) === PAD ? 2 : 1;
  const symbols = text.length - pad;
  const out = new Uint8Array((text.length / 4) * 3 - pad);
  let at = 0;
  let bits = 0;
  let held = 0;
  for (let i = 0; i < symbols; i++) {
    const value = VALUE_OF.get(text.charCodeAt(i));
    if (value === undefined) return null;
    bits = (bits << 6) | value;
    held += 6;
    if (held >= 8) {
      held -= 8;
      out[at++] = (bits >> held) & 0xff;
      bits &= (1 << held) - 1;
    }
  }
  // The bits left over belong to no byte and must be zero.
  return bits === 0 ? out : null;
}
