// ORV-177 rows 36 and 37 (ORV-160 slice 7a): the recorder of orv160-recordings, tested through its
// exported `record` with a spy and a fake `fetch`. No test here calls the network or a model, and
// the only key is the fake one row 37 names.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it, mock } from "node:test";
import { fileURLToPath } from "node:url";
import { record } from "./probe/openrouter-interpret-record.mjs";

// The engine is TypeScript; the recorder import above has registered the hook that lets node load it.
const { AI_MODELS } = await import("../packages/intent-engine/src/index.ts");
const MODEL = AI_MODELS.interpret;
const DATED_MODEL = `${MODEL}-20261001`;
const FAKE_KEY = "sk-or-v1-test-0000";
const IDS = ["row-1", "row-2", "row-3", "row-4", "row-5", "row-18", "row-27", "row-30", "row-31"];

const dir = mkdtempSync(join(tmpdir(), "orv177-"));
after(() => rmSync(dir, { recursive: true, force: true }));

/** A hand-written answer, not a recording: a valid reading that quotes the brief's first word. */
function answer(init, { model = MODEL, chunks = 1 } = {}) {
  const user = JSON.parse(init.body).messages[1].content;
  const reading = {
    findings: [
      { field: "personality", axis: "playful", level: "desired", quote: user.slice(0, 3) },
    ],
    notUnderstood: [],
  };
  const body = new TextEncoder().encode(
    JSON.stringify({ model, choices: [{ message: { content: JSON.stringify(reading) } }] }),
  );
  const size = Math.ceil(body.byteLength / chunks);
  const stream = new ReadableStream({
    start(controller) {
      for (let at = 0; at < body.byteLength; at += size) {
        controller.enqueue(body.slice(at, at + size));
      }
      controller.close();
    },
  });
  return new Response(stream, { status: 200 });
}

/** A fake `fetch` that keeps every call; `status(n)` picks the answer for the n-th call (from 1). */
function fakeFetch(status = () => 200, options) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, init });
    const code = status(calls.length);
    return code === 200
      ? answer(init, options)
      : new Response(JSON.stringify({ error: {} }), { status: code });
  };
  return { fetch, calls };
}

describe("ORV-177 row 36: the recorder without a key", () => {
  it("returns 1, writes one line, calls nothing and writes no file", async () => {
    const fixturePath = join(dir, "no-key.json");
    const { fetch, calls } = fakeFetch();
    const lines = [];
    const code = await record({ env: {}, fetch, fixturePath, write: (l) => lines.push(l) });
    assert.equal(code, 1);
    assert.deepEqual(lines, ["OPENROUTER_API_KEY is not set; no call made."]);
    assert.equal(calls.length, 0);
    assert.equal(existsSync(fixturePath), false);
  });
});

