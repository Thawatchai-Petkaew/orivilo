#!/usr/bin/env node
// ORV-370 (tech notes section 11): the recorder of the `mood-image` evaluation set (`mood-eval-1`).
// Runs by hand, outside turbo and outside every test. Three requests for each case named by
// `--cases`, one case after another, each through `runMoodRound`, the engine's own runner, so each
// request is the one the engine sends. No retry. The run needs the owner's confirmation of the
// count and the cost, given here as `--confirm`, and a folder for the pictures outside the repo.
// The key arrives only through the environment, never from a file this script opens:
//
//   node --env-file=.env.recorder scripts/probe/openrouter-mood-image-record.mjs \
//     --confirm --out <an existing folder outside the repo> --cases M1
//
// The facts of a case stand in mood-eval/cases.json. A run changes the rows of the cases it ran in
// cases.json and results.json and leaves the others, saved after each case. Each row holds the
// SHA-256 of the prompt it was drawn with. A case that has a row already is not paid for again and
// no picture in `--out` is written over, unless `--again` is given. What is kept of an answer, and
// how a provider message is cleaned, is the logo recorder's, imported from it. The pictures go to
// `--out` only.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { format, resolveConfig } from "prettier";
// Also registers the hook that lets plain node load the engine's TypeScript.
import { NO_ERROR_FIELDS, outsideRepo, tapFetch } from "./openrouter-logo-image-record.mjs";

const {
  AI_MODELS,
  MOOD_ROUND_ABORT_MS,
  MOOD_SHOTS,
  estimateRound,
  moodFrameOf,
  moodPromptsOf,
  runMoodRound,
} = await import("../../packages/intent-engine/src/index.ts");

export const CONFIRM_FLAG = "--confirm";
export const OUT_FLAG = "--out";
export const CASES_FLAG = "--cases";
export const AGAIN_FLAG = "--again";
const REPO_ROOT = fileURLToPath(new URL("../../", import.meta.url));
const EVAL_DIR = fileURLToPath(
  new URL("../../packages/intent-engine/src/business/mood-eval/", import.meta.url),
);
const EXTENSION = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

/** The sizes of the JPEG frame header markers: every SOF but the tables that share the range. */
const isFrameHeader = (marker) =>
  marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);

/** The width and height a picture's header names, or null when it cannot be read. */
export function pictureSizeOf(bytes, mediaType) {
  const data = Buffer.from(bytes);
  try {
    if (mediaType === "image/png") {
      return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) };
    }
    if (mediaType === "image/jpeg") {
      for (let at = 2; data[at] === 0xff; at += 2 + data.readUInt16BE(at + 2)) {
        if (isFrameHeader(data[at + 1])) {
          return { width: data.readUInt16BE(at + 7), height: data.readUInt16BE(at + 5) };
        }
      }
      return null;
    }
    const chunk = data.toString("latin1", 12, 16);
    if (chunk === "VP8X") {
      return { width: data.readUIntLE(24, 3) + 1, height: data.readUIntLE(27, 3) + 1 };
    }
    if (chunk === "VP8 ") {
      return { width: data.readUInt16LE(26) & 0x3fff, height: data.readUInt16LE(28) & 0x3fff };
    }
    if (chunk === "VP8L") {
      const bits = data.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
    }
    return null;
  } catch {
    // Shorter than the header it claims.
    return null;
  }
}

/** The value after a flag, or null. */
const valueOf = (argv, flag) =>
  argv.includes(flag) ? (argv[argv.indexOf(flag) + 1] ?? null) : null;

/** The rows of `name` in `dir`, or none before the first run. */
const rowsIn = (dir, name) =>
  existsSync(join(dir, name)) ? JSON.parse(readFileSync(join(dir, name), "utf8")) : [];

const writePictures = (outPath, id, pictures) => {
  for (const { shot, bytes, mediaType } of pictures) {
    writeFileSync(join(outPath, `${id}-${shot}.${EXTENSION[mediaType]}`), bytes);
  }
};

