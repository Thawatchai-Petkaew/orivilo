// ORV-339 T9 (tech notes sections 8.1 and 10.1): the recorder of the `logo-image` evaluation set,
// tested through its exported `record` with a fake `fetch`. No test here calls the network or a
// model, and the only key is the fake one below.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it, mock } from "node:test";
import { fileURLToPath } from "node:url";
import { format, resolveConfig } from "prettier";
import {
  CONFIRM_FLAG,
  cleanProviderText,
  EVAL_FRAMES,
  OUT_FLAG,
  record,
} from "./probe/openrouter-logo-image-record.mjs";

// The engine is TypeScript; the recorder import above has registered the hook that lets node load it.
const { AI_MODELS, LOGO_ROUND_ABORT_MS, logoPromptsOf } =
  await import("../packages/intent-engine/src/index.ts");
const SCRIPT = fileURLToPath(new URL("./probe/openrouter-logo-image-record.mjs", import.meta.url));
const REPO_ROOT = fileURLToPath(new URL("../", import.meta.url));
const COMMITTED_CASES = JSON.parse(
  readFileSync(
    new URL("../packages/intent-engine/src/business/logo-eval/cases.json", import.meta.url),
    "utf8",
  ),
);
const FAKE_KEY = "sk-or-v1-test-0000";
const GENERATION_ID = "gen-0123456789abcdef";

const root = mkdtempSync(join(tmpdir(), "orv339-"));
after(() => rmSync(root, { recursive: true, force: true }));
let counter = 0;
/** A fresh pair of folders outside the repo: the images' and the evaluation files'. */
const folders = () => {
  counter += 1;
  const out = join(root, `out-${counter}`);
  const evalDir = join(root, `eval-${counter}`);
  mkdirSync(out);
  mkdirSync(evalDir);
  return { out, evalDir };
};

// A PNG signature and padding: typed by its signature only.
const PNG = Buffer.concat([
  Buffer.from("89504e470d0a1a0a", "hex"),
  Buffer.from("fake image bytes, not a picture"),
]);
const PNG_BASE64 = PNG.toString("base64");

/** A 200 Image API answer with a `created`, an id header and a reported cost. */
const imageAnswer = () =>
  new Response(
    JSON.stringify({
      created: 1_700_000_000,
      data: [{ b64_json: PNG_BASE64 }],
      usage: { cost: 0.0336 },
    }),
    {
      status: 200,
      headers: { "x-generation-id": GENERATION_ID, "content-type": "application/json" },
    },
  );

/**
 * A fake `fetch` that keeps every call; `status(n)` picks the answer for the n-th call (from 1).
 * `reply(n)` may return a whole `Response` for the n-th call (or undefined to leave it to `status`),
 * and may throw to stand for a network failure.
 */
function fakeFetch(status = () => 200, reply = () => undefined) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, init });
    const custom = reply(calls.length);
    if (custom !== undefined) return custom;
    const code = status(calls.length);
    return code === 200 ? imageAnswer() : new Response("{}", { status: code });
  };
  return { fetch, calls };
}

const confirmed = (out) => ({
  argv: [CONFIRM_FLAG, OUT_FLAG, out],
  env: { OPENROUTER_API_KEY: FAKE_KEY },
});

/** Every file under `dir`, as `name: text`. */
const read = (dir) =>
  Object.fromEntries(readdirSync(dir).map((name) => [name, readFileSync(join(dir, name))]));

writeFileSync(join(root, "a-file.txt"), "not a folder");

