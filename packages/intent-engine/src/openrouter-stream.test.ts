import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  AI_MODELS,
  BodyTooLargeError,
  openRouterBody,
  openRouterStream,
  OPENROUTER_URL,
  type FetchLike,
  type OpenRouterCall,
  type ResponseBody,
  type StreamPiece,
} from "./openrouter";

/**
 * ORV-369 S1: the streaming client, on the form of K-0458. Every stream here is made up, not a
 * recording, except the last block's (S4), and no row calls a model or the network.
 */

const MODEL = AI_MODELS.chat;
const REQUEST = { system: "s", user: "u" };
const USAGE = { is_byok: false, cost: 0.014 };

// The engine's tsconfig has no DOM lib (as in openrouter.test.ts).
declare class TextEncoder {
  encode(input: string): Uint8Array;
}
const enc = new TextEncoder();

const event = (chunk: unknown) => `data: ${JSON.stringify(chunk)}\n\n`;

function chunk(content: string | null, finish: string | null = null, extra: object = {}) {
  return event({
    model: MODEL,
    choices: [{ index: 0, delta: { content }, finish_reason: finish }],
    ...extra,
  });
}

const STOP = chunk("", "stop");
const USAGE_CHUNK = chunk("", "stop", { usage: USAGE });
const DONE = "data: [DONE]\n\n";

/** A body that hands out `parts` one read at a time, then ends or rejects with `failure`. */
function body(parts: readonly Uint8Array[], failure?: Error) {
  const seen = { reads: 0, cancels: 0 };
  let at = 0;
  const stream: ResponseBody = {
    getReader: () => ({
      read: () => {
        seen.reads += 1;
        const value = parts[at];
        at += 1;
        if (value !== undefined) return Promise.resolve({ done: false, value });
        return failure ? Promise.reject(failure) : Promise.resolve({ done: true });
      },
      cancel: () => {
        seen.cancels += 1;
        return Promise.resolve();
      },
    }),
  };
  return { stream, seen };
}

/** `text` as bytes, cut into reads of `size` bytes. */
function cut(text: string, size: number): Uint8Array[] {
  const bytes = enc.encode(text);
  const parts: Uint8Array[] = [];
  for (let at = 0; at < bytes.byteLength; at += size) parts.push(bytes.slice(at, at + size));
  return parts;
}

interface Setup {
  status?: number;
  failure?: Error;
  size?: number;
  model?: string;
  maxTokens?: number;
  signal?: () => unknown;
}

function setup(text: string, options: Setup = {}) {
  const { stream, seen } = body(cut(text, options.size ?? 4_096), options.failure);
  const sent: { url: string; init: Parameters<FetchLike>[1] }[] = [];
  const calls: OpenRouterCall[] = [];
  const status = options.status ?? 200;
  const run = openRouterStream({
    apiKey: "k",
    model: options.model ?? MODEL,
    fetch: (url, init) => {
      sent.push({ url, init });
      return Promise.resolve({ ok: status < 300, status, body: stream });
    },
    ...(options.maxTokens === undefined ? {} : { maxTokens: options.maxTokens }),
    ...(options.signal ? { signal: options.signal } : {}),
    onCall: (call) => calls.push(call),
  });
  return { run, seen, sent, calls };
}

/** Reads the whole stream, keeping what came before a failure. */
async function drain(stream: AsyncIterable<StreamPiece>) {
  const pieces: StreamPiece[] = [];
  let error: Error | undefined;
  try {
    for await (const piece of stream) pieces.push(piece);
  } catch (caught) {
    error = caught as Error;
  }
  const text = pieces.map((p) => (p.type === "text" ? p.text : "")).join("");
  return { pieces, text, error };
}

async function read(text: string, options: Setup = {}) {
  const made = setup(text, options);
  const result = await drain(made.run(REQUEST));
  return { ...made, ...result };
}

