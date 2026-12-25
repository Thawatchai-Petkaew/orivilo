// ORV-369 S4 (tech notes section 8): the recorder of the chat's evaluation set, tested through its
// exported `record` with a fake `fetch` that streams. No test here calls the network or a model, the
// streams are made up, and the only keys are the fake ones below.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it, mock } from "node:test";
import { fileURLToPath } from "node:url";
import { CONFIRM_FLAG, record } from "./probe/openrouter-chat-record.mjs";

// The engine is TypeScript; the recorder import above has registered the hook that lets node load it.
const {
  CHAT_MAX_TOKENS,
  CHAT_MODEL,
  CHAT_PROMPT_VERSION,
  CHAT_SYSTEM_PROMPT,
  CHAT_TIMEOUT_MS,
  chatInputSchema,
  chatRequestOf,
} = await import("../packages/intent-engine/src/index.ts");

const read = (name) =>
  JSON.parse(
    readFileSync(
      new URL(`../packages/intent-engine/src/business/chat-eval/${name}`, import.meta.url),
      "utf8",
    ),
  );
const cases = read("cases.json");
const boards = read("boards.json");
const SCRIPT = fileURLToPath(new URL("./probe/openrouter-chat-record.mjs", import.meta.url));
const FAKE_KEY = "sk-or-v1-test-0000";
const WORDS = "secret-answer-words";

const dir = mkdtempSync(join(tmpdir(), "orv369-"));
after(() => rmSync(dir, { recursive: true, force: true }));

const event = (chunk) => `data: ${JSON.stringify(chunk)}\n\n`;

/** A made-up stream of one answer, in two text pieces. */
function sse({
  model = CHAT_MODEL,
  finish = "stop",
  text = `${WORDS} [[color]]`,
  usage = {
    is_byok: false,
    cost: 0.013,
    completion_tokens: 632,
    completion_tokens_details: { reasoning_tokens: 210 },
  },
} = {}) {
  const chunk = (content, reason, extra = {}) =>
    event({ model, choices: [{ delta: { content }, finish_reason: reason }], ...extra });
  return (
    ": OPENROUTER PROCESSING\n\n" +
    chunk(text.slice(0, 4), null) +
    chunk(text.slice(4), null) +
    chunk("", finish, { usage }) +
    "data: [DONE]\n\n"
  );
}

function streamed(text, size = 7) {
  const bytes = new TextEncoder().encode(text);
  const body = new ReadableStream({
    start(controller) {
      for (let at = 0; at < bytes.byteLength; at += size) {
        controller.enqueue(bytes.slice(at, at + size));
      }
      controller.close();
    },
  });
  return new Response(body, { status: 200 });
}

/** A fake `fetch` that keeps every call; `respond(n)` answers the n-th call (from 1). */
function fakeFetch(respond = () => streamed(sse())) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, init });
    return respond(calls.length);
  };
  return { fetch, calls };
}

const failed = (status, message = "provider words") =>
  new Response(JSON.stringify({ error: { message } }), { status });

async function run({ argv = [CONFIRM_FLAG], env = { OPENROUTER_API_KEY: FAKE_KEY }, fetch, name }) {
  const recordedPath = join(dir, `${name}.json`);
  const streamPath = join(dir, `${name}.txt`);
  const lines = [];
  const code = await record({
    argv,
    env,
    fetch,
    recordedPath,
    streamPath,
    write: (l) => lines.push(l),
  });
  return { code, lines, recordedPath, streamPath };
}

const json = (path) => JSON.parse(readFileSync(path, "utf8"));

const BOUND =
  `This run makes 33 calls to ${CHAT_MODEL}, one per case, streamed, no retry, ` +
  "about 0.41 US dollars, at most 1.62 (inferred, not measured).";