describe("T9: the recorder refuses to start", () => {
  it("without the confirmation flag: states the count and the cost, sends nothing, writes nothing", async () => {
    const { out, evalDir } = folders();
    const { fetch, calls } = fakeFetch();
    const lines = [];
    const code = await record({
      argv: [OUT_FLAG, out],
      env: { OPENROUTER_API_KEY: FAKE_KEY },
      fetch,
      evalDir,
      write: (l) => lines.push(l),
    });
    assert.equal(code, 1);
    assert.equal(calls.length, 0);
    assert.deepEqual(readdirSync(evalDir), []);
    assert.deepEqual(readdirSync(out), []);
    assert.match(lines[0], /makes 16 requests/);
    assert.match(lines[0], /about 0\.85 US dollars before input and OpenRouter's fee/);
    assert.ok(lines.some((l) => l.includes(CONFIRM_FLAG)));
  });

  for (const [name, argvOf] of [
    ["with no --out", () => [CONFIRM_FLAG]],
    ["with --out as the last word, naming nothing", () => [CONFIRM_FLAG, OUT_FLAG]],
    [
      "with --out naming a folder that does not exist",
      () => [CONFIRM_FLAG, OUT_FLAG, join(root, "nope")],
    ],
    [
      "with --out naming a file outside the repo",
      () => [CONFIRM_FLAG, OUT_FLAG, join(root, "a-file.txt")],
    ],
    ["with --out inside the repo", () => [CONFIRM_FLAG, OUT_FLAG, join(REPO_ROOT, "scripts")]],
    ["with --out the repo itself", () => [CONFIRM_FLAG, OUT_FLAG, REPO_ROOT]],
    [
      "with --out written with a dot-dot back into the repo",
      () => [CONFIRM_FLAG, OUT_FLAG, join(REPO_ROOT, "scripts", "..", "packages")],
    ],
  ]) {
    it(`${name}: sends nothing and writes nothing`, async () => {
      const { evalDir } = folders();
      const { fetch, calls } = fakeFetch();
      const lines = [];
      const code = await record({
        argv: argvOf(),
        env: { OPENROUTER_API_KEY: FAKE_KEY },
        fetch,
        evalDir,
        write: (l) => lines.push(l),
      });
      assert.equal(code, 1);
      assert.equal(calls.length, 0);
      assert.deepEqual(readdirSync(evalDir), []);
      assert.ok(lines.some((l) => l.includes(OUT_FLAG)));
    });
  }

  it("with --out a link into the repo: refused by its real path", async (t) => {
    const { evalDir } = folders();
    const link = join(root, "link-into-repo");
    symlinkSync(join(REPO_ROOT, "scripts"), link);
    const { fetch, calls } = fakeFetch();
    const code = await record({
      argv: [CONFIRM_FLAG, OUT_FLAG, link],
      env: { OPENROUTER_API_KEY: FAKE_KEY },
      fetch,
      evalDir,
      write: () => undefined,
    });
    assert.equal(code, 1, t.name);
    assert.equal(calls.length, 0);
  });

  it("with --out a folder inside the repo whose name starts with two dots: refused", async () => {
    // A fake repo root in the temp folder, so nothing is made in the real repo.
    const fakeRepo = join(root, "fake-repo");
    const inside = join(fakeRepo, "..images");
    mkdirSync(inside, { recursive: true });
    const { evalDir } = folders();
    const { fetch, calls } = fakeFetch();
    const code = await record({
      argv: [CONFIRM_FLAG, OUT_FLAG, inside],
      env: { OPENROUTER_API_KEY: FAKE_KEY },
      fetch,
      evalDir,
      repoRoot: fakeRepo,
      write: () => undefined,
    });
    assert.equal(code, 1);
    assert.equal(calls.length, 0);
  });

  it("with --out the folder that holds the repo: accepted, since it is outside it", async () => {
    const parent = join(root, "parent");
    const fakeRepo = join(parent, "repo");
    mkdirSync(fakeRepo, { recursive: true });
    const { evalDir } = folders();
    const { fetch, calls } = fakeFetch();
    const code = await record({
      argv: [CONFIRM_FLAG, OUT_FLAG, parent],
      env: { OPENROUTER_API_KEY: FAKE_KEY },
      fetch,
      evalDir,
      repoRoot: fakeRepo,
      write: () => undefined,
    });
    assert.equal(code, 0);
    assert.equal(calls.length, 16);
  });

  it("without a key: sends nothing and writes nothing", async () => {
    const { out, evalDir } = folders();
    const { fetch, calls } = fakeFetch();
    const lines = [];
    const code = await record({
      argv: [CONFIRM_FLAG, OUT_FLAG, out],
      env: {},
      fetch,
      evalDir,
      write: (l) => lines.push(l),
    });
    assert.equal(code, 1);
    assert.equal(calls.length, 0);
    assert.deepEqual(readdirSync(evalDir), []);
    assert.ok(lines.includes("OPENROUTER_API_KEY is not set; no request made."));
  });

  it("with an empty key: sends nothing", async () => {
    const { out, evalDir } = folders();
    const { fetch, calls } = fakeFetch();
    const code = await record({
      argv: [CONFIRM_FLAG, OUT_FLAG, out],
      env: { OPENROUTER_API_KEY: "" },
      fetch,
      evalDir,
      write: () => undefined,
    });
    assert.equal(code, 1);
    assert.equal(calls.length, 0);
  });

  it("run as a command without the flag: exits 1 before any request, with no env at all", () => {
    const run = spawnSync(process.execPath, [SCRIPT], { env: {}, encoding: "utf8" });
    assert.equal(run.status, 1);
    assert.match(run.stdout, /makes 16 requests/);
    assert.match(run.stdout, /No request made\./);
  });
});

describe("T9: the recorder with the flag, a folder and a key", () => {
  it("states the count before it sends the first request, and sends 16, four per case", async () => {
    const { out, evalDir } = folders();
    const { fetch, calls } = fakeFetch();
    const lines = [];
    let linesAtFirstCall = null;
    const spy = async (url, init) => {
      linesAtFirstCall ??= [...lines];
      return fetch(url, init);
    };
    const code = await record({
      ...confirmed(out),
      fetch: spy,
      evalDir,
      write: (l) => lines.push(l),
    });
    assert.equal(code, 0);
    assert.equal(calls.length, 16);
    assert.ok(linesAtFirstCall.some((l) => /makes 16 requests/.test(l)));
    // One round after another: the prompts go out in the order of the cases and variations.
    const sent = calls.map((c) => JSON.parse(c.init.body).prompt);
    const expected = EVAL_FRAMES.flatMap(({ frame }) => logoPromptsOf(frame).map((p) => p.prompt));
    assert.deepEqual(sent, expected);
  });

  it("sends the request the engine sends: the URL, the pinned model, one provider, the key in Authorization", async () => {
    const { out, evalDir } = folders();
    const { fetch, calls } = fakeFetch();
    await record({ ...confirmed(out), fetch, evalDir, write: () => undefined });
    for (const { url, init } of calls) {
      assert.equal(url, "https://openrouter.ai/api/v1/images");
      const body = JSON.parse(init.body);
      assert.deepEqual(Object.keys(body).sort(), [
        "aspect_ratio",
        "model",
        "n",
        "prompt",
        "provider",
        "resolution",
      ]);
      assert.equal(body.model, AI_MODELS["logo-image"]);
      assert.deepEqual(body.provider, {
        only: ["google-vertex/global"],
        allow_fallbacks: false,
        zdr: true,
        data_collection: "deny",
      });
      assert.equal(init.headers.Authorization, `Bearer ${FAKE_KEY}`);
      assert.equal(init.body.includes(FAKE_KEY), false);
    }
  });

  it("gives every round one abort signal of the engine's deadline", async () => {
    const timeout = mock.method(AbortSignal, "timeout");
    try {
      const { out, evalDir } = folders();
      const { fetch, calls } = fakeFetch();
      await record({ ...confirmed(out), fetch, evalDir, write: () => undefined });
      assert.equal(timeout.mock.callCount(), 4);
      for (const call of timeout.mock.calls)
        assert.deepEqual(call.arguments, [LOGO_ROUND_ABORT_MS]);
      for (const { init } of calls) assert.ok(init.signal instanceof AbortSignal);
    } finally {
      timeout.mock.restore();
    }
  });

  it("writes cases.json and results.json: no key, no Bearer, no base64, no header, no b64_json", async () => {
    const { out, evalDir } = folders();
    const { fetch } = fakeFetch();
    const lines = [];
    await record({ ...confirmed(out), fetch, evalDir, write: (l) => lines.push(l) });
    const files = read(evalDir);
    assert.deepEqual(Object.keys(files).sort(), ["cases.json", "results.json"]);
    for (const [name, bytes] of Object.entries(files)) {
      const text = bytes.toString("utf8");
      for (const secret of [
        FAKE_KEY,
        "Bearer",
        PNG_BASE64,
        "b64_json",
        GENERATION_ID,
        "x-generation-id",
      ]) {
        assert.equal(text.includes(secret), false, `${name} holds ${secret}`);
      }
      assert.doesNotMatch(text, /[A-Za-z0-9+/=]{200,}/);
    }
    for (const line of lines) {
      assert.equal(line.includes(FAKE_KEY), false);
      assert.equal(line.includes("Bearer"), false);
      assert.equal(line.includes(PNG_BASE64), false);
    }
    const results = JSON.parse(files["results.json"]);
    assert.equal(results.length, 16);
    assert.deepEqual(
      results.map((r) => `${r.case}-${r.variation}`),
      ["F1", "F2", "F3", "F4"].flatMap((id) => [0, 1, 2, 3].map((v) => `${id}-${v}`)),
    );
    for (const r of results) {
      assert.deepEqual(
        Object.keys(r).sort(),
        [
          "byteCount",
          "case",
          "costMicroUsd",
          "errorCode",
          "errorMessage",
          "httpStatus",
          "mediaType",
          "ms",
          "sha256",
          "status",
          "variation",
        ].sort(),
      );
      assert.equal(r.status, "ok");
      // A request answered with a 2xx: all three error fields are null.
      assert.deepEqual([r.httpStatus, r.errorCode, r.errorMessage], [null, null, null]);
      assert.equal(r.mediaType, "image/png");
      assert.equal(r.byteCount, PNG.byteLength);
      assert.equal(r.sha256, createHash("sha256").update(PNG).digest("hex"));
      assert.equal(r.costMicroUsd, 33_600);
      assert.ok(Number.isInteger(r.ms) && r.ms >= 0);
    }
  });

  it("times each request from the clock it is given", async () => {
    const { out, evalDir } = folders();
    const { fetch } = fakeFetch();
    let tick = 0;
    await record({
      ...confirmed(out),
      fetch,
      evalDir,
      now: () => (tick += 10),
      write: () => undefined,
    });
    const results = JSON.parse(readFileSync(join(evalDir, "results.json"), "utf8"));
    for (const r of results)
      assert.ok(r.ms > 0 && r.ms % 10 === 0, `${r.case}-${r.variation}: ${r.ms}`);
  });

  it("holds the same frames and prompts as the committed cases.json", async () => {
    const { out, evalDir } = folders();
    const { fetch } = fakeFetch();
    await record({ ...confirmed(out), fetch, evalDir, write: () => undefined });
    const written = JSON.parse(readFileSync(join(evalDir, "cases.json"), "utf8"));
    assert.deepEqual(written, COMMITTED_CASES);
  });

  it("writes the images to the folder outside the repo, named by case and variation", async () => {
    const { out, evalDir } = folders();
    const { fetch } = fakeFetch();
    await record({ ...confirmed(out), fetch, evalDir, write: () => undefined });
    const names = readdirSync(out).sort();
    assert.deepEqual(
      names,
      ["F1", "F2", "F3", "F4"].flatMap((id) => [0, 1, 2, 3].map((v) => `${id}-${v}.png`)).sort(),
    );
    assert.deepEqual(readFileSync(join(out, "F1-0.png")), PNG);
  });

  it("prints the first request's status, its created and the headers whose names end in -id", async () => {
    const { out, evalDir } = folders();
    const { fetch } = fakeFetch();
    const lines = [];
    await record({ ...confirmed(out), fetch, evalDir, write: (l) => lines.push(l) });
    assert.equal(lines.filter((l) => l.startsWith("First request: HTTP")).length, 1);
    assert.ok(lines.includes("First request: HTTP 200"));
    assert.ok(lines.includes("First request created: 1700000000"));
    assert.ok(lines.includes(`First request header x-generation-id: ${GENERATION_ID}`));
    assert.equal(lines.filter((l) => l.startsWith("First request header")).length, 1);
  });

  it("keeps a failed request as its clause with no image fields, goes on, and retries nothing", async () => {
    const { out, evalDir } = folders();
    const { fetch, calls } = fakeFetch((n) => (n === 2 ? 500 : 200));
    const lines = [];
    const code = await record({ ...confirmed(out), fetch, evalDir, write: (l) => lines.push(l) });
    assert.equal(code, 0);
    assert.equal(calls.length, 16, "a failed request is not sent again");
    const results = JSON.parse(readFileSync(join(evalDir, "results.json"), "utf8"));
    assert.deepEqual(results[1], {
      case: "F1",
      variation: 1,
      status: "http",
      mediaType: null,
      byteCount: null,
      sha256: null,
      costMicroUsd: null,
      ms: results[1].ms,
      httpStatus: 500,
      errorCode: null,
      errorMessage: null,
    });
    assert.equal(results.filter((r) => r.status === "ok").length, 15);
    assert.equal(existsSync(join(out, "F1-1.png")), false);
    assert.ok(lines.some((l) => l.startsWith("F1-1: http")));
  });

  for (const [status, why] of [
    [401, "a wrong key"],
    [402, "no credit"],
  ]) {
    it(`stops after a round wholly answered ${status} (${why}) and leaves logo-eval/ alone`, async () => {
      const { out, evalDir } = folders();
      // The first round comes back; from the fifth request on the account is refused.
      const { fetch, calls } = fakeFetch((n) => (n > 4 ? status : 200));
      const lines = [];
      const code = await record({ ...confirmed(out), fetch, evalDir, write: (l) => lines.push(l) });
      assert.equal(code, 1);
      assert.equal(calls.length, 8, "no request of a later round is sent");
      assert.deepEqual(readdirSync(evalDir), []);
      // What was paid for is kept outside the repo: the images and the rows so far.
      assert.equal(existsSync(join(out, "F1-0.png")), true);
      const rows = JSON.parse(readFileSync(join(out, "results-partial.json"), "utf8"));
      assert.equal(rows.length, 8);
      assert.equal(rows[5].httpStatus, status);
      assert.ok(lines.some((l) => l.startsWith(`Stopped: HTTP ${status}`)));
      for (const line of lines) assert.equal(line.includes(FAKE_KEY), false);
    });
  }

  it("goes on after a round only partly refused, and records all 16", async () => {
    const { out, evalDir } = folders();
    const { fetch, calls } = fakeFetch((n) => (n > 5 && n < 9 ? 402 : 200));
    const code = await record({ ...confirmed(out), fetch, evalDir, write: () => undefined });
    assert.equal(code, 0);
    assert.equal(calls.length, 16);
    assert.equal(JSON.parse(readFileSync(join(evalDir, "results.json"), "utf8")).length, 16);
  });

  it("makes 16 requests and no more when every request fails", async () => {
    const { out, evalDir } = folders();
    const { fetch, calls } = fakeFetch(() => 429);
    const code = await record({ ...confirmed(out), fetch, evalDir, write: () => undefined });
    assert.equal(code, 0);
    assert.equal(calls.length, 16);
    const results = JSON.parse(readFileSync(join(evalDir, "results.json"), "utf8"));
    assert.ok(results.every((r) => r.status === "http"));
  });
});

// ADR 0018 addition of 2026-12-07 (ORV-342), section 4: the three fields of a request that was not
// answered with a 2xx. Bodies here are made up; the stand-in key is FAKE_KEY.
const ROUTING_MESSAGE =
  "0 endpoints out of 1 requested are available matching your guardrail restrictions and data policy";
const MODEL_MESSAGE =
  "Gemini blocked this request: it was flagged for copyrighted or trademarked material";
const json = (body, status, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers });
/** Runs the recorder with the n-th answer given by `reply`; returns its rows, lines and files. */
async function runWith(reply) {
  const { out, evalDir } = folders();
  const { fetch, calls } = fakeFetch(() => 200, reply);
  const lines = [];
  const code = await record({ ...confirmed(out), fetch, evalDir, write: (l) => lines.push(l) });
  const text = Object.values(read(evalDir))
    .map((b) => b.toString("utf8"))
    .join("\n");
  return {
    code,
    calls,
    lines,
    text,
    results: JSON.parse(readFileSync(join(evalDir, "results.json"), "utf8")),
  };
}
const fieldsOf = (r) => [r.httpStatus, r.errorCode, r.errorMessage];

