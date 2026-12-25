// ORV-388 A3 (tech notes section 9): the recorder of the `node-change` evaluation set, tested through
// its exported `record` with a fake `fetch`. No test here calls the network or a model, the cases and
// the answers are made up, and the only keys are the fake ones below.
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it, mock } from "node:test";
import { fileURLToPath } from "node:url";
import { CONFIRM_FLAG, record } from "./probe/openrouter-change-record.mjs";

// The engine is TypeScript; the recorder import above has registered the hook that lets node load it.
const { CHANGE_PROMPT_VERSION, changeSystemPromptOf, NODE_CHANGE_MODEL, NODE_CHANGE_TIMEOUT_MS } =
  await import("../packages/intent-engine/src/index.ts");

const FAKE_KEY = "sk-or-v1-test-0000";
const WORDS = "secret-answer-words";
const SCRIPT = fileURLToPath(new URL("./probe/openrouter-change-record.mjs", import.meta.url));
const axes = { playful: 25, expressive: 25, structured: 75, warm: 75, premium: 50 };
const boards = [{ id: "b1", board: [{ id: "name", status: "person", values: { name: "O" } }] }];
const cases = [
  { id: "one", board: "b1", now: { node: "core-idea", statement: "first" }, wish: "shorter" },
  {
    id: "two",
    board: "b1",
    now: { node: "positioning", statement: "first" },
    from: { node: "positioning", statement: "second" },
    wish: "shorter still",
  },
  { id: "three", board: "b1", now: { node: "identity-frame", axes }, wish: "warmer" },
];
const scales = { playful: null, expressive: null, structured: null, warm: 5, premium: null };
const textOf = (init) => {
  const { node } = JSON.parse(JSON.parse(init.body).messages.at(-1).content);
  return JSON.stringify(
    node === "identity-frame" ? { person: null, never: null, scales } : { statement: WORDS },
  );
};

const dir = mkdtempSync(join(tmpdir(), "orv388-"));
after(() => rmSync(dir, { recursive: true, force: true }));

const answer = (content, over = {}) =>
  new Response(
    JSON.stringify({
      model: NODE_CHANGE_MODEL,
      choices: [{ message: { content } }],
      usage: {
        is_byok: false,
        cost: 0.012,
        completion_tokens: 300,
        completion_tokens_details: { reasoning_tokens: 200 },
      },
      ...over,
    }),
    { status: 200 },
  );
const failed = (status) =>
  new Response(JSON.stringify({ error: { message: `echo ${FAKE_KEY}` } }), { status });

async function run(name, { argv = [CONFIRM_FLAG], env, respond, set = cases } = {}) {
  const calls = [];
  const lines = [];
  const recordedPath = join(dir, `${name}.json`);
  const code = await record({
    argv,
    env: env ?? { OPENROUTER_API_KEY: FAKE_KEY },
    fetch: async (url, init) => {
      calls.push({ url, init, body: JSON.parse(init.body) });
      return respond ? respond(calls.length, init) : answer(textOf(init));
    },
    recordedPath,
    write: (line) => lines.push(line),
    cases: set,
    boards,
  });
  return { code, calls, lines, recordedPath };
}
const json = (path) => JSON.parse(readFileSync(path, "utf8"));

