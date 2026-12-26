// ORV-359 rows 1 to 3, 11, 12 and 16: the direct Anthropic adapter of the recorders. No test here
// calls the network or a model; the only key is the stand-in `test-key`.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it, mock } from "node:test";
import { fileURLToPath } from "node:url";
import {
  ANTHROPIC_MODELS,
  ANTHROPIC_URL,
  anthropicComplete,
  anthropicModel,
  computedCostMicroUsd,
  costTotals,
  parseDirectArgs,
  runDirect,
} from "./probe/anthropic-direct.mjs";

// The engine is TypeScript; the adapter import above has registered the hook that lets node load it.
const {
  AI_MODELS,
  BRAND_ANSWER_JSON_SCHEMA,
  BRAND_DRAFT_MAX_TOKENS,
  COLOR_ANSWER_JSON_SCHEMA,
  COLOR_DRAFT_MAX_TOKENS,
  BUSINESS_ANSWER_JSON_SCHEMA,
  BUSINESS_READ_MAX_TOKENS,
  LLM_ANSWER_JSON_SCHEMA,
  POSITIONING_ANSWER_JSON_SCHEMA,
  POSITIONING_DRAFT_MAX_TOKENS,
  VERBAL_ANSWER_JSON_SCHEMA,
  VERBAL_DRAFT_MAX_TOKENS,
  draftBrand,
  draftColors,
  draftPositioning,
  draftVerbal,
  interpretBrief,
  llmInterpreter,
  openRouterBody,
  readBusiness,
} = await import("../packages/intent-engine/src/index.ts");

const KEY = "test-key";
const MODEL = "claude-sonnet-5-5";
const REQUEST = { system: "system", user: "user", schemaName: "name", schema: { type: "object" } };

const cases = (path) =>
  JSON.parse(
    readFileSync(
      new URL(`../packages/intent-engine/src/business/${path}`, import.meta.url),
      "utf8",
    ),
  );

function ok(overrides = {}) {
  return new Response(
    JSON.stringify({
      model: MODEL,
      stop_reason: "end_turn",
      content: [{ type: "text", text: "{}" }],
      usage: { input_tokens: 1579, output_tokens: 430 },
      ...overrides,
    }),
    { status: 200 },
  );
}

/** A fake `fetch` that keeps every call and answers with `respond()`. */
function fakeFetch(respond = () => ok()) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, init });
    return respond();
  };
  return { fetch, calls };
}

const complete = (options) => anthropicComplete({ apiKey: KEY, model: MODEL, ...options });

