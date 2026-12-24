import { describe, expect, it } from "vitest";
import { AI_IMAGE_PROVIDERS, AI_MODELS } from "./openrouter";
import {
  checkImageAnswer,
  decodeBase64Strict,
  imageRequestBody,
  mediaTypeOf,
  OPENROUTER_IMAGES_URL,
  requestImage,
  type ImageAnswer,
} from "./openrouter-image";
import {
  answerOf,
  chunkedBody,
  encodeBase64,
  fakeFetch,
  GIF_BYTES,
  imageOfSize,
  JPEG_BYTES,
  jsonBody,
  manualDeadline,
  okReply,
  PNG_BYTES,
  SVG_BYTES,
  WEBP_BYTES,
  zeroBody,
} from "./openrouter-image.fixtures";

// ORV-339 slice S1, spec rows 5 and 7, tech notes T5 and T7. Tests use an injected `fetch` with
// fixture answers: none reaches a model or the network (ADR 0009 point 8). The images are small
// synthetic bytes; the 4 MiB and 12 MiB cases build their bytes in memory and pass the heavy timeout.

const KEY = "sk-or-v1-fake-0000";
const MODEL = AI_MODELS["logo-image"];
const PROVIDER = AI_IMAGE_PROVIDERS["logo-image"];
/** A test that builds a body at a bound passes this, sized for the CI runner (testing.md). */
const HEAVY_TIMEOUT = 30_000;

const options = (fetch: Parameters<typeof requestImage>[0]["fetch"], signal?: unknown) => ({
  apiKey: KEY,
  model: MODEL,
  provider: PROVIDER,
  fetch,
  ...(signal === undefined ? {} : { signal }),
});

/** One answer through the whole path: one fake request, one body. */
async function answered(body: Uint8Array): Promise<ImageAnswer> {
  const { fetch } = fakeFetch([okReply(body)]);
  return requestImage(options(fetch), "a prompt");
}

describe("the request (T5, row 5)", () => {
  it("sends one POST to the URL constant with exactly the six body keys and their values", async () => {
    const { fetch, calls } = fakeFetch([okReply(answerOf(PNG_BYTES))]);
    await requestImage(options(fetch), "the prompt text");
    expect(calls).toHaveLength(1);
    const [call] = calls;
    expect(call?.url).toBe("https://openrouter.ai/api/v1/images");
    expect(OPENROUTER_IMAGES_URL).toBe("https://openrouter.ai/api/v1/images");
    expect(call?.init.method).toBe("POST");
    const body = JSON.parse(call?.init.body ?? "{}") as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual([
      "aspect_ratio",
      "model",
      "n",
      "prompt",
      "provider",
      "resolution",
    ]);
    expect(body).toEqual({
      model: "google/gemini-nano-banana-2.1",
      prompt: "the prompt text",
      n: 1,
      resolution: "1K",
      aspect_ratio: "1:1",
      provider: {
        only: ["google-vertex/global"],
        allow_fallbacks: false,
        zdr: true,
        data_collection: "deny",
      },
    });
  });

  it("sends no user, session_id, seed, output_format or stream", async () => {
    const { fetch, calls } = fakeFetch([okReply(answerOf(PNG_BYTES))]);
    await requestImage(options(fetch), "p");
    const body = JSON.parse(calls[0]?.init.body ?? "{}") as Record<string, unknown>;
    for (const key of ["user", "session_id", "seed", "output_format", "stream"]) {
      expect(key in body, key).toBe(false);
    }
  });

  it("sends exactly the headers Authorization, Content-Type and X-Title, and the key only there", async () => {
    const { fetch, calls } = fakeFetch([okReply(answerOf(PNG_BYTES))]);
    await requestImage(options(fetch), "p");
    const { headers, body } = calls[0]?.init ?? { headers: {}, body: "" };
    expect(headers).toEqual({
      Authorization: `Bearer ${KEY}`,
      "Content-Type": "application/json",
      "X-Title": "ORIVILO",
    });
    expect(body.includes(KEY)).toBe(false);
    expect(JSON.stringify({ ...headers, Authorization: "" }).includes(KEY)).toBe(false);
  });

  it("passes the caller's signal to fetch, and no signal key without one", async () => {
    const deadline = manualDeadline();
    const withSignal = fakeFetch([okReply(answerOf(PNG_BYTES))]);
    await requestImage(options(withSignal.fetch, deadline.signal), "p");
    expect(withSignal.calls[0]?.init.signal).toBe(deadline.signal);
    const without = fakeFetch([okReply(answerOf(PNG_BYTES))]);
    await requestImage(options(without.fetch), "p");
    expect("signal" in (without.calls[0]?.init ?? {})).toBe(false);
  });

  it("builds the body from the model, prompt and provider it is given", () => {
    expect(imageRequestBody("m/x", "hello", "prov")).toEqual({
      model: "m/x",
      prompt: "hello",
      n: 1,
      resolution: "1K",
      aspect_ratio: "1:1",
      provider: { only: ["prov"], allow_fallbacks: false, zdr: true, data_collection: "deny" },
    });
  });
});