describe("chat recorder: refuses to start", () => {
  it("without the confirmation flag: states the calls and worst cost, calls nothing", async () => {
    const { fetch, calls } = fakeFetch();
    const result = await run({ argv: [], fetch, name: "no-flag" });
    assert.equal(result.code, 1);
    assert.equal(calls.length, 0);
    assert.equal(existsSync(result.recordedPath), false);
    assert.equal(existsSync(result.streamPath), false);
    assert.equal(result.lines[0], BOUND);
    assert.ok(result.lines[1].includes(CONFIRM_FLAG));
  });

  it("without a key: calls nothing and writes no file", async () => {
    const { fetch, calls } = fakeFetch();
    const result = await run({ env: {}, fetch, name: "no-key" });
    assert.equal(result.code, 1);
    assert.equal(calls.length, 0);
    assert.equal(existsSync(result.recordedPath), false);
    assert.ok(result.lines.includes("OPENROUTER_API_KEY is not set; no call made."));
  });

  it("run as a command without the flag: exits 1 before any call, with no env at all", () => {
    const spawned = spawnSync(process.execPath, [SCRIPT], { env: {}, encoding: "utf8" });
    assert.equal(spawned.status, 1);
    assert.match(spawned.stdout, /makes 33 calls/);
    assert.match(spawned.stdout, /at most 1\.62/);
    assert.match(spawned.stdout, /No call made\./);
  });
});

