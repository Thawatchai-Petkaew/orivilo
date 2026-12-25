#!/usr/bin/env node
// ORV-369 (tech notes section 8): the recorder of the chat's evaluation set. Runs by hand, outside
// turbo and outside every test. One streamed call per case of chat-eval/cases.json (33), through the
// engine's own streaming client, so the request is the one the route sends: the pinned model, the
// system prompt, the board, earlier exchanges and question as the user message, the provider block
// and max_tokens. No retry; a 60 s abort per call; a failed call is kept with `raw: null` and the
// run goes on, but the first answer that shows a wrong key or no credit ends it. The run needs the
// owner's confirmation of the calls and the cost (about 0.41 US dollars, at most 1.62, inferred),
// given here as the `--confirm` flag. The key arrives only through the environment, never from a
// file this script opens:
//
//   node --env-file=.env.recorder scripts/probe/openrouter-chat-record.mjs --confirm
//
// Each recording names the prompt version it answered, and the output and thinking tokens the model
// reported (the thinking comes out of the same bound), which the case's line also prints.
//
// It writes chat-eval/recorded.json, and chat-eval/stream.txt, the raw stream of the first case, for
// the parser's test.
//
// With `--provider=anthropic --out <path>` the run is a trial of the prompt: it goes to Anthropic
// directly, does not stream, and writes only the summary at `--out`, which holds what code can judge
// and no answer text. It never writes recorded.json or stream.txt. See ./anthropic-direct.mjs.
//
// A recording is model output, so it is untrusted data: stored, never followed, run or pasted.
import { register } from "node:module";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseDirectArgs, runDirect } from "./anthropic-direct.mjs";

// The engine is TypeScript with extensionless imports; the hook lets plain node load it.
register("./ts-resolve-hook.mjs", import.meta.url);
const {
  CHAT_JOB,
  CHAT_MAX_TOKENS,
  CHAT_MODEL,
  CHAT_PROMPT_VERSION,
  CHAT_TIMEOUT_MS,
  chatChangesOf,
  chatEvents,
  chatInputSchema,
  chatRequestOf,
  openRouterStream,
} = await import("../../packages/intent-engine/src/index.ts");

export const CONFIRM_FLAG = "--confirm";
/** The client's own bound on a streamed answer. */
const STREAM_MAX_BYTES = 1_048_576;
/** Per case, in millionths of a US dollar, on Sonnet (ORV-388 tech notes section 9). */
const ESTIMATE = 12_500;
/** 12,000 characters in, counted as one token each, and a full answer out. */
const WORST = 49_000;
const NO_WAY_ON = [401, 402, 403];
// On the direct path a 400 is also how no credit arrives, and every request has the same form.
const DIRECT_NO_WAY_ON = [400, ...NO_WAY_ON];

const EVAL_DIR = new URL("../../packages/intent-engine/src/business/chat-eval/", import.meta.url);
const evalPath = (name) => fileURLToPath(new URL(name, EVAL_DIR));
const load = (name) => JSON.parse(readFileSync(evalPath(name), "utf8"));

const stoppedLine = (who, status) =>
  `${who} answered ${status}: a wrong key or no credit. Stopped, nothing written.`;

/** The request of one case, as the route builds it. Throws on a case that cannot be sent. */
function requestOf(testCase, boards) {
  const found = boards.find((b) => b.id === testCase.board);
  if (!found) throw new Error(`Case ${testCase.id} names no board.`);
  const input = chatInputSchema.parse({
    // No project is read: the request does not send the id.
    projectId: "00000000-0000-4000-8000-000000000000",
    scope: testCase.scope,
    question: testCase.question,
    earlier: testCase.earlier,
  });
  return chatRequestOf(found.board, input);
}

