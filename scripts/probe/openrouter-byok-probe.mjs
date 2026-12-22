#!/usr/bin/env node
// ORV-284 row 9 (real-call-1, tech notes section 8): one real `interpret` request, to read the cost
// fields OpenRouter answers with under the owner's provider key. Runs by hand, outside turbo and
// outside every test, only after the owner's confirmation: one call, no retry, a 20 s abort. The key
// arrives only through the environment:
//
//   node --env-file=.env.recorder scripts/probe/openrouter-byok-probe.mjs
//
// It prints one JSON line and nothing else: no answer text, brief, key, header or answer id. The
// answer is untrusted data: only numbers, booleans and nulls of `usage`, `model` and `provider`.
import { register } from "node:module";
import { pathToFileURL } from "node:url";

// The engine is TypeScript with extensionless imports; the hook lets plain node load it.
register("./ts-resolve-hook.mjs", import.meta.url);
const { AI_MODELS, interpretBrief, llmInterpreter, openRouterComplete } =
  await import("../../packages/intent-engine/src/index.ts");

const MODEL = AI_MODELS.interpret;
const ABORT_MS = 20_000;
const TEXT_MAX = 100;

/** Written for this run: an ordinary brief with no personal data. */
export const BRIEF =
  "A small bakery in Chiang Mai that sells sourdough to cafes; the brand should feel warm and careful.";

const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
const shortText = (value) => (typeof value === "string" ? value.slice(0, TEXT_MAX) : null);

/** The key names of `object` with their number, boolean and null values; strings and arrays go. */
function numbersOnly(object) {
  const kept = {};
  for (const [key, value] of Object.entries(object)) {
    if (value === null || typeof value === "number" || typeof value === "boolean")
      kept[key] = value;
    else if (isObject(value)) kept[key] = numbersOnly(value);
  }
  return kept;
}

function parsed(text) {
  try {
    const body = JSON.parse(text);
    return isObject(body) ? body : {};
  } catch {
    return {};
  }
}

/**
 * Sends the one request and writes the one line. Returns the exit code: 1 when the key is missing
 * (nothing is sent), 0 once the line is written, whatever the request's outcome.
 */
export async function probe({ env, fetch, write }) {
  const apiKey = env.OPENROUTER_API_KEY;
  if (typeof apiKey !== "string" || apiKey === "") {
    write("OPENROUTER_API_KEY is not set; no call made.");
    return 1;
  }
  let status = null;
  let text = "";
  let costMicroUsdToday = null;
  const complete = openRouterComplete({
    apiKey,
    model: MODEL,
    fetch: async (url, init) => {
      const response = await fetch(url, init);
      status = response.status;
      // A body that breaks off throws here; the status is kept and the client sees a failed call.
      text = await response.clone().text();
      return response;
    },
    signal: () => AbortSignal.timeout(ABORT_MS),
    onCall: (call) => {
      costMicroUsdToday = call.costMicroUsd;
    },
  });
  // Never throws: a failed call is an outcome, and the line below reports what came back.
  await interpretBrief(llmInterpreter(MODEL, complete), { text: BRIEF });
  const body = parsed(text);
  write(
    JSON.stringify({
      status,
      model: shortText(body.model),
      provider: shortText(body.provider),
      usage: isObject(body.usage) ? numbersOnly(body.usage) : null,
      costMicroUsdToday,
    }),
  );
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // Not `process.exit`: the one line of a paid run must not be cut off on a pipe.
  process.exitCode = await probe({
    env: process.env,
    fetch: globalThis.fetch,
    write: (line) => console.log(line),
  });
}