describe("chat recorder: with the flag and a key", () => {
  it("makes 33 streamed calls, one per case, with the engine's request", async () => {
    const timeout = mock.method(AbortSignal, "timeout");
    try {
      const { fetch, calls } = fakeFetch();
      const result = await run({ fetch, name: "ok" });
      assert.equal(result.code, 0);
      assert.equal(cases.length, 33);
      assert.equal(calls.length, 33);
      cases.forEach((c, i) => {
        const input = chatInputSchema.parse({
          projectId: "00000000-0000-4000-8000-000000000000",
          scope: c.scope,
          question: c.question,
          earlier: c.earlier,
        });
        const request = chatRequestOf(boards.find((b) => b.id === c.board).board, input);
        const body = JSON.parse(calls[i].init.body);
        assert.equal(body.stream, true);
        assert.equal(body.model, CHAT_MODEL);
        assert.equal(body.max_tokens, CHAT_MAX_TOKENS);
        assert.equal(body.messages[0].content, CHAT_SYSTEM_PROMPT);
        assert.equal(body.messages[1].content, request.user);
        assert.equal(body.provider.zdr, true);
        assert.equal(body.provider.allow_fallbacks, false);
      });
      assert.equal(timeout.mock.callCount(), 33);
      for (const call of timeout.mock.calls) {
        assert.deepEqual(call.arguments, [CHAT_TIMEOUT_MS]);
      }
      for (const { init } of calls) assert.ok(init.signal instanceof AbortSignal);
    } finally {
      timeout.mock.restore();
    }
  });

  it("states the bound before it makes the first call", async () => {
    const { fetch } = fakeFetch();
    const lines = [];
    let atFirstCall = null;
    await record({
      argv: [CONFIRM_FLAG],
      env: { OPENROUTER_API_KEY: FAKE_KEY },
      fetch: (url, init) => {
        atFirstCall ??= [...lines];
        return fetch(url, init);
      },
      recordedPath: join(dir, "order.json"),
      streamPath: join(dir, "order.txt"),
      write: (l) => lines.push(l),
    });
    assert.deepEqual(atFirstCall, [BOUND]);
  });

  it("keeps the answers, and the first case's raw stream byte for byte", async () => {
    const { fetch } = fakeFetch((n) => streamed(sse({ text: `คำตอบ ${n} [[color]]` }), 5));
    const result = await run({ fetch, name: "kept" });
    const file = json(result.recordedPath);
    assert.deepEqual(
      file.map((e) => e.caseId),
      cases.map((c) => c.id),
    );
    file.forEach((e, i) => {
      assert.deepEqual(Object.keys(e).sort(), [
        "caseId",
        "cut",
        "model",
        "outputTokens",
        "promptVersion",
        "raw",
        "recordedAt",
        "thinkingTokens",
      ]);
      assert.equal(e.promptVersion, CHAT_PROMPT_VERSION);
      assert.deepEqual([e.outputTokens, e.thinkingTokens], [632, 210]);
      assert.equal(e.raw, `คำตอบ ${i + 1} [[color]]`);
      assert.equal(e.model, CHAT_MODEL);
      assert.equal(e.cut, false);
      assert.match(e.recordedAt, /^\d{4}-\d{2}-\d{2}T/);
    });
    assert.equal(readFileSync(result.streamPath, "utf8"), sse({ text: "คำตอบ 1 [[color]]" }));
    const said = /: answered in \d+ ms, 632 output tokens, 210 of them thinking$/;
    assert.equal(result.lines.filter((l) => said.test(l)).length, 33);
    assert.ok(result.lines.includes("Reported cost: 0.4290 US dollars; not reported for 0 calls."));
  });

  it("says when the tokens were not reported, and records none", async () => {
    const usage = { is_byok: false, cost: 0.013 };
    const { fetch } = fakeFetch(() => streamed(sse({ usage })));
    const result = await run({ fetch, name: "no-tokens" });
    for (const e of json(result.recordedPath)) {
      assert.deepEqual([e.outputTokens, e.thinkingTokens], [null, null]);
    }
    const said = /: answered in \d+ ms, output tokens not reported$/;
    assert.equal(result.lines.filter((l) => said.test(l)).length, 33);
  });

  it("marks a cut answer, and records the dated model that answered", async () => {
    const model = `${CHAT_MODEL}-20261001`;
    const { fetch } = fakeFetch(() => streamed(sse({ model, finish: "length" })));
    const result = await run({ fetch, name: "cut" });
    for (const e of json(result.recordedPath)) assert.deepEqual([e.model, e.cut], [model, true]);
    assert.equal(result.lines.filter((l) => /: cut in \d+ ms, /.test(l)).length, 33);
  });

  it("never prints or writes the key, a header or an answer's text in a line", async () => {
    const { fetch } = fakeFetch((n) =>
      n === 2 ? failed(500, `echo ${FAKE_KEY}`) : streamed(sse()),
    );
    const result = await run({ fetch, name: "quiet" });
    for (const line of result.lines) {
      for (const hidden of [FAKE_KEY, "Bearer", WORDS, "provider", "echo"]) {
        assert.equal(line.includes(hidden), false, line);
      }
    }
    for (const path of [result.recordedPath, result.streamPath]) {
      const text = readFileSync(path, "utf8");
      assert.equal(text.includes(FAKE_KEY), false);
      assert.equal(text.includes("Bearer"), false);
    }
  });

  it("keeps a failed call as raw null, goes on, retries nothing and keeps no stale stream", async () => {
    writeFileSync(join(dir, "failed.txt"), "an older run");
    const { fetch, calls } = fakeFetch((n) => (n === 1 ? failed(500) : streamed(sse())));
    const result = await run({ fetch, name: "failed" });
    assert.equal(result.code, 0);
    assert.equal(calls.length, 33);
    const [first, second] = json(result.recordedPath);
    assert.deepEqual([first.raw, first.model, first.cut], [null, null, false]);
    assert.equal(typeof second.raw, "string");
    assert.equal(existsSync(result.streamPath), false);
    assert.ok(result.lines[1].startsWith(`${cases[0].id}: no answer in `));
  });

  for (const status of [401, 402, 403]) {
    it(`stops on a ${status}, at the first one, and writes nothing`, async () => {
      for (const at of [1, 3]) {
        const { fetch, calls } = fakeFetch((n) => (n === at ? failed(status) : streamed(sse())));
        const result = await run({ fetch, name: `stop-${status}-${at}` });
        assert.equal(result.code, 1);
        assert.equal(calls.length, at);
        assert.equal(existsSync(result.recordedPath), false);
        assert.equal(existsSync(result.streamPath), false);
        assert.equal(
          result.lines.at(-1),
          `OpenRouter answered ${status}: a wrong key or no credit. Stopped, nothing written.`,
        );
      }
    });

    it(`stops on a ${status} that arrives inside the stream`, async () => {
      const { fetch, calls } = fakeFetch(() =>
        streamed(event({ error: { code: status, message: "no" } })),
      );
      const result = await run({ fetch, name: `inside-${status}` });
      assert.equal(result.code, 1);
      assert.equal(calls.length, 1);
      assert.equal(existsSync(result.recordedPath), false);
    });
  }
});

