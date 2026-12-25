// ORV-359 (docs/specs/ORV-359/tech.md): the direct Anthropic Messages API path of the evaluation
// recorders (business-read, interpret, positioning-draft, from ORV-362 brand-draft,
// from ORV-369 chat and, from ORV-388, node-change), and only of them (`direct-scope-1`). Nothing under apps/ or packages/
// imports this file. It opens no environment file: the recorder hands it the `env` it was given.
// An answer is untrusted data: its text is handed to the engine's checks, and only ids, the stop
// reason and token counts go into the summary.
import { register } from "node:module";
import { writeFileSync } from "node:fs";

// The engine is TypeScript with extensionless imports; the hook lets plain node load it.
register("./ts-resolve-hook.mjs", import.meta.url);
const { BodyTooLargeError, readBounded, toMicroUsd } =
  await import("../../packages/intent-engine/src/index.ts");

export const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
const ANTHROPIC_VERSION = "2026-10-21";
const RESPONSE_MAX_BYTES = 65_536;
const ABORT_MS = 20_000;

/** List prices (K-0457, company-reported): millionths of a US dollar per million tokens. */
const PRICES = {
  "claude-sonnet-5-5": { input: 2_000_000, output: 10_000_000 },
  "claude-opus-5-5": { input: 4_000_000, output: 20_000_000 },
  "claude-haiku-5-5": { input: 100_000, output: 500_000 },
};
/** The closed list of `direct-model-1`, shared by the pin mapping and `--model`. */
export const ANTHROPIC_MODELS = Object.freeze(Object.keys(PRICES));
/** The listed Haiku price holds for prompts up to this many input tokens. */
const HAIKU_PROMPT_MAX_TOKENS = 100_000;

/** The Messages API id of an OpenRouter pin, or the line that ends the run. */
export function anthropicModel(pinned) {
  if (!pinned.startsWith("anthropic/")) {
    return { error: `Model "${pinned}" is not an Anthropic model. No call made.` };
  }
  const model = pinned.slice("anthropic/".length).replaceAll(".", "-");
  if (!ANTHROPIC_MODELS.includes(model)) {
    return { error: `Model "${pinned}" has no Anthropic id in K-0457. No call made.` };
  }
  return { model };
}

/** The computed, not billed, cost of one answer in millionths of a US dollar, or null. */
export function computedCostMicroUsd(model, inputTokens, outputTokens) {
  const price = PRICES[model];
  const counted = (count) => Number.isSafeInteger(count) && count >= 0;
  if (!price || !counted(inputTokens) || !counted(outputTokens)) return null;
  if (model === "claude-haiku-5-5" && inputTokens > HAIKU_PROMPT_MAX_TOKENS) return null;
  return toMicroUsd((inputTokens * price.input + outputTokens * price.output) / 1e12);
}

/** The sum of the known costs, and the number of cases that have none. */
export function costTotals(costs) {
  const known = costs.filter((cost) => cost !== null);
  return {
    totalMicroUsd: known.reduce((sum, cost) => sum + cost, 0),
    notReported: costs.length - known.length,
  };
}

/**
 * A `Complete` that calls the Messages API once: no retry, no other model, no other provider.
 * `onAnswer` is called once for every 2xx answer whose body parsed.
 */
export function anthropicComplete(options) {
  return async (request) => {
    // Built before the call: a throw here sends nothing.
    const init = {
      method: "POST",
      headers: {
        "x-api-key": options.apiKey,
        ...(options.workspaceId === undefined
          ? {}
          : { "anthropic-workspace-id": options.workspaceId }),
        "anthropic-version": ANTHROPIC_VERSION,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: options.model,
        max_tokens: options.maxTokens ?? 2000,
        system: request.system,
        messages: [{ role: "user", content: request.user }],
        // The chat (ORV-369) answers in plain text and sends no schema.
        ...(request.schema
          ? { output_config: { format: { type: "json_schema", schema: request.schema } } }
          : {}),
      }),
      ...(options.signal ? { signal: options.signal() } : {}),
    };
    const response = await options.fetch(ANTHROPIC_URL, init);
    // The error body is not read, so nothing from it can reach a log.
    if (!response.ok) throw new Error(`Anthropic answered ${response.status}.`);
    let bytes;
    try {
      bytes = await readBounded(response.body, RESPONSE_MAX_BYTES);
    } catch (error) {
      // The engine's message names OpenRouter.
      if (!(error instanceof BodyTooLargeError)) throw error;
      throw new Error(`Anthropic answered with more than ${RESPONSE_MAX_BYTES} bytes.`);
    }
    let body;
    try {
      body = JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      throw new Error("Anthropic answered with a body that is not JSON.");
    }
    const stringOrNull = (value) => (typeof value === "string" ? value : null);
    options.onAnswer?.({
      answeredModel: stringOrNull(body?.model),
      stopReason: stringOrNull(body?.stop_reason),
      inputTokens: body?.usage?.input_tokens,
      outputTokens: body?.usage?.output_tokens,
    });
    const content = Array.isArray(body?.content) ? body.content : [];
    const text = content.find((block) => block?.type === "text")?.text;
    if (typeof text !== "string") throw new Error("Anthropic returned no text.");
    return text;
  };
}

/** The value of `--name=value` or `--name value`; "" when the flag has none, else undefined. */
function flagValue(argv, name) {
  let value;
  argv.forEach((arg, i) => {
    if (arg.startsWith(`${name}=`)) value = arg.slice(name.length + 1);
    else if (arg === name) value = argv[i + 1]?.startsWith("--") ? "" : (argv[i + 1] ?? "");
  });
  return value;
}