describe("the ratio (ORV-370 section 4)", () => {
  it("is the one given, in its place in the body", () => {
    const body = imageRequestBody("m/x", "hello", "prov", "3:2");
    expect(body.aspect_ratio).toBe("3:2");
    expect(Object.keys(body)).toEqual(Object.keys(imageRequestBody("m/x", "hello", "prov")));
  });

  it("reaches the request from its options", async () => {
    const { fetch, calls } = fakeFetch([okReply(answerOf(PNG_BYTES))]);
    await requestImage({ ...options(fetch), ratio: "3:2" }, "p");
    expect(JSON.parse(calls[0]?.init.body ?? "{}")).toMatchObject({ aspect_ratio: "3:2" });
  });
});

describe("the answer (T7, row 7)", () => {
  const cost = (value: unknown) => ({ usage: { cost: value } });
  // The thirteen answers of row 7, in order: accepted, then refused with the clause.
  const accepted: Array<[string, Uint8Array, ImageAnswer]> = [
    [
      "a PNG with usage.cost 0.0336",
      answerOf(PNG_BYTES, cost(0.0336)),
      { ok: true, bytes: PNG_BYTES, mediaType: "image/png", costMicroUsd: 33_600 },
    ],
    [
      "a JPEG",
      answerOf(JPEG_BYTES),
      { ok: true, bytes: JPEG_BYTES, mediaType: "image/jpeg", costMicroUsd: null },
    ],
    [
      "a WebP",
      answerOf(WEBP_BYTES),
      { ok: true, bytes: WEBP_BYTES, mediaType: "image/webp", costMicroUsd: null },
    ],
    [
      "a PNG with no usage",
      answerOf(PNG_BYTES),
      { ok: true, bytes: PNG_BYTES, mediaType: "image/png", costMicroUsd: null },
    ],
  ];

  it.each(accepted)(
    "accepts %s, typed by its bytes, as returned",
    async (_name, body, expected) => {
      expect(await answered(body)).toEqual(expected);
    },
  );

  const refused: Array<[string, () => Uint8Array, string]> = [
    [
      "data with two items",
      () => jsonBody({ data: [{ b64_json: "AA==" }, { b64_json: "AA==" }] }),
      "schema",
    ],
    ["no b64_json", () => jsonBody({ data: [{ url: "https://x" }] }), "schema"],
    [
      "base64 that does not decode",
      () => jsonBody({ data: [{ b64_json: "not base64!" }] }),
      "decode",
    ],
    ["SVG bytes", () => answerOf(SVG_BYTES), "type"],
    ["GIF bytes", () => answerOf(GIF_BYTES), "type"],
    ["usage.cost as a string", () => answerOf(PNG_BYTES, cost("0.03")), "schema"],
  ];

  it.each(refused)("refuses %s with the clause %s", async (_name, make, clause) => {
    expect(await answered(make())).toEqual({ ok: false, clause, costMicroUsd: null });
  });

  it(
    "refuses a decoded image of 4,194,305 bytes as size and accepts one of 4,194,304 (D3)",
    async () => {
      const over = await answered(answerOf(imageOfSize(4_194_305), cost(0.0336)));
      expect(over).toEqual({ ok: false, clause: "size", costMicroUsd: 33_600 });
      const at = await answered(answerOf(imageOfSize(4_194_304)));
      expect(at.ok).toBe(true);
    },
    HEAVY_TIMEOUT,
  );

  it(
    "refuses a decoded image of 8,388,609 bytes as size",
    async () => {
      expect(await answered(answerOf(imageOfSize(8_388_609)))).toEqual({
        ok: false,
        clause: "size",
        costMicroUsd: null,
      });
    },
    HEAVY_TIMEOUT,
  );

  it(
    "refuses a body over 12,582,912 bytes as bound, stops reading, cancels, and reads no cost",
    async () => {
      const { body, seen } = zeroBody(12_582_913);
      const { fetch } = fakeFetch([{ status: 200, body }]);
      expect(await requestImage(options(fetch), "p")).toEqual({
        ok: false,
        clause: "bound",
        costMicroUsd: null,
      });
      // 12 chunks of 1 MiB fill the bound; the 13th read passes it and ends the reading.
      expect(seen).toEqual({ reads: 13, cancels: 1 });
    },
    HEAVY_TIMEOUT,
  );

  it(
    "reads a body of exactly 12,582,912 bytes to its end and cancels nothing",
    async () => {
      const { body, seen } = zeroBody(12_582_912);
      const { fetch } = fakeFetch([{ status: 200, body }]);
      // Zeros are not JSON: the body was read within the bound, then refused by the parse.
      expect(await requestImage(options(fetch), "p")).toEqual({
        ok: false,
        clause: "schema",
        costMicroUsd: null,
      });
      expect(seen).toEqual({ reads: 13, cancels: 0 });
    },
    HEAVY_TIMEOUT,
  );

  it("keeps the reported cost on every answer refused after the body was read", () => {
    const withCost = (build: () => Uint8Array) => checkImageAnswer(build());
    expect(withCost(() => jsonBody({ data: [], ...cost(0.01) }))).toEqual({
      ok: false,
      clause: "schema",
      costMicroUsd: 10_000,
    });
    expect(withCost(() => jsonBody({ data: [{ b64_json: "x" }], ...cost(0.01) }))).toEqual({
      ok: false,
      clause: "decode",
      costMicroUsd: 10_000,
    });
    expect(withCost(() => answerOf(SVG_BYTES, cost(0.01)))).toEqual({
      ok: false,
      clause: "type",
      costMicroUsd: 10_000,
    });
  });

  it("accepts a usage object with no cost as an answer with no reported cost", () => {
    expect(checkImageAnswer(answerOf(PNG_BYTES, { usage: {} }))).toMatchObject({
      ok: true,
      costMicroUsd: null,
    });
  });

  it("keeps a reported cost of 0 as 0, and never turns a missing cost into 0", () => {
    expect(checkImageAnswer(answerOf(PNG_BYTES, cost(0)))).toMatchObject({ costMicroUsd: 0 });
    expect(checkImageAnswer(answerOf(PNG_BYTES))).toMatchObject({ costMicroUsd: null });
  });

  describe("the schema", () => {
    const schemaCases: Array<[string, unknown]> = [
      ["a body that is not JSON", undefined],
      ["data as an empty array", { data: [] }],
      ["data that is not an array", { data: { b64_json: "AA==" } }],
      ["no data", { created: 1 }],
      ["an item with an empty b64_json", { data: [{ b64_json: "" }] }],
      ["an item with a b64_json that is a number", { data: [{ b64_json: 5 }] }],
      ["a negative cost", { data: [{ b64_json: "AA==" }], usage: { cost: -0.01 } }],
      ["a null cost", { data: [{ b64_json: "AA==" }], usage: { cost: null } }],
      ["usage that is not an object", { data: [{ b64_json: "AA==" }], usage: 5 }],
      ["usage as null", { data: [{ b64_json: "AA==" }], usage: null }],
    ];
    it.each(schemaCases)("refuses %s as schema", (_name, value) => {
      const body = value === undefined ? SVG_BYTES : jsonBody(value);
      expect(checkImageAnswer(body)).toMatchObject({ ok: false, clause: "schema" });
    });

    it("drops unknown keys and never reads media_type for the type", () => {
      const extra = jsonBody({
        data: [{ b64_json: encodeBase64(PNG_BYTES), media_type: "image/svg+xml", extra: 1 }],
        other: true,
      });
      expect(checkImageAnswer(extra)).toMatchObject({ ok: true, mediaType: "image/png" });
      const lie = jsonBody({
        data: [{ b64_json: encodeBase64(SVG_BYTES), media_type: "image/png" }],
      });
      expect(checkImageAnswer(lie)).toMatchObject({ ok: false, clause: "type" });
    });
  });

  describe("a request that gives no body to check", () => {
    it.each([429, 500, 301])(
      "answers http for status %i, cancels the body and reads none of it",
      async (status) => {
        const { body, seen } = chunkedBody(jsonBody({ error: { message: "provider text" } }));
        const { fetch } = fakeFetch([{ status, body }]);
        expect(await requestImage(options(fetch), "p")).toEqual({
          ok: false,
          clause: "http",
          costMicroUsd: null,
        });
        expect(seen).toEqual({ reads: 0, cancels: 1 });
      },
    );

    it("answers http for a status with no body at all", async () => {
      const { fetch } = fakeFetch([{ status: 502, body: null }]);
      expect(await requestImage(options(fetch), "p")).toMatchObject({ clause: "http" });
    });

    it("answers network when fetch rejects and the signal did not fire", async () => {
      const fetch = () => Promise.reject(new Error("socket hang up with the key sk-or"));
      expect(await requestImage(options(fetch, manualDeadline().signal), "p")).toEqual({
        ok: false,
        clause: "network",
        costMicroUsd: null,
      });
    });

    it("answers network when fetch throws before it returns a promise", async () => {
      const fetch = () => {
        throw new Error("boom");
      };
      expect(await requestImage(options(fetch), "p")).toMatchObject({ clause: "network" });
    });

    it("answers timeout when fetch rejects and the signal fired", async () => {
      const deadline = manualDeadline();
      const { fetch } = fakeFetch(["hang"]);
      const pending = requestImage(options(fetch, deadline.signal), "p");
      deadline.fire();
      expect(await pending).toEqual({ ok: false, clause: "timeout", costMicroUsd: null });
    });

    it("answers timeout when the body read fails after the signal fired, network before it", async () => {
      const failing = (signal: unknown) => {
        const body = {
          getReader: () => ({
            read: () => Promise.reject(new Error("stream reset")),
            cancel: () => Promise.resolve(),
          }),
        };
        return requestImage(
          options(() => Promise.resolve({ ok: true, status: 200, body }), signal),
          "p",
        );
      };
      const fired = manualDeadline();
      fired.fire();
      expect(await failing(fired.signal)).toMatchObject({ clause: "timeout" });
      expect(await failing(manualDeadline().signal)).toMatchObject({ clause: "network" });
    });

    it("keeps no error text: the answer holds only ok, clause and cost", async () => {
      const fetch = () => Promise.reject(new Error(`secret ${KEY}`));
      const answer = await requestImage(options(fetch), "p");
      expect(Object.keys(answer).sort()).toEqual(["clause", "costMicroUsd", "ok"]);
      expect(JSON.stringify(answer).includes(KEY)).toBe(false);
    });
  });
});