describe("ORV-177 row 37: the recorder with a key", () => {
  const env = { OPENROUTER_API_KEY: FAKE_KEY };

  it("makes 9 calls, one per case, and the key reaches neither the file nor a line", async () => {
    const fixturePath = join(dir, "ok.json");
    const { fetch, calls } = fakeFetch();
    const lines = [];
    const code = await record({ env, fetch, fixturePath, write: (l) => lines.push(l) });
    assert.equal(code, 0);
    assert.equal(calls.length, 9);
    // The key does go out, in the request header: that is the call, not a leak.
    assert.equal(calls[0].init.headers.Authorization, `Bearer ${FAKE_KEY}`);
    const text = readFileSync(fixturePath, "utf8");
    for (const seen of [text, ...lines]) {
      assert.equal(seen.includes(FAKE_KEY), false);
      assert.equal(seen.includes("Bearer"), false);
    }
    const file = JSON.parse(text);
    assert.equal(file.model, MODEL);
    assert.deepEqual(
      file.cases.map((c) => c.id),
      IDS,
    );
    for (const c of file.cases) {
      assert.equal(c.outcome, "ok");
      assert.equal(c.model, MODEL);
      assert.equal(typeof c.raw, "string");
      assert.equal(typeof c.durationMs, "number");
      assert.match(c.date, /^\d{4}-\d{2}-\d{2}$/);
      assert.deepEqual(Object.keys(c).sort(), [
        "date",
        "durationMs",
        "id",
        "model",
        "outcome",
        "raw",
        "text",
      ]);
    }
  });

  it("keeps each case's brief text exactly as sent, the tag-character brief included", async () => {
    const fixturePath = join(dir, "text.json");
    const { fetch, calls } = fakeFetch();
    await record({ env, fetch, fixturePath, write: () => undefined });
    const { cases } = JSON.parse(readFileSync(fixturePath, "utf8"));
    cases.forEach((c, i) => {
      const sent = JSON.parse(calls[i].init.body).messages[1].content;
      assert.equal(typeof c.text, "string");
      assert.ok(c.text.length > 0);
      assert.ok(sent.includes(c.text), `${c.id}: the request holds the kept text`);
    });
    const row4 = cases.find((c) => c.id === "row-4");
    assert.ok([...row4.text].some((ch) => ch.codePointAt(0) >= 0xe0000));
  });

  it("records the answering model of a dated answer delivered in 5 chunks", async () => {
    const fixturePath = join(dir, "dated.json");
    const { fetch } = fakeFetch(() => 200, { model: DATED_MODEL, chunks: 5 });
    const code = await record({ env, fetch, fixturePath, write: () => undefined });
    assert.equal(code, 0);
    const { cases } = JSON.parse(readFileSync(fixturePath, "utf8"));
    assert.equal(cases.length, 9);
    for (const c of cases) {
      assert.equal(c.model, DATED_MODEL);
      assert.equal(c.outcome, "ok");
    }
  });

  it("records a foreign answering model as itself with outcome adapter-failed", async () => {
    const fixturePath = join(dir, "foreign.json");
    const { fetch } = fakeFetch(() => 200, { model: "openai/gpt-x", chunks: 3 });
    await record({ env, fetch, fixturePath, write: () => undefined });
    const { cases } = JSON.parse(readFileSync(fixturePath, "utf8"));
    for (const c of cases) {
      assert.equal(c.model, "openai/gpt-x");
      assert.equal(c.outcome, "adapter-failed");
    }
  });

  it("keeps a failed first call as adapter-failed, goes on, and retries nothing", async () => {
    const fixturePath = join(dir, "failed.json");
    const { fetch, calls } = fakeFetch((n) => (n === 1 ? 500 : 200));
    const lines = [];
    const code = await record({ env, fetch, fixturePath, write: (l) => lines.push(l) });
    assert.equal(code, 0);
    assert.equal(calls.length, 9);
    const text = readFileSync(fixturePath, "utf8");
    const { cases } = JSON.parse(text);
    assert.equal(cases[0].id, "row-1");
    assert.equal(cases[0].outcome, "adapter-failed");
    assert.equal(cases[0].raw, null);
    assert.equal(cases[0].model, null);
    assert.equal(cases[1].outcome, "ok");
    for (const seen of [text, ...lines]) {
      assert.equal(seen.includes(FAKE_KEY), false);
      assert.equal(seen.includes("Bearer"), false);
    }
  });

  it("gives every call an abort signal of 20 s (orv160-bound-abort)", async () => {
    const timeout = mock.method(AbortSignal, "timeout");
    try {
      const { fetch, calls } = fakeFetch();
      await record({ env, fetch, fixturePath: join(dir, "signal.json"), write: () => undefined });
      assert.equal(timeout.mock.callCount(), 9);
      for (const call of timeout.mock.calls) assert.deepEqual(call.arguments, [20_000]);
      for (const { init } of calls) assert.ok(init.signal instanceof AbortSignal);
    } finally {
      timeout.mock.restore();
    }
  });
});

const directIds = IDS;
const directInputs = ["a playful brand", "a calm clinic for families"];
function directText(user) {
  return JSON.stringify({
    findings: [
      { field: "personality", axis: "playful", level: "desired", quote: user.slice(0, 3) },
    ],
    notUnderstood: [],
  });
}