describe("the request openRouterStream sends", () => {
  it("is a POST to the pinned URL, streamed, with no response_format", async () => {
    const { sent } = await read(chunk("a") + STOP);
    expect(sent).toHaveLength(1);
    const [call] = sent;
    expect(call?.url).toBe(OPENROUTER_URL);
    expect(call?.init.method).toBe("POST");
    expect(call?.init.headers).toEqual({
      Authorization: "Bearer k",
      "Content-Type": "application/json",
      "X-Title": "ORIVILO",
    });
    expect(JSON.parse(call?.init.body ?? "")).toStrictEqual({
      model: MODEL,
      messages: [
        { role: "system", content: "s" },
        { role: "user", content: "u" },
      ],
      stream: true,
      max_tokens: 2000,
      provider: openRouterBody(MODEL, { ...REQUEST, schemaName: "n", schema: {} }, 1).provider,
    });
    expect("signal" in (call?.init ?? {})).toBe(false);
  });

  it("keeps zero retention, denied collection and no fallback", async () => {
    const { sent } = await read(chunk("a") + STOP);
    const sentBody = JSON.parse(sent[0]?.init.body ?? "") as { provider: unknown };
    expect(sentBody.provider).toStrictEqual({
      zdr: true,
      data_collection: "deny",
      require_parameters: true,
      allow_fallbacks: false,
    });
  });

  it("passes maxTokens and the caller's signal on", async () => {
    const marker = {};
    const { sent } = await read(chunk("a") + STOP, { maxTokens: 1_500, signal: () => marker });
    expect((JSON.parse(sent[0]?.init.body ?? "") as { max_tokens: number }).max_tokens).toBe(1500);
    expect(sent[0]?.init.signal).toBe(marker);
  });

  it("sends nothing until the stream is read", () => {
    const { run, sent, calls } = setup(STOP);
    run(REQUEST);
    expect(sent).toEqual([]);
    expect(calls).toEqual([]);
  });
});

describe("the text of the answer", () => {
  const WORDS = chunk("สวัสดี ") + chunk("แบรนด์ 🎨") + USAGE_CHUNK + DONE;

  it.each([1, 2, 3, 5, 7, 4_096])(
    "is whole when the bytes arrive %i at a time, inside letters and between events",
    async (size) => {
      const { text, pieces, error, calls } = await read(WORDS, { size });
      expect(error).toBeUndefined();
      expect(text).toBe("สวัสดี แบรนด์ 🎨");
      expect(pieces.at(-1)).toEqual({ type: "end", cut: false });
      expect(calls).toEqual([{ costMicroUsd: 14000 }]);
    },
  );

  it("comes piece by piece, before the stream has ended", async () => {
    const parts = [enc.encode(chunk("one")), enc.encode(chunk("two") + STOP)];
    const { stream, seen } = body(parts);
    const live = openRouterStream({
      apiKey: "k",
      model: MODEL,
      fetch: () => Promise.resolve({ ok: true, status: 200, body: stream }),
    })(REQUEST);
    expect((await live.next()).value).toEqual({ type: "text", text: "one" });
    expect(seen.reads).toBe(1);
    await live.return();
    expect(seen.cancels).toBe(1);
  });

  it("skips comment lines, other fields and CRLF line ends", async () => {
    const text = `: OPENROUTER PROCESSING\n\n${chunk("a")}:\n\nevent: x\n${chunk("b")}${STOP}${DONE}`;
    const result = await read(text.replaceAll("\n", "\r\n"), { size: 3 });
    expect(result.error).toBeUndefined();
    expect(result.text).toBe("ab");
  });

  it("takes no text from a chunk with no content, a null delta or no choices", async () => {
    const text =
      event({ model: MODEL, choices: [{ delta: { role: "assistant" }, finish_reason: null }] }) +
      event({ model: MODEL, choices: [{ delta: null, finish_reason: null }] }) +
      event({ model: MODEL, choices: [] }) +
      chunk(null) +
      chunk("a") +
      STOP;
    const { pieces, error } = await read(text);
    expect(error).toBeUndefined();
    expect(pieces).toEqual([
      { type: "text", text: "a" },
      { type: "end", cut: false },
    ]);
  });

  it("is marked cut when it met the token bound", async () => {
    const { pieces } = await read(chunk("a") + chunk("", "length") + DONE);
    expect(pieces.at(-1)).toEqual({ type: "end", cut: true });
  });

  it("stops at [DONE] and cancels the rest", async () => {
    const { stream, seen } = body([enc.encode(chunk("a") + STOP + DONE), enc.encode(chunk("b"))]);
    const live = openRouterStream({
      apiKey: "k",
      model: MODEL,
      fetch: () => Promise.resolve({ ok: true, status: 200, body: stream }),
    })(REQUEST);
    expect((await drain(live)).text).toBe("a");
    expect(seen).toEqual({ reads: 1, cancels: 1 });
  });
});