describe("T9: the recorder keeps status, code and cleaned message of a request that failed", () => {
  it("records a 404 routing body and a 400 model body with their status, code and message", async () => {
    const { results, calls } = await runWith((n) =>
      n === 1
        ? json({ error: { code: 404, message: ROUTING_MESSAGE } }, 404)
        : n === 2
          ? json({ error: { code: 400, message: MODEL_MESSAGE } }, 400)
          : undefined,
    );
    assert.equal(calls.length, 16);
    assert.equal(results[0].status, "http");
    assert.deepEqual(fieldsOf(results[0]), [404, 404, ROUTING_MESSAGE]);
    assert.equal(results[1].status, "http");
    assert.deepEqual(fieldsOf(results[1]), [400, 400, MODEL_MESSAGE]);
    for (const r of results.slice(2)) assert.deepEqual(fieldsOf(r), [null, null, null]);
  });

  it("matches each answer to its own request, not to the order the answers arrive in", async () => {
    // The fourth request of the first round answers first.
    const pending = [];
    const { out, evalDir } = folders();
    const calls = [];
    const fetch = async (url, init) => {
      calls.push({ url, init });
      const at = calls.length;
      if (at > 4) return imageAnswer();
      return new Promise((done) => pending.push({ at, done }));
    };
    const run = record({ ...confirmed(out), fetch, evalDir, write: () => undefined });
    while (pending.length < 4) await new Promise((r) => setImmediate(r));
    const answers = { 4: 400, 3: 404, 2: 429, 1: 500 };
    for (const at of [4, 3, 2, 1]) {
      pending
        .find((p) => p.at === at)
        .done(json({ error: { code: answers[at], message: `m${at}` } }, answers[at]));
    }
    await run;
    const results = JSON.parse(readFileSync(join(evalDir, "results.json"), "utf8"));
    assert.deepEqual(results.slice(0, 4).map(fieldsOf), [
      [500, 500, "m1"],
      [429, 429, "m2"],
      [404, 404, "m3"],
      [400, 400, "m4"],
    ]);
  });

  it("cuts a message over 300 characters to its first 300, and keeps one of exactly 300", async () => {
    const long = Array.from({ length: 400 }, (_, i) => String.fromCharCode(97 + (i % 26))).join("");
    const { results } = await runWith((n) =>
      n === 1
        ? json({ error: { code: 400, message: long } }, 400)
        : n === 2
          ? json({ error: { code: 400, message: long.slice(0, 300) } }, 400)
          : n === 3
            ? json({ error: { code: 400, message: long.slice(0, 301) } }, 400)
            : undefined,
    );
    assert.equal(results[0].errorMessage, long.slice(0, 300));
    assert.equal(results[1].errorMessage, long.slice(0, 300));
    assert.equal(results[2].errorMessage, long.slice(0, 300));
  });

  it("counts the cut in UTF-16 code units", async () => {
    const message = "ก".repeat(299) + "😀" + "tail";
    const { results } = await runWith((n) =>
      n === 1 ? json({ error: { code: 400, message } }, 400) : undefined,
    );
    assert.equal(results[0].errorMessage.length, 300);
    assert.equal(results[0].errorMessage, message.slice(0, 300));
  });

  it("replaces control characters by a space and collapses runs of white space, in that order", async () => {
    const { results } = await runWith((n) =>
      n === 1
        ? json({ error: { code: 400, message: "a\n\t\u0000\u0000b  \u007fc\r\nd" } }, 400)
        : undefined,
    );
    assert.equal(results[0].errorMessage, "a b c d");
  });

  it("replaces every occurrence of the key's value by [key], before it cuts", async () => {
    const message = `x${FAKE_KEY}y ${FAKE_KEY}`;
    const edge = "z".repeat(297) + FAKE_KEY + " tail";
    const { results, text, lines, calls } = await runWith((n) =>
      n === 1
        ? json({ error: { code: 401, message } }, 401)
        : n === 2
          ? json({ error: { code: 401, message: edge } }, 401)
          : undefined,
    );
    assert.equal(results[0].errorMessage, "x[key]y [key]");
    // Cut after the replacement: the edge holds the replaced text, never the first part of the key.
    assert.equal(results[1].errorMessage, "z".repeat(297) + "[ke");
    assert.equal(text.includes(FAKE_KEY), false);
    assert.equal(text.includes(FAKE_KEY.slice(0, 8)), false);
    for (const line of lines) assert.equal(line.includes(FAKE_KEY), false);
    assert.equal(calls.length, 16);
  });

  it("replaces the key written in another letter case, in the file and in the printed line", async () => {
    const upper = FAKE_KEY.toUpperCase();
    const mixed = "Sk-Or-V1-Test-0000";
    const { results, text, lines } = await runWith((n) =>
      n === 1
        ? json({ error: { code: 401, message: `bad ${upper} and ${mixed}` } }, 401)
        : undefined,
    );
    assert.equal(results[0].errorMessage, "bad [key] and [key]");
    assert.equal(text.toLowerCase().includes(FAKE_KEY), false);
    for (const line of lines) assert.equal(line.toLowerCase().includes(FAKE_KEY), false);
  });

  // One separator of each kind that white space or a control or format character can be: a newline
  // and a tab (also Cc), U+00A0 (white space only), U+200B and U+00AD (Cf), U+0085, U+009B and U+0000
  // (Cc and not white space), U+202E and U+2066 (Cf, bidi).
  const SEPARATORS_OF_THE_KEY = [
    ["a newline", "\n"],
    ["a tab", "\t"],
    ["U+00A0", " "],
    ["U+200B", "​"],
    ["U+00AD", "­"],
    ["U+0085", "\u0085"],
    ["U+009B", "\u009b"],
    ["U+0000", "\u0000"],
    ["U+202E", "‮"],
    ["U+2066", "⁦"],
  ];
  for (const [name, separator] of SEPARATORS_OF_THE_KEY) {
    it(`replaces the key split by ${name}, in the file and in the printed line`, async () => {
      const split = FAKE_KEY.split("").join(separator);
      const { results, text, lines } = await runWith((n) =>
        n === 1 ? json({ error: { code: 401, message: `bad ${split} end` } }, 401) : undefined,
      );
      assert.equal(results[0].errorMessage, "bad [key] end");
      assert.equal(text.includes("sk-or"), false);
      for (const line of lines) assert.equal(line.includes("sk-or"), false);
    });
  }

  it("replaces a key split at one place, and a key split by two kinds in a row", async () => {
    const head = FAKE_KEY.slice(0, 5);
    const tail = FAKE_KEY.slice(5);
    const message = `a ${head}​${tail} b ${head}\n ${tail} c`;
    const { results } = await runWith((n) =>
      n === 1 ? json({ error: { code: 401, message } }, 401) : undefined,
    );
    assert.equal(results[0].errorMessage, "a [key] b [key] c");
  });

  it("strips C1 controls and format characters from a message, in the file and in the printed line", async () => {
    const message = "a\u009bb\u0085c‮d⁦e​f­g⁩h";
    const { results, text, lines } = await runWith((n) =>
      n === 1 ? json({ error: { code: 400, message } }, 400) : undefined,
    );
    assert.equal(results[0].errorMessage, "a b c d e f g h");
    // JSON.stringify leaves C1 and format characters as they are, so the raw ones would show here.
    assert.equal(/[\p{Cc}\p{Cf}]/u.test(text.replaceAll("\n", "")), false);
    const failed = lines.find((l) => / failed: /.test(l));
    assert.equal(failed, "F1-0 failed: status http, HTTP 400, code 400, message a b c d e f g h");
    assert.equal(/[\p{Cc}\p{Cf}]/u.test(failed), false);
  });

  it("cleans the first answer's created before it prints it: an escape sequence, the key, a cut", async () => {
    const hostile = `\u001b[31m\u001b]0;${FAKE_KEY}\u0007 ${FAKE_KEY.toUpperCase()}‮`;
    const first = (created) => (n) =>
      n === 1
        ? json({ created, data: [{ b64_json: PNG_BASE64 }], usage: { cost: 0.01 } }, 200)
        : undefined;
    const { lines } = await runWith(first(hostile));
    const printed = lines.find((l) => l.startsWith("First request created:"));
    assert.equal(printed, "First request created:  [31m ]0;[key] [key] ");
    assert.equal(/[\p{Cc}\p{Cf}]/u.test(printed), false);
    const long = await runWith(first("9".repeat(500)));
    assert.equal(
      long.lines.find((l) => l.startsWith("First request created:")),
      `First request created: ${"9".repeat(100)}`,
    );
    const missing = await runWith(first(undefined));
    assert.ok(missing.lines.includes("First request created: null"));
  });

  it("replaces the key in a -id header value and name before it prints them, and cuts the value", async () => {
    const withHeaders = (headers) => (n) =>
      n === 1
        ? json(
            { created: 1, data: [{ b64_json: PNG_BASE64 }], usage: { cost: 0.01 } },
            200,
            headers,
          )
        : undefined;
    const { lines } = await runWith(
      withHeaders({
        "x-request-id": `${FAKE_KEY.toUpperCase()} and ${FAKE_KEY.slice(0, 6)}­${FAKE_KEY.slice(6)}`,
        [`x-${FAKE_KEY}-id`]: "plain",
        "x-trace-id": "t".repeat(500),
      }),
    );
    const headerLines = lines.filter((l) => l.startsWith("First request header"));
    assert.deepEqual(headerLines.sort(), [
      "First request header x-[key]-id: plain",
      "First request header x-request-id: [key] and [key]",
      `First request header x-trace-id: ${"t".repeat(100)}`,
    ]);
    for (const line of lines) assert.equal(line.toLowerCase().includes("sk-or"), false);
  });

  it("matches the key's own characters literally, whatever regex characters it holds", () => {
    const key = "a.b+c(d)[e]^$|\\f?*{1}/";
    assert.equal(cleanProviderText(`x ${key} axb+c y`, key, 300), "x [key] axb+c y");
    assert.equal(cleanProviderText(`x ${key.toUpperCase()}`, key, 300), "x [key]");
    assert.equal(cleanProviderText("text", "", 300), "text");
    assert.equal(cleanProviderText(5, key, 300), null);
  });

  it("gives null for a body with no error.message, a message that is not a string, or no error object", async () => {
    const bodies = [
      { error: { code: 400 } },
      { error: { code: 400, message: 5 } },
      { error: { code: 400, message: null } },
      { error: "plain text" },
      { message: "top level only" },
      [],
    ];
    const { results } = await runWith((n) =>
      n <= bodies.length ? json(bodies[n - 1], 400) : undefined,
    );
    assert.deepEqual(results.slice(0, 3).map(fieldsOf), [
      [400, 400, null],
      [400, 400, null],
      [400, 400, null],
    ]);
    for (const r of results.slice(3, bodies.length))
      assert.deepEqual(fieldsOf(r), [400, null, null]);
  });

  it("gives null code and message for a body that is not JSON, and for an empty one", async () => {
    const { results } = await runWith((n) =>
      n === 1
        ? new Response("<html>Bad gateway</html>", { status: 502 })
        : n === 2
          ? new Response("", { status: 503 })
          : undefined,
    );
    assert.deepEqual(fieldsOf(results[0]), [502, null, null]);
    assert.deepEqual(fieldsOf(results[1]), [503, null, null]);
    assert.equal(results[0].status, "http");
  });

  it("keeps the code only when it is an integer", async () => {
    const codes = ["404", 404.5, null, true, 0];
    const { results } = await runWith((n) =>
      n <= codes.length ? json({ error: { code: codes[n - 1], message: "m" } }, 400) : undefined,
    );
    assert.deepEqual(
      results.slice(0, 5).map((r) => r.errorCode),
      [null, null, null, null, 0],
    );
  });

  it("reads the body with a bound before it parses: a valid body past 65,536 bytes gives null code and message", async () => {
    const big = JSON.stringify({ error: { code: 404, message: "m".repeat(70_000) } });
    const atBound = JSON.stringify({ error: { code: 404, message: "m".repeat(65_000) } });
    assert.ok(big.length > 65_536 && atBound.length <= 65_536);
    const { results } = await runWith((n) =>
      n === 1
        ? new Response(big, { status: 404 })
        : n === 2
          ? new Response(atBound, { status: 404 })
          : undefined,
    );
    assert.deepEqual(fieldsOf(results[0]), [404, null, null]);
    assert.deepEqual(fieldsOf(results[1]), [404, 404, "m".repeat(300)]);
  });

  it("never lets a header value, error.metadata, openrouter_metadata or user_id reach results.json or a printed line", async () => {
    const body = {
      error: { code: 404, message: ROUTING_MESSAGE, metadata: { raw: "RAW-PROVIDER-PAYLOAD" } },
      openrouter_metadata: { provider: "PROVIDER-NAME-LEAK" },
      user_id: "user_LEAK123",
    };
    const { results, text, lines } = await runWith((n) =>
      n === 1
        ? json(body, 404, { "x-secret-header": "HEADER-VALUE-LEAK", "x-generation-id": "gen-leak" })
        : undefined,
    );
    assert.deepEqual(Object.keys(results[0]).sort(), [
      "byteCount",
      "case",
      "costMicroUsd",
      "errorCode",
      "errorMessage",
      "httpStatus",
      "mediaType",
      "ms",
      "sha256",
      "status",
      "variation",
    ]);
    const printed = lines.join("\n");
    for (const leak of [
      "HEADER-VALUE-LEAK",
      "RAW-PROVIDER-PAYLOAD",
      "PROVIDER-NAME-LEAK",
      "user_LEAK123",
      "user_id",
      "openrouter_metadata",
      "metadata",
      "gen-leak",
    ]) {
      assert.equal(text.includes(leak), false, `file holds ${leak}`);
      // The one header the recorder prints is the first request's -id header, as before.
      if (leak !== "gen-leak") assert.equal(printed.includes(leak), false, `line holds ${leak}`);
    }
  });

  it("keeps all three null for a request answered with a 2xx that failed a later check", async () => {
    const { results } = await runWith((n) =>
      n === 1
        ? json({ data: [], error: { code: 500, message: "looks like an error" } }, 200)
        : n === 2
          ? json({ data: [{ b64_json: "!!!!" }] }, 200)
          : undefined,
    );
    assert.equal(results[0].status, "schema");
    assert.equal(results[1].status, "decode");
    assert.deepEqual(fieldsOf(results[0]), [null, null, null]);
    assert.deepEqual(fieldsOf(results[1]), [null, null, null]);
  });

  it("keeps all three null when no response came, and does not retry", async () => {
    const { results, calls } = await runWith((n) => {
      if (n === 1) throw new TypeError("fetch failed");
      return undefined;
    });
    assert.equal(calls.length, 16);
    assert.equal(results[0].status, "network");
    assert.deepEqual(fieldsOf(results[0]), [null, null, null]);
  });

  it("prints one line per failed request with its case, variation, status, code and cleaned message", async () => {
    const { lines } = await runWith((n) =>
      n === 2
        ? json({ error: { code: 400, message: `blocked ${FAKE_KEY}` } }, 400)
        : n === 5
          ? new Response("not json", { status: 502 })
          : undefined,
    );
    const failed = lines.filter((l) => / failed: /.test(l));
    assert.deepEqual(failed, [
      "F1-1 failed: status http, HTTP 400, code 400, message blocked [key]",
      "F2-0 failed: status http, HTTP 502, code null, message null",
    ]);
  });
});

