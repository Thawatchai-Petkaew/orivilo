/**
 * `run-steps-1` (ORV-368 tech notes sections 2, 4, 8 and 9): the paid steps of the run after the
 * form, each step's state, the run's state, offer and progress, and the cost line. Pure: the events,
 * the standing of the nodes and the time all come in as arguments.
 */

import { AI_IMAGE_PRICES } from "../openrouter";
import { estimateRound, LOGO_ROUND_REQUESTS } from "./logo-image";

/** The nine nodes the progress line counts. `identity-frame` is Personality. */
export const RUN_NODES = [
  "positioning",
  "identity-frame",
  "architecture",
  "name",
  "core-idea",
  "logo-type",
  "logo-mark",
  "color",
  "typography",
] as const;
export type RunNodeId = (typeof RUN_NODES)[number];

/**
 * What a node holds, by `node-standing-1` (ORV-362 tech notes section 6). A skip by the person is
 * `person`, `changed` is out of date, and `logo-mark` is `draft` only for a round with at least one
 * picture and no pick.
 */
export type NodeStanding = "none" | "draft" | "person" | "changed";

/** The nodes a person agrees to, which a step can be held for. */
export type RunGate = "positioning" | "core-idea";

export const RUN_STEP_IDS = ["positioning", "brand", "logo"] as const;
export type RunStepId = (typeof RUN_STEP_IDS)[number];

export interface RunStep {
  id: RunStepId;
  fills: readonly RunNodeId[];
  restsOn: readonly RunNodeId[];
  /** The gates a person must agree before the run may start the step: the stop per node. */
  holdFor: readonly RunGate[];
}

export const RUN_STEPS = {
  positioning: { id: "positioning", fills: ["positioning"], restsOn: [], holdFor: [] },
  brand: {
    id: "brand",
    fills: ["identity-frame", "core-idea"],
    restsOn: ["positioning"],
    holdFor: [],
  },
  logo: {
    id: "logo",
    fills: ["logo-mark"],
    // Colour too, so the first round is drawn in the brand's colour (ORV-364).
    restsOn: ["core-idea", "name", "logo-type", "color"],
    holdFor: [],
  },
} as const satisfies Record<RunStepId, RunStep>;

/** How a claimed step ended. */
export const RUN_OUTCOMES = [
  "done",
  "ai-failed",
  "ai-not-configured",
  "ai-rate-limited",
  "ai-spend-cap",
  "failed",
] as const;
export type RunOutcome = (typeof RUN_OUTCOMES)[number];
export type RunReason = Exclude<RunOutcome, "done">;

/** Times are milliseconds since the epoch. `step` is text: a stored step may not be known here. */
export type RunEvent =
  | { kind: "started"; steps: readonly string[]; at: number }
  | { kind: "stopped"; at: number }
  | { kind: "claimed"; id: string; step: string; by: "run" | "person"; at: number }
  | { kind: "ended"; claimId: string; outcome: RunOutcome; retryAt: number | null; at: number };

export interface RunInput {
  /** The events of the newest intake, oldest first. */
  events: readonly RunEvent[];
  standings: Readonly<Record<RunNodeId, NodeStanding>>;
  /** The "value" answer of the form, without which no positioning can be drafted. */
  hasValueAnswer: boolean;
  now: number;
}

/** A claim with no end counts as working while it is younger than this, past the page's 90 s. */
export const RUN_CLAIM_LIVE_MS = 120_000;

export interface RunStepView {
  id: RunStepId;
  state: "filled" | "running" | "failed" | "waiting" | "ready";
  reason: RunReason | null;
  /** Only with `ai-rate-limited`. `reason` and this come with `failed`, and with a `filled` step. */
  retryAt: number | null;
}

type Claim = Extract<RunEvent, { kind: "claimed" }>;
type End = Extract<RunEvent, { kind: "ended" }>;

const claimsOf = (events: readonly RunEvent[]) =>
  events.filter((e): e is Claim => e.kind === "claimed");

const endOf = (events: readonly RunEvent[], claim: Claim) =>
  events.find((e): e is End => e.kind === "ended" && e.claimId === claim.id);

const isLive = (input: RunInput, claim: Claim) =>
  endOf(input.events, claim) === undefined && input.now - claim.at < RUN_CLAIM_LIVE_MS;

const needsValueAnswer = (step: RunStep, input: RunInput) =>
  step.id === "positioning" && !input.hasValueAnswer;

function isWaiting(step: RunStep, input: RunInput): boolean {
  const lacks = (node: RunNodeId) => {
    const is = input.standings[node];
    // With no "value" answer no positioning can come, so what rests on it goes on as after a skip.
    if (is === "none") return !(node === "positioning" && !input.hasValueAnswer);
    return is === "changed";
  };
  return (
    step.restsOn.some(lacks) ||
    step.holdFor.some((gate) => input.standings[gate] !== "person") ||
    needsValueAnswer(step, input)
  );
}

/** Why a claim got nothing: its end's reason, or `failed` for one that went silent. */
function failureOf(input: RunInput, claim: Claim | undefined) {
  if (claim === undefined) return null;
  const end = endOf(input.events, claim);
  if (end?.outcome === "done") return null;
  const reason: RunReason = end?.outcome ?? "failed";
  return { reason, retryAt: end?.outcome === "ai-rate-limited" ? end.retryAt : null };
}

/**
 * The state of one step, first match wins: running, filled, failed, waiting, ready. A filled step
 * carries why its newest claim failed while a node of it is a draft or out of date.
 */
