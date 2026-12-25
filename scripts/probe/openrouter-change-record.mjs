#!/usr/bin/env node
// ORV-388 (tech notes section 9): the recorder of the `node-change` evaluation set. Runs by hand,
// outside turbo and outside every test. One call per case of change-eval/cases.json, through
// `draftChange`, the engine's own adapter, so the request is the one the door sends: the pinned
// model, the node's system prompt and JSON Schema, the board, start and wish as the user message,
// the provider block and the node's max_tokens. No retry; a 20 s abort per call; a failed call is
// kept with `raw: null` and the run goes on, but the first answer that shows a wrong key or no credit
// ends it. The boards are those of chat-eval/boards.json. The run needs the owner's confirmation of
// the calls and the cost, given here as the `--confirm` flag. The key arrives only through the
// environment, never from a file this script opens:
//
//   node --env-file=.env.recorder scripts/probe/openrouter-change-record.mjs --confirm
//
// Each recording names the prompt version it answered and the output and thinking tokens the model
// reported: the thinking comes out of the same bound, and the last line gives the mean cost, which
// `CHANGE_ESTIMATE` waits for.
//
// With `--provider=anthropic --out <path>` the run is a trial: it goes to Anthropic directly and
// writes only the summary at `--out`, never recorded.json. See ./anthropic-direct.mjs.
//
// A recording is model output, so it is untrusted data: stored, never followed, run or pasted.
import { register } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseDirectArgs, runDirect } from "./anthropic-direct.mjs";

// The engine is TypeScript with extensionless imports; the hook lets plain node load it.
register("./ts-resolve-hook.mjs", import.meta.url);
const {
  CHANGE_ESTIMATE,
  CHANGE_MAX_TOKENS,
  CHANGE_PROMPT_VERSION,
  changeInputSchema,
  changeValueSchema,
  draftChange,
  NODE_CHANGE_JOB,
  NODE_CHANGE_MODEL,
  NODE_CHANGE_TIMEOUT_MS,
  openRouterComplete,
} = await import("../../packages/intent-engine/src/index.ts");

export const CONFIRM_FLAG = "--confirm";
/** Per case, in millionths of a US dollar: 8,000 characters in, one token each, and a full answer. */
const WORST = 41_000;
const NO_WAY_ON = [401, 402, 403];
// On the direct path a 400 is also how no credit arrives, and every request has the same form.
const DIRECT_NO_WAY_ON = [400, ...NO_WAY_ON];

const EVAL_DIR = new URL("../../packages/intent-engine/src/business/", import.meta.url);
const evalPath = (name) => fileURLToPath(new URL(name, EVAL_DIR));
const load = (name) => JSON.parse(readFileSync(evalPath(name), "utf8"));

const dollars = (microUsd) => (microUsd / 1e6).toFixed(4);
const stoppedLine = (who, status) =>
  `${who} answered ${status}: a wrong key or no credit. Stopped, nothing written.`;

/** The input of one case, as the door builds it. Throws on a case that cannot be sent. */
function inputOf(testCase, boards) {
  const found = boards.find((b) => b.id === testCase.board);
  if (!found) throw new Error(`Case ${testCase.id} names no board.`);
  const now = changeValueSchema.parse(testCase.now);
  const { wish } = changeInputSchema.parse({
    // No project is read: the request does not send the id.
    projectId: "00000000-0000-4000-8000-000000000000",
    node: now.node,
    wish: testCase.wish,
    from: null,
  });
  const from = testCase.from
    ? { id: "earlier", value: changeValueSchema.parse(testCase.from) }
    : null;
  return { board: found.board, intakeId: testCase.id, now, from, wish };
}

/** Wraps a fetch so that the status and the bytes the client read (it stops at its own bound) are seen. */
function tapFetch(fetch, seen) {
  return async (url, init) => {
    const response = await fetch(url, init);
    seen.status = response.status;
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
              if (!next.done && next.value) seen.chunks.push(next.value);
              return next;
            },
            cancel: (reason) => reader.cancel(reason),
          };
        },
      },
    };
  };
}

/** What the answer says of itself: its model and its tokens, null for what it does not report. */
function reportOf(seen) {
  let body = null;
  try {
    body = JSON.parse(Buffer.concat(seen.chunks).toString("utf8"));
  } catch {
    // Not JSON: the client has refused it too.
  }
  const count = (n) => (Number.isInteger(n) && n >= 0 ? n : null);
  return {
    model: typeof body?.model === "string" ? body.model : null,
    outputTokens: count(body?.usage?.completion_tokens),
    thinkingTokens: count(body?.usage?.completion_tokens_details?.reasoning_tokens),
  };
}

/** One case through the engine's adapter: the raw text of the answer and the outcome word. */
async function draftCase(input, complete, model) {
  let raw = null;
  const keep = async (request) => {
    raw = await complete(request);
    return raw;
  };
  try {
    const { status } = await draftChange(input, { complete: keep, model });
    return { raw, outcome: status };
  } catch (error) {
    // A refused answer is kept: its text is the recording. A failed call has no text.
    return { raw, outcome: raw === null ? "no answer" : `refused (${error?.clause ?? "unknown"})` };
  }
}