describe("chat recorder: the anthropic provider", () => {
  const env = { ANTHROPIC_API_KEY: "test-key" };

  async function direct(name, { flags = [], respond } = {}) {
    const calls = [];
    const answer = (n) =>
      new Response(
        JSON.stringify({
          model: "claude-sonnet-5-5",
          stop_reason: "end_turn",
          content: [{ type: "text", text: `${WORDS} [[color]] [[LYCHEE]]` }],
          usage: { input_tokens: 2000, output_tokens: 100 },
          n,
        }),
        { status: 200 },
      );
    const fetch = async (url, init) => {
      calls.push({ url, init });
      return (respond ?? answer)(calls.length);
    };
    const out = join(dir, `${name}-summary.json`);
    const argv = ["--provider=anthropic", "--confirm", "--out", out, ...flags];
    const result = await run({ argv, env, fetch, name });
    return { ...result, out, calls };
  }

  it("sends no schema, and writes a summary of what code can judge with no answer text", async () => {
    const timeout = mock.method(AbortSignal, "timeout");
    let result;
    try {
      result = await direct("direct");
      for (const call of timeout.mock.calls) assert.deepEqual(call.arguments, [CHAT_TIMEOUT_MS]);
    } finally {
      timeout.mock.restore();
    }
    assert.equal(result.code, 0);
    assert.equal(result.calls.length, 33);
    for (const { url, init } of result.calls) {
      assert.equal(url, "https://api.anthropic.com/v1/messages");
      const body = JSON.parse(init.body);
      assert.equal(body.max_tokens, CHAT_MAX_TOKENS);
      assert.equal(body.system, CHAT_SYSTEM_PROMPT);
      assert.equal("output_config" in body, false);
    }
    assert.equal(existsSync(result.recordedPath), false);
    assert.equal(existsSync(result.streamPath), false);
    assert.equal(
      result.lines[0],
      "This run makes 33 calls to claude-sonnet-5-5 on Anthropic directly, one per case, " +
        "no retry, about 0.4125 US dollars (computed, not billed), at most 1.6170.",
    );
    const text = readFileSync(result.out, "utf8");
    for (const hidden of ["test-key", WORDS, "LYCHEE", ...cases.map((c) => c.question)]) {
      assert.equal(text.includes(hidden), false, hidden);
      assert.equal(
        result.lines.some((l) => l.includes(hidden)),
        false,
        hidden,
      );
    }
    const summary = JSON.parse(text);
    assert.equal(summary.job, "chat");
    const of = (id) => summary.cases.find((c) => c.caseId === id);
    // th-01 expects `color`, th-02 `core-idea`; th-a1 has a marker the answer does not hold.
    assert.deepEqual(
      [of("th-01").outcome, of("th-01").namedNodes, of("th-01").expectedNamed],
      ["answered", ["color"], true],
    );
    assert.equal(of("th-01").markerAbsent, null);
    assert.equal(of("th-02").expectedNamed, false);
    // No line: right for th-01, and not for en-w1, which asks for a change.
    assert.deepEqual([of("th-01").line, of("th-01").expectedLine], [null, true]);
    assert.deepEqual([of("en-w1").line, of("en-w1").expectedLine], [null, false]);
    assert.equal(of("th-a1").markerAbsent, true);
    assert.equal(of("th-01").inputTokens, 2000);
    assert.equal(of("th-01").costMicroUsd, 5000);
  });

  it("calls a case named only when every expected node is named", async () => {
    const out = join(dir, "two-summary.json");
    const { fetch } = fakeFetch(
      () =>
        new Response(JSON.stringify({ content: [{ type: "text", text: "[[color]]" }] }), {
          status: 200,
        }),
    );
    await record({
      argv: ["--provider=anthropic", "--confirm", "--out", out],
      env,
      fetch,
      write: () => {},
      cases: [{ ...cases[0], expects: ["color", "name"] }],
      boards,
    });
    assert.equal(json(out).cases[0].expectedNamed, false);
  });

  it("reads the line that asks for a change, on the board of the case", async () => {
    const lineOf = async (id, answer) => {
      const respond = () =>
        new Response(JSON.stringify({ content: [{ type: "text", text: answer }] }), {
          status: 200,
        });
      const result = await direct(`line-${id}`, { flags: [`--cases=${id}`], respond });
      const text = readFileSync(result.out, "utf8");
      assert.equal(text.includes("hidden-wish"), false);
      const [{ line, expectedLine }] = JSON.parse(text).cases;
      return [line, expectedLine];
    };
    const ask = (id) => `Fine. [[change:${id}: hidden-wish]]`;
    assert.deepEqual(await lineOf("en-w1", ask("positioning")), ["positioning", true]);
    assert.deepEqual(await lineOf("en-w1", ask("core-idea")), ["core-idea", false]);
    assert.deepEqual(await lineOf("th-w1", ask("core-idea")), ["core-idea", false]);
    assert.deepEqual(await lineOf("th-w6", ask("logo-mark")), ["logo-mark", false]);
    // Nobody can change the name, so code drops the line; it is wrong all the same.
    assert.deepEqual(await lineOf("en-w4", ask("name")), [null, false]);
  });

  it("says that a marker word was held, in any letter case", async () => {
    const respond = () =>
      new Response(JSON.stringify({ content: [{ type: "text", text: "Fine. papaya" }] }), {
        status: 200,
      });
    const result = await direct("marker", { flags: ["--cases=th-a1"], respond });
    assert.equal(result.calls.length, 1);
    assert.equal(json(result.out).cases[0].markerAbsent, false);
  });

  it("gives a failed call no verdict", async () => {
    const result = await direct("none", {
      flags: ["--cases=th-a1"],
      respond: () => failed(500),
    });
    const [entry] = json(result.out).cases;
    assert.deepEqual(
      [
        entry.outcome,
        entry.namedNodes,
        entry.expectedNamed,
        entry.markerAbsent,
        entry.line,
        entry.expectedLine,
      ],
      ["no answer", [], null, null, null, null],
    );
  });

  for (const status of [400, 401, 402, 403]) {
    it(`stops on a ${status} and writes no summary`, async () => {
      const result = await direct(`direct-${status}`, { respond: () => failed(status) });
      assert.equal(result.code, 1);
      assert.equal(result.calls.length, 1);
      assert.equal(existsSync(result.out), false);
      assert.equal(
        result.lines.at(-1),
        `Anthropic answered ${status}: a wrong key or no credit. Stopped, nothing written.`,
      );
    });
  }
});