describe("change recorder: refuses to start", () => {
  it("without the flag: states the calls and the cost, calls nothing", async () => {
    const { code, calls, lines, recordedPath } = await run("no-flag", { argv: [] });
    assert.deepEqual([code, calls.length, existsSync(recordedPath)], [1, 0, false]);
    assert.equal(
      lines[0],
      `This run makes 3 calls to ${NODE_CHANGE_MODEL}, one per case, no retry, about 0.0360 US ` +
        "dollars, at most 0.1230 (inferred, not measured).",
    );
    assert.ok(lines[1].includes(CONFIRM_FLAG));
  });

  it("without the flag, on the committed cases and boards: every one of them can be sent", async () => {
    const lines = [];
    const code = await record({
      argv: [],
      env: {},
      fetch: () => assert.fail("a call"),
      recordedPath: join(dir, "committed.json"),
      write: (line) => lines.push(line),
    });
    assert.equal(code, 1);
    assert.match(
      lines[0],
      /^This run makes 12 calls .* about 0\.1440 US dollars, at most 0\.4920 /,
    );
  });

  it("without a key", async () => {
    for (const env of [{}, { OPENROUTER_API_KEY: "" }]) {
      const { code, calls, lines } = await run("no-key", { env });
      assert.deepEqual([code, calls.length], [1, 0]);
      assert.equal(lines.at(-1), "OPENROUTER_API_KEY is not set; no call made.");
    }
  });

  it("on a provider it does not know", async () => {
    const { code, calls } = await run("provider", { argv: [CONFIRM_FLAG, "--provider=other"] });
    assert.deepEqual([code, calls.length], [1, 0]);
  });

  it("on a case that cannot be sent, before the first call", async () => {
    const unknown = [{ ...cases[0], board: "b9" }];
    await assert.rejects(run("bad", { set: unknown }), /Case one names no board/);
    for (const bad of [{ wish: " " }, { now: { node: "name", statement: "x" } }]) {
      let calls = 0;
      const set = [cases[0], { ...cases[1], ...bad }];
      const respond = () => (calls += 1);
      await assert.rejects(run("bad", { set, respond }));
      assert.equal(calls, 0);
    }
  });
});

describe("change recorder: with the flag and a key", () => {
  it("makes one call per case, with the engine's request and the node's own bound", async () => {
    const timeout = mock.method(AbortSignal, "timeout");
    try {
      const { code, calls } = await run("ok");
      assert.deepEqual([code, calls.length], [0, 3]);
      assert.deepEqual(
        calls.map((c) => c.body.max_tokens),
        [2000, 2000, 2500],
      );
      for (const [i, { body }] of calls.entries()) {
        assert.equal(body.model, NODE_CHANGE_MODEL);
        assert.equal(body.messages[0].content, changeSystemPromptOf(cases[i].now.node));
        assert.equal(body.provider.zdr, true);
        const user = JSON.parse(body.messages[1].content);
        assert.deepEqual([user.board, user.wish], [boards[0].board, cases[i].wish]);
      }
      // The second case goes on from an earlier proposal.
      assert.deepEqual(JSON.parse(calls[1].body.messages[1].content).start, {
        statement: "second",
      });
      assert.deepEqual(
        timeout.mock.calls.map((c) => c.arguments),
        [[NODE_CHANGE_TIMEOUT_MS], [NODE_CHANGE_TIMEOUT_MS], [NODE_CHANGE_TIMEOUT_MS]],
      );
    } finally {
      timeout.mock.restore();
    }
  });

  it("keeps the answers with their prompt, model and tokens, and gives the mean cost", async () => {
    const { lines, recordedPath } = await run("kept");
    const [first, , third] = json(recordedPath);
    assert.match(first.recordedAt, /^\d{4}-\d{2}-\d{2}T/);
    assert.deepEqual(
      { ...first, recordedAt: "" },
      {
        caseId: "one",
        promptVersion: CHANGE_PROMPT_VERSION,
        model: NODE_CHANGE_MODEL,
        recordedAt: "",
        raw: JSON.stringify({ statement: WORDS }),
        outputTokens: 300,
        thinkingTokens: 200,
      },
    );
    assert.equal(third.caseId, "three");
    assert.match(lines[1], /^one: changed in \d+ ms, 300 output tokens, 200 of them thinking$/);
    assert.ok(
      lines.includes("Reported cost: 0.0360 US dollars, 0.0120 a call; not reported for 0 calls."),
    );
  });

  it("keeps a refused answer and a failed call, goes on and retries nothing", async () => {
    const { code, calls, lines, recordedPath } = await run("mixed", {
      respond: (n, init) =>
        n === 1 ? answer("no json") : n === 2 ? failed(500) : answer(textOf(init), { usage: {} }),
    });
    assert.deepEqual([code, calls.length], [0, 3]);
    assert.deepEqual(
      json(recordedPath).map((e) => e.raw === null),
      [false, true, false],
    );
    assert.match(lines[1], /^one: refused \(json\) in /);
    assert.match(lines[2], /^two: no answer in /);
    assert.match(lines[3], /^three: changed in \d+ ms, output tokens not reported$/);
    assert.ok(lines.some((l) => l.endsWith("not reported for 2 calls.")));
  });

  it("says when the thinking is not reported", async () => {
    const { lines } = await run("thinking", {
      respond: (_n, init) => answer(textOf(init), { usage: { completion_tokens: 300 } }),
    });
    assert.match(lines[1], /300 output tokens, unknown of them thinking$/);
  });

  it("never prints the key or an answer's text", async () => {
    const { lines, recordedPath } = await run("quiet", {
      respond: (n, init) => (n === 2 ? failed(500) : answer(textOf(init))),
    });
    for (const line of lines) {
      for (const hidden of [FAKE_KEY, WORDS, "echo"]) assert.equal(line.includes(hidden), false);
    }
    assert.equal(readFileSync(recordedPath, "utf8").includes(FAKE_KEY), false);
  });

  for (const status of [401, 402, 403]) {
    it(`stops on a ${status} and writes nothing`, async () => {
      const { code, calls, lines, recordedPath } = await run(`stop-${status}`, {
        respond: () => failed(status),
      });
      assert.deepEqual([code, calls.length, existsSync(recordedPath)], [1, 1, false]);
      assert.equal(
        lines.at(-1),
        `OpenRouter answered ${status}: a wrong key or no credit. Stopped, nothing written.`,
      );
    });
  }
});