function runTrial({ plan, env, fetch, write, cases, inputs }) {
  let status = null;
  return runDirect({
    plan,
    env,
    fetch: async (url, init) => {
      const response = await fetch(url, init);
      status = response.status;
      return response;
    },
    write,
    job: NODE_CHANGE_JOB,
    cases,
    sonnetEstimate: CHANGE_ESTIMATE.microUsd,
    sonnetWorst: WORST,
    maxTokens: (testCase) => CHANGE_MAX_TOKENS[testCase.now.node],
    abortMs: NODE_CHANGE_TIMEOUT_MS,
    stopped: () => (DIRECT_NO_WAY_ON.includes(status) ? stoppedLine("Anthropic", status) : null),
    runCase: async (testCase, complete, requested) =>
      (await draftCase(inputs.get(testCase.id), complete, requested)).outcome,
  });
}

/**
 * Records one answer per case into the recorded file. Returns the exit code: 1 when the confirmation
 * flag or the key is missing, a flag is refused, or an answer shows a wrong key or no credit (nothing
 * is written), 0 once the file is written.
 */
export async function record({
  argv,
  env,
  fetch,
  recordedPath,
  write,
  cases = load("change-eval/cases.json"),
  boards = load("chat-eval/boards.json"),
}) {
  const plan = parseDirectArgs(
    argv,
    cases.map((c) => c.id),
    NODE_CHANGE_MODEL,
  );
  if (plan.error) {
    write(plan.error);
    return 1;
  }
  // Every input is built before the first call, so that a bad case costs nothing.
  const inputs = new Map(cases.map((testCase) => [testCase.id, inputOf(testCase, boards)]));
  if (plan.provider === "anthropic") return runTrial({ plan, env, fetch, write, cases, inputs });
  write(
    `This run makes ${cases.length} calls to ${NODE_CHANGE_MODEL}, one per case, no retry, about ` +
      `${dollars(cases.length * CHANGE_ESTIMATE.microUsd)} US dollars, at most ` +
      `${dollars(cases.length * WORST)} (inferred, not measured).`,
  );
  if (!argv.includes(CONFIRM_FLAG)) {
    write(
      `The owner has not confirmed the calls and the cost: pass ${CONFIRM_FLAG}. No call made.`,
    );
    return 1;
  }
  const apiKey = env.OPENROUTER_API_KEY;
  if (typeof apiKey !== "string" || apiKey === "") {
    write("OPENROUTER_API_KEY is not set; no call made.");
    return 1;
  }
  const entries = [];
  const costs = [];
  for (const testCase of cases) {
    const seen = { status: null, chunks: [] };
    const complete = openRouterComplete({
      apiKey,
      model: NODE_CHANGE_MODEL,
      fetch: tapFetch(fetch, seen),
      signal: () => AbortSignal.timeout(NODE_CHANGE_TIMEOUT_MS),
      maxTokens: CHANGE_MAX_TOKENS[testCase.now.node],
      onCall: (call) => costs.push(call.costMicroUsd),
    });
    const started = performance.now();
    const { raw, outcome } = await draftCase(inputs.get(testCase.id), complete, NODE_CHANGE_MODEL);
    const durationMs = Math.round(performance.now() - started);
    if (NO_WAY_ON.includes(seen.status)) {
      write(stoppedLine("OpenRouter", seen.status));
      return 1;
    }
    const { model, outputTokens, thinkingTokens } = reportOf(seen);
    entries.push({
      caseId: testCase.id,
      promptVersion: CHANGE_PROMPT_VERSION,
      model: raw === null ? null : model,
      recordedAt: new Date().toISOString(),
      raw,
      outputTokens,
      thinkingTokens,
    });
    const tokens =
      outputTokens === null
        ? "output tokens not reported"
        : `${outputTokens} output tokens, ${thinkingTokens ?? "unknown"} of them thinking`;
    write(`${testCase.id}: ${outcome} in ${durationMs} ms, ${tokens}`);
  }
  writeFileSync(recordedPath, `${JSON.stringify(entries, null, 2)}\n`);
  const known = costs.filter((cost) => cost !== null);
  const total = known.reduce((sum, cost) => sum + cost, 0);
  const mean = known.length === 0 ? "" : `, ${dollars(total / known.length)} a call`;
  write(
    `Reported cost: ${dollars(total)} US dollars${mean}; not reported for ` +
      `${costs.length - known.length} calls.`,
  );
  write(`Wrote ${entries.length} recordings to ${recordedPath}.`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(
    await record({
      argv: process.argv.slice(2),
      env: process.env,
      fetch: globalThis.fetch,
      recordedPath: evalPath("change-eval/recorded.json"),
      write: (line) => console.log(line),
    }),
  );
}