describe("the usage", () => {
  it.each([
    ["on the finish chunk", chunk("a") + USAGE_CHUNK],
    ["in its own chunk after the finish", chunk("a") + STOP + USAGE_CHUNK],
    [
      "in a chunk with no choices after the finish",
      chunk("a") + STOP + event({ model: MODEL, choices: [], usage: USAGE }),
    ],
    ["before a later null usage", chunk("a") + USAGE_CHUNK + chunk("", null, { usage: null })],
  ])("is read %s", async (_name, text) => {
    const { error, calls } = await read(text + DONE);
    expect(error).toBeUndefined();
    expect(calls).toEqual([{ costMicroUsd: 14000 }]);
  });

  it("is not reported when the stream has none", async () => {
    const { error, calls } = await read(chunk("a") + STOP + DONE);
    expect(error).toBeUndefined();
    expect(calls).toEqual([{ costMicroUsd: null }]);
  });

  it("is told to onCall before the end piece", async () => {
    const { run, calls } = setup(chunk("a") + USAGE_CHUNK + DONE);
    let atEnd: OpenRouterCall[] = [];
    for await (const piece of run(REQUEST)) if (piece.type === "end") atEnd = [...calls];
    expect(atEnd).toEqual([{ costMicroUsd: 14000 }]);
  });
});

describe("a failed stream", () => {
  const ERROR = event({
    model: MODEL,
    error: { code: 502, message: "Provider disconnected" },
    choices: [{ index: 0, delta: { content: "" }, finish_reason: "error" }],
  });

  it("an error status before the stream says why, with no cost", async () => {
    const text = JSON.stringify({ error: { message: "no credit" } });
    const { error, pieces, calls, sent } = await read(text, { status: 402 });
    expect(error?.message).toBe("OpenRouter answered 402. no credit");
    expect(pieces).toEqual([]);
    expect(calls).toEqual([{ costMicroUsd: null }]);
    expect(sent).toHaveLength(1);
  });

  it.each([
    ["as the first and only event", ERROR, ""],
    ["after some text", chunk("half") + ERROR + DONE, "half"],
    ["after the finish", chunk("a") + STOP + ERROR, "a"],
    ["with no finish reason", chunk("a") + event({ error: { message: "x" } }), "a"],
  ])("an error in the stream %s fails it", async (_name, text, before) => {
    const result = await read(text);
    expect(result.error?.message).toMatch(/^OpenRouter failed in the stream\./);
    expect(result.text).toBe(before);
    expect(result.pieces.some((p) => p.type === "end")).toBe(false);
    expect(result.calls).toEqual([{ costMicroUsd: null }]);
  });

  it("keeps at most 200 characters of the error's message, and the cost on that chunk", async () => {
    const long = event({ error: { message: "x".repeat(300) }, usage: USAGE });
    const { error, calls } = await read(long);
    expect(error?.message).toBe(`OpenRouter failed in the stream. ${"x".repeat(200)}`);
    expect(calls).toEqual([{ costMicroUsd: 14000 }]);
  });

  it.each([
    ["ends after text", chunk("a")],
    ["holds only [DONE]", DONE],
    ["is empty", ""],
    ["has a finish reason only in a line that never ended", chunk("a") + STOP.trimEnd()],
  ])("with no finish reason, when it %s", async (_name, text) => {
    const { error, calls } = await read(text);
    expect(error?.message).toBe("OpenRouter's stream ended without a finish reason.");
    expect(calls).toEqual([{ costMicroUsd: null }]);
  });

  it("with no body at all", async () => {
    const live = openRouterStream({
      apiKey: "k",
      model: MODEL,
      fetch: () => Promise.resolve({ ok: true, status: 200, body: null }),
    })(REQUEST);
    expect((await drain(live)).error?.message).toContain("without a finish reason");
  });

  it.each(["content_filter", "tool_calls", "error"])(
    "with the finish reason %s, keeping the cost",
    async (finish) => {
      const text = chunk("a") + chunk("", finish, { usage: USAGE }) + DONE;
      const { error, pieces, calls } = await read(text);
      expect(error?.message).toBe("OpenRouter did not finish the answer.");
      expect(pieces.some((p) => p.type === "end")).toBe(false);
      expect(calls).toEqual([{ costMicroUsd: 14000 }]);
    },
  );

  it("with a finish but no text", async () => {
    const { error, calls } = await read(USAGE_CHUNK + DONE);
    expect(error?.message).toBe("OpenRouter returned no text.");
    expect(calls).toEqual([{ costMicroUsd: 14000 }]);
  });

  it.each([
    ["not JSON", "data: secret words\n\n"],
    ["not an object", "data: 5\n\n"],
    ["a chunk of another shape", event({ model: MODEL, choices: [{ delta: { content: 5 } }] })],
  ])("on an event that is %s, without repeating it", async (_name, text) => {
    const { error, calls } = await read(chunk("a") + text + STOP);
    expect(error?.message).toBe("OpenRouter sent an event that cannot be read.");
    expect(calls).toEqual([{ costMicroUsd: null }]);
  });
});

