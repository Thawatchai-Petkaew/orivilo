#!/usr/bin/env node
// ORV-376 (tech notes section 9): the recorder of the `verbal-draft` evaluation set.
// Runs by hand, outside turbo and outside every test. One call per case of verbal-eval/cases.json
// (18), each through `draftVerbal`, the engine's own adapter, so the request is the one the engine
// sends: the pinned model, the system prompt, the JSON Schema, the case's answers, name,
// positioning, personality, core idea and texts as the user message, the provider block and
// max_tokens. No retry; a 60 s abort per call, as the job's own; a failed call is kept with
// `raw: null` and the run goes on. The run needs the owner's confirmation of the bound and the cost
// (about 0.36 US dollars, at most 0.91, inferred), given here as the `--confirm` flag. The key
// arrives only through the environment, never from a file this script opens:
//
//   node --env-file=.env.recorder scripts/probe/openrouter-verbal-draft-record.mjs --confirm
//
// With `--provider=anthropic` (ORV-359) the run is a trial: it goes to Anthropic directly and writes
// only the summary at `--out`, never recorded.json. See ./anthropic-direct.mjs.
//
// The word per case holds counts alone, such as `values 3 of 4 (claim 1)`, so a trial shows the
// pass rate without any answer text. recorded.json is written with JSON.stringify. A recording
// is model output, so it is untrusted data: stored, never followed, run or pasted.
import { register } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseDirectArgs, runDirect } from "./anthropic-direct.mjs";

// The engine is TypeScript with extensionless imports; the hook lets plain node load it.
register("./ts-resolve-hook.mjs", import.meta.url);
const {
  VERBAL_DRAFT_MAX_TOKENS,
  VERBAL_DRAFT_MODEL,
  VERBAL_DRAFT_TIMEOUT_MS,
  VERBAL_PROMPT_VERSION,
  draftVerbal,
  givenAnswers,
  openRouterComplete,
  readVerbalAnswer,
} = await import("../../packages/intent-engine/src/index.ts");

const RESPONSE_MAX_BYTES = 65_536;
export const CONFIRM_FLAG = "--confirm";
const EVAL_DIR = new URL("../../packages/intent-engine/src/business/verbal-eval/", import.meta.url);
const CASES_PATH = fileURLToPath(new URL("cases.json", EVAL_DIR));
const DEFAULT_RECORDED = fileURLToPath(new URL("recorded.json", EVAL_DIR));

/** Wraps a fetch so the answer's own `model` can be read without changing what the client reads. */
function tapFetch(fetch, seen) {
  return async (url, init) => {
    const response = await fetch(url, init);
    const body = response.body;
    if (body === null || body === undefined) return response;
    return {
      ok: response.ok,
      status: response.status,
      body: {
        getReader() {
          const reader = body.getReader();
          return {
            async read() {
              const next = await reader.read();
              if (!next.done && next.value) {
                seen.bytes += next.value.byteLength;
                if (seen.bytes <= RESPONSE_MAX_BYTES) seen.chunks.push(next.value);
              }
              return next;
            },
            cancel: (reason) => reader.cancel(reason),
          };
        },
      },
    };
  };
}

function answeredModel(seen) {
  if (seen.bytes > RESPONSE_MAX_BYTES || seen.chunks.length === 0) return null;
  try {
    const all = new Uint8Array(seen.bytes);
    let at = 0;
    for (const chunk of seen.chunks) {
      all.set(chunk, at);
      at += chunk.byteLength;
    }
    const model = JSON.parse(new TextDecoder().decode(all))?.model;
    return typeof model === "string" ? model : null;
  } catch {
    return null;
  }
}

/** The counts of one answer, or the closed word of the check that refused it. No answer text. */
function countsOf(raw, testCase) {
  let read;
  try {
    read = readVerbalAnswer(raw, givenAnswers(testCase.answers), testCase);
  } catch (error) {
    return `refused (${error?.clause ?? "unknown"})`;
  }
  const { parts, items } = read;
  /** The word of one part: its counts, why items were dropped and whether it has a draft. */
  const wordOf = (part, counts, lists) => {
    const faults = new Map();
    for (const list of lists) {
      for (const [fault, n] of Object.entries(items[list].dropped)) {
        if (n > 0) faults.set(fault, (faults.get(fault) ?? 0) + n);
      }
    }
    const notes = [...faults].map(([fault, n]) => `${fault} ${n}`);
    if (!parts.some((p) => p.part === part)) notes.push("no draft");
    return `${part} ${counts}${notes.length === 0 ? "" : ` (${notes.join(", ")})`}`;
  };
  const of = (list) => `${items[list].kept} of ${items[list].asked}`;
  const words = [
    wordOf("vision", of("vision"), ["vision"]),
    wordOf("values", of("values"), ["values"]),
    wordOf("voice", `${items.lines.kept} lines ${items.samples.kept} samples`, [
      "lines",
      "samples",
    ]),
    wordOf("messages", of("messages"), ["messages"]),
  ].join(", ");
  return parts.length === 0 ? `refused (too-few), ${words}` : words;
}