export function runStepStateOf(step: RunStep, input: RunInput): RunStepView {
  const view = (
    state: RunStepView["state"],
    failure: ReturnType<typeof failureOf> = null,
  ): RunStepView => ({
    id: step.id,
    state,
    reason: failure?.reason ?? null,
    retryAt: failure?.retryAt ?? null,
  });

  const claims = claimsOf(input.events).filter((c) => c.step === step.id);
  if (claims.some((c) => isLive(input, c))) return view("running");
  const failure = failureOf(input, claims.at(-1));
  if (step.fills.every((node) => input.standings[node] !== "none")) {
    const theirs = step.fills.every((node) => input.standings[node] === "person");
    return view("filled", theirs ? null : failure);
  }
  if (failure !== null) return view("failed", failure);
  return view(isWaiting(step, input) ? "waiting" : "ready");
}

/** A text number names its job and model; the logo's number comes from `estimateRound`. */
export const RUN_TEXT_ESTIMATES = {
  /** AI reads the form, as today. ADR 0009, inferred, not measured. */
  formRead: { job: "business-read", model: "anthropic/claude-sonnet-5.5", microUsd: 11_000 },
  /** ADR 0009, inferred, not measured. */
  positioning: { job: "positioning-draft", model: "anthropic/claude-sonnet-5.5", microUsd: 10_000 },
  /** ADR 0009, addition of 2026-12-24 (ORV-362), inferred. */
  brand: { job: "brand-draft", model: "anthropic/claude-sonnet-5.5", microUsd: 15_000 },
} as const;

type ImagePrices = Parameters<typeof estimateRound>[2];

export type RunEstimate =
  /** `cents` is `microUsd` rounded up to whole US cents, the number the cost line shows. */
  { ok: true; microUsd: number; cents: number } | { ok: false; reason: "no-price" };

/**
 * The cost of the steps in millionths of a US dollar, each step counted once. `formRead` adds the
 * reading of the form, for the line beside the send button. Fails closed when the logo has no price.
 */
export function runEstimate(
  steps: readonly RunStepId[],
  { formRead = false, prices = AI_IMAGE_PRICES as ImagePrices } = {},
): RunEstimate {
  let microUsd: number = formRead ? RUN_TEXT_ESTIMATES.formRead.microUsd : 0;
  for (const step of new Set(steps)) {
    if (step === "logo") {
      const round = estimateRound("logo-image", LOGO_ROUND_REQUESTS, prices);
      if (!round.ok) return round;
      microUsd += round.microUsd;
    } else {
      microUsd += RUN_TEXT_ESTIMATES[step].microUsd;
    }
  }
  return { ok: true, microUsd, cents: Math.ceil(microUsd / 10_000) };
}

export interface RunView {
  state: "none" | "on" | "stopped" | "ended";
  /** How many events of the run the view was worked out from: the number `readRun` answers. */
  events: number;
  /** `filled` of `total` counts the nodes that hold something. */
  filled: number;
  total: number;
  steps: RunStepView[];
  /** The step the run claims now, if any. */
  next: RunStepId | null;
  /** The steps not yet agreed that would fill something, with their cost. */
  offer: null | { steps: RunStepId[]; microUsd: number; cents: number };
}

export function runViewOf(input: RunInput, prices?: ImagePrices): RunView {
  const steps = RUN_STEP_IDS.map((id) => runStepStateOf(RUN_STEPS[id], input));
  const switches = input.events.filter((e) => e.kind === "started" || e.kind === "stopped");
  const switched = switches.at(-1);
  // What the person agreed to: the steps of the newest `started`, also while the run is stopped.
  const consent = switches.filter((e) => e.kind === "started").at(-1);
  const agreed = steps.filter((s) => consent?.steps.includes(s.id));
  const claims = claimsOf(input.events);
  const byRun = claims.filter((c) => c.by === "run");
  const claimedByRun = (id: RunStepId) => byRun.some((c) => c.step === id);

  const working = byRun.some((c) => isLive(input, c));
  const takes = (s: RunStepView) => s.state === "ready" && !claimedByRun(s.id);
  const free = switched?.kind === "started" && !working;
  const next = free ? (agreed.find(takes)?.id ?? null) : null;
  // The run reads on for its own work only: its live claim, or a step it takes once the person's
  // own live claims are set aside. So a person's draft or draw leaves the state as it was.
  const theirs = new Set<RunEvent>(claims.filter((c) => c.by === "person" && isLive(input, c)));
  const before = { ...input, events: input.events.filter((e) => !theirs.has(e)) };
  const on = working || agreed.some((s) => takes(runStepStateOf(RUN_STEPS[s.id], before)));

  let state: RunView["state"] = "none";
  if (switched?.kind === "stopped") state = "stopped";
  else if (switched !== undefined) state = on ? "on" : "ended";

  const offered = steps
    .filter(
      (s) =>
        !agreed.includes(s) &&
        (s.state === "ready" || s.state === "waiting") &&
        !claimedByRun(s.id) &&
        !needsValueAnswer(RUN_STEPS[s.id], input),
    )
    .map((s) => s.id);
  const cost = runEstimate(offered, { prices });

  return {
    state,
    events: input.events.length,
    filled: RUN_NODES.filter((node) => input.standings[node] !== "none").length,
    total: RUN_NODES.length,
    steps,
    next,
    offer:
      offered.length > 0 && cost.ok
        ? { steps: offered, microUsd: cost.microUsd, cents: cost.cents }
        : null,
  };
}