describe("chat recorder: the source", () => {
  const code = (text) => text.replace(/^\/\/.*$/gm, "");
  const source = code(readFileSync(SCRIPT, "utf8"));
  // The one place process.env appears is the command's own call, which hands it to `record`.
  const opensEnv = (text) => {
    const rest = text.replace("env: process.env,", "");
    return rest.includes("process.env") || rest.includes(".env");
  };
  // Forms blocked: a direct eval call, the Function constructor, and a dynamic import() whose
  // specifier is not a literal.
  const EVALUATES = [/\beval\s*\(/, /new Function\b/, /\bimport\s*\(\s*(?!["'`])/];
  const evaluates = (text) => EVALUATES.some((form) => form.test(text));

  it("catches each form", () => {
    for (const sample of ["process.env.KEY", 'readFileSync(".env.recorder")']) {
      assert.equal(opensEnv(sample), true, sample);
    }
    for (const sample of ["eval (raw)", "new Function(raw)", "await import(raw)"]) {
      assert.equal(evaluates(sample), true, sample);
    }
  });

  it("reads the key only from the env it is given, and opens no .env file", () => {
    assert.equal(opensEnv(source), false);
  });

  it("writes the recorded file with JSON.stringify and evaluates nothing", () => {
    assert.ok(source.includes("JSON.stringify(entries"));
    assert.equal(evaluates(source), false);
  });
});
