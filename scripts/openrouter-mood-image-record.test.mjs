// ORV-370 (tech notes section 11): the recorder of the `mood-image` evaluation set, tested through
// its exported `record` with a fake `fetch`. No test here calls the network or a model, and the
// only key is the fake one below.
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
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it, mock } from "node:test";
import { fileURLToPath } from "node:url";
import { format, resolveConfig } from "prettier";
import {
  AGAIN_FLAG,
  CASES_FLAG,
  CONFIRM_FLAG,
  OUT_FLAG,
  pictureSizeOf,
  record,
} from "./probe/openrouter-mood-image-record.mjs";

const { AI_MODELS, MOOD_ROUND_ABORT_MS } = await import("../packages/intent-engine/src/index.ts");
const SCRIPT = fileURLToPath(new URL("./probe/openrouter-mood-image-record.mjs", import.meta.url));
const REPO_ROOT = fileURLToPath(new URL("../", import.meta.url));
const COMMITTED = JSON.parse(
  readFileSync(
    new URL("../packages/intent-engine/src/business/mood-eval/cases.json", import.meta.url),
    "utf8",
  ),
);
const FAKE_KEY = "sk-or-v1-test-0000";

const root = mkdtempSync(join(tmpdir(), "orv370-"));
after(() => rmSync(root, { recursive: true, force: true }));
let counter = 0;
const folders = () => {
  counter += 1;
  const out = join(root, `out-${counter}`);
  const evalDir = join(root, `eval-${counter}`);
  mkdirSync(out);
  mkdirSync(evalDir);
  return { out, evalDir };
};

/** A PNG signature and an IHDR of 1264 by 848: typed and measured by its header only. */
const PNG = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000004f0000003500806000000" + "00000000",
  "hex",
);
const imageAnswer = () =>
  new Response(
    JSON.stringify({
      created: 1,
      data: [{ b64_json: PNG.toString("base64") }],
      usage: { cost: 0.0559 },
    }),
    { status: 200, headers: { "content-type": "application/json" } },
  );

function fakeFetch(status = () => 200) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, init });
    const code = status(calls.length);
    return code === 200
      ? imageAnswer()
      : new Response(JSON.stringify({ error: { code, message: "refused" } }), { status: code });
  };
  return { fetch, calls };
}

async function run(argv, { fetch, evalDir, env = { OPENROUTER_API_KEY: FAKE_KEY }, ...rest }) {
  const lines = [];
  const code = await record({ argv, env, fetch, evalDir, write: (l) => lines.push(l), ...rest });
  return { code, lines };
}
const argv = (out, cases = "M1") => [CONFIRM_FLAG, OUT_FLAG, out, CASES_FLAG, cases];
const again = (out, cases) => [...argv(out, cases), AGAIN_FLAG];
const json = (dir, name) => JSON.parse(readFileSync(join(dir, name), "utf8"));