describe("T9: the recorder writes the evaluation files in the repo's prettier form", () => {
  it("leaves cases.json and results.json unchanged by prettier, as pnpm format:check reads them", async () => {
    const { out, evalDir } = folders();
    const { fetch } = fakeFetch(
      () => 200,
      (n) => (n === 3 ? json({ error: { code: 404, message: ROUTING_MESSAGE } }, 404) : undefined),
    );
    await record({ ...confirmed(out), fetch, evalDir, write: () => undefined });
    const options = await resolveConfig(join(REPO_ROOT, "package.json"));
    for (const name of ["cases.json", "results.json"]) {
      const text = readFileSync(join(evalDir, name), "utf8");
      const formatted = await format(text, { ...options, filepath: join(REPO_ROOT, name) });
      assert.equal(text, formatted, `${name} is not in prettier form`);
    }
    // The raw JSON.stringify form is not: cases.json holds arrays that prettier puts on one line.
    const cases = readFileSync(join(evalDir, "cases.json"), "utf8");
    assert.notEqual(cases, `${JSON.stringify(JSON.parse(cases), null, 2)}\n`);
  });
});

describe("T9: the recorder source", () => {
  const source = readFileSync(SCRIPT, "utf8");
  const code = source.replace(/^\/\/.*$/gm, "");

  it("reads the key only from the env it is given, and opens no env file", () => {
    // The one place process.env appears is the command's own call, which hands it to `record`.
    const rest = code.replace("env: process.env,", "");
    assert.equal(rest.includes("process.env"), false);
    assert.equal(rest.includes(".env"), false, "no env file is named or opened");
  });

  it("writes the evaluation files with JSON.stringify and evaluates nothing", () => {
    assert.ok(code.includes("JSON.stringify(cases"));
    assert.ok(code.includes("JSON.stringify(results"));
    for (const banned of [/\beval\s*\(/, /new Function\b/, /\bimport\s*\(\s*(?!["'`])/]) {
      assert.equal(banned.test(code), false, String(banned));
    }
  });

  it("writes into the evaluation folder only cases.json and results.json, the rest into --out", () => {
    const writes = [...code.matchAll(/writeFileSync\(\s*(join\([^)]*\))/g)].map((m) => m[1]);
    assert.deepEqual(writes, [
      "join(outPath, `${id}-${variation}.${EXTENSION[draft.mediaType]}`)",
      'join(outPath, "results-partial.json")',
      'join(evalDir, "cases.json")',
      'join(evalDir, "results.json")',
    ]);
  });
});
