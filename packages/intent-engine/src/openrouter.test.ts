import { describe, expect, it } from "vitest";
import {
  AI_IMAGE_PRICES,
  AI_IMAGE_PROVIDERS,
  AI_MODELS,
  BodyTooLargeError,
  openRouterBody,
  openRouterComplete,
  readBounded,
  reportedCostMicroUsd,
  type FetchLike,
  type OpenRouterCall,
} from "./openrouter";

const MODEL = AI_MODELS.interpret;
const REQUEST = { system: "s", user: "u", schemaName: "n", schema: {} };

function answer(extra: Record<string, unknown> = {}) {
  return { model: MODEL, choices: [{ message: { content: "{}" } }], ...extra };
}

/** A fetch that answers 200 with `body`, and the calls `onCall` saw. */
function run(doFetch: FetchLike) {
  const calls: OpenRouterCall[] = [];
  const complete = openRouterComplete({
    apiKey: "k",
    model: MODEL,
    fetch: doFetch,
    onCall: (c) => calls.push(c),
  });
  return { calls, complete };
}

// The engine's tsconfig has no DOM lib (as in read-page.test.ts line 32).
declare class TextEncoder {
  encode(input: string): Uint8Array;
}
const enc = new TextEncoder();

/** A body that hands out `text`'s bytes in `size`-byte chunks and counts reads and cancels. */
function chunked(text: string, size = 16_384) {
  const bytes = enc.encode(text);
  const seen = { reads: 0, cancels: 0 };
  let at = 0;
  const body = {
    getReader: () => ({
      read: () => {
        seen.reads += 1;
        if (at >= bytes.byteLength) return Promise.resolve({ done: true });
        const value = bytes.slice(at, at + size);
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

const ok =
  (body: unknown): FetchLike =>
  () =>
    Promise.resolve({ ok: true, status: 200, body: chunked(JSON.stringify(body)).body });

describe("reportedCostMicroUsd (spec spend-cap-6, K-0091)", () => {
  it("reads usage.cost in millionths of a dollar", () => {
    expect(reportedCostMicroUsd({ usage: { is_byok: false, cost: 0.014 } })).toBe(14000);
  });

  it("keeps a reported 0 as 0", () => {
    expect(reportedCostMicroUsd({ usage: { is_byok: false, cost: 0 } })).toBe(0);
  });

  it.each([
    ["not an object", 5],
    ["null body", null],
    ["no usage", {}],
    ["usage null", { usage: null }],
    ["no cost", { usage: { is_byok: false } }],
    ["cost null", { usage: { is_byok: false, cost: null } }],
    ["cost a string", { usage: { is_byok: false, cost: "0.014" } }],
    ["cost negative", { usage: { is_byok: false, cost: -0.1 } }],
    ["cost NaN", { usage: { is_byok: false, cost: Number.NaN } }],
    ["cost infinite", { usage: { is_byok: false, cost: Number.POSITIVE_INFINITY } }],
    ["cost not a safe integer in millionths", { usage: { is_byok: false, cost: 1e21 } }],
  ])("gives null when %s", (_name, body) => {
    expect(reportedCostMicroUsd(body)).toBeNull();
  });
});

/** Constructed answers, not recordings: no real answer through the owner's key has been seen. */
const byok = (cost: unknown, upstream: unknown) => ({
  usage: { is_byok: true, cost, cost_details: { upstream_inference_cost: upstream } },
});
const SPLIT = { upstream_inference_prompt_cost: 0.004, upstream_inference_completions_cost: 0.01 };

describe("the counted cost (ORV-284 byok-cost-1)", () => {
  it.each([
    ["counts the provider's charge", 0, 14000],
    ["counts the fee and the provider's charge", 0.0007, 14700],
  ])("%s", async (_name, cost, expected) => {
    const body = answer({
      usage: { is_byok: true, cost, cost_details: { upstream_inference_cost: 0.014, ...SPLIT } },
    });
    expect(reportedCostMicroUsd(body)).toBe(expected);
    const { calls, complete } = run(ok(body));
    await complete(REQUEST);
    expect(calls).toEqual([{ costMicroUsd: expected }]);
  });

  it.each([
    [
      "constructed",
      {
        is_byok: false,
        cost: 0.014,
        cost_details: { upstream_inference_cost: null, ...SPLIT },
      },
      14000,
    ],
    [
      "the numbers of row 9's real answer (K-0412)",
      {
        is_byok: false,
        cost: 0.007458,
        cost_details: {
          upstream_inference_cost: 0.007458,
          upstream_inference_prompt_cost: 0.003158,
          upstream_inference_completions_cost: 0.0043,
        },
      },
      7458,
    ],
  ])("a credits answer counts as before: %s", (_name, usage, expected) => {
    expect(reportedCostMicroUsd({ usage })).toBe(expected);
  });

  it.each([
    ["the provider charge is missing", { usage: { is_byok: true, cost: 0, cost_details: {} } }],
    ["cost_details is missing", { usage: { is_byok: true, cost: 0 } }],
    ["cost_details is null", { usage: { is_byok: true, cost: 0, cost_details: null } }],
    ["the provider charge is null", byok(0, null)],
    ["the provider charge is a string", byok(0, "0.014")],
    ["the provider charge is 0", byok(0, 0)],
    ["the fee is above the provider charge", byok(0.002, 0.001)],
    ["the fee equals the provider charge", byok(0.001, 0.001)],
    ["the fee is missing", byok(undefined, 0.014)],
    ["the fee is a string", byok("0", 0.014)],
    ["the fee is negative", byok(-0.0001, 0.014)],
    ["is_byok is missing", { usage: { cost: 0.014 } }],
    ["is_byok is a string", { usage: { is_byok: "true", cost: 0.014 } }],
    ["is_byok is a number", { usage: { is_byok: 1, cost: 0.014 } }],
    ["is_byok is null", { usage: { is_byok: null, cost: 0.014 } }],
    [
      "is_byok is a string beside a provider charge",
      { usage: { is_byok: "true", cost: 0, cost_details: { upstream_inference_cost: 0.014 } } },
    ],
    [
      "is_byok is a number beside a provider charge",
      { usage: { is_byok: 1, cost: 0, cost_details: { upstream_inference_cost: 0.014 } } },
    ],
  ])("an unreadable total is not reported: %s", (_name, body) => {
    expect(reportedCostMicroUsd(body)).toBeNull();
  });
});

describe("openRouterComplete onCall", () => {
  it("is called once with the cost for a 200 answer", async () => {
    const { calls, complete } = run(ok(answer({ usage: { is_byok: false, cost: 0.014 } })));
    await expect(complete(REQUEST)).resolves.toBe("{}");
    expect(calls).toEqual([{ costMicroUsd: 14000 }]);
  });

  it("is called once with the cost for a reported 0", async () => {
    const { calls, complete } = run(ok(answer({ usage: { is_byok: false, cost: 0 } })));
    await complete(REQUEST);
    expect(calls).toEqual([{ costMicroUsd: 0 }]);
  });

  it.each([
    ["cost null", { usage: { is_byok: false, cost: null } }],
    ["no cost", { usage: { is_byok: false } }],
    ["no usage", {}],
  ])("is called once with null for %s", async (_name, extra) => {
    const { calls, complete } = run(ok(answer(extra)));
    await complete(REQUEST);
    expect(calls).toEqual([{ costMicroUsd: null }]);
  });

  it("is called once with null for a 500", async () => {
    const { calls, complete } = run(() =>
      Promise.resolve({
        ok: false,
        status: 500,
        body: chunked(JSON.stringify({ usage: { is_byok: false, cost: 0.014 } })).body,
      }),
    );
    await expect(complete(REQUEST)).rejects.toThrow("OpenRouter answered 500");
    expect(calls).toEqual([{ costMicroUsd: null }]);
  });

  it("is called once with null when fetch rejects", async () => {
    const { calls, complete } = run(() => Promise.reject(new Error("network")));
    await expect(complete(REQUEST)).rejects.toThrow("network");
    expect(calls).toEqual([{ costMicroUsd: null }]);
  });

  it("is called once with null when the 200 body cannot be parsed", async () => {
    const { calls, complete } = run(() =>
      Promise.resolve({ ok: true, status: 200, body: chunked("not json").body }),
    );
    await expect(complete(REQUEST)).rejects.toThrow(SyntaxError);
    expect(calls).toEqual([{ costMicroUsd: null }]);
  });

  it("keeps the cost when the answer names another model", async () => {
    const { calls, complete } = run(
      ok(answer({ model: "other/model", usage: { is_byok: false, cost: 0.014 } })),
    );
    await expect(complete(REQUEST)).rejects.toThrow("another model");
    expect(calls).toEqual([{ costMicroUsd: 14000 }]);
  });

  it("keeps the cost when the answer holds no text", async () => {
    const { calls, complete } = run(
      ok({ model: MODEL, choices: [], usage: { is_byok: false, cost: 0.014 } }),
    );
    await expect(complete(REQUEST)).rejects.toThrow("no text");
    expect(calls).toEqual([{ costMicroUsd: 14000 }]);
  });

  it("is never called when no request is sent", () => {
    const { calls } = run(ok(answer()));
    expect(calls).toEqual([]);
  });

  it("onCall is not called when the request is never sent", async () => {
    const calls: OpenRouterCall[] = [];
    let fetched = 0;
    const complete = openRouterComplete({
      apiKey: "k",
      model: MODEL,
      fetch: () => {
        fetched += 1;
        return ok(answer())("", { method: "POST", headers: {}, body: "" });
      },
      signal: () => {
        throw new Error("no signal");
      },
      onCall: (c) => calls.push(c),
    });
    await expect(complete(REQUEST)).rejects.toThrow("no signal");
    expect(fetched).toBe(0);
    expect(calls).toEqual([]);
  });

  it("works without an onCall", async () => {
    const complete = openRouterComplete({ apiKey: "k", model: MODEL, fetch: ok(answer()) });
    await expect(complete(REQUEST)).resolves.toBe("{}");
  });
});

/**
 * ORV-160 slice 2 (ORV-172): the request the client sends. Every answer here is hand-written, not a
 * recording, and the fake `fetch` keeps the call; no row calls a model or the network.
 */
type Init = Parameters<FetchLike>[1];

function spy(body: unknown = answer()) {
  const seen: { url: string; init: Init }[] = [];
  const doFetch: FetchLike = (url, init) => {
    seen.push({ url, init });
    return ok(body)(url, init);
  };
  return { seen, doFetch };
}

/** One call with no `maxTokens` and no `signal` (row 9), and the request `fetch` got. */
async function oneCall(extra: Partial<Parameters<typeof openRouterComplete>[0]> = {}) {
  const { seen, doFetch } = spy();
  const complete = openRouterComplete({ apiKey: "k", model: MODEL, fetch: doFetch, ...extra });
  await complete(REQUEST);
  expect(seen).toHaveLength(1);
  const [call] = seen;
  if (!call) throw new Error("openRouterComplete made no fetch call");
  const { url, init } = call;
  const body = JSON.parse(init.body) as {
    max_tokens: number;
    messages: { role: string; content: string }[];
    provider: Record<string, unknown>;
  } & Record<string, unknown>;
  return { url, init, body };
}

describe("the request openRouterComplete sends (ORV-160 rows 9 to 16, 23, 24)", () => {
  it("row 9: a POST with exactly three headers and the five body keys (orv160-request-envelope)", async () => {
    const { init, body } = await oneCall();
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({
      Authorization: "Bearer k",
      "Content-Type": "application/json",
      "X-Title": "ORIVILO",
    });
    expect(Object.keys(body).sort()).toEqual([
      "max_tokens",
      "messages",
      "model",
      "provider",
      "response_format",
    ]);
    expect(body.messages).toEqual([
      { role: "system", content: "s" },
      { role: "user", content: "u" },
    ]);
  });

  it("row 10: provider.zdr is true (orv160-flag-zdr)", async () => {
    expect((await oneCall()).body.provider.zdr).toBe(true);
  });

  it("row 11: provider.data_collection is deny (orv160-flag-data-collection)", async () => {
    expect((await oneCall()).body.provider.data_collection).toBe("deny");
  });

  it("row 12: AI_MODELS is exactly the pinned jobs (orv160-model-ids, ORV-284)", () => {
    expect(AI_MODELS).toEqual({
      chat: "anthropic/claude-sonnet-5.5",
      instant: "anthropic/claude-haiku-5.5",
      interpret: "anthropic/claude-sonnet-5.5",
      see: "anthropic/claude-sonnet-5.5",
      "logo-vector": "anthropic/claude-opus-5.5",
      "logo-image": "google/gemini-nano-banana-2.1",
      "business-read": "anthropic/claude-sonnet-5.5",
      "positioning-draft": "anthropic/claude-sonnet-5.5",
      "brand-draft": "anthropic/claude-sonnet-5.5",
      "color-draft": "anthropic/claude-sonnet-5.5",
      "verbal-draft": "anthropic/claude-sonnet-5.5",
      "mood-image": "google/gemini-nano-banana-2.1",
    });
    expect(Object.keys(AI_MODELS)).toHaveLength(12);
  });

  it("ORV-284 anthropic-jobs-1: every analysis job is on an Anthropic model, the image job is not", () => {
    const IMAGE_JOBS: string[] = ["logo-image", "mood-image"];
    const ANTHROPIC_IDS = [
      "anthropic/claude-haiku-5.5",
      "anthropic/claude-sonnet-5.5",
      "anthropic/claude-opus-5.5",
    ];
    for (const [job, id] of Object.entries(AI_MODELS)) {
      if (IMAGE_JOBS.includes(job)) expect(id.startsWith("anthropic/")).toBe(false);
      else expect(ANTHROPIC_IDS).toContain(id);
    }
    expect(IMAGE_JOBS.every((job) => job in AI_MODELS)).toBe(true);
  });

  it("ORV-284 byok-route-1: moved jobs keep the provider settings", () => {
    // The two moved jobs first, then every other pinned id: no branch on the model or the vendor.
    for (const id of [AI_MODELS.see, AI_MODELS.instant, ...Object.values(AI_MODELS)]) {
      const body = openRouterBody(id, REQUEST, 2000);
      expect(body.model).toBe(id);
      expect(body.provider).toStrictEqual({
        zdr: true,
        data_collection: "deny",
        require_parameters: true,
        allow_fallbacks: false,
      });
    }
  });

  it.each([429, 401])(
    "ORV-284 byok-fail-1: a failed own key (%i) ends the call, with no retry and no cost read",
    async (status) => {
      let fetched = 0;
      const { calls, complete } = run(() => {
        fetched += 1;
        return Promise.resolve({
          ok: false,
          status,
          body: chunked(
            JSON.stringify({
              error: { message: "key refused" },
              usage: { is_byok: false, cost: 0.014 },
            }),
          ).body,
        });
      });
      await expect(complete(REQUEST)).rejects.toThrow(`OpenRouter answered ${status}.`);
      expect(fetched).toBe(1);
      expect(calls).toEqual([{ costMicroUsd: null }]);
    },
  );

  it("ORV-283: the business-read job is pinned to the interpret model (ADR 0009 addition of 2026-11-18)", () => {
    expect(AI_MODELS["business-read"]).toBe("anthropic/claude-sonnet-5.5");
    expect(AI_MODELS["business-read"]).toBe(AI_MODELS.interpret);
  });

  it("ORV-292: the positioning-draft job is pinned to the interpret model (ADR 0009 addition for the job)", () => {
    expect(AI_MODELS["positioning-draft"]).toBe("anthropic/claude-sonnet-5.5");
    expect(AI_MODELS["positioning-draft"]).toBe(AI_MODELS.interpret);
  });

  it("ORV-362: the brand-draft job is pinned to the interpret model (ADR 0009 addition of 2026-12-24)", () => {
    expect(AI_MODELS["brand-draft"]).toBe("anthropic/claude-sonnet-5.5");
    expect(AI_MODELS["brand-draft"]).toBe(AI_MODELS.interpret);
  });

  it("ORV-363: the color-draft job is pinned to the interpret model (ADR 0009 addition of 2026-12-24)", () => {
    expect(AI_MODELS["color-draft"]).toBe("anthropic/claude-sonnet-5.5");
    expect(AI_MODELS["color-draft"]).toBe(AI_MODELS.interpret);
  });

  it("ORV-376: the verbal-draft job is pinned to the interpret model (ADR 0009 addition of 2026-12-24)", () => {
    expect(AI_MODELS["verbal-draft"]).toBe("anthropic/claude-sonnet-5.5");
    expect(AI_MODELS["verbal-draft"]).toBe(AI_MODELS.interpret);
  });

  it("row 13: fetch gets the one pinned URL (orv160-url)", async () => {
    expect((await oneCall()).url).toBe("https://openrouter.ai/api/v1/chat/completions");
  });

  it("row 14: an answer from another model is refused, a dated suffix is not (orv160-answer-model)", async () => {
    const refused = run(ok(answer({ model: "openai/gpt-6-luna" }))).complete;
    await expect(refused(REQUEST)).rejects.toThrow(
      new Error("OpenRouter answered with another model."),
    );
    const dated = run(ok(answer({ model: `${MODEL}-20261001` }))).complete;
    await expect(dated(REQUEST)).resolves.toBe("{}");
  });

  it("row 15: provider.require_parameters is true (orv160-flag-require-parameters)", async () => {
    expect((await oneCall()).body.provider.require_parameters).toBe(true);
  });

  it("row 16: provider.allow_fallbacks is false (orv160-flag-allow-fallbacks)", async () => {
    expect((await oneCall()).body.provider.allow_fallbacks).toBe(false);
  });

  it("row 23: max_tokens is 2000 without maxTokens, then the given 500 (orv160-bound-max-tokens)", async () => {
    expect((await oneCall()).body.max_tokens).toBe(2000);
    expect((await oneCall({ maxTokens: 500 })).body.max_tokens).toBe(500);
  });

  it("row 24: the caller's signal reaches fetch, and no signal key without one", async () => {
    const marker = {};
    const withSignal = await oneCall({ signal: () => marker });
    expect(withSignal.init.signal).toBe(marker);
    const without = await oneCall();
    expect("signal" in without.init).toBe(false);
  });
});

/**
 * ORV-160 slice 5 (ORV-176): the answer model and the response bound. Every answer here is
 * hand-written, not a recording (orv160-form); no row calls a model or the network.
 */

/** `orv160-bound-response`, written out: a change to the client's constant fails row 26. */
const BOUND = 65_536;

/** A valid 200 answer with `usage.cost` 0.014 whose UTF-8 form is exactly `bytes` bytes. */
function sized(bytes: number): string {
  const base = JSON.stringify(answer({ usage: { is_byok: false, cost: 0.014 }, pad: "" })).length;
  return JSON.stringify(
    answer({ usage: { is_byok: false, cost: 0.014 }, pad: "x".repeat(bytes - base) }),
  );
}

describe("ORV-160 slice 5 (ORV-176): client hardening, rows 17 and 26", () => {
  it("row 17: only the pinned id or it plus a dash and 8 digits is accepted (orv160-answer-model)", async () => {
    const evil = run(ok(answer({ model: `${MODEL}-evil` }))).complete;
    await expect(evil(REQUEST)).rejects.toThrow(
      new Error("OpenRouter answered with another model."),
    );
    const dated = run(ok(answer({ model: `${MODEL}-20261001` }))).complete;
    await expect(dated(REQUEST)).resolves.toBe("{}");
  });

  describe("row 26: the answer body is bounded (orv160-bound-response)", () => {
    const TOO_BIG = new Error("OpenRouter answered with more than 65536 bytes.");

    it("one byte over the bound is refused before it is parsed, and the stream is cancelled", async () => {
      const { body, seen } = chunked(sized(BOUND + 1));
      const { calls, complete } = run(() => Promise.resolve({ ok: true, status: 200, body }));
      await expect(complete(REQUEST)).rejects.toThrow(TOO_BIG);
      expect(calls).toEqual([{ costMicroUsd: null }]);
      expect(seen).toEqual({ reads: 5, cancels: 1 });
    });

    it("a Content-Length that says 100 does not change that", async () => {
      const { body, seen } = chunked(sized(BOUND + 1));
      const response = {
        ok: true,
        status: 200,
        body,
        headers: {
          get: (name: string) => (name.toLowerCase() === "content-length" ? "100" : null),
        },
      };
      const { calls, complete } = run(() => Promise.resolve(response));
      await expect(complete(REQUEST)).rejects.toThrow(TOO_BIG);
      expect(calls).toEqual([{ costMicroUsd: null }]);
      expect(seen).toEqual({ reads: 5, cancels: 1 });
    });

    it("exactly the bound is read, parsed and not cancelled", async () => {
      const { body, seen } = chunked(sized(BOUND));
      const { calls, complete } = run(() => Promise.resolve({ ok: true, status: 200, body }));
      await expect(complete(REQUEST)).resolves.toBe("{}");
      expect(calls).toEqual([{ costMicroUsd: 14000 }]);
      expect(seen).toEqual({ reads: 5, cancels: 0 });
    });

    it("an error body over the bound gives the status error without OpenRouter's text", async () => {
      const text = JSON.stringify({ error: { message: "boom" }, pad: "x".repeat(BOUND) });
      const { body, seen } = chunked(text);
      const { calls, complete } = run(() => Promise.resolve({ ok: false, status: 500, body }));
      await expect(complete(REQUEST)).rejects.toThrow(new Error("OpenRouter answered 500."));
      expect(calls).toEqual([{ costMicroUsd: null }]);
      expect(seen.cancels).toBe(1);
    });
  });
});

describe("image prices beside the pin (ORV-339 T10, logo-estimate-1)", () => {
  it("holds logo-image, with the pinned model, 30 millionths per token and 1,864 tokens", () => {
    expect(Object.keys(AI_IMAGE_PRICES)).toEqual(["logo-image", "mood-image"]);
    expect(AI_IMAGE_PRICES["logo-image"].model).toBe(AI_MODELS["logo-image"]);
    expect(AI_IMAGE_PRICES["logo-image"].outputMicroUsdPerToken).toBe(30);
    expect(AI_IMAGE_PRICES["logo-image"].tokensPerImage).toBe(1_864);
  });

  it("labels the tokens per image as measured on one run, not a fact or an inference", () => {
    expect(AI_IMAGE_PRICES["logo-image"].tokensPerImageIs).toBe("measured");
  });

  it("allows the one provider google-vertex/global for the two picture jobs and no other", () => {
    expect(AI_IMAGE_PROVIDERS).toEqual({
      "logo-image": "google-vertex/global",
      "mood-image": "google-vertex/global",
    });
  });

  it("ORV-370: mood-image holds the pinned model, 30 millionths and 1,763 tokens, measured", () => {
    expect(AI_MODELS["mood-image"]).toBe(AI_MODELS["logo-image"]);
    expect(AI_IMAGE_PRICES["mood-image"]).toEqual({
      model: AI_MODELS["mood-image"],
      outputMicroUsdPerToken: 30,
      tokensPerImage: 1_763,
      tokensPerImageIs: "measured",
    });
  });
});

describe("readBounded (ORV-339 logo-answer-1, the body bound before any parse)", () => {
  it("returns every byte of a body at the bound and cancels nothing", async () => {
    const { body, seen } = chunked("x".repeat(100), 40);
    const bytes = await readBounded(body, 100);
    expect(bytes.byteLength).toBe(100);
    expect(seen).toEqual({ reads: 4, cancels: 0 });
  });

  it("throws a BodyTooLargeError one byte past the bound and cancels the stream", async () => {
    const { body, seen } = chunked("x".repeat(101), 40);
    await expect(readBounded(body, 100)).rejects.toBeInstanceOf(BodyTooLargeError);
    expect(seen).toEqual({ reads: 3, cancels: 1 });
  });

  it("reads a null body as no bytes", async () => {
    expect((await readBounded(null, 10)).byteLength).toBe(0);
  });
});