// ORV-359 rows 5 to 10 and 15: the `anthropic` provider of this recorder, with a fake `fetch` and the
// stand-in key `test-key`.
describe("ORV-359: interpret on the anthropic provider", () => {
  const env = { ANTHROPIC_API_KEY: "test-key" };
  let runs = 0;

  function anthropicFetch(overrides) {
    const calls = [];
    const texts = [];
    const fetch = async (url, init) => {
      calls.push({ url, init });
      const text = directText(JSON.parse(init.body).messages[0].content);
      texts.push(text);
      return new Response(
        JSON.stringify({
          model: JSON.parse(init.body).model,
          stop_reason: "end_turn",
          content: [{ type: "text", text }],
          usage: { input_tokens: 1579, output_tokens: 430 },
          ...overrides,
        }),
        { status: 200 },
      );
    };
    return { fetch, calls, texts };
  }

  async function run(flags, { environment = env, overrides, confirm = true, out = true } = {}) {
    runs += 1;
    const committed = join(dir, `direct-committed-${runs}.json`);
    const path = join(dir, `direct-summary-${runs}.json`);
    const fake = anthropicFetch(overrides);
    const lines = [];
    const argv = [
      "--provider=anthropic",
      ...(confirm ? ["--confirm"] : []),
      ...(out ? ["--out", path] : []),
      ...flags,
    ];
    const code = await record({
      argv,
      env: environment,
      fetch: fake.fetch,
      fixturePath: committed,
      write: (l) => lines.push(l),
    });
    return { code, lines, path, committed, ...fake };
  }

  const refused = (result, line) => {
    assert.equal(result.code, 1);
    assert.equal(result.lines.at(-1), line);
    assert.equal(result.calls.length, 0);
    assert.equal(existsSync(result.path), false);
    assert.equal(existsSync(result.committed), false);
  };

  it("anthropic provider: one request per case, all to the Messages API", async () => {
    const timeout = mock.method(AbortSignal, "timeout");
    try {
      const { code, calls } = await run([]);
      assert.equal(code, 0);
      assert.equal(calls.length, 9);
      for (const { url } of calls) assert.equal(url, "https://api.anthropic.com/v1/messages");
      for (const { init } of calls) {
        assert.equal(JSON.parse(init.body).max_tokens, 2000);
        assert.equal(init.headers.Authorization, undefined);
      }
      assert.equal(timeout.mock.callCount(), 9);
      for (const call of timeout.mock.calls) assert.deepEqual(call.arguments, [20_000]);
    } finally {
      timeout.mock.restore();
    }
  });

  it("anthropic provider: a failed first call is not repeated and the run goes on", async () => {
    let count = 0;
    const path = join(dir, "direct-failed.json");
    const fake = anthropicFetch();
    const code = await record({
      argv: ["--provider=anthropic", "--confirm", "--out", path],
      env,
      fetch: async (url, init) => {
        count += 1;
        return count === 1 ? new Response("{}", { status: 500 }) : fake.fetch(url, init);
      },
      fixturePath: join(dir, "direct-failed-committed.json"),
      write: () => undefined,
    });
    assert.equal(code, 0);
    assert.equal(count, 9);
    const summary = JSON.parse(readFileSync(path, "utf8"));
    assert.equal(summary.cases[0].outcome, "adapter-failed");
    for (const key of ["answeredModel", "stopReason", "inputTokens", "costMicroUsd"]) {
      assert.equal(summary.cases[0][key], null, key);
    }
    assert.equal(summary.notReported, 1);
    assert.equal(summary.totalMicroUsd, 7458 * (9 - 1));
  });

  it("unknown provider: bedrock and empty end the run", async () => {
    for (const value of ["bedrock", ""]) {
      const result = await run([`--provider=${value}`], {
        environment: { ...env, OPENROUTER_API_KEY: FAKE_KEY },
      });
      refused(result, `Unknown provider "${value}": use openrouter or anthropic. No call made.`);
      assert.equal(result.lines.length, 1);
    }
  });

  it("anthropic key missing: the OpenRouter key never stands in", async () => {
    for (const ANTHROPIC_API_KEY of [undefined, ""]) {
      const result = await run([], {
        environment: { OPENROUTER_API_KEY: FAKE_KEY, ANTHROPIC_API_KEY },
      });
      refused(result, "ANTHROPIC_API_KEY is not set; no call made.");
    }
  });

  it("anthropic needs confirm and out: the bound line, then the refusal", async () => {
    const bound =
      "This run makes 9 calls to claude-sonnet-5-5 on Anthropic directly, one per case, " +
      "no retry, about 0.0671 US dollars (computed, not billed).";
    const noConfirm = await run([], { confirm: false });
    refused(
      noConfirm,
      "The owner has not confirmed the bound and the cost: pass --confirm. No call made.",
    );
    assert.deepEqual(noConfirm.lines.slice(0, -1), [bound]);
    const noOut = await run([], { out: false });
    refused(noOut, "Pass --out <path> for the run summary. No call made.");
    assert.deepEqual(noOut.lines.slice(0, -1), [bound]);
  });

  it("case selection: a known id is one request, an unknown id ends the run", async () => {
    const known = await run(["--cases", directIds[1]]);
    assert.equal(known.code, 0);
    assert.equal(known.calls.length, 1);
    assert.deepEqual(
      JSON.parse(readFileSync(known.path, "utf8")).cases.map((c) => c.caseId),
      [directIds[1]],
    );
    const two = await run([`--cases=${directIds[2]},${directIds[0]},${directIds[2]}`]);
    assert.deepEqual(
      JSON.parse(readFileSync(two.path, "utf8")).cases.map((c) => c.caseId),
      [directIds[0], directIds[2]],
    );
    refused(await run(["--cases", "nope"]), 'Unknown case "nope". No call made.');
  });

  it("summary shape: the fields of direct-output-1 and no other, no key and no text", async () => {
    const result = await run([], {
      environment: { ...env, ANTHROPIC_WORKSPACE_ID: "test-workspace" },
    });
    assert.equal(result.code, 0);
    const text = readFileSync(result.path, "utf8");
    const summary = JSON.parse(text);
    assert.deepEqual(Object.keys(summary), [
      "provider",
      "job",
      "requestedModel",
      "date",
      "priceSource",
      "cases",
      "totalMicroUsd",
      "notReported",
    ]);
    assert.equal(summary.provider, "anthropic");
    assert.equal(summary.job, "interpret");
    assert.equal(summary.requestedModel, "claude-sonnet-5-5");
    assert.match(summary.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(summary.priceSource, "K-0457");
    assert.equal(summary.cases.length, 9);
    assert.equal(summary.totalMicroUsd, 7458 * 9);
    assert.equal(summary.notReported, 0);
    for (const entry of summary.cases) {
      const { caseId, durationMs, ...rest } = entry;
      assert.ok(directIds.includes(caseId));
      assert.equal(typeof durationMs, "number");
      assert.deepEqual(rest, {
        answeredModel: "claude-sonnet-5-5",
        stopReason: "end_turn",
        outcome: "ok",
        inputTokens: 1579,
        outputTokens: 430,
        costMicroUsd: 7458,
      });
    }
    const hidden = ["test-key", "test-workspace", ...result.texts];
    hidden.push(...result.calls.map((c) => JSON.parse(c.init.body).messages[0].content));
    hidden.push(...directInputs);
    for (const secret of hidden) {
      assert.ok(secret.length > 0);
      assert.equal(text.includes(secret), false, secret);
      assert.equal(
        result.lines.some((l) => l.includes(secret)),
        false,
        secret,
      );
    }
    assert.deepEqual(result.lines.slice(-2), [
      "Costs are computed from list price, not billed.",
      `Wrote the summary of 9 cases to ${result.path}.`,
    ]);
    assert.equal(existsSync(result.committed), false);
  });

  it("summary shape: a count that is not a number is null, and the cost with it", async () => {
    const result = await run(["--cases", directIds[0]], {
      overrides: { usage: { input_tokens: 1579, output_tokens: "430" }, stop_reason: null },
    });
    const summary = JSON.parse(readFileSync(result.path, "utf8"));
    assert.equal(summary.cases[0].inputTokens, 1579);
    assert.equal(summary.cases[0].outputTokens, null);
    assert.equal(summary.cases[0].costMicroUsd, null);
    assert.equal(summary.cases[0].stopReason, null);
    assert.equal(summary.totalMicroUsd, 0);
    assert.equal(summary.notReported, 1);
  });

  it("model flag: the default and each listed id, with its estimate", async () => {
    for (const [flags, model, estimate] of [
      [[], "claude-sonnet-5-5", "0.0671"],
      [["--model=claude-opus-5-5"], "claude-opus-5-5", "0.1342"],
      [["--model=claude-haiku-5-5"], "claude-haiku-5-5", "0.0034"],
    ]) {
      const result = await run(flags);
      assert.equal(result.code, 0, model);
      assert.equal(result.calls.length, 9);
      for (const { init } of result.calls) assert.equal(JSON.parse(init.body).model, model);
      assert.equal(JSON.parse(readFileSync(result.path, "utf8")).requestedModel, model);
      assert.ok(
        result.lines[0].startsWith(`This run makes 9 calls to ${model} on Anthropic`),
        result.lines[0],
      );
      assert.ok(result.lines[0].includes(`about ${estimate} US dollars`), result.lines[0]);
    }
  });

  it("model flag: an unknown id, and the flag under openrouter, end the run", async () => {
    refused(
      await run(["--model=claude-sonnet-5-6"]),
      'Unknown model "claude-sonnet-5-6": use claude-sonnet-5-5, claude-opus-5-5 or ' +
        "claude-haiku-5-5. No call made.",
    );
    for (const provider of [["--provider=openrouter"], []]) {
      const fake = anthropicFetch();
      const committed = join(dir, `direct-openrouter-${provider.length}.json`);
      const lines = [];
      const code = await record({
        argv: [...provider, "--confirm", "--model=claude-opus-5-5"],
        env: { OPENROUTER_API_KEY: FAKE_KEY },
        fetch: fake.fetch,
        fixturePath: committed,
        write: (l) => lines.push(l),
      });
      assert.equal(code, 1);
      assert.deepEqual(lines, ["--model works only with --provider=anthropic. No call made."]);
      assert.equal(fake.calls.length, 0);
      assert.equal(existsSync(committed), false);
    }
  });

  it("workspace header: sent only when the variable is set", async () => {
    const set = await run([], {
      environment: { ...env, ANTHROPIC_WORKSPACE_ID: "test-workspace" },
    });
    assert.equal(set.calls.length, 9);
    for (const { init } of set.calls) {
      assert.equal(init.headers["anthropic-workspace-id"], "test-workspace");
    }
    for (const ANTHROPIC_WORKSPACE_ID of [undefined, ""]) {
      const unset = await run([], { environment: { ...env, ANTHROPIC_WORKSPACE_ID } });
      for (const { init } of unset.calls) {
        assert.equal("anthropic-workspace-id" in init.headers, false);
      }
    }
    for (const bad of ["bad\nvalue", "bad value"]) {
      const result = await run([], { environment: { ...env, ANTHROPIC_WORKSPACE_ID: bad } });
      refused(result, "ANTHROPIC_WORKSPACE_ID is not a valid header value; no call made.");
      assert.equal(
        result.lines.some((l) => l.includes("bad")),
        false,
      );
    }
  });

  it("anthropic needs confirm and out: run as a command, the flags reach the recorder", () => {
    const script = fileURLToPath(
      new URL("./probe/openrouter-interpret-record.mjs", import.meta.url),
    );
    const command = spawnSync(process.execPath, [script, "--provider=anthropic"], {
      env: {},
      encoding: "utf8",
    });
    assert.equal(command.status, 1);
    assert.match(command.stdout, /calls to claude-sonnet-5-5 on Anthropic directly/);
    assert.match(command.stdout, /pass --confirm\. No call made\./);
  });
});
