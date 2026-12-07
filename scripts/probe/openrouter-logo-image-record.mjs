#!/usr/bin/env node
// ORV-339 (tech notes section 8.1): the recorder of the `logo-image` evaluation set (`logo-eval-1`)
// and the live check of the account settings (`logo-live-check-1`). Runs by hand, outside turbo and
// outside every test. Four rounds of four requests, one round after another, each round through
// `runLogoRound`, the engine's own runner, so each request is the one the engine sends: the pinned
// model, the one provider, the versioned prompt and one deadline. No retry. The run needs the
// owner's confirmation of the count and the cost, given here as the `--confirm` flag, and a folder
// for the images that is outside the repo. The key arrives only through the environment, never from
// a file this script opens:
//
//   node --env-file=.env.recorder scripts/probe/openrouter-logo-image-record.mjs \
//     --confirm --out <an existing folder outside the repo>
//
// It writes `cases.json` and `results.json` under logo-eval/ with JSON.stringify. A result is
// model output, so it is untrusted data: kept as a status, a media type, a byte count, a SHA-256
// and a cost, never as base64 or a header. The images go to the folder given by `--out` only.
import { register } from "node:module";
import { createHash } from "node:crypto";
import { mkdirSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// The engine is TypeScript with extensionless imports; the hook lets plain node load it.
register("./ts-resolve-hook.mjs", import.meta.url);
const { AI_MODELS, LOGO_ROUND_ABORT_MS, estimateRound, logoPromptsOf, runLogoRound } =
  await import("../../packages/intent-engine/src/index.ts");

export const CONFIRM_FLAG = "--confirm";
export const OUT_FLAG = "--out";
const REPO_ROOT = fileURLToPath(new URL("../../", import.meta.url));
const EVAL_DIR = fileURLToPath(
  new URL("../../packages/intent-engine/src/business/logo-eval/", import.meta.url),
);
const EXTENSION = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

// The four frames of `logo-eval-1`, as `logoFrameOf` gives them for the `DONE` fixture of
// guidebook-fixtures.ts with the name, the app icon answer and, for E1 and E2, no lineup. The
// evaluation test holds each one against the fixture view at the head.
const IDEA = { skipped: false, statement: "ทำให้ง่ายที่สุด" };
const frame = (logoType, name, signature, madeWithout) => ({
  status: "ready",
  logoType,
  name,
  coreIdea: IDEA,
  signature,
  displayStyle: "loopless",
  madeWithout,
  provisionalOn: [],
});
export const EVAL_FRAMES = [
  { id: "E1", frame: frame("wordmark", "ORIVILO", null, ["color"]) },
  { id: "E2", frame: frame("wordmark", "บ้านสวนคอฟฟี่", null, ["color"]) },
  { id: "E3", frame: frame("symbol-plus-name", "ORIVILO", "lime", []) },
  { id: "E4", frame: frame("symbol-plus-name", "คลินิกฟัน", "lime", []) },
];

/** Wraps a fetch so the first response's status, `created` and `-id` headers can be printed. */
function tapFetch(fetch, write, state) {
  return async (url, init) => {
    // The first request sent is the live check, whichever answers first.
    const isFirst = state.first;
    state.first = false;
    const response = await fetch(url, init);
    if (isFirst) {
      write(`First request: HTTP ${response.status}`);
      for (const [name, value] of response.headers?.entries?.() ?? []) {
        if (name.toLowerCase().endsWith("-id")) write(`First request header ${name}: ${value}`);
      }
      // Only `created` is printed from the body: the rest is the image.
      const created = await response
        .clone()
        .json()
        .then((body) => body?.created ?? null)
        .catch(() => null);
      write(`First request created: ${created}`);
    }
    return response;
  };
}

/** True when `outPath` is an existing folder whose real path is outside the repo. */
function outsideRepo(outPath, repoRoot) {
  try {
    if (!statSync(outPath).isDirectory()) return false;
    const rel = relative(realpathSync(repoRoot), realpathSync(outPath));
    return rel === ".." || rel.startsWith(`..${sep}`);
  } catch {
    return false;
  }
}

/**
 * Runs the four rounds. Returns the exit code: 1 when the confirmation flag, the folder or the key
 * is missing (nothing is sent, nothing is written), 0 once the files are written.
 */
export async function record({
  argv,
  env,
  fetch,
  write,
  evalDir = EVAL_DIR,
  repoRoot = REPO_ROOT,
  now = () => performance.now(),
}) {
  const requests = EVAL_FRAMES.length * 4;
  const estimate = estimateRound("logo-image", requests);
  const dollars = estimate.ok ? (estimate.microUsd / 1_000_000).toFixed(2) : "unknown";
  write(
    `This run makes ${requests} requests to ${AI_MODELS["logo-image"]}, ${EVAL_FRAMES.length} rounds of 4, ` +
      `no retry, about ${dollars} US dollars before input and OpenRouter's fee (an estimate, not measured).`,
  );
  if (!argv.includes(CONFIRM_FLAG)) {
    write(
      `The owner has not confirmed the count and the cost: pass ${CONFIRM_FLAG}. No request made.`,
    );
    return 1;
  }
  const outArg = argv[argv.indexOf(OUT_FLAG) + 1];
  const outPath = argv.includes(OUT_FLAG) && outArg ? resolve(outArg) : null;
  if (outPath === null || !outsideRepo(outPath, repoRoot)) {
    write(`${OUT_FLAG} must name an existing folder outside the repo. No request made.`);
    return 1;
  }
  const apiKey = env.OPENROUTER_API_KEY;
  if (typeof apiKey !== "string" || apiKey === "") {
    write("OPENROUTER_API_KEY is not set; no request made.");
    return 1;
  }
  const cases = [];
  const results = [];
  const tap = tapFetch(fetch, write, { first: true });
  for (const { id, frame: caseFrame } of EVAL_FRAMES) {
    const prompts = logoPromptsOf(caseFrame);
    cases.push({ id, frame: caseFrame, prompts });
    const signal = AbortSignal.timeout(LOGO_ROUND_ABORT_MS);
    const reached = new Promise((done) =>
      signal.addEventListener("abort", () => done(), { once: true }),
    );
    const started = now();
    const settled = new Map();
    const round = await runLogoRound(prompts, {
      apiKey,
      fetch: tap,
      deadline: { signal, reached },
      onCall: ({ variation, costMicroUsd }) =>
        settled.set(variation, { costMicroUsd, ms: Math.round(now() - started) }),
    });
    for (let variation = 0; variation < 4; variation++) {
      const draft = round.drafts.find((d) => d.variation === variation);
      const failure = round.failed.find((f) => f.variation === variation);
      const { costMicroUsd, ms } = settled.get(variation) ?? { costMicroUsd: null, ms: 0 };
      results.push({
        case: id,
        variation,
        status: draft ? "ok" : (failure?.clause ?? "network"),
        mediaType: draft?.mediaType ?? null,
        byteCount: draft?.bytes.byteLength ?? null,
        sha256: draft ? createHash("sha256").update(draft.bytes).digest("hex") : null,
        costMicroUsd,
        ms,
      });
      if (draft) {
        writeFileSync(
          join(outPath, `${id}-${variation}.${EXTENSION[draft.mediaType]}`),
          draft.bytes,
        );
      }
      const last = results[results.length - 1];
      write(`${id}-${variation}: ${last.status}, ${last.byteCount ?? 0} bytes, ${ms} ms`);
    }
  }
  mkdirSync(evalDir, { recursive: true });
  writeFileSync(join(evalDir, "cases.json"), `${JSON.stringify(cases, null, 2)}\n`);
  writeFileSync(join(evalDir, "results.json"), `${JSON.stringify(results, null, 2)}\n`);
  write(`Wrote ${cases.length} cases and ${results.length} results. Images are in ${outPath}.`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(
    await record({
      argv: process.argv.slice(2),
      env: process.env,
      fetch: globalThis.fetch,
      write: (line) => console.log(line),
    }),
  );
}