/**
 * The flags of a recorder run, checked in the order of tech notes section 5, steps 1 to 5.
 * `caseIds` are the committed set's ids and `pinned` the job's OpenRouter model.
 */
export function parseDirectArgs(argv, caseIds, pinned) {
  const provider = flagValue(argv, "--provider") ?? "openrouter";
  if (provider !== "openrouter" && provider !== "anthropic") {
    return { error: `Unknown provider "${provider}": use openrouter or anthropic. No call made.` };
  }
  const flagged = flagValue(argv, "--model");
  if (provider === "openrouter") {
    if (flagged !== undefined) {
      return { error: "--model works only with --provider=anthropic. No call made." };
    }
    return { provider };
  }
  if (flagged !== undefined && !ANTHROPIC_MODELS.includes(flagged)) {
    const [sonnet, opus, haiku] = ANTHROPIC_MODELS;
    return {
      error: `Unknown model "${flagged}": use ${sonnet}, ${opus} or ${haiku}. No call made.`,
    };
  }
  const mapped = flagged === undefined ? anthropicModel(pinned) : { model: flagged };
  if (mapped.error) return { error: mapped.error };
  const ids = flagValue(argv, "--cases")?.split(",");
  const unknown = ids?.find((id) => !caseIds.includes(id));
  if (unknown !== undefined) return { error: `Unknown case "${unknown}". No call made.` };
  return {
    provider,
    model: mapped.model,
    ids: ids ?? caseIds,
    confirm: argv.includes("--confirm"),
    out: flagValue(argv, "--out"),
  };
}

/**
 * The `anthropic` run of one recorder: steps 6 to 10, one call per selected case, then the summary
 * at `--out` and nowhere else. `sonnetEstimate` is the recorder's per-case estimate for Sonnet, in
 * millionths, and `sonnetWorst`, when given, its worst case. `runCase(testCase, complete, model)`
 * returns the recorder's own outcome word, or `{ outcome, ...fields }` to add fields to the case's
 * entry, which must hold no answer text. `maxTokens` is one bound, or a function that gives a case
 * its own. `stopped`, when given, is asked after each case: a line
 * ends the run there, with no summary.
 */
export async function runDirect({
  plan,
  env,
  fetch,
  write,
  job,
  cases,
  sonnetEstimate,
  maxTokens,
  runCase,
  abortMs = ABORT_MS,
  sonnetWorst,
  stopped,
}) {
  const { model, out } = plan;
  const selected = cases.filter((testCase) => plan.ids.includes(testCase.id));
  const priced = (sonnet) =>
    Math.round((sonnet * PRICES[model].input) / PRICES["claude-sonnet-5-5"].input);
  const total = (sonnet) => ((selected.length * priced(sonnet)) / 1e6).toFixed(4);
  const worst = sonnetWorst === undefined ? "" : `, at most ${total(sonnetWorst)}`;
  write(
    `This run makes ${selected.length} calls to ${model} on Anthropic directly, one per case, ` +
      `no retry, about ${total(sonnetEstimate)} US dollars (computed, not billed)${worst}.`,
  );
  const refuse = (line) => {
    write(line);
    return 1;
  };
  if (!plan.confirm) {
    return refuse(
      "The owner has not confirmed the bound and the cost: pass --confirm. No call made.",
    );
  }
  if (!out) return refuse("Pass --out <path> for the run summary. No call made.");
  const apiKey = env.ANTHROPIC_API_KEY;
  if (typeof apiKey !== "string" || apiKey === "") {
    return refuse("ANTHROPIC_API_KEY is not set; no call made.");
  }
  const workspaceId = env.ANTHROPIC_WORKSPACE_ID || undefined;
  // Checked here: `fetch` would quote an invalid header value in its own error.
  if (workspaceId !== undefined && !/^[\x21-\x7e]+$/.test(workspaceId)) {
    return refuse("ANTHROPIC_WORKSPACE_ID is not a valid header value; no call made.");
  }
  const entries = [];
  for (const testCase of selected) {
    let answer;
    const complete = anthropicComplete({
      apiKey,
      workspaceId,
      model,
      fetch,
      signal: () => AbortSignal.timeout(abortMs),
      maxTokens: typeof maxTokens === "function" ? maxTokens(testCase) : maxTokens,
      onAnswer: (seen) => {
        answer = seen;
      },
    });
    const started = performance.now();
    const result = await runCase(testCase, complete, model);
    const durationMs = Math.round(performance.now() - started);
    const { outcome, ...fields } = typeof result === "string" ? { outcome: result } : result;
    const stop = stopped?.();
    if (stop) return refuse(stop);
    const numberOrNull = (value) => (typeof value === "number" ? value : null);
    entries.push({
      caseId: testCase.id,
      answeredModel: answer?.answeredModel ?? null,
      stopReason: answer?.stopReason ?? null,
      outcome,
      ...fields,
      durationMs,
      inputTokens: numberOrNull(answer?.inputTokens),
      outputTokens: numberOrNull(answer?.outputTokens),
      costMicroUsd: computedCostMicroUsd(model, answer?.inputTokens, answer?.outputTokens),
    });
    write(`${testCase.id}: ${outcome} in ${durationMs} ms`);
  }
  const summary = {
    provider: "anthropic",
    job,
    requestedModel: model,
    date: new Date().toISOString().slice(0, 10),
    priceSource: "K-0457",
    cases: entries,
    ...costTotals(entries.map((entry) => entry.costMicroUsd)),
  };
  writeFileSync(out, `${JSON.stringify(summary, null, 2)}\n`);
  write("Costs are computed from list price, not billed.");
  write(`Wrote the summary of ${entries.length} cases to ${out}.`);
  return 0;
}