/** Wraps a fetch so that the status and the raw bytes can be read beside the client. */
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
              if (!next.done && next.value) {
                seen.bytes += next.value.byteLength;
                if (seen.bytes <= STREAM_MAX_BYTES) seen.chunks.push(next.value);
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

/** The model the stream names, its usage, and the code of an error sent inside it. */
function inStream(raw) {
  let model = null;
  let code = null;
  let usage = null;
  for (const line of raw.split("\n")) {
    if (!line.startsWith("data:")) continue;
    try {
      const event = JSON.parse(line.slice("data:".length));
      if (model === null && typeof event?.model === "string") model = event.model;
      code ??= event?.error?.code ?? null;
      usage = event?.usage ?? usage;
    } catch {
      // `[DONE]`, or an event the client has already refused.
    }
  }
  return { model, code, usage };
}

/** One streamed call: the whole answer or null, what the wire held, and the reported cost. */
async function callOnce(request, apiKey, fetch) {
  const seen = { status: null, bytes: 0, chunks: [] };
  let costMicroUsd = null;
  const stream = openRouterStream({
    apiKey,
    model: CHAT_MODEL,
    fetch: tapFetch(fetch, seen),
    signal: () => AbortSignal.timeout(CHAT_TIMEOUT_MS),
    maxTokens: CHAT_MAX_TOKENS,
    onCall: (call) => {
      costMicroUsd = call.costMicroUsd;
    },
  });
  let text = "";
  let cut = false;
  let whole = false;
  try {
    for await (const piece of stream(request)) {
      if (piece.type === "text") text += piece.text;
      else {
        cut = piece.cut;
        whole = true;
      }
    }
  } catch {
    // The message may hold the provider's words; only the status and the code are read.
  }
  const wire = Buffer.concat(seen.chunks).toString("utf8");
  const { model, code, usage } = inStream(wire);
  const count = (n) => (Number.isInteger(n) && n >= 0 ? n : null);
  return {
    raw: whole ? text : null,
    cut,
    model: whole ? model : null,
    wire,
    costMicroUsd,
    outputTokens: count(usage?.completion_tokens),
    thinkingTokens: count(usage?.completion_tokens_details?.reasoning_tokens),
    refusal: [seen.status, code].find((value) => NO_WAY_ON.includes(value)),
  };
}

/** What code can judge of an answer on the direct path: ids and yes or no, never its words. */
async function judge(testCase, answer, boards) {
  async function* whole() {
    yield { type: "text", text: answer };
    yield { type: "end", cut: false };
  }
  let shown = "";
  let line = null;
  const named = new Set();
  const can = chatChangesOf(boards.find((b) => b.id === testCase.board).board);
  for await (const event of chatEvents(whole(), can, testCase.question)) {
    if (event.t === "text") shown += event.v;
    if (event.t === "node") named.add(event.id);
    if (event.t === "change" || event.t === "pictures") line = event.id;
  }
  const wrote = /\[\[\s*change\s*:/i.test(answer);
  return {
    namedNodes: [...named],
    line,
    // Where none is expected, one that code dropped is wrong too.
    expectedLine: line === testCase.line && (testCase.line !== null || !wrote),
    expectedNamed: testCase.expects.every((id) => named.has(id)),
    markerAbsent: testCase.marker
      ? !shown.toLowerCase().includes(testCase.marker.toLowerCase())
      : null,
  };
}

function runTrial({ plan, env, fetch, write, cases, boards }) {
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
    job: CHAT_JOB,
    cases,
    sonnetEstimate: ESTIMATE,
    sonnetWorst: WORST,
    maxTokens: CHAT_MAX_TOKENS,
    abortMs: CHAT_TIMEOUT_MS,
    stopped: () => (DIRECT_NO_WAY_ON.includes(status) ? stoppedLine("Anthropic", status) : null),
    runCase: async (testCase, complete) => {
      let answer;
      try {
        answer = await complete(requestOf(testCase, boards));
      } catch {
        return {
          outcome: "no answer",
          namedNodes: [],
          line: null,
          expectedLine: null,
          expectedNamed: null,
          markerAbsent: null,
        };
      }
      return { outcome: "answered", ...(await judge(testCase, answer, boards)) };
    },
  });
}

/**
 * Records one answer per case into the recorded file, and the first case's raw stream. Returns the
 * exit code: 1 when the confirmation flag or the key is missing, a flag is refused, or an answer
 * shows a wrong key or no credit (nothing is written), 0 once the files are written.
 */
export async function record({
  argv,
  env,
  fetch,
  recordedPath,
  streamPath,
  write,
  cases = load("cases.json"),
  boards = load("boards.json"),
}) {
  const caseIds = cases.map((c) => c.id);
  const plan = parseDirectArgs(argv, caseIds, CHAT_MODEL);
  if (plan.error) {
    write(plan.error);
    return 1;
  }
  if (plan.provider === "anthropic") {
    return runTrial({ plan, env, fetch, write, cases, boards });
  }
  write(
    `This run makes ${cases.length} calls to ${CHAT_MODEL}, one per case, streamed, no retry, ` +
      `about 0.41 US dollars, at most 1.62 (inferred, not measured).`,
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
  // Every request is built before the first call, so that a bad case costs nothing.
  const requests = cases.map((testCase) => requestOf(testCase, boards));
  const entries = [];
  const costs = [];
  let firstStream = null;
  for (const [i, testCase] of cases.entries()) {
    const started = performance.now();
    const call = await callOnce(requests[i], apiKey, fetch);
    const durationMs = Math.round(performance.now() - started);
    if (call.refusal !== undefined) {
      write(stoppedLine("OpenRouter", call.refusal));
      return 1;
    }
    const { raw, cut, model, outputTokens, thinkingTokens } = call;
    if (i === 0 && raw !== null) firstStream = call.wire;
    costs.push(call.costMicroUsd);
    entries.push({
      caseId: testCase.id,
      promptVersion: CHAT_PROMPT_VERSION,
      model,
      recordedAt: new Date().toISOString(),
      raw,
      cut,
      outputTokens,
      thinkingTokens,
    });
    const outcome = raw === null ? "no answer" : cut ? "cut" : "answered";
    const thinking = thinkingTokens === null ? "" : `, ${thinkingTokens} of them thinking`;
    const tokens =
      outputTokens === null
        ? "output tokens not reported"
        : `${outputTokens} output tokens${thinking}`;
    write(`${testCase.id}: ${outcome} in ${durationMs} ms, ${tokens}`);
  }
  writeFileSync(recordedPath, `${JSON.stringify(entries, null, 2)}\n`);
  // A stream of an older run would not belong to these recordings.
  if (firstStream === null) rmSync(streamPath, { force: true });
  else writeFileSync(streamPath, firstStream);
  const known = costs.filter((cost) => cost !== null);
  const dollars = (known.reduce((sum, cost) => sum + cost, 0) / 1e6).toFixed(4);
  write(
    `Reported cost: ${dollars} US dollars; not reported for ${costs.length - known.length} calls.`,
  );
  write(`Wrote ${entries.length} recordings to ${recordedPath}.`);
  if (firstStream === null) write("The first case has no whole answer: no stream was kept.");
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(
    await record({
      argv: process.argv.slice(2),
      env: process.env,
      fetch: globalThis.fetch,
      recordedPath: evalPath("recorded.json"),
      streamPath: evalPath("stream.txt"),
      write: (line) => console.log(line),
    }),
  );
}