describe("decodeBase64Strict (logo-answer-1, clause decode)", () => {
  it.each([
    ["QQ==", [65]],
    ["QUI=", [65, 66]],
    ["QUJD", [65, 66, 67]],
    ["AA==", [0]],
    ["+/8=", [251, 255]],
  ])("decodes %s", (text, bytes) => {
    expect([...(decodeBase64Strict(text) ?? [])]).toEqual(bytes);
  });

  it("round-trips bytes of every length from 1 to 12 with every byte value seen", () => {
    for (let length = 1; length <= 12; length++) {
      const bytes = Uint8Array.from({ length }, (_v, i) => (i * 37 + length * 11) % 256);
      expect([...(decodeBase64Strict(encodeBase64(bytes)) ?? [])]).toEqual([...bytes]);
    }
  });

  it.each([
    ["no text", ""],
    ["a length that is not a multiple of 4", "AAA"],
    ["a length of 5", "AAAAA"],
    ["the url-safe minus", "AA-A"],
    ["the url-safe underscore", "AA_A"],
    ["a space inside", "AA A"],
    ["a line break inside", "AA\nA"],
    ["a non ASCII character", "AAAé"],
    ["= in the middle", "A=AA"],
    ["= before the last two", "AA=A"],
    ["three =", "A==="],
    ["four =", "===="],
    ["= after a pair", "AA==AAAA"],
    ["non-zero pad bits after ==", "AB=="],
    ["non-zero pad bits after =", "AAB="],
  ])("refuses %s", (_name, text) => {
    expect(decodeBase64Strict(text)).toBeNull();
  });
});