/**
 * Runs the cases named. Returns the exit code: 1 when the cases, the confirmation, the folder or
 * the key is missing, or a named case has a row or a picture and `--again` is not given (nothing is
 * sent, nothing is written) and 1 when a whole case came back with no picture (no later case is
 * sent; that case is in `results-partial.json` of the `--out` folder and not in mood-eval/), 0 once
 * the files are written.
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
  const all = JSON.parse(readFileSync(join(EVAL_DIR, "cases.json"), "utf8"));
  const named = (valueOf(argv, CASES_FLAG) ?? "").split(",");
  const known = named.every((id) => all.some((c) => c.id === id));
  if (!known || new Set(named).size !== named.length) {
    const ids = all.map((c) => c.id).join(",");
    write(`${CASES_FLAG} must name cases of ${ids}, each once, with commas. No request made.`);
    return 1;
  }
  const chosen = all.filter((c) => named.includes(c.id));
  const requests = chosen.length * MOOD_SHOTS.length;
  const estimate = estimateRound("mood-image", requests);
  const dollars = estimate.ok ? (estimate.microUsd / 1_000_000).toFixed(2) : "unknown";
  write(
    `This run makes ${requests} requests to ${AI_MODELS["mood-image"]}, ${chosen.length} cases of ` +
      `${MOOD_SHOTS.length}, no retry, about ${dollars} US dollars before input and OpenRouter's ` +
      `fee (an estimate from the measured price of one picture).`,
  );
  if (!argv.includes(CONFIRM_FLAG)) {
    write(
      `The owner has not confirmed the count and the cost: pass ${CONFIRM_FLAG}. No request made.`,
    );
    return 1;
  }
  const outArg = valueOf(argv, OUT_FLAG);
  const outPath = outArg ? resolve(outArg) : null;
  if (outPath === null || !outsideRepo(outPath, repoRoot)) {
    write(`${OUT_FLAG} must name an existing folder outside the repo. No request made.`);
    return 1;
  }
  if (!argv.includes(AGAIN_FLAG)) {
    const recorded = new Set(rowsIn(evalDir, "results.json").map((row) => row.case));
    const paid = named.filter((id) => recorded.has(id));
    if (paid.length > 0) {
      write(
        `${paid.join(",")} has rows already: pass ${AGAIN_FLAG} to pay again. No request made.`,
      );
      return 1;
    }
    const names = named.flatMap((id) =>
      MOOD_SHOTS.flatMap((shot) =>
        Object.values(EXTENSION).map((extension) => `${id}-${shot}.${extension}`),
      ),
    );
    const there = names.filter((name) => existsSync(join(outPath, name)));
    if (there.length > 0) {
      write(
        `${there.join(", ")} is in ${OUT_FLAG} already: pass ${AGAIN_FLAG} to write over it. ` +
          "No request made.",
      );
      return 1;
    }
  }
  const apiKey = env.OPENROUTER_API_KEY;
  if (typeof apiKey !== "string" || apiKey === "") {
    write("OPENROUTER_API_KEY is not set; no request made.");
    return 1;
  }
  const order = all.map((c) => c.id);
  /** Puts one case's rows in the place of that case's in `name`; the other cases stay. */
  const save = async (name, idOf, fresh, id) => {
    const kept = rowsIn(evalDir, name).filter((row) => idOf(row) !== id);
    // A stable sort: the shots of a case stay in their order.
    const rows = [...kept, ...fresh].sort(
      (a, b) => order.indexOf(idOf(a)) - order.indexOf(idOf(b)),
    );
    const prettierOptions = await resolveConfig(join(REPO_ROOT, "package.json"));
    const text = await format(JSON.stringify(rows, null, 2), {
      ...prettierOptions,
      parser: "json",
    });
    writeFileSync(join(evalDir, name), text);
  };
  let saved = 0;
  const results = [];
  const state = { first: true, failures: new Map() };
  const tap = tapFetch(fetch, write, state, apiKey);
  let stopped = null;
  for (const { id, facts } of chosen) {
    const frame = moodFrameOf(facts);
    // The round builds its own prompts from the frame; these write `cases.json` and match a failed
    // answer to its request, and are the same three.
    const prompts = moodPromptsOf(frame, MOOD_SHOTS);
    const signal = AbortSignal.timeout(MOOD_ROUND_ABORT_MS);
    const reached = new Promise((done) =>
      signal.addEventListener("abort", () => done(), { once: true }),
    );
    const started = now();
    const settled = new Map();
    const round = await runMoodRound(frame, MOOD_SHOTS, {
      apiKey,
      fetch: tap,
      deadline: { signal, reached },
      onCall: ({ shot, costMicroUsd }) =>
        settled.set(shot, { costMicroUsd, ms: Math.round(now() - started) }),
    });
    const rows = prompts.map(({ shot, prompt }) => {
      const picture = round.pictures.find((p) => p.shot === shot);
      const failure = round.failed.find((f) => f.shot === shot);
      const size = picture ? pictureSizeOf(picture.bytes, picture.mediaType) : null;
      const { costMicroUsd, ms } = settled.get(shot) ?? { costMicroUsd: null, ms: 0 };
      return {
        case: id,
        shot,
        promptSha256: createHash("sha256").update(prompt).digest("hex"),
        status: picture ? "ok" : (failure?.clause ?? "network"),
        mediaType: picture?.mediaType ?? null,
        width: size?.width ?? null,
        height: size?.height ?? null,
        byteCount: picture?.bytes.byteLength ?? null,
        sha256: picture ? createHash("sha256").update(picture.bytes).digest("hex") : null,
        costMicroUsd,
        ms,
        // Set only for a request answered with a non-2xx status: none came for the rest.
        ...(state.failures.get(prompt) ?? NO_ERROR_FIELDS),
      };
    });
    results.push(...rows);
    for (const row of rows) {
      const name = `${row.case}-${row.shot}`;
      write(
        `${name}: ${row.status}, ${row.byteCount ?? 0} bytes, ${row.width} by ${row.height}, ${row.ms} ms`,
      );
      if (row.status !== "ok") {
        write(
          `${name} failed: status ${row.status}, HTTP ${row.httpStatus}, code ${row.errorCode}, ` +
            `message ${row.errorMessage}`,
        );
      }
    }
    if (round.pictures.length === 0) {
      stopped = id;
      break;
    }
    // The rows first, so a picture that cannot be written still leaves what was paid for.
    mkdirSync(evalDir, { recursive: true });
    await save("cases.json", (row) => row.id, [{ id, facts, frame, prompts }], id);
    await save("results.json", (row) => row.case, rows, id);
    saved += 1;
    writePictures(outPath, id, round.pictures);
  }
  if (stopped !== null) {
    writeFileSync(join(outPath, "results-partial.json"), JSON.stringify(results, null, 2));
    write(
      `Stopped: ${stopped} came back with no picture. No further case is sent, and ${stopped} is ` +
        `not in mood-eval/. ${results.length} rows are in ${outPath}.`,
    );
    return 1;
  }
  write(`Wrote ${saved} cases and ${results.length} results. Pictures are in ${outPath}.`);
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
