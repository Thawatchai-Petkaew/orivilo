// ORV-284 row 9 (real-call-1, tech notes section 8): the probe, tested through its exported `probe`
// with a fake `fetch` and a stand-in key, and through its command line with `fetch` replaced before
// the script loads. No test here calls the network or a model.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { describe, it, mock } from "node:test";
import { fileURLToPath } from "node:url";
import { BRIEF, probe } from "./probe/openrouter-byok-probe.mjs";

// The engine is TypeScript; the probe import above has registered the hook that lets node load it.
const { AI_MODELS, openRouterBody } = await import("../packages/intent-engine/src/index.ts");
const FAKE_KEY = "sk-or-v1-test-0000";
const env = { OPENROUTER_API_KEY: FAKE_KEY };

const CONTENT = "SENTINEL-content";
const ANSWER_ID = "SENTINEL-id";
const LEAF = "SENTINEL-leaf";

/** A hand-written answer, not a recording. Every string outside `model` and `provider` is a sentinel. */
const ANSWER = {
  id: ANSWER_ID,
  model: AI_MODELS.interpret,
  provider: "Anthropic",
  choices: [{ message: { content: CONTENT } }],
  usage: {
    prompt_tokens: 12,
    cost: 0.0007,
    is_byok: true,
    note: LEAF,
    list: [LEAF, 1],
    server: null,
    cost_details: { upstream_inference_cost: 0.014, note: LEAF, deeper: { list: [LEAF], n: 2 } },
  },
};

/** Runs the probe against a fake `fetch` answering `body` with `status`; keeps calls and lines. */
async function run({ body = JSON.stringify(ANSWER), status = 200, fetch: fake } = {}) {
  const calls = [];
  const lines = [];
  const fetch = async (url, init) => {
    calls.push({ url, init });
    return fake ? fake() : new Response(body, { status });
  };
  const code = await probe({ env, fetch, write: (line) => lines.push(line) });
  return { code, calls, lines, printed: () => JSON.parse(lines[0]) };
}

/** Nothing of the key, the brief or the answer beyond the five fields may be printed. */
function assertClean(lines) {
  assert.equal(lines.length, 1);
  for (const secret of [FAKE_KEY, "Bearer", BRIEF, "sourdough", CONTENT, ANSWER_ID, LEAF]) {
    assert.equal(lines[0].includes(secret), false, `the line holds ${secret}`);
  }
}

describe("ORV-284 probe without a key", () => {
  for (const [name, noKey] of [
    ["unset", {}],
    ["empty", { OPENROUTER_API_KEY: "" }],
  ]) {
    it(`key ${name}: returns 1, writes one line and sends no request`, async () => {
      const fetch = mock.fn();
      const lines = [];
      const code = await probe({ env: noKey, fetch, write: (l) => lines.push(l) });
      assert.equal(code, 1);
      assert.deepEqual(lines, ["OPENROUTER_API_KEY is not set; no call made."]);
      assert.equal(fetch.mock.callCount(), 0);
    });
  }
});