describe("mediaTypeOf (W6, by magic bytes only)", () => {
  const bytes = (...values: number[]) => Uint8Array.from(values);
  it("types a PNG, a JPEG and a WebP by their signatures", () => {
    expect(mediaTypeOf(PNG_BYTES)).toBe("image/png");
    expect(mediaTypeOf(JPEG_BYTES)).toBe("image/jpeg");
    expect(mediaTypeOf(WEBP_BYTES)).toBe("image/webp");
  });

  it.each([
    ["an SVG start", SVG_BYTES],
    ["a GIF89a header", GIF_BYTES],
    ["no bytes", bytes()],
    ["a PNG signature cut by one byte", PNG_BYTES.subarray(0, 7)],
    [
      "a PNG signature with its last byte changed",
      bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0),
    ],
    ["a JPEG signature cut by one byte", bytes(0xff, 0xd8)],
    ["a JPEG start with a wrong third byte", bytes(0xff, 0xd8, 0xfe)],
    ["RIFF with WAVE at byte 8", bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45)],
    ["RIFF cut before byte 12", WEBP_BYTES.subarray(0, 11)],
    ["WEBP at byte 8 without RIFF", bytes(0, 0, 0, 0, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50)],
    [
      "WEBP at byte 4 instead of 8",
      bytes(0x52, 0x49, 0x46, 0x46, 0x57, 0x45, 0x42, 0x50, 0, 0, 0, 0),
    ],
  ])("refuses %s", (_name, value) => {
    expect(mediaTypeOf(value)).toBeNull();
  });
});
