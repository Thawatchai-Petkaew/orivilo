/**
 * `run-steps-1` (ORV-368 tech notes sections 2, 4, 8 and 9): the paid steps of the run after the
 * form, each step's state, the run's state, offer and progress, and the cost line. Pure: the events,
 * the standing of the nodes and the time all come in as arguments.
 */

import { AI_IMAGE_PRICES } from "../openrouter";
import { estimateRound, LOGO_ROUND_REQUESTS } from "./logo-image";

/** The ten nodes the progress line counts. `identity-frame` is Personality, `verbal` the words. */
export const RUN_NODES = [
  "positioning",
  "identity-frame",
  "architecture",
  "name",
  "core-idea",
  "verbal",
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

export const RUN_STEP_IDS = ["positioning", "brand", "verbal", "color", "logo"] as const;
export type RunStepId = (typeof RUN_STEP_IDS)[number];

export interface RunStep {
  id: RunStepId;
  fills: readonly RunNodeId[];
  restsOn: readonly RunNodeId[];
  /** Of `restsOn`, what the run alone waits for: it holds back no person's own press. */
  runOnly?: readonly RunNodeId[];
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
  verbal: {
    id: "verbal",
    fills: ["verbal"],
    // The door asks for both, given, skipped or drafted (ORV-376 tech notes section 8). No step
    // and no other node rests on the words, so when it fails colour and logo go on.
    restsOn: ["identity-frame", "core-idea"],
    holdFor: [],
  },
  color: {
    id: "color",
    fills: ["color"],
    // A personality is what a colour draft needs; with no core idea the person may still ask
    // (ORV-363 spec row 1).
    restsOn: ["identity-frame", "core-idea"],
    runOnly: ["core-idea"],
    holdFor: [],
  },
  logo: {
    id: "logo",
    fills: ["logo-mark"],
    // Colour too, so the first round of the run is drawn in the brand's colour (ORV-364). A person
    // may draw without it: in black on white, or in the picked colour that stands.
    restsOn: ["core-idea", "name", "logo-type", "color"],
    runOnly: ["color"],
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
  /** How many events the run has, where `events` holds only the ones that decide (review SEC-1). */
  count?: number;
  /** Nodes marked out of date that hold nothing back: the person's own answer stands (review R1). */
  kept?: ReadonlySet<RunNodeId>;
  /** Empty nodes that no step and no draft value can fill, as the answers are now (review S2). */
  never?: ReadonlySet<RunNodeId>;
  /**
   * Nodes whose value fixed rules made, which is not the result of a step the run agreed to and has
   * not finished trying (`standingForRun`). Colour alone (ORV-363 row 8).
   */
  byRules?: ReadonlySet<RunNodeId>;
  /** When what a node holds was saved, the person's answer or a draft, whichever is newer. */
  savedAt?: Partial<Record<RunNodeId, number>>;
}

/** A claim with no end counts as working while it is younger than this, past the page's `maxDuration`. */
export const RUN_CLAIM_LIVE_MS = 120_000;

export interface RunStepView {
  id: RunStepId;
  state: "filled" | "running" | "failed" | "waiting" | "ready";
  reason: RunReason | null;
  /**
   * When a new try can work again, with `ai-rate-limited` and `ai-spend-cap` only and only while that
   * time is ahead (ORV-374 D32): from then on the reason reads `failed`. `reason` and this come with
   * `failed`, and with a `filled` step.
   */
  retryAt: number | null;
  /**
   * What the step rests on is missing or out of date, so no press of it is taken now, also where it
   * failed (ORV-374 D31): the screen says it waits for an earlier step instead of offering a try.
   */
  held: boolean;
}

type Claim = Extract<RunEvent, { kind: "claimed" }>;
type End = Extract<RunEvent, { kind: "ended" }>;

const claimsOf = (events: readonly RunEvent[]) =>
  events.filter((e): e is Claim => e.kind === "claimed");

type Ends = ReadonlyMap<string, End>;

/** Each claim's end by its id, found in one pass: the view never walks the events once per claim. */
const endsOf = (events: readonly RunEvent[]): Ends => {
  const ends = new Map<string, End>();
  for (const event of events) {
    if (event.kind === "ended" && !ends.has(event.claimId)) ends.set(event.claimId, event);
  }
  return ends;
};

const isLive = (ends: Ends, now: number, claim: Claim) =>
  !ends.has(claim.id) && now - claim.at < RUN_CLAIM_LIVE_MS;

/**
 * `draft-again-1` (ORV-381, ADR 0031): whether a door may pay for what is stored already. True only
 * while the newest claim of the step is live and a person's, so the run never pays twice.
 */
export function paysAgain(
  step: RunStepId,
  run: { events: readonly RunEvent[]; now: number },
): boolean {
  const newest = claimsOf(run.events)
    .filter((claim) => claim.step === step)
    .at(-1);
  return newest?.by === "person" && isLive(endsOf(run.events), run.now, newest);
}

/** Whether a node of the step holds an answer or a draft saved after the claim. */
const savedSince = (step: RunStep, input: RunInput, claim: Claim): boolean =>
  step.fills.some((node) => (input.savedAt?.[node] ?? -Infinity) > claim.at);

const needsValueAnswer = (step: RunStep, input: RunInput) =>
  step.id === "positioning" && !input.hasValueAnswer;

/**
 * A node's standing as the run reads it. A value fixed rules made reads as `none` while the run's
 * consent holds the step that fills the node and the newest claim of that step, whoever made it, has
 * not ended or gone silent. The board and the progress count keep the node's own standing.
 */
function standingForRun(input: RunInput, node: RunNodeId): NodeStanding {
  const own = input.standings[node];
  if (input.byRules?.has(node) !== true) return own;
  const step = RUN_STEP_IDS.find((id) =>
    (RUN_STEPS[id].fills as readonly RunNodeId[]).includes(node),
  );
  const consent = input.events.filter((e) => e.kind === "started").at(-1);
  if (step === undefined || consent?.steps.includes(step) !== true) return own;
  const claim = claimsOf(input.events)
    .filter((c) => c.step === step)
    .at(-1);
  const over = claim !== undefined && !isLive(endsOf(input.events), input.now, claim);
  return over ? own : "none";
}

/** Whether a node a step rests on holds nothing it can work with. */
function lacks(input: RunInput, node: RunNodeId): boolean {
  const is = standingForRun(input, node);
  // With no "value" answer no positioning can come, so what rests on it goes on as after a skip.
  if (is === "none") return !(node === "positioning" && !input.hasValueAnswer);
  return is === "changed" && input.kept?.has(node) !== true;
}

const isWaiting = (step: RunStep, input: RunInput): boolean =>
  step.restsOn.some((node) => lacks(input, node)) ||
  step.holdFor.some((gate) => input.standings[gate] !== "person") ||
  needsValueAnswer(step, input);

/**
 * Whether what the step rests on keeps a person's press from being taken. A step the person holds
 * the run from (`holdFor`) is theirs to press, and what the run alone waits for (`runOnly`) holds
 * nothing here.
 */
const holdsPress = (step: RunStep, input: RunInput): boolean => {
  const restsOn = step.restsOn.filter((node) => step.runOnly?.includes(node) !== true);
  return step.holdFor.length === 0 && isWaiting({ ...step, restsOn }, input);
};

/**
 * Whether the step is not offered now: it is running, or what it rests on is missing or out of date
 * (`holdsPress`), whatever its own nodes hold.
 */
export function runStepHeld(step: RunStep, input: RunInput): boolean {
  const { state, held } = runStepStateOf(step, input);
  return state === "running" || held;
}

/** Bangkok has no summer time: seven hours ahead of UTC all year. */
const BANGKOK_AHEAD_MS = 7 * 60 * 60 * 1000;

/** 00:00 in Bangkok on the first of the month after `at`: when the spend cap counts anew. */
function nextBangkokMonth(at: number): number {
  const there = new Date(at + BANGKOK_AHEAD_MS);
  return Date.UTC(there.getUTCFullYear(), there.getUTCMonth() + 1, 1) - BANGKOK_AHEAD_MS;
}

/**
 * Why a claim got nothing: its end's reason, or `failed` for one that went silent. A limit and a
 * used-up budget carry the time they end, worked out on each read; once it has passed they are a
 * plain `failed`.
 */
function failureOf(ends: Ends, claim: Claim | undefined, now: number) {
  if (claim === undefined) return null;
  const end = ends.get(claim.id);
  if (end?.outcome === "done") return null;
  const reason: RunReason = end?.outcome ?? "failed";
  let retryAt: number | null = null;
  if (end?.outcome === "ai-rate-limited") retryAt = end.retryAt;
  if (end?.outcome === "ai-spend-cap") retryAt = nextBangkokMonth(end.at);
  if (retryAt !== null && retryAt <= now) return { reason: "failed" as const, retryAt: null };
  return { reason, retryAt };
}

/**
 * The state of one step, first match wins: running, filled, failed, waiting, ready. A filled step
 * carries why its newest claim failed while a node of it is a draft, out of date or made by rules,
 * and always when that claim was the person's own press (ORV-363 row 6), until an answer or a draft
 * newer than the press stands (ORV-381).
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
    held: state !== "running" && holdsPress(step, input),
  });

  const claims = claimsOf(input.events).filter((c) => c.step === step.id);
  const ends = endsOf(input.events);
  if (claims.some((c) => isLive(ends, input.now, c))) return view("running");
  const newest = claims.at(-1);
  const failure = failureOf(ends, newest, input.now);
  if (step.fills.every((node) => standingForRun(input, node) !== "none")) {
    const settled =
      newest?.by === "person"
        ? savedSince(step, input, newest)
        : step.fills.every(
            (node) => input.standings[node] === "person" && input.byRules?.has(node) !== true,
          );
    return view("filled", settled ? null : failure);
  }
  if (failure !== null) return view("failed", failure);
  return view(isWaiting(step, input) ? "waiting" : "ready");
}

/**
 * The input once the steps of `claims` have filled their nodes: an empty node, and one out of date
 * that holds something back, holds a draft.
 */
function landed(input: RunInput, claims: ReadonlySet<Claim>): RunInput {
  const standings = { ...input.standings };
  for (const claim of claims) {
    const step = RUN_STEP_IDS.find((id) => id === claim.step);
    if (step === undefined) continue;
    for (const node of RUN_STEPS[step].fills) {
      if (standings[node] === "none" || lacks(input, node)) standings[node] = "draft";
    }
  }
  return { ...input, standings };
}

/** A text number names its job and model; the logo's number comes from `estimateRound`. */
export const RUN_TEXT_ESTIMATES = {
  /** AI reads the form, as today. ADR 0009, inferred, not measured. */
  formRead: { job: "business-read", model: "anthropic/claude-sonnet-5.5", microUsd: 11_000 },
  /** ADR 0009, inferred, not measured. */
  positioning: { job: "positioning-draft", model: "anthropic/claude-sonnet-5.5", microUsd: 10_000 },
  /** ADR 0009, addition of 2026-12-24 (ORV-362), inferred. */
  brand: { job: "brand-draft", model: "anthropic/claude-sonnet-5.5", microUsd: 15_000 },
  /** ADR 0009, addition of 2026-12-24 (ORV-363), inferred. */
  color: { job: "color-draft", model: "anthropic/claude-sonnet-5.5", microUsd: 15_000 },
  /** ADR 0009, addition of 2026-12-24 (ORV-376), worked out and not measured. */
  verbal: { job: "verbal-draft", model: "anthropic/claude-sonnet-5.5", microUsd: 20_000 },
} as const;

type ImagePrices = Parameters<typeof estimateRound>[2];

export type RunEstimate =
  /** `cents` is `microUsd` rounded up to whole US cents, the number the cost line shows. */
  { ok: true; microUsd: number; cents: number } | { ok: false; reason: "no-price" };

/**
 * Millionths of a US dollar as whole US cents, rounded up: the one rounding of a cost a person
 * reads, so no line says less than the spend cap counts.
 */
export const centsRoundedUp = (microUsd: number): number => Math.ceil(microUsd / 10_000);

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
  return { ok: true, microUsd, cents: centsRoundedUp(microUsd) };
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
  /**
   * The step the person asked for that is being made now, else null (ORV-374 D24): where the run
   * has ended or never began, the board says what is being made in place of the next step.
   */
  asked: RunStepId | null;
  /**
   * The steps not yet agreed that would fill something, and each agreed step one of them sets free,
   * with their cost. None while the run is stopped: go on comes first, so a press on an offer never
   * lifts a stop.
   */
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

  const ends = endsOf(input.events);
  const working = byRun.some((c) => isLive(ends, input.now, c));
  const takes = (s: RunStepView) => s.state === "ready" && !claimedByRun(s.id);
  const free = switched?.kind === "started" && !working;
  const next = free ? (agreed.find(takes)?.id ?? null) : null;
  // The run reads on for its own work only: its live claim, a step it takes once the person's own
  // live claims are set aside, or one it takes once their steps have landed (ORV-374 F1). So a
  // person's draft or draw with no agreed step left after it leaves the state as it was.
  const theirs = new Set<Claim>(
    claims.filter((c) => c.by === "person" && isLive(ends, input.now, c)),
  );
  const before: RunInput = {
    ...input,
    events: input.events.filter((e) => !theirs.has(e as Claim)),
    // A rules' colour under the person's own try is not the run's to draft, however the try ends.
    ...([...theirs].some((c) => c.step === "color") ? { byRules: new Set<RunNodeId>() } : {}),
  };
  const couldTake = (world: RunInput) =>
    agreed.some((s) => takes(runStepStateOf(RUN_STEPS[s.id], world)));
  const on = working || couldTake(before) || (theirs.size > 0 && couldTake(landed(before, theirs)));

  let state: RunView["state"] = "none";
  if (switched?.kind === "stopped") state = "stopped";
  else if (switched !== undefined) state = on ? "on" : "ended";

  // In run order, so a step is in the offer when what it waits for is filled by one before it, or by
  // a step under way (review S2). A node no step fills is a draft value once the answers allow one.
  const fills = new Set<RunNodeId>(
    steps.filter((s) => s.state === "running").flatMap((s) => RUN_STEPS[s.id].fills),
  );
  const offered: RunStepId[] = [];
  // What the offered steps fill: an agreed step that waits for one of these is paid by the press too.
  const bought = new Set<RunNodeId>();
  for (const s of state === "stopped" ? [] : steps) {
    const step = RUN_STEPS[s.id];
    const setFree =
      s.state === "waiting" && step.restsOn.some((node) => lacks(input, node) && bought.has(node));
    const open =
      (!agreed.includes(s) || setFree) &&
      (s.state === "ready" || s.state === "waiting") &&
      !claimedByRun(s.id) &&
      !needsValueAnswer(step, input);
    const reachable = step.restsOn.every(
      (node) =>
        !lacks(input, node) ||
        fills.has(node) ||
        (!RUN_STEP_IDS.some((id) => (RUN_STEPS[id].fills as readonly RunNodeId[]).includes(node)) &&
          input.never?.has(node) !== true),
    );
    if (!open || !reachable) continue;
    offered.push(s.id);
    for (const node of step.fills) {
      fills.add(node);
      bought.add(node);
    }
  }
  const cost = runEstimate(offered, { prices });
  const asked = RUN_STEP_IDS.find((id) =>
    claims.some((c) => c.step === id && c.by === "person" && isLive(ends, input.now, c)),
  );

  return {
    state,
    events: input.count ?? input.events.length,
    filled: RUN_NODES.filter((node) => input.standings[node] !== "none").length,
    total: RUN_NODES.length,
    steps,
    next,
    asked: asked ?? null,
    offer:
      offered.length > 0 && cost.ok
        ? { steps: offered, microUsd: cost.microUsd, cents: cost.cents }
        : null,
  };
}