describe("ORV-284 probe with a key", () => {
  it("sends one request, the interpret job's own body, with the key in the header", async () => {
    const { code, calls } = await run();
    assert.equal(code, 0);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].init.headers.Authorization, `Bearer ${FAKE_KEY}`);
    const sent = JSON.parse(calls[0].init.body);
    assert.equal(sent.model, AI_MODELS.interpret);
    assert.ok(sent.messages[1].content.includes(BRIEF));
    assert.deepEqual(sent.provider, openRouterBody("m", {}, 1).provider);
    assert.equal(sent.provider.zdr, true);
  });

  it("gives the request an abort signal of 20 s", async () => {
    const signal = new AbortController().signal;
    const timeout = mock.method(AbortSignal, "timeout", () => signal);
    try {
      const { calls } = await run();
      assert.deepEqual(
        timeout.mock.calls.map((c) => c.arguments),
        [[20_000]],
      );
      assert.equal(calls[0].init.signal, signal);
    } finally {
      timeout.mock.restore();
    }
  });

  it("prints one JSON line: status, model, provider, scrubbed usage and today's cost", async () => {
    const { lines, printed } = await run();
    assertClean(lines);
    assert.deepEqual(printed(), {
      status: 200,
      model: AI_MODELS.interpret,
      provider: "Anthropic",
      usage: {
        prompt_tokens: 12,
        cost: 0.0007,
        is_byok: true,
        server: null,
        cost_details: { upstream_inference_cost: 0.014, deeper: { n: 2 } },
      },
      costMicroUsdToday: 14700,
    });
  });

  it("drops a model or provider that is not a string, and a usage that is not an object", async () => {
    for (const odd of [{ text: LEAF }, [LEAF], 7, null]) {
      const { lines, printed } = await run({
        body: JSON.stringify({ model: odd, provider: odd, usage: [LEAF] }),
      });
      assertClean(lines);
      assert.equal(printed().model, null);
      assert.equal(printed().provider, null);
      assert.equal(printed().usage, null);
    }
  });

  it("cuts model and provider at 100 characters", async () => {
    const long = "x".repeat(101);
    const { printed } = await run({ body: JSON.stringify({ model: long, provider: long }) });
    assert.equal(printed().model, "x".repeat(100));
    assert.equal(printed().provider, "x".repeat(100));
  });

  for (const status of [429, 401, 500]) {
    it(`status ${status}: one request, no retry, the line without the error message`, async () => {
      const body = JSON.stringify({ error: { message: LEAF } });
      const { code, calls, lines, printed } = await run({ body, status });
      assert.equal(code, 0);
      assert.equal(calls.length, 1);
      assertClean(lines);
      assert.deepEqual(printed(), {
        status,
        model: null,
        provider: null,
        usage: null,
        costMicroUsdToday: null,
      });
    });
  }

  it("keeps the usage of an answer the engine refuses for its model", async () => {
    const { printed } = await run({ body: JSON.stringify({ ...ANSWER, model: "openai/gpt-x" }) });
    assert.equal(printed().model, "openai/gpt-x");
    assert.equal(printed().usage.cost, 0.0007);
    assert.equal(printed().costMicroUsdToday, 14700);
  });

  it("prints the status of a body that is not JSON, and none of its text", async () => {
    const { lines, printed } = await run({ body: `<html>${LEAF}</html>` });
    assertClean(lines);
    assert.equal(printed().status, 200);
    assert.equal(printed().usage, null);
  });

  it("prints a line with no status when the request itself fails", async () => {
    const fetch = () => Promise.reject(new Error(`${LEAF} ${FAKE_KEY}`));
    const { code, calls, lines, printed } = await run({ fetch });
    assert.equal(code, 0);
    assert.equal(calls.length, 1);
    assertClean(lines);
    assert.equal(printed().status, null);
    assert.equal(printed().costMicroUsdToday, null);
  });

  it("keeps the status when the body breaks off", async () => {
    const fetch = () =>
      new Response(
        new ReadableStream({
          start: (controller) => controller.error(new Error(LEAF)),
        }),
        { status: 200 },
      );
    const { lines, printed } = await run({ fetch });
    assertClean(lines);
    assert.equal(printed().status, 200);
    assert.equal(printed().usage, null);
  });
});

describe("ORV-284 probe from the command line", () => {
  const script = fileURLToPath(new URL("./probe/openrouter-byok-probe.mjs", import.meta.url));
  // Replaces `fetch` in the child before the script loads, so no run of it reaches the network.
  const stub = `globalThis.fetch = async () => new Response(${JSON.stringify(JSON.stringify(ANSWER))});`;
  const cli = (childEnv) =>
    spawnSync(
      process.execPath,
      ["--import", `data:text/javascript,${encodeURIComponent(stub)}`, script],
      { env: childEnv, encoding: "utf8", timeout: 30_000 },
    );

  it("reads the key from the environment and prints the one line", () => {
    const { status, stdout } = cli(env);
    assert.equal(status, 0);
    const lines = stdout.trim().split("\n");
    assertClean(lines);
    assert.equal(JSON.parse(lines[0]).costMicroUsdToday, 14700);
  });

  it("exits 1 without a key", () => {
    const { status, stdout } = cli({});
    assert.equal(status, 1);
    assert.equal(stdout, "OPENROUTER_API_KEY is not set; no call made.\n");
  });
});