describe("ORV-359 row 1: sends the engine's request", () => {
  const jobs = [
    {
      name: "interpret",
      max: undefined,
      expectedMax: 2000,
      schema: LLM_ANSWER_JSON_SCHEMA,
      run: (send) =>
        interpretBrief(llmInterpreter(AI_MODELS.interpret, send), { text: "a playful brand" }),
    },
    {
      name: "business-read",
      max: BUSINESS_READ_MAX_TOKENS,
      expectedMax: 3000,
      schema: BUSINESS_ANSWER_JSON_SCHEMA,
      run: (send) =>
        readBusiness(
          {
            intake: cases("eval/cases.json")[0].answers,
            intakeId: "a",
            savedAt: new Date().toISOString(),
          },
          { complete: send, sha256Text: () => "x", model: MODEL },
        ),
    },
    {
      name: "positioning-draft",
      max: POSITIONING_DRAFT_MAX_TOKENS,
      expectedMax: 3000,
      schema: POSITIONING_ANSWER_JSON_SCHEMA,
      run: (send) =>
        draftPositioning(
          { intake: cases("positioning-eval/cases.json")[0].answers, intakeId: "a" },
          { complete: send, model: MODEL },
        ),
    },
    {
      name: "brand-draft",
      max: BRAND_DRAFT_MAX_TOKENS,
      expectedMax: 3000,
      schema: BRAND_ANSWER_JSON_SCHEMA,
      run: (send) => {
        const [first] = cases("brand-eval/cases.json");
        return draftBrand(
          { intake: first.answers, intakeId: "a", positioning: first.positioning },
          { complete: send, model: MODEL },
        );
      },
    },
    {
      name: "color-draft",
      max: COLOR_DRAFT_MAX_TOKENS,
      expectedMax: 4500,
      schema: COLOR_ANSWER_JSON_SCHEMA,
      run: (send) => {
        const [first] = cases("color-eval/cases.json");
        return draftColors(
          { intake: first.answers, intakeId: "a", sources: first },
          { complete: send, model: MODEL },
        );
      },
    },
    {
      name: "verbal-draft",
      max: VERBAL_DRAFT_MAX_TOKENS,
      expectedMax: 4000,
      schema: VERBAL_ANSWER_JSON_SCHEMA,
      run: (send) => {
        const [first] = cases("verbal-eval/cases.json");
        return draftVerbal(
          { intake: first.answers, intakeId: "a", sources: first },
          { complete: send, model: MODEL },
        );
      },
    },
  ];

  for (const job of jobs) {
    it(job.name, async () => {
      const { fetch, calls } = fakeFetch();
      let request;
      const send = complete({ fetch, maxTokens: job.max });
      // The engine refuses the stand-in answer; only the request it built is read here.
      await Promise.resolve(
        job.run(async (built) => {
          request = built;
          return send(built);
        }),
      ).catch(() => undefined);

      assert.equal(calls.length, 1);
      const [{ url, init }] = calls;
      assert.equal(url, "https://api.anthropic.com/v1/messages");
      assert.equal(ANTHROPIC_URL, url);
      assert.equal(init.method, "POST");
      assert.deepEqual(init.headers, {
        "x-api-key": KEY,
        "anthropic-version": "2026-10-21",
        "content-type": "application/json",
      });
      assert.equal(init.body.includes(KEY), false);
      const body = JSON.parse(init.body);
      const engine = openRouterBody(MODEL, request, job.expectedMax);
      assert.deepEqual(body, {
        model: MODEL,
        max_tokens: job.expectedMax,
        system: engine.messages[0].content,
        messages: [{ role: "user", content: engine.messages[1].content }],
        output_config: {
          format: { type: "json_schema", schema: engine.response_format.json_schema.schema },
        },
      });
      assert.deepEqual(body.output_config.format.schema, job.schema);
    });
  }

  it("sends the workspace id in its own header only, and only when set", async () => {
    const { fetch, calls } = fakeFetch();
    await complete({ fetch, workspaceId: "test-workspace" })(REQUEST);
    const [{ init }] = calls;
    assert.equal(init.headers["anthropic-workspace-id"], "test-workspace");
    assert.deepEqual(
      Object.entries(init.headers).filter(([, value]) => value === "test-workspace"),
      [["anthropic-workspace-id", "test-workspace"]],
    );
    assert.equal(init.body.includes("test-workspace"), false);
  });

  it("passes the caller's abort signal", async () => {
    const { fetch, calls } = fakeFetch();
    const signal = AbortSignal.timeout(20_000);
    await complete({ fetch, signal: () => signal })(REQUEST);
    assert.equal(calls[0].init.signal, signal);
  });
});