/** One case through the engine's adapter: the raw text of the answer and the outcome word. */
async function readCase(testCase, complete, model) {
  const { id, answers } = testCase;
  let raw = null;
  try {
    await draftVerbal(
      { intake: answers, intakeId: id, sources: testCase },
      {
        complete: async (request) => {
          raw = await complete(request);
          return raw;
        },
        model,
      },
    );
  } catch {
    // A refused answer is kept: its text is the recording. A failed call has no text.
  }
  return { raw, outcome: raw === null ? "no answer" : countsOf(raw, testCase) };
}

/**
 * Records one answer per case into the recorded file. Returns the exit code: 1 when the
 * confirmation flag or the key is missing or a flag is refused (nothing is called, nothing is
 * written), 0 once the file is written.
 */
export async function record({ argv, env, fetch, recordedPath, write, cases = loadCases() }) {
  const caseIds = cases.map((c) => c.id);
  const plan = parseDirectArgs(argv, caseIds, VERBAL_DRAFT_MODEL);
  if (plan.error) {
    write(plan.error);
    return 1;
  }
  if (plan.provider === "anthropic") {
    return runDirect({
      plan,
      env,
      fetch,
      write,
      job: "verbal-draft",
      cases,
      sonnetEstimate: 20000,
      maxTokens: VERBAL_DRAFT_MAX_TOKENS,
      abortMs: VERBAL_DRAFT_TIMEOUT_MS,
      runCase: async (testCase, complete, requested) =>
        (await readCase(testCase, complete, requested)).outcome,
    });
  }
  write(
    `This run makes ${cases.length} calls to ${VERBAL_DRAFT_MODEL}, one per case, no retry, ` +
      `about 0.36 US dollars, at most 0.91 (inferred, not measured).`,
  );
  if (!argv.includes(CONFIRM_FLAG)) {
    write(
      `The owner has not confirmed the bound and the cost: pass ${CONFIRM_FLAG}. No call made.`,
    );
    return 1;
  }
  const apiKey = env.OPENROUTER_API_KEY;
  if (typeof apiKey !== "string" || apiKey === "") {
    write("OPENROUTER_API_KEY is not set; no call made.");
    return 1;
  }
  const entries = [];
  for (const testCase of cases) {
    const seen = { bytes: 0, chunks: [] };
    const openRouter = openRouterComplete({
      apiKey,
      model: VERBAL_DRAFT_MODEL,
      fetch: tapFetch(fetch, seen),
      signal: () => AbortSignal.timeout(VERBAL_DRAFT_TIMEOUT_MS),
      maxTokens: VERBAL_DRAFT_MAX_TOKENS,
    });
    const started = performance.now();
    const { raw, outcome } = await readCase(testCase, openRouter, VERBAL_DRAFT_MODEL);
    const durationMs = Math.round(performance.now() - started);
    entries.push({
      caseId: testCase.id,
      model: raw === null ? null : answeredModel(seen),
      promptVersion: VERBAL_PROMPT_VERSION,
      recordedAt: new Date().toISOString(),
      raw,
    });
    write(`${testCase.id}: ${outcome} in ${durationMs} ms`);
  }
  writeFileSync(recordedPath, `${JSON.stringify(entries, null, 2)}\n`);
  write(`Wrote ${entries.length} recordings to ${recordedPath}.`);
  return 0;
}

function loadCases() {
  return JSON.parse(readFileSync(CASES_PATH, "utf8"));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(
    await record({
      argv: process.argv.slice(2),
      env: process.env,
      fetch: globalThis.fetch,
      recordedPath: DEFAULT_RECORDED,
      write: (line) => console.log(line),
    }),
  );
}