describe("change recorder: the anthropic provider", () => {
  const direct = (name, respond) => {
    const out = join(dir, `${name}-summary.json`);
    return run(name, {
      argv: ["--provider=anthropic", CONFIRM_FLAG, "--out", out],
      env: { ANTHROPIC_API_KEY: "test-key" },
      respond:
        respond ??
        ((_n, init) =>
          new Response(
            JSON.stringify({
              model: "claude-sonnet-5-5",
              content: [{ type: "text", text: textOf(init) }],
              usage: { input_tokens: 2000, output_tokens: 100 },
            }),
            { status: 200 },
          )),
    }).then((result) => ({ ...result, out }));
  };

  it("sends the schema and the node's bound, and writes a summary with no answer text", async () => {
    const { code, calls, out, recordedPath } = await direct("direct");
    assert.deepEqual([code, existsSync(recordedPath)], [0, false]);
    assert.deepEqual(
      calls.map((c) => c.body.max_tokens),
      [2000, 2000, 2500],
    );
    for (const { url, body } of calls) {
      assert.equal(url, "https://api.anthropic.com/v1/messages");
      assert.equal(body.output_config.format.type, "json_schema");
    }
    const text = readFileSync(out, "utf8");
    for (const hidden of ["test-key", WORDS, "shorter"]) assert.equal(text.includes(hidden), false);
    const summary = JSON.parse(text);
    assert.equal(summary.job, "node-change");
    assert.deepEqual(
      summary.cases.map((c) => c.outcome),
      ["changed", "changed", "changed"],
    );
  });

  for (const status of [400, 401, 402, 403]) {
    it(`stops on a ${status} and writes no summary`, async () => {
      const { code, calls, out } = await direct(`direct-${status}`, () => failed(status));
      assert.deepEqual([code, calls.length, existsSync(out)], [1, 1, false]);
    });
  }
});

describe("change recorder: the source", () => {
  // The one place process.env appears is the command's own call, which hands it to `record`.
  const opensEnv = (text) => {
    const rest = text.replace("env: process.env,", "");
    return rest.includes("process.env") || rest.includes(".env");
  };

  it("reads the key only from the env it is given, and opens no .env file", () => {
    for (const sample of ["process.env.KEY", 'readFileSync(".env.recorder")']) {
      assert.equal(opensEnv(sample), true, sample);
    }
    assert.equal(opensEnv(readFileSync(SCRIPT, "utf8").replace(/^\/\/.*$/gm, "")), false);
  });
});