describe("ORV-376: the time of one call of a run", () => {
  it("aborts after 20 s unless the run gives its own time", async () => {
    const dir = mkdtempSync(join(tmpdir(), "orv376-direct-"));
    const timeout = mock.method(AbortSignal, "timeout");
    try {
      for (const [name, options] of [
        ["default", {}],
        ["own", { abortMs: 60_000 }],
      ]) {
        await runDirect({
          plan: { model: MODEL, ids: ["a", "b"], confirm: true, out: join(dir, `${name}.json`) },
          env: { ANTHROPIC_API_KEY: KEY },
          fetch: fakeFetch().fetch,
          write: () => undefined,
          job: "test",
          cases: [{ id: "a" }, { id: "b" }],
          sonnetEstimate: 13_000,
          maxTokens: 100,
          runCase: async (testCase, send) => {
            await send(REQUEST);
            return "read";
          },
          ...options,
        });
      }
      assert.deepEqual(
        timeout.mock.calls.map((call) => call.arguments[0]),
        [20_000, 20_000, 60_000, 60_000],
      );
    } finally {
      timeout.mock.restore();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("ORV-369: a request with no schema, and the chat's options of a run", () => {
  const dir = mkdtempSync(join(tmpdir(), "orv369-direct-"));
  after(() => rmSync(dir, { recursive: true, force: true }));

  async function direct(name, options = {}) {
    const lines = [];
    const out = join(dir, `${name}.json`);
    const { fetch, calls } = fakeFetch();
    const code = await runDirect({
      plan: { model: MODEL, ids: ["a", "b"], confirm: true, out },
      env: { ANTHROPIC_API_KEY: KEY },
      fetch,
      write: (line) => lines.push(line),
      job: "test",
      cases: [{ id: "a" }, { id: "b" }],
      sonnetEstimate: 13_000,
      maxTokens: 100,
      runCase: async (testCase, send) => {
        await send({ system: "s", user: "u" });
        return "read";
      },
      ...options,
    });
    return { code, lines, out, calls };
  }

  it("leaves output_config out, and sends the rest as before", async () => {
    const { fetch, calls } = fakeFetch();
    await complete({ fetch })({ system: "system", user: "user" });
    assert.deepEqual(JSON.parse(calls[0].init.body), {
      model: MODEL,
      max_tokens: 2000,
      system: "system",
      messages: [{ role: "user", content: "user" }],
    });
  });

  it("aborts after 20 s unless the run gives its own time", async () => {
    const timeout = mock.method(AbortSignal, "timeout");
    try {
      await direct("default-time");
      await direct("own-time", { abortMs: 45_000 });
      assert.deepEqual(
        timeout.mock.calls.map((call) => call.arguments[0]),
        [20_000, 20_000, 45_000, 45_000],
      );
    } finally {
      timeout.mock.restore();
    }
  });

  it("adds the worst cost to the first line only when the run gives one", async () => {
    const plain = await direct("no-worst");
    assert.ok(plain.lines[0].endsWith("(computed, not billed)."), plain.lines[0]);
    const worst = await direct("worst", { sonnetWorst: 31_000 });
    assert.ok(worst.lines[0].endsWith("(computed, not billed), at most 0.0620."), worst.lines[0]);
  });

  it("merges the fields of an outcome that is more than a word into the case's entry", async () => {
    const result = await direct("fields", {
      runCase: async () => ({ outcome: "read", namedNodes: ["color"] }),
    });
    const [entry] = JSON.parse(readFileSync(result.out, "utf8")).cases;
    assert.deepEqual([entry.outcome, entry.namedNodes], ["read", ["color"]]);
    assert.ok(result.lines.some((line) => line.startsWith("a: read in ")));
  });

  it("stops after the case that the run says to stop on, with its line and no summary", async () => {
    const result = await direct("stopped", { stopped: () => "Stopped." });
    assert.equal(result.code, 1);
    assert.equal(result.calls.length, 1);
    assert.equal(result.lines.at(-1), "Stopped.");
    assert.equal(existsSync(result.out), false);
  });
});

describe("ORV-359 row 2: returns the text and the usage", () => {
  const seenFrom = async (overrides) => {
    const seen = [];
    const text = await complete({
      ...fakeFetch(() => ok(overrides)),
      onAnswer: (answer) => seen.push(answer),
    })(REQUEST);
    return { text, seen };
  };

  it("hands over the first text block, and the model, stop reason and counts once", async () => {
    const { text, seen } = await seenFrom({
      content: [
        { type: "thinking", thinking: "no" },
        { type: "text", text: "first" },
        { type: "text", text: "second" },
      ],
    });
    assert.equal(text, "first");
    assert.deepEqual(seen, [
      { answeredModel: MODEL, stopReason: "end_turn", inputTokens: 1579, outputTokens: 430 },
    ]);
  });

  it("gives null for a stop reason or a model that is not a string, and the same text", async () => {
    for (const overrides of [
      { stop_reason: undefined, model: undefined },
      { stop_reason: 7, model: 7 },
    ]) {
      const { text, seen } = await seenFrom(overrides);
      assert.equal(text, "{}");
      assert.equal(seen[0].stopReason, null);
      assert.equal(seen[0].answeredModel, null);
    }
  });
});

describe("ORV-359 row 3: a failed answer ends the call", () => {
  const failures = [
    ...[429, 401, 500].map((status) => ({
      respond: () => new Response(`no ${KEY}`, { status }),
      message: `Anthropic answered ${status}.`,
    })),
    {
      respond: () => new Response("x".repeat(65_537), { status: 200 }),
      message: "Anthropic answered with more than 65536 bytes.",
    },
    {
      respond: () => new Response("not json", { status: 200 }),
      message: "Anthropic answered with a body that is not JSON.",
    },
  ];

  for (const { respond, message } of failures) {
    it(`${message} one request, no retry, no answer kept`, async () => {
      const { fetch, calls } = fakeFetch(respond);
      let answers = 0;
      await assert.rejects(complete({ fetch, onAnswer: () => answers++ })(REQUEST), { message });
      assert.equal(calls.length, 1);
      assert.equal(calls[0].url, ANTHROPIC_URL);
      assert.equal(answers, 0);
    });
  }

  it("reads an answer of exactly 65,536 bytes", async () => {
    const empty = JSON.stringify({ content: [{ type: "text", text: "" }] });
    const text = "x".repeat(65_536 - empty.length);
    const body = JSON.stringify({ content: [{ type: "text", text }] });
    const { fetch } = fakeFetch(() => new Response(body, { status: 200 }));
    assert.equal(await complete({ fetch })(REQUEST), text);
  });

  it("rethrows the fetch rejection as it is", async () => {
    const aborted = new Error("aborted");
    await assert.rejects(
      complete({ fetch: () => Promise.reject(aborted) })(REQUEST),
      (error) => error === aborted,
    );
  });

  it("no text block: throws, after the usage was counted once", async () => {
    for (const content of [[], [{ type: "tool_use", text: "x" }], [{ type: "text", text: 5 }]]) {
      let answers = 0;
      const { fetch } = fakeFetch(() => ok({ content }));
      await assert.rejects(complete({ fetch, onAnswer: () => answers++ })(REQUEST), {
        message: "Anthropic returned no text.",
      });
      assert.equal(answers, 1);
    }
  });
});

describe("ORV-359 row 16: model mapping", () => {
  it("holds the three ids, closed and in order", () => {
    assert.deepEqual(ANTHROPIC_MODELS, [
      "claude-sonnet-5-5",
      "claude-opus-5-5",
      "claude-haiku-5-5",
    ]);
  });

  it("maps the three pins and refuses the others with their lines", () => {
    assert.deepEqual(anthropicModel("anthropic/claude-sonnet-5.5"), { model: MODEL });
    assert.deepEqual(anthropicModel("anthropic/claude-opus-5.5"), { model: "claude-opus-5-5" });
    assert.deepEqual(anthropicModel("anthropic/claude-haiku-5.5"), { model: "claude-haiku-5-5" });
    assert.deepEqual(anthropicModel("google/test-model"), {
      error: 'Model "google/test-model" is not an Anthropic model. No call made.',
    });
    assert.deepEqual(anthropicModel("anthropic/claude-sonnet-5.6"), {
      error: 'Model "anthropic/claude-sonnet-5.6" has no Anthropic id in K-0457. No call made.',
    });
  });

  it("a pin with no id ends the run; --model does not read the pin", () => {
    const argv = ["--provider=anthropic"];
    assert.deepEqual(parseDirectArgs(argv, ["a"], "google/test-model"), {
      error: 'Model "google/test-model" is not an Anthropic model. No call made.',
    });
    const flagged = parseDirectArgs(
      [...argv, "--model=claude-opus-5-5"],
      ["a"],
      "google/test-model",
    );
    assert.equal(flagged.model, "claude-opus-5-5");
  });
});

describe("ORV-359: the flags, in the order of tech notes section 5", () => {
  const parse = (...argv) => parseDirectArgs(argv, ["a", "b"], "anthropic/claude-sonnet-5.5");
  const PROVIDER = (value) =>
    `Unknown provider "${value}": use openrouter or anthropic. No call made.`;

  it("is openrouter without a flag", () => {
    assert.deepEqual(parse(), { provider: "openrouter" });
    assert.deepEqual(parse("--confirm", "--cases", "zz"), { provider: "openrouter" });
  });

  it("reads each flag as --name=value or --name value", () => {
    const expected = {
      provider: "anthropic",
      model: "claude-opus-5-5",
      ids: ["b", "a"],
      confirm: true,
      out: "o.json",
    };
    assert.deepEqual(
      parse(
        "--provider=anthropic",
        "--model=claude-opus-5-5",
        "--cases=b,a",
        "--out=o.json",
        "--confirm",
      ),
      expected,
    );
    assert.deepEqual(
      parse(
        "--provider",
        "anthropic",
        "--model",
        "claude-opus-5-5",
        "--cases",
        "b,a",
        "--out",
        "o.json",
        "--confirm",
      ),
      expected,
    );
  });

  it("never takes a flag with no value for absent", () => {
    assert.deepEqual(parse("--provider"), { error: PROVIDER("") });
    assert.deepEqual(parse("--provider", "bedrock"), { error: PROVIDER("bedrock") });
    assert.match(parse("--provider=anthropic", "--model=").error, /^Unknown model "":/);
    assert.equal(
      parse("--provider=anthropic", "--cases", "--confirm").error,
      'Unknown case "". No call made.',
    );
    assert.equal(parse("--provider=anthropic", "--out", "--confirm").out, "");
  });

  it("checks provider, then --model, then the case ids", () => {
    assert.deepEqual(parse("--provider=x", "--model=y"), { error: PROVIDER("x") });
    assert.equal(
      parse("--model=claude-opus-5-5").error,
      "--model works only with --provider=anthropic. No call made.",
    );
    assert.match(
      parse("--provider=anthropic", "--model=y", "--cases=zz").error,
      /^Unknown model "y"/,
    );
    assert.equal(
      parse("--provider=anthropic", "--cases=a,zz").error,
      'Unknown case "zz". No call made.',
    );
  });
});

describe("ORV-359 row 11: computed cost", () => {
  it("is 7458 for 1579 input and 430 output tokens on Sonnet", () => {
    assert.equal(computedCostMicroUsd(MODEL, 1579, 430), 7458);
  });

  it("is null, never 0, for a count that is not a non-negative safe integer", () => {
    for (const bad of [undefined, null, "430", -1, 1.5, 2 ** 53]) {
      assert.equal(computedCostMicroUsd(MODEL, 1579, bad), null, `output ${bad}`);
      assert.equal(computedCostMicroUsd(MODEL, bad, 430), null, `input ${bad}`);
    }
    assert.equal(computedCostMicroUsd(MODEL, 0, 0), 0);
    assert.equal(computedCostMicroUsd("claude-sonnet-5-6", 1, 1), null);
  });

  it("uses each model's price, rounded half to even", () => {
    assert.equal(computedCostMicroUsd("claude-opus-5-5", 1579, 430), 14916);
    assert.equal(computedCostMicroUsd("claude-haiku-5-5", 1579, 430), 373);
    assert.equal(computedCostMicroUsd("claude-haiku-5-5", 5, 0), 0);
    assert.equal(computedCostMicroUsd("claude-haiku-5-5", 15, 0), 2);
    assert.equal(computedCostMicroUsd("claude-haiku-5-5", 1, 1), 1);
  });

  it("holds the list price of each model, to the millionth per million tokens", () => {
    for (const [model, input, output] of [
      ["claude-sonnet-5-5", 2_000_000, 10_000_000],
      ["claude-opus-5-5", 4_000_000, 20_000_000],
    ]) {
      assert.equal(computedCostMicroUsd(model, 1_000_000, 0), input, model);
      assert.equal(computedCostMicroUsd(model, 0, 1_000_000), output, model);
    }
    assert.equal(computedCostMicroUsd("claude-haiku-5-5", 100_000, 0), 10_000);
    assert.equal(computedCostMicroUsd("claude-haiku-5-5", 0, 1_000_000), 500_000);
  });

  it("has no Haiku price above 100,000 input tokens", () => {
    assert.equal(computedCostMicroUsd("claude-haiku-5-5", 100_000, 0), 10_000);
    assert.equal(computedCostMicroUsd("claude-haiku-5-5", 100_001, 0), null);
    assert.equal(computedCostMicroUsd(MODEL, 100_001, 0), 200_002);
  });

  it("totals the numbers only and counts the rest", () => {
    assert.deepEqual(costTotals([7458, null, 0, null, 2]), {
      totalMicroUsd: 7460,
      notReported: 2,
    });
  });
});

describe("ORV-359: the schemas fit the 5.5 limits", () => {
  const walk = (node, visit) => {
    if (node === null || typeof node !== "object") return;
    visit(node);
    Object.values(node).forEach((child) => walk(child, visit));
  };

  it("at most 16 unions per schema, and every property required", () => {
    for (const schema of [
      LLM_ANSWER_JSON_SCHEMA,
      BUSINESS_ANSWER_JSON_SCHEMA,
      POSITIONING_ANSWER_JSON_SCHEMA,
      BRAND_ANSWER_JSON_SCHEMA,
      VERBAL_ANSWER_JSON_SCHEMA,
    ]) {
      let unions = 0;
      walk(schema, (node) => {
        if (node.anyOf || Array.isArray(node.type)) unions += 1;
        if (node.type === "object") {
          assert.deepEqual(Object.keys(node.properties).sort(), [...node.required].sort());
        }
      });
      assert.ok(unions <= 16, `${unions} unions`);
    }
  });
});

describe("ORV-359 row 12: recorder only", () => {
  // A plain substring guard, so it blocks the module name in a single-line import, a multi-line
  // import, a side-effect import, a dynamic import() and an export ... from. A specifier built from
  // pieces at run time is outside it.
  const FORBIDDEN = [
    "api.anthropic.com",
    "ANTHROPIC_API_KEY",
    "ANTHROPIC_WORKSPACE_ID",
    "anthropic-direct",
  ];
  const found = (text) => FORBIDDEN.filter((word) => text.includes(word));

  it("catches each form", () => {
    const from = "../../scripts/probe/anthropic-direct.mjs";
    for (const [sample, word] of [
      [`import { anthropicComplete } from "${from}";`, "anthropic-direct"],
      [`import {\n  anthropicComplete,\n} from "${from}";`, "anthropic-direct"],
      [`import "${from}";`, "anthropic-direct"],
      [`await import("${from}");`, "anthropic-direct"],
      [`export * from "${from}";`, "anthropic-direct"],
      ['fetch("https://api.anthropic.com/v1/messages");', "api.anthropic.com"],
      ["process.env.ANTHROPIC_API_KEY;", "ANTHROPIC_API_KEY"],
      ["process.env.ANTHROPIC_WORKSPACE_ID;", "ANTHROPIC_WORKSPACE_ID"],
    ]) {
      assert.deepEqual(found(sample), [word], sample);
    }
  });

  it("no tracked file under apps/ or packages/ holds one of them", () => {
    const root = fileURLToPath(new URL("..", import.meta.url));
    const files = execFileSync("git", ["ls-files", "-z", "apps", "packages"], {
      cwd: root,
      encoding: "utf8",
    })
      .split("\0")
      .filter(Boolean);
    assert.ok(
      files.some((f) => f.startsWith("apps/")) && files.some((f) => f.startsWith("packages/")),
    );
    const offenders = files.filter(
      (file) => found(readFileSync(`${root}/${file}`, "utf8")).length > 0,
    );
    assert.deepEqual(offenders, []);
  });
});