describe("the pinned model", () => {
  it("gives no word of another model, and still reads its cost", async () => {
    const other = event({
      model: "other/model",
      choices: [{ delta: { content: "no" }, finish_reason: null }],
    });
    const { pieces, error, calls } = await read(other + chunk("later") + USAGE_CHUNK + DONE);
    expect(pieces).toEqual([]);
    expect(error?.message).toBe("OpenRouter answered with another model.");
    expect(calls).toEqual([{ costMicroUsd: 14000 }]);
  });

  it("fails a chunk that names no model", async () => {
    const unnamed = event({ choices: [{ delta: { content: "no" }, finish_reason: "stop" }] });
    const { pieces, error } = await read(unnamed);
    expect(pieces).toEqual([]);
    expect(error?.message).toBe("OpenRouter answered with another model.");
  });

  it("accepts the pinned id with a dated suffix", async () => {
    const dated = event({
      model: `${MODEL}-20261001`,
      choices: [{ delta: { content: "a" }, finish_reason: "stop" }],
    });
    expect((await read(dated)).text).toBe("a");
  });
});

describe("the size bound", () => {
  const BOUND = 1_048_576;
  const answer = chunk("a") + USAGE_CHUNK;
  /** `answer` padded with one comment line to exactly `bytes` bytes. */
  const sized = (bytes: number) => `:${"x".repeat(bytes - answer.length - 2)}\n${answer}`;

  it("reads exactly 1 MiB", async () => {
    const { error, text, seen } = await read(sized(BOUND), { size: 65_536 });
    expect(error).toBeUndefined();
    expect(text).toBe("a");
    expect(seen.cancels).toBe(0);
  });

  it("refuses one byte more, cancels the stream and keeps a cost already read", async () => {
    const { error, seen, calls } = await read(sized(BOUND + 1), { size: 65_536 });
    expect(error).toBeInstanceOf(BodyTooLargeError);
    expect(error?.message).toBe("OpenRouter answered with more than 1048576 bytes.");
    expect(seen.cancels).toBe(1);
    expect(calls).toEqual([{ costMicroUsd: 14000 }]);
  });
});

describe("an abort", () => {
  const aborted = Object.assign(new Error("This operation was aborted"), { name: "AbortError" });

  it("in the middle keeps the words and rejects with the abort", async () => {
    const { text, error, calls } = await read(chunk("a"), { failure: aborted });
    expect(text).toBe("a");
    expect(error).toBe(aborted);
    expect(calls).toEqual([{ costMicroUsd: null }]);
  });

  it("before the response rejects with it", async () => {
    const calls: OpenRouterCall[] = [];
    const live = openRouterStream({
      apiKey: "k",
      model: MODEL,
      fetch: () => Promise.reject(aborted),
      onCall: (c) => calls.push(c),
    })(REQUEST);
    expect((await drain(live)).error).toBe(aborted);
    expect(calls).toEqual([{ costMicroUsd: null }]);
  });

  it("by a reader that leaves cancels the stream and tells onCall once", async () => {
    const { run, seen, calls } = setup(chunk("a") + chunk("b") + STOP);
    for await (const piece of run(REQUEST)) if (piece.type === "text") break;
    expect(seen.cancels).toBe(1);
    expect(calls).toEqual([{ costMicroUsd: null }]);
  });
});

// S4: the raw stream of the chat's first case, kept by the recorder. Until the paid run there is no
// file and this block is SKIPPED, so only the made-up streams above prove the parser. The stream is
// model output, so it is data: parsed and compared, never followed.
const KEPT = new URL("./business/chat-eval/stream.txt", import.meta.url);

describe.skipIf(!existsSync(KEPT))("the kept stream of a real answer", () => {
  it.each([1, 7, 1_048_576])(
    "parses to the recorded answer, its end and its cost, %i bytes at a time",
    async (size) => {
      const [first] = JSON.parse(
        readFileSync(new URL("./business/chat-eval/recorded.json", import.meta.url), "utf8"),
      ) as { raw: string; cut: boolean }[];
      const { text, pieces, error, calls } = await read(readFileSync(KEPT, "utf8"), { size });
      expect(error).toBeUndefined();
      expect(text).toBe(first?.raw);
      expect(pieces.at(-1)).toEqual({ type: "end", cut: first?.cut });
      expect(typeof calls[0]?.costMicroUsd).toBe("number");
    },
  );
});