describe("the recorder refuses to start", () => {
  it("without --confirm it states the count and the cost and sends nothing", async () => {
    const { out, evalDir } = folders();
    const { fetch, calls } = fakeFetch();
    const { code, lines } = await run([OUT_FLAG, out, CASES_FLAG, "M1"], { fetch, evalDir });
    assert.equal(code, 1);
    assert.equal(calls.length, 0);
    assert.deepEqual(readdirSync(evalDir), []);
    assert.match(lines[0], /makes 3 requests/);
    assert.match(lines[0], /about 0\.16 US dollars before input and OpenRouter's fee/);
  });

  it("states 15 requests and 0.79 for all five cases", async () => {
    const { out, evalDir } = folders();
    const { fetch } = fakeFetch();
    const { lines } = await run([OUT_FLAG, out, CASES_FLAG, "M1,M2,M3,M4,M5"], { fetch, evalDir });
    assert.match(lines[0], /makes 15 requests .* about 0\.79 US dollars/);
  });

  for (const [name, argvOf] of [
    ["with no --cases", (out) => [CONFIRM_FLAG, OUT_FLAG, out]],
    ["with --cases naming nothing", (out) => [CONFIRM_FLAG, OUT_FLAG, out, CASES_FLAG]],
    ["with an unknown case", (out) => argv(out, "M1,M6")],
    ["with a case twice", (out) => argv(out, "M1,M1")],
    ["with no --out", () => [CONFIRM_FLAG, CASES_FLAG, "M1"]],
    ["with --out inside the repo", () => argv(join(REPO_ROOT, "scripts"))],
    ["with --out that does not exist", () => argv(join(root, "nope"))],
  ]) {
    it(`${name}: sends nothing and writes nothing`, async () => {
      const { out, evalDir } = folders();
      const { fetch, calls } = fakeFetch();
      const { code } = await run(argvOf(out), { fetch, evalDir });
      assert.equal(code, 1);
      assert.equal(calls.length, 0);
      assert.deepEqual(readdirSync(evalDir), []);
    });
  }

  it("without a key sends nothing", async () => {
    const { out, evalDir } = folders();
    const { fetch, calls } = fakeFetch();
    const { code } = await run(argv(out), { fetch, evalDir, env: {} });
    assert.equal(code, 1);
    assert.equal(calls.length, 0);
  });

  it("run as a command with no flag exits 1 with no env at all", () => {
    const done = spawnSync(process.execPath, [SCRIPT], { env: {}, encoding: "utf8" });
    assert.equal(done.status, 1, done.stderr);
    assert.match(done.stdout, /No request made\./);
  });
});

describe("a confirmed run", () => {
  it("sends the engine's request for each case named, under one deadline for each", async () => {
    const { out, evalDir } = folders();
    const { fetch, calls } = fakeFetch();
    const timeout = mock.method(AbortSignal, "timeout");
    const { code } = await run(argv(out, "M1,M3"), { fetch, evalDir });
    timeout.mock.restore();
    assert.equal(code, 0);
    assert.equal(calls.length, 6);
    const bodies = calls.map((c) => JSON.parse(c.init.body));
    const sent = [COMMITTED[0], COMMITTED[2]].flatMap((c) => c.prompts.map((p) => p.prompt));
    assert.deepEqual(
      bodies.map((b) => b.prompt),
      sent,
    );
    for (const body of bodies) {
      assert.equal(body.model, AI_MODELS["mood-image"]);
      assert.equal(body.aspect_ratio, "3:2");
    }
    assert.equal(calls[0].init.headers.Authorization, `Bearer ${FAKE_KEY}`);
    assert.deepEqual(
      timeout.mock.calls.map((c) => c.arguments),
      [[MOOD_ROUND_ABORT_MS], [MOOD_ROUND_ABORT_MS]],
    );
  });

  it("would send the 15 prompts of cases.json, one each, for the whole set", async () => {
    const { out, evalDir } = folders();
    const { fetch, calls } = fakeFetch();
    const { code, lines } = await run(argv(out, "M1,M2,M3,M4,M5"), { fetch, evalDir });
    assert.equal(code, 0);
    assert.match(lines[0], /makes 15 requests .* about 0\.79 US dollars .*measured price/);
    const sent = COMMITTED.flatMap((c) => c.prompts.map((p) => p.prompt));
    assert.equal(sent.length, 15);
    assert.deepEqual(
      calls.map((c) => JSON.parse(c.init.body).prompt),
      sent,
    );
    assert.deepEqual(json(evalDir, "cases.json"), COMMITTED);
  });

  it("writes the rows with their size, and no key, header or base64", async () => {
    const { out, evalDir } = folders();
    const { fetch } = fakeFetch();
    let clock = 0;
    await run(argv(out), { fetch, evalDir, now: () => (clock += 100) });
    const rows = json(evalDir, "results.json");
    assert.deepEqual(
      rows.map((r) => [r.case, r.shot, r.status]),
      [
        ["M1", "place", "ok"],
        ["M1", "making", "ok"],
        ["M1", "light", "ok"],
      ],
    );
    const { ms, ...row } = rows[0];
    assert.ok(ms > 0);
    assert.deepEqual(row, {
      case: "M1",
      shot: "place",
      promptSha256: createHash("sha256").update(COMMITTED[0].prompts[0].prompt).digest("hex"),
      status: "ok",
      mediaType: "image/png",
      width: 1264,
      height: 848,
      byteCount: PNG.byteLength,
      sha256: createHash("sha256").update(PNG).digest("hex"),
      costMicroUsd: 55_900,
      httpStatus: null,
      errorCode: null,
      errorMessage: null,
    });
    assert.deepEqual(json(evalDir, "cases.json"), [COMMITTED[0]]);
    for (const name of readdirSync(evalDir)) {
      const text = readFileSync(join(evalDir, name), "utf8");
      assert.doesNotMatch(text, /sk-or|Bearer|b64_json|Authorization/);
      const options = await resolveConfig(join(REPO_ROOT, "package.json"));
      assert.equal(await format(text, { ...options, parser: "json" }), text, name);
    }
    assert.deepEqual(readdirSync(out).sort(), ["M1-light.png", "M1-making.png", "M1-place.png"]);
  });

  it("changes only the rows of the cases it ran, in case order", async () => {
    const { out, evalDir } = folders();
    await run(argv(out, "M2"), { fetch: fakeFetch().fetch, evalDir });
    const first = json(evalDir, "results.json");
    await run(argv(out, "M1"), { fetch: fakeFetch().fetch, evalDir, now: () => 0 });
    const both = json(evalDir, "results.json");
    assert.deepEqual(
      both.map((r) => r.case),
      ["M1", "M1", "M1", "M2", "M2", "M2"],
    );
    assert.deepEqual(both.slice(3), first);
    assert.deepEqual(json(evalDir, "cases.json"), [COMMITTED[0], COMMITTED[1]]);
    await run(again(out, "M2"), { fetch: fakeFetch().fetch, evalDir });
    assert.equal(json(evalDir, "results.json").length, 6);
  });

  it("has saved the rows of a case before the first request of the next", async () => {
    const { out, evalDir } = folders();
    const inner = fakeFetch();
    let seen = null;
    const fetch = async (url, init) => {
      if (inner.calls.length === 3) {
        seen = {
          results: json(evalDir, "results.json").map((r) => r.case),
          cases: json(evalDir, "cases.json").map((c) => c.id),
          pictures: readdirSync(out).length,
        };
      }
      return inner.fetch(url, init);
    };
    await run(argv(out, "M1,M2"), { fetch, evalDir });
    assert.deepEqual(seen, { results: ["M1", "M1", "M1"], cases: ["M1"], pictures: 3 });
  });

  it("keeps the rows of a case whose pictures could not be written", async () => {
    const { out, evalDir } = folders();
    mkdirSync(join(out, "M1-place.png"));
    await assert.rejects(run(again(out, "M1"), { fetch: fakeFetch().fetch, evalDir }));
    assert.equal(json(evalDir, "results.json").length, 3);
  });

  it("pays for no case that has a row already, unless --again is given", async () => {
    const { out, evalDir } = folders();
    await run(argv(out, "M1"), { fetch: fakeFetch().fetch, evalDir });
    const other = folders().out;
    const { fetch, calls } = fakeFetch();
    const refused = await run(argv(other, "M2,M1"), { fetch, evalDir });
    assert.equal(refused.code, 1);
    assert.equal(calls.length, 0);
    assert.match(refused.lines.at(-1), /M1 .*--again.*No request made\./);
    assert.equal(json(evalDir, "results.json").length, 3);
    assert.equal((await run(again(other, "M2,M1"), { fetch, evalDir })).code, 0);
    assert.equal(calls.length, 6);
  });

  for (const extension of ["png", "jpg", "webp"]) {
    it(`writes over no ${extension} picture, unless --again is given`, async () => {
      const { out, evalDir } = folders();
      writeFileSync(join(out, `M1-light.${extension}`), "kept");
      const { fetch, calls } = fakeFetch();
      const refused = await run(argv(out, "M1"), { fetch, evalDir });
      assert.equal(refused.code, 1);
      assert.equal(calls.length, 0);
      assert.match(refused.lines.at(-1), /M1-light.*--again.*No request made\./);
      assert.equal(readFileSync(join(out, `M1-light.${extension}`), "utf8"), "kept");
      assert.equal((await run(again(out, "M1"), { fetch, evalDir })).code, 0);
      assert.equal(calls.length, 3);
    });
  }

  it("keeps a failed request with its status and message, and goes on", async () => {
    const { out, evalDir } = folders();
    const { fetch, calls } = fakeFetch((n) => (n === 2 ? 400 : 200));
    const { code } = await run(argv(out, "M1,M2"), { fetch, evalDir });
    assert.equal(code, 0);
    assert.equal(calls.length, 6);
    const [, lost] = json(evalDir, "results.json");
    assert.deepEqual(
      [lost.status, lost.width, lost.httpStatus, lost.errorCode, lost.errorMessage],
      ["http", null, 400, 400, "refused"],
    );
  });

  it("stops when a whole case came back with no picture, keeping the cases before it", async () => {
    const { out, evalDir } = folders();
    const { fetch, calls } = fakeFetch((n) => (n > 3 ? 500 : 200));
    const { code } = await run(argv(out, "M1,M2,M3"), { fetch, evalDir });
    assert.equal(code, 1);
    assert.equal(calls.length, 6);
    assert.deepEqual(
      json(evalDir, "results.json").map((r) => r.case),
      ["M1", "M1", "M1"],
    );
    assert.equal(json(out, "results-partial.json").length, 6);
  });

  it("writes nothing into mood-eval when the first case brought no picture", async () => {
    const { out, evalDir } = folders();
    const { fetch } = fakeFetch(() => 402);
    const { code } = await run(argv(out, "M1,M2"), { fetch, evalDir });
    assert.equal(code, 1);
    assert.deepEqual(readdirSync(evalDir), []);
    assert.ok(existsSync(join(out, "results-partial.json")));
  });
});

describe("the size of a picture, from its header", () => {
  const hex = (text) => Buffer.from(text.replaceAll(" ", ""), "hex");
  const riff = (chunk) =>
    Buffer.concat([
      hex("52494646 00000000 57454250"),
      Buffer.from(chunk.slice(0, 4)),
      chunk.subarray(4),
    ]);
  const webp = (name, rest) => riff(Buffer.concat([Buffer.from(name), hex(`0a000000 ${rest}`)]));
  for (const [name, mediaType, bytes] of [
    ["a PNG", "image/png", PNG],
    [
      "a JPEG, past a table segment",
      "image/jpeg",
      hex("ffd8 ffc40004 0000 ffc20011 08 0350 04f0 03"),
    ],
    // VP8X holds each side less one, in three bytes.
    ["an extended WebP", "image/webp", webp("VP8X", "00000000 ef0400 4f0300")],
    ["a lossy WebP", "image/webp", webp("VP8 ", "000000 9d012a f004 5003")],
    // 14 bits of width less one, then 14 of height less one.
    ["a lossless WebP", "image/webp", webp("VP8L", "2f efc4d300")],
  ]) {
    it(`reads ${name}`, () => {
      assert.deepEqual(pictureSizeOf(bytes, mediaType), { width: 1264, height: 848 });
    });
  }

  it("gives null for a header it cannot read", () => {
    assert.equal(pictureSizeOf(hex("ffd8ffd9"), "image/jpeg"), null);
    assert.equal(pictureSizeOf(PNG.subarray(0, 12), "image/png"), null);
  });
});
