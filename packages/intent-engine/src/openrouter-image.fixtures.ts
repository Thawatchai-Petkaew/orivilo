import type { FetchLike, ResponseBody } from "./openrouter";

// Fixtures of the image job tests (ORV-339 tech notes section 5.5): synthetic bytes, answer bodies,
// a fake `fetch` and a manual deadline, so no test calls a model or the network (ADR 0009 point 8).
// Test-only: nothing outside a test imports this file.

// The engine's tsconfig has no DOM lib (as in openrouter.test.ts).
declare class TextEncoder {
  encode(input: string): Uint8Array;
}
const encoder = new TextEncoder();

const fromHex = (hex: string): Uint8Array =>
  new Uint8Array((hex.match(/../g) ?? []).map((pair) => Number.parseInt(pair, 16)));

/** A PNG signature, an IHDR chunk and an IEND chunk: synthetic, typed by its signature only. */
export const PNG_BYTES = fromHex(
  "89504e470d0a1a0a0000000d4948445200000001000000010806000000" + "1f15c4890000000049454e44ae426082",
);
/** A JPEG start (JFIF) and its end marker. */
export const JPEG_BYTES = fromHex("ffd8ffe000104a46494600010100000100010000ffd9");
/** RIFF, a length, WEBP and a VP8L chunk start. */
export const WEBP_BYTES = fromHex("524946461a000000574542505650384c0d0000002f00000010070010fd0f");
/** An SVG start (`<svg xml`): an allowed type of nobody. */
export const SVG_BYTES = encoder.encode('<svg xmlns="http://www.w3.org/2000/svg"/>');
/** A GIF89a header. */
export const GIF_BYTES = fromHex("474946383961010001008000");

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** Standard base64 with padding, for the answers the tests build. */
export function encodeBase64(bytes: Uint8Array): string {
  const parts: string[] = [];
  for (let i = 0; i < bytes.byteLength; i += 3) {
    const a = bytes[i] ?? 0;
    const b = bytes[i + 1];
    const c = bytes[i + 2];
    const n = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
    parts.push(
      (ALPHABET[(n >> 18) & 63] ?? "") +
        (ALPHABET[(n >> 12) & 63] ?? "") +
        (b === undefined ? "=" : (ALPHABET[(n >> 6) & 63] ?? "")) +
        (c === undefined ? "=" : (ALPHABET[n & 63] ?? "")),
    );
  }
  return parts.join("");
}

/** A decoded image of exactly `size` bytes: a PNG signature and zero padding. */
export function imageOfSize(size: number): Uint8Array {
  const bytes = new Uint8Array(size);
  bytes.set(PNG_BYTES.subarray(0, 8));
  return bytes;
}

/** The body of an Image API answer: one item holding `bytes` as base64, and the given `usage`. */
export function answerOf(bytes: Uint8Array, extra: Record<string, unknown> = {}): Uint8Array {
  return encoder.encode(
    JSON.stringify({ created: 1, data: [{ b64_json: encodeBase64(bytes) }], ...extra }),
  );
}

/** An answer body made from any JSON value. */
export const jsonBody = (value: unknown): Uint8Array => encoder.encode(JSON.stringify(value));

/** What a fake body saw: reads started and cancels called. */
export type BodySeen = { reads: number; cancels: number };

/** A body that hands out `bytes` in `size`-byte chunks and counts reads and cancels. */
export function chunkedBody(
  bytes: Uint8Array,
  size = 16_384,
): { body: ResponseBody; seen: BodySeen } {
  const seen: BodySeen = { reads: 0, cancels: 0 };
  let at = 0;
  const body: ResponseBody = {
    getReader: () => ({
      read: () => {
        seen.reads += 1;
        if (at >= bytes.byteLength) return Promise.resolve({ done: true });
        const value = bytes.subarray(at, at + size);
        at += size;
        return Promise.resolve({ done: false, value });
      },
      cancel: () => {
        seen.cancels += 1;
        return Promise.resolve();
      },
    }),
  };
  return { body, seen };
}

/** A body of `total` zero bytes in `size`-byte chunks, never held whole in memory. */
export function zeroBody(total: number, size = 1_048_576): { body: ResponseBody; seen: BodySeen } {
  const seen: BodySeen = { reads: 0, cancels: 0 };
  let sent = 0;
  const body: ResponseBody = {
    getReader: () => ({
      read: () => {
        seen.reads += 1;
        if (sent >= total) return Promise.resolve({ done: true });
        const value = new Uint8Array(Math.min(size, total - sent));
        sent += value.byteLength;
        return Promise.resolve({ done: false, value });
      },
      cancel: () => {
        seen.cancels += 1;
        return Promise.resolve();
      },
    }),
  };
  return { body, seen };
}

/** What a fake `fetch` answers: a status with a body, or never (until its signal fires). */
export type Reply = { status: number; body: ResponseBody | null } | "hang";

/** A reply of status 200 holding `bytes`. */
export const okReply = (bytes: Uint8Array): Reply => ({
  status: 200,
  body: chunkedBody(bytes).body,
});

export type RecordedCall = { url: string; init: Parameters<FetchLike>[1] };

/** The part of an abort signal the fakes read and fire. */
export type FakeSignal = {
  aborted: boolean;
  addEventListener(type: "abort", fn: () => void): void;
};

/** An injected deadline: the test fires it, and no timer is involved. */
export function manualDeadline() {
  const listeners: Array<() => void> = [];
  const signal: FakeSignal = {
    aborted: false,
    addEventListener: (_type, fn) => {
      listeners.push(fn);
    },
  };
  let reach: () => void = () => undefined;
  const reached = new Promise<void>((resolve) => {
    reach = resolve;
  });
  return {
    signal,
    reached,
    fire() {
      signal.aborted = true;
      for (const listener of listeners) listener();
      reach();
    },
  };
}

/**
 * A fake `fetch` that records every call and answers the n-th call (from 0) with `replies[n]`.
 * A `"hang"` reply settles only by rejecting when the call's signal fires. A call past the replies
 * is an error: the tests state how many requests they expect.
 */
export function fakeFetch(replies: readonly Reply[]) {
  const calls: RecordedCall[] = [];
  const fetch: FetchLike = (url, init) => {
    const reply = replies[calls.length];
    calls.push({ url, init });
    if (reply === undefined) return Promise.reject(new Error("fake fetch: no reply left"));
    if (reply === "hang") {
      return new Promise((_resolve, reject) => {
        (init.signal as FakeSignal | undefined)?.addEventListener("abort", () =>
          reject(new Error("aborted")),
        );
      });
    }
    return Promise.resolve({
      ok: reply.status >= 200 && reply.status < 300,
      status: reply.status,
      body: reply.body,
    });
  };
  return { fetch, calls };
}

/** A fake `fetch` whose answers the test settles by hand, one per call, in any order. */
export function controlledFetch() {
  const calls: RecordedCall[] = [];
  const settle: Array<(reply: Reply) => void> = [];
  const fetch: FetchLike = (url, init) => {
    calls.push({ url, init });
    return new Promise((resolve) => {
      settle.push((reply) =>
        resolve(
          reply === "hang"
            ? { ok: false, status: 500, body: null }
            : {
                ok: reply.status >= 200 && reply.status < 300,
                status: reply.status,
                body: reply.body,
              },
        ),
      );
    });
  };
  return { fetch, calls, answer: (index: number, reply: Reply) => settle[index]?.(reply) };
}
