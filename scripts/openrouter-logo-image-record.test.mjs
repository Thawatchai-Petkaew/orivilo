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
import {
  CONFIRM_FLAG,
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

/** A fake `fetch` that keeps every call; `status(n)` picks the answer for the n-th call (from 1). */
function fakeFetch(status = () => 200) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, init });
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
    assert.match(lines[0], /about 0\.54 US dollars before input and OpenRouter's fee/);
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
      assert.deepEqual(body.provider, { only: ["google-ai-studio"], allow_fallbacks: false });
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
      ["E1", "E2", "E3", "E4"].flatMap((id) => [0, 1, 2, 3].map((v) => `${id}-${v}`)),
    );
    for (const r of results) {
      assert.deepEqual(
        Object.keys(r).sort(),
        [
          "byteCount",
          "case",
          "costMicroUsd",
          "mediaType",
          "ms",
          "sha256",
          "status",
          "variation",
        ].sort(),
      );
      assert.equal(r.status, "ok");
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
      ["E1", "E2", "E3", "E4"].flatMap((id) => [0, 1, 2, 3].map((v) => `${id}-${v}.png`)).sort(),
    );
    assert.deepEqual(readFileSync(join(out, "E1-0.png")), PNG);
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
      case: "E1",
      variation: 1,
      status: "http",
      mediaType: null,
      byteCount: null,
      sha256: null,
      costMicroUsd: null,
      ms: results[1].ms,
    });
    assert.equal(results.filter((r) => r.status === "ok").length, 15);
    assert.equal(existsSync(join(out, "E1-1.png")), false);
    assert.ok(lines.some((l) => l.startsWith("E1-1: http")));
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

  it("writes into the evaluation folder only cases.json and results.json, never an image", () => {
    const writes = [...code.matchAll(/writeFileSync\(\s*(join\([^)]*\))/g)].map((m) => m[1]);
    assert.deepEqual(writes, [
      "join(outPath, `${id}-${variation}.${EXTENSION[draft.mediaType]}`)",
      'join(evalDir, "cases.json")',
      'join(evalDir, "results.json")',
    ]);
  });
});
