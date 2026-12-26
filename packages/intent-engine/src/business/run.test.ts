import { describe, expect, it } from "vitest";
import { AI_IMAGE_PRICES, AI_MODELS } from "../openrouter";
import {
  type NodeStanding,
  RUN_CLAIM_LIVE_MS,
  RUN_NODES,
  RUN_OUTCOMES,
  RUN_STEP_IDS,
  RUN_STEPS,
  RUN_TEXT_ESTIMATES,
  type RunEvent,
  runEstimate,
  type RunInput,
  type RunNodeId,
  type RunOutcome,
  type RunStepId,
  runStepStateOf,
  runViewOf,
} from "./run";

const NOW = 1_000_000_000;

type Standings = Partial<Record<RunNodeId, NodeStanding>>;

const standings = (some: Standings = {}): RunInput["standings"] => ({
  ...(Object.fromEntries(RUN_NODES.map((n) => [n, "none"])) as Record<RunNodeId, NodeStanding>),
  ...some,
});

const input = (
  over: { events?: RunEvent[]; nodes?: Standings; hasValueAnswer?: boolean; now?: number } = {},
): RunInput => ({
  events: over.events ?? [],
  standings: standings(over.nodes),
  hasValueAnswer: over.hasValueAnswer ?? true,
  now: over.now ?? NOW,
});

const started = (steps: string[] = [...RUN_STEP_IDS]): RunEvent => ({
  kind: "started",
  steps,
  at: 1,
});
const stopped: RunEvent = { kind: "stopped", at: 2 };
const claimed = (
  step: string,
  over: { id?: string; by?: "run" | "person"; at?: number } = {},
): RunEvent => ({
  kind: "claimed",
  id: over.id ?? `claim-${step}`,
  step,
  by: over.by ?? "run",
  at: over.at ?? NOW - 1_000,
});
const ended = (
  step: string,
  outcome: RunOutcome,
  over: { claimId?: string; retryAt?: number } = {},
): RunEvent => ({
  kind: "ended",
  claimId: over.claimId ?? `claim-${step}`,
  outcome,
  retryAt: over.retryAt ?? null,
  at: NOW - 500,
});

/** What the board holds after each step, rule-made nodes included. */
const AFTER_POSITIONING: Standings = {
  positioning: "draft",
  architecture: "draft",
  name: "draft",
  "logo-type": "draft",
};
const AFTER_BRAND: Standings = {
  ...AFTER_POSITIONING,
  "identity-frame": "draft",
  "core-idea": "draft",
  color: "draft",
  typography: "draft",
};
const AFTER_LOGO: Standings = { ...AFTER_BRAND, "logo-mark": "draft" };

const stateOf = (i: RunInput, id: RunStepId) => runViewOf(i).steps.find((s) => s.id === id);

/** For the every-order test, which walks every world six events deep. */
const HEAVY_TIMEOUT = 60_000;

describe("run-steps-1", () => {
  it("is the closed list of three paid steps in run order, with no step held", () => {
    expect(RUN_STEP_IDS).toEqual(["positioning", "brand", "logo"]);
    expect(RUN_STEP_IDS.map((id) => RUN_STEPS[id])).toEqual([
      { id: "positioning", fills: ["positioning"], restsOn: [], holdFor: [] },
      {
        id: "brand",
        fills: ["identity-frame", "core-idea"],
        restsOn: ["positioning"],
        holdFor: [],
      },
      {
        id: "logo",
        fills: ["logo-mark"],
        restsOn: ["core-idea", "name", "logo-type"],
        holdFor: [],
      },
    ]);
  });

  it("counts nine nodes and six outcomes", () => {
    expect(RUN_NODES).toEqual([
      "positioning",
      "identity-frame",
      "architecture",
      "name",
      "core-idea",
      "logo-type",
      "logo-mark",
      "color",
      "typography",
    ]);
    expect(RUN_OUTCOMES).toEqual([
      "done",
      "ai-failed",
      "ai-not-configured",
      "ai-rate-limited",
      "ai-spend-cap",
      "failed",
    ]);
  });
});

describe("step states", () => {
  it("filled: every node the step fills holds something, and not only one of them", () => {
    expect(stateOf(input({ nodes: AFTER_BRAND }), "brand")?.state).toBe("filled");
    for (const one of ["identity-frame", "core-idea"] as const) {
      const nodes: Standings = { ...AFTER_POSITIONING, [one]: "person" };
      expect(stateOf(input({ nodes }), "brand")?.state).toBe("ready");
    }
  });

  it.each(["draft", "person", "changed"] as const)("filled: a node that is %s", (is) => {
    expect(stateOf(input({ nodes: { positioning: is } }), "positioning")?.state).toBe("filled");
  });

  const FILLED = { positioning: AFTER_POSITIONING, brand: AFTER_BRAND, logo: AFTER_LOGO };

  it.each(RUN_STEP_IDS.flatMap((id) => [[id, "run"] as const, [id, "person"] as const]))(
    "running wins over filled: %s claimed by the %s, until the claim ends",
    (id, by) => {
      const events = [claimed(id, { by })];
      expect(stateOf(input({ nodes: FILLED[id], events }), id)).toEqual({
        id,
        state: "running",
        reason: null,
        retryAt: null,
        held: false,
      });
      const over = [...events, ended(id, "done")];
      expect(stateOf(input({ nodes: FILLED[id], events: over }), id)?.state).toBe("filled");
    },
  );

  it.each(["draft", "changed"] as const)(
    "filled: carries the reason and retry time of a failed claim while a node is %s",
    (is) => {
      const events = [claimed("brand"), ended("brand", "ai-rate-limited", { retryAt: NOW + 5 })];
      for (const one of ["identity-frame", "core-idea"] as const) {
        const nodes: Standings = { ...AFTER_POSITIONING, "identity-frame": "person" };
        nodes["core-idea"] = "person";
        nodes[one] = is;
        expect(stateOf(input({ nodes, events }), "brand")).toEqual({
          id: "brand",
          state: "filled",
          reason: "ai-rate-limited",
          retryAt: NOW + 5,
          held: false,
        });
      }
    },
  );

  it("filled: no reason when every node it fills is the person's own", () => {
    const events = [claimed("brand"), ended("brand", "ai-failed")];
    const nodes: Standings = { "identity-frame": "person", "core-idea": "person" };
    expect(stateOf(input({ nodes, events }), "brand")).toEqual({
      id: "brand",
      state: "filled",
      reason: null,
      retryAt: null,
      held: true,
    });
  });

  it("filled: a silent claim past 120 s reads as `failed`, and a done one as nothing", () => {
    const nodes = AFTER_POSITIONING;
    const silent = [claimed("positioning", { at: NOW - RUN_CLAIM_LIVE_MS })];
    expect(stateOf(input({ nodes, events: silent }), "positioning")).toMatchObject({
      state: "filled",
      reason: "failed",
    });
    const done = [claimed("positioning"), ended("positioning", "done")];
    expect(stateOf(input({ nodes, events: done }), "positioning")?.reason).toBeNull();
  });

  it("filled: the newest claim decides the reason", () => {
    const events = [
      claimed("positioning", { id: "a" }),
      ended("positioning", "ai-failed", { claimId: "a" }),
      claimed("positioning", { id: "b", by: "person" }),
      ended("positioning", "done", { claimId: "b" }),
    ];
    const nodes = AFTER_POSITIONING;
    expect(stateOf(input({ nodes, events }), "positioning")?.reason).toBeNull();
  });

  it("running: a claim younger than 120 s with no end", () => {
    expect(RUN_CLAIM_LIVE_MS).toBe(120_000);
    const at = (age: number) =>
      stateOf(input({ events: [claimed("positioning", { at: NOW - age })] }), "positioning");
    expect(at(119_999)?.state).toBe("running");
    expect(at(120_000)).toEqual({
      id: "positioning",
      state: "failed",
      reason: "failed",
      retryAt: null,
      held: false,
    });
  });

  it.each(RUN_OUTCOMES.filter((o) => o !== "done"))("failed: ended with %s", (outcome) => {
    const events = [claimed("positioning"), ended("positioning", outcome)];
    expect(stateOf(input({ events }), "positioning")).toMatchObject({
      state: "failed",
      reason: outcome,
    });
  });

  it("failed: the retry time comes with the rate limit only", () => {
    const at = (outcome: RunOutcome) =>
      stateOf(
        input({
          events: [claimed("positioning"), ended("positioning", outcome, { retryAt: NOW + 5 })],
        }),
        "positioning",
      )?.retryAt;
    expect(at("ai-rate-limited")).toBe(NOW + 5);
    expect(at("ai-failed")).toBeNull();
  });

  it("failed: the newest claim decides, in both directions", () => {
    const first = [
      claimed("positioning", { id: "a" }),
      ended("positioning", "ai-failed", { claimId: "a" }),
    ];
    const again = claimed("positioning", { id: "b", by: "person" });
    expect(stateOf(input({ events: [...first, again] }), "positioning")?.state).toBe("running");
    const done = ended("positioning", "done", { claimId: "b" });
    expect(stateOf(input({ events: [...first, again, done] }), "positioning")?.state).toBe("ready");
  });

  it("an end belongs to its own claim", () => {
    const events = [claimed("positioning", { id: "a" }), ended("brand", "ai-failed")];
    expect(stateOf(input({ events }), "positioning")?.state).toBe("running");
  });

  it.each([
    ["brand", "positioning"],
    ["logo", "core-idea"],
    ["logo", "name"],
    ["logo", "logo-type"],
  ] as const)("waiting: %s with %s empty or out of date", (step, node) => {
    for (const is of ["none", "changed"] as const) {
      const nodes: Standings = { ...AFTER_BRAND, [node]: is };
      if (step === "brand") {
        nodes["identity-frame"] = "none";
        nodes["core-idea"] = "none";
      }
      expect(stateOf(input({ nodes }), step)?.state).toBe("waiting");
    }
    const nodes: Standings = { ...AFTER_BRAND, [node]: "person" };
    if (step === "brand") nodes["core-idea"] = "none";
    expect(stateOf(input({ nodes }), step)?.state).toBe("ready");
  });

  it.each(["positioning", "core-idea"] as const)(
    "waiting: a gate in holdFor (%s) that the person has not agreed",
    (gate) => {
      const held = { ...RUN_STEPS.logo, holdFor: [gate] };
      const at = (is: NodeStanding) =>
        runStepStateOf(held, input({ nodes: { ...AFTER_BRAND, [gate]: is } })).state;
      expect(at("none")).toBe("waiting");
      expect(at("draft")).toBe("waiting");
      expect(at("changed")).toBe("waiting");
      expect(at("person")).toBe("ready");
    },
  );

  it("waiting: positioning with no value answer, and brand goes on as after a skip", () => {
    const i = input({ hasValueAnswer: false, events: [started()] });
    expect(stateOf(i, "positioning")?.state).toBe("waiting");
    expect(stateOf(i, "brand")?.state).toBe("ready");
    expect(runViewOf(i).next).toBe("brand");
  });

  it("with a value answer brand waits for positioning", () => {
    expect(stateOf(input(), "brand")?.state).toBe("waiting");
  });

  it("with no value answer a positioning that is out of date still holds brand", () => {
    const i = input({ hasValueAnswer: false, nodes: { positioning: "changed" } });
    expect(stateOf(i, "brand")?.state).toBe("waiting");
  });
});

describe("the run", () => {
  it.each([
    ["nothing", {}, "positioning"],
    ["positioning", AFTER_POSITIONING, "brand"],
    ["brand", AFTER_BRAND, "logo"],
  ] as const)("row 2: after %s the next step is %s", (_after, nodes, next) => {
    const view = runViewOf(input({ events: [started()], nodes }));
    expect(view.next).toBe(next);
    expect(view.state).toBe("on");
  });

  it("row 2: no step while a step of the run is running", () => {
    const nodes = { "core-idea": "person", name: "person", "logo-type": "person" } as const;
    const view = runViewOf(input({ events: [started(), claimed("positioning")], nodes }));
    expect(view.next).toBeNull();
    expect(view.state).toBe("on");
  });

  it("a person's own press on one step does not hold back another", () => {
    const events = [started(), claimed("positioning", { by: "person" })];
    const nodes = { "core-idea": "person", name: "person", "logo-type": "person" } as const;
    expect(runViewOf(input({ events, nodes })).next).toBe("logo");
  });

  it("row 5: a step the run claimed is never named again", () => {
    const events = [started(), claimed("positioning"), ended("positioning", "done")];
    const view = runViewOf(input({ events }));
    expect(view.next).toBeNull();
    expect(view.state).toBe("ended");
  });

  it("row 7: a failed step does not stop the others, and the nodes beside it stay filled", () => {
    const events = [started(), claimed("brand"), ended("brand", "ai-spend-cap")];
    const alone = runViewOf(input({ events, nodes: AFTER_POSITIONING }));
    expect(alone.steps.map((s) => s.state)).toEqual(["filled", "failed", "waiting"]);
    expect(alone.filled).toBe(4);
    expect(alone.state).toBe("ended");
    const nodes: Standings = { ...AFTER_POSITIONING, "core-idea": "person" };
    expect(runViewOf(input({ events, nodes })).next).toBe("logo");
  });

  it("takes only the steps of the newest started event", () => {
    const events = [started(["positioning"])];
    const view = runViewOf(input({ events, nodes: AFTER_POSITIONING }));
    expect(view.next).toBeNull();
    expect(view.state).toBe("ended");
    expect(
      runViewOf(input({ events: [...events, started()], nodes: AFTER_POSITIONING })).next,
    ).toBe("brand");
  });

  it("row 4: none, stopped, and on again", () => {
    expect(runViewOf(input())).toMatchObject({ state: "none", next: null });
    expect(runViewOf(input({ events: [started(), stopped] }))).toMatchObject({
      state: "stopped",
      next: null,
    });
    expect(runViewOf(input({ events: [started(), stopped, started()] }))).toMatchObject({
      state: "on",
      next: "positioning",
    });
  });

  it("row 4: a stop leaves the step under way running", () => {
    const events = [started(), claimed("positioning"), stopped];
    expect(stateOf(input({ events }), "positioning")?.state).toBe("running");
  });

  it("is ended when every step is filled", () => {
    const view = runViewOf(input({ events: [started()], nodes: AFTER_LOGO }));
    expect(view).toMatchObject({ state: "ended", next: null, offer: null });
  });

  it.each([
    [{}, 0],
    [AFTER_POSITIONING, 4],
    [AFTER_LOGO, 9],
    [{ positioning: "person", name: "changed" }, 2],
  ] as const)("counts the filled nodes of nine (%#)", (nodes, filled) => {
    expect(runViewOf(input({ nodes }))).toMatchObject({ filled, total: 9 });
  });
});

describe("the offer", () => {
  it("row 12: a project with no run is offered every step, with the cost and no form reading", () => {
    expect(runViewOf(input()).offer).toEqual({
      steps: ["positioning", "brand", "logo"],
      microUsd: 238_600,
      cents: 24,
    });
  });

  it("row 12: offers nothing the person has already agreed to", () => {
    expect(runViewOf(input({ events: [started()] })).offer).toBeNull();
    expect(runViewOf(input({ events: [started(), stopped] })).offer).toBeNull();
  });

  // Review SEC-3: go on comes first, so a press on an offer never lifts a stop.
  it("has no offer while the run is stopped, whatever its consent leaves out", () => {
    const events = [started(["positioning", "brand"]), stopped];
    expect(runViewOf(input({ events, nodes: AFTER_BRAND }))).toMatchObject({
      state: "stopped",
      offer: null,
    });
    // Once it goes on, the step the consent leaves out is offered.
    const on = [...events, started(["positioning", "brand"])];
    expect(runViewOf(input({ events: on, nodes: AFTER_BRAND })).offer?.steps).toEqual(["logo"]);
  });

  it("row 12: leaves out what is filled, running, failed or already claimed by the run", () => {
    expect(runViewOf(input({ nodes: AFTER_POSITIONING })).offer?.steps).toEqual(["brand", "logo"]);
    const by = "person" as const;
    const running = [claimed("positioning", { by })];
    expect(runViewOf(input({ events: running })).offer?.steps).toEqual(["brand", "logo"]);
    // What waits for a positioning no offered step will fill is not offered (review S2).
    const failed = [...running, ended("positioning", "ai-failed")];
    expect(runViewOf(input({ events: failed })).offer).toBeNull();
    const nodes = AFTER_POSITIONING;
    expect(runViewOf(input({ events: failed, nodes })).offer?.steps).toEqual(["brand", "logo"]);
    const ran = [claimed("positioning"), ended("positioning", "done")];
    expect(runViewOf(input({ events: ran, nodes })).offer?.steps).toEqual(["brand", "logo"]);
  });

  it("row 12: leaves out a positioning that cannot be drafted", () => {
    expect(runViewOf(input({ hasValueAnswer: false })).offer?.steps).toEqual(["brand", "logo"]);
  });

  it("row 12: a step added after `started` is offered and never taken by itself", () => {
    const events = [started(["positioning", "brand"])];
    const view = runViewOf(input({ events, nodes: AFTER_BRAND }));
    expect(view.offer).toEqual({ steps: ["logo"], microUsd: 213_600, cents: 22 });
    expect(view.next).toBeNull();
  });

  it("is null when the logo has no price for the pinned model", () => {
    const prices = { "logo-image": { ...AI_IMAGE_PRICES["logo-image"], model: "other/model" } };
    expect(runViewOf(input(), prices).offer).toBeNull();
  });
});

describe("runEstimate", () => {
  it("row 1: the four parts give 249,600 and about US$0.25", () => {
    expect(RUN_TEXT_ESTIMATES.formRead.microUsd).toBe(11_000);
    expect(RUN_TEXT_ESTIMATES.positioning.microUsd).toBe(10_000);
    expect(RUN_TEXT_ESTIMATES.brand.microUsd).toBe(15_000);
    expect(runEstimate(["logo"])).toEqual({ ok: true, microUsd: 213_600, cents: 22 });
    expect(runEstimate(RUN_STEP_IDS, { formRead: true })).toEqual({
      ok: true,
      microUsd: 249_600,
      cents: 25,
    });
  });

  it("counts a step once, and nothing for no step", () => {
    expect(runEstimate(["brand", "brand"])).toEqual({ ok: true, microUsd: 15_000, cents: 2 });
    expect(runEstimate([])).toEqual({ ok: true, microUsd: 0, cents: 0 });
  });

  it("refuses a logo with no price for the pin, and only a logo", () => {
    expect(runEstimate(["logo"], { prices: {} })).toEqual({ ok: false, reason: "no-price" });
    expect(runEstimate(["brand"], { prices: {} })).toMatchObject({ ok: true });
  });

  // Row 1: a text number whose model is not the pin fails here.
  it.each(Object.entries(RUN_TEXT_ESTIMATES))("the %s number names the pin", (_name, estimate) => {
    expect(AI_MODELS[estimate.job]).toBe(estimate.model);
  });
});

describe("the number of events", () => {
  it("is the number of events given, the one `readRun` answers", () => {
    expect(runViewOf(input()).events).toBe(0);
    expect(runViewOf(input({ events: [started(), claimed("positioning")] })).events).toBe(2);
  });
});

// The readers of a step's state, with a filled step that is made again (the order of 2026-12-24).
describe("a filled step made again", () => {
  const person = claimed("brand", { id: "again", by: "person" });
  const failed = ended("brand", "ai-failed", { claimId: "again" });

  it("leaves an ended run ended while the person makes it again, and the step running", () => {
    const view = runViewOf(input({ events: [started(), person], nodes: AFTER_LOGO }));
    expect(view).toMatchObject({ state: "ended", next: null, offer: null, filled: 9 });
    expect(view.steps.find((s) => s.id === "brand")?.state).toBe("running");
  });

  // ORV-374 F1: the run draws the logos once the person's own try lands, so Stop has to stay.
  it("is on while the person tries the failed step, when the run has a step to take after it", () => {
    const byRun = [started(), claimed("brand"), ended("brand", "ai-failed")];
    const nodes = AFTER_POSITIONING;
    // With no stop at all, and after a stop and "go on".
    for (const events of [
      [...byRun, person],
      [...byRun, stopped, person, started()],
    ]) {
      const view = runViewOf(input({ events, nodes }));
      expect(view).toMatchObject({ state: "on", next: null, asked: "brand" });
      expect(view.steps.find((s) => s.id === "brand")?.state).toBe("running");
    }
    // What the person's own step then gives the run is its own work again.
    const after = [...byRun, person, ended("brand", "done", { claimId: "again" })];
    expect(runViewOf(input({ events: after, nodes: AFTER_BRAND }))).toMatchObject({
      state: "on",
      next: "logo",
    });
    // A try that gives nothing leaves the run with nothing to take.
    expect(runViewOf(input({ events: [...byRun, person, failed], nodes }))).toMatchObject({
      state: "ended",
      next: null,
    });
  });

  it("is ended while the person tries a step with no agreed step left after it", () => {
    const byRun = [claimed("brand"), ended("brand", "ai-failed")];
    for (const events of [
      [started(["positioning", "brand"]), ...byRun, person],
      [started(), ...byRun, claimed("logo"), ended("logo", "ai-failed"), person],
    ]) {
      expect(runViewOf(input({ events, nodes: AFTER_POSITIONING })).state).toBe("ended");
    }
  });

  it("stays on while the person makes the step the run would have taken", () => {
    const view = runViewOf(input({ events: [started(), person], nodes: AFTER_POSITIONING }));
    expect(view).toMatchObject({ state: "on", next: null });
  });

  it("stays on beside the person's step while the run has another to take", () => {
    const nodes: Standings = { ...AFTER_POSITIONING, "core-idea": "person" };
    const view = runViewOf(input({ events: [started(), person], nodes }));
    expect(view).toMatchObject({ state: "on", next: "logo" });
  });

  it.each([
    ["none", []],
    ["stopped", [started(), stopped]],
  ] as const)("leaves a run that is %s so", (state, before) => {
    const view = runViewOf(input({ events: [...before, person], nodes: AFTER_POSITIONING }));
    expect(view.state).toBe(state);
    expect(view.steps.find((s) => s.id === "brand")?.state).toBe("running");
  });

  it("does not take a failed one again, nor offer it, and goes on with the rest", () => {
    const events = [started(), person, failed];
    const view = runViewOf(input({ events, nodes: AFTER_BRAND }));
    expect(view.next).toBe("logo");
    expect(view.filled).toBe(8);
    expect(runViewOf(input({ events: [person, failed], nodes: AFTER_BRAND })).offer?.steps).toEqual(
      ["logo"],
    );
  });

  it("is not offered while it is made", () => {
    const view = runViewOf(input({ events: [person], nodes: AFTER_BRAND }));
    expect(view.offer?.steps).toEqual(["logo"]);
  });

  it("holds the run while its own claim is live, also on a node that filled meanwhile", () => {
    const events = [started(), claimed("positioning")];
    const view = runViewOf(input({ events, nodes: AFTER_POSITIONING }));
    expect(view).toMatchObject({ state: "on", next: null });
  });
});

/**
 * Every order of up to six events: a switch, a claim by the run or a person, an end that filled the
 * step or did not, and 120 s going by. The claim rules are the service's (section 4), and the run
 * claims only what the view names.
 */
describe("every order of events", () => {
  const FILLS: Record<RunStepId, Standings> = {
    positioning: AFTER_POSITIONING,
    brand: { "identity-frame": "draft", "core-idea": "draft" },
    logo: { "logo-mark": "draft" },
  };
  type World = { events: RunEvent[]; nodes: Standings; now: number };
  const look = (w: World) => input({ events: w.events, nodes: w.nodes, now: w.now });
  const claimsIn = (w: World) => w.events.flatMap((e) => (e.kind === "claimed" ? [e] : []));
  const openIn = (w: World) =>
    claimsIn(w).filter((c) => !w.events.some((e) => e.kind === "ended" && e.claimId === c.id));
  const liveIn = (w: World) => openIn(w).filter((c) => w.now - c.at < RUN_CLAIM_LIVE_MS);

  function* movesOf(w: World): Generator<World> {
    const at = w.now;
    yield { ...w, events: [...w.events, { ...started(), at }] };
    yield { ...w, events: [...w.events, { ...stopped, at }] };
    yield { ...w, now: w.now + RUN_CLAIM_LIVE_MS };
    const add = (step: RunStepId, by: "run" | "person"): World => ({
      ...w,
      events: [...w.events, claimed(step, { id: `c${w.events.length}`, by, at })],
    });
    for (const step of RUN_STEP_IDS) {
      if (!liveIn(w).some((c) => c.step === step)) yield add(step, "person");
    }
    const { next } = runViewOf(look(w));
    if (next !== null) yield add(next, "run");
    for (const claim of openIn(w)) {
      const step = claim.step as RunStepId;
      const end = (outcome: RunOutcome): RunEvent => ({
        ...ended(step, outcome, { claimId: claim.id }),
        at,
      });
      yield { ...w, events: [...w.events, end("done")], nodes: { ...w.nodes, ...FILLS[step] } };
      yield { ...w, events: [...w.events, end("ai-failed")] };
    }
  }

  function check(w: World): string | null {
    const view = runViewOf(look(w));
    const switched = w.events.filter((e) => e.kind === "started" || e.kind === "stopped").at(-1);
    const byRun = claimsIn(w).filter((c) => c.by === "run");
    if (new Set(byRun.map((c) => c.step)).size !== byRun.length) return "the run claimed twice";
    if (view.next !== null) {
      const id = view.next;
      if (byRun.some((c) => c.step === id)) return "names a step it has claimed";
      if (liveIn(w).some((c) => c.step === id || c.by === "run")) return "names beside a live one";
      if (RUN_STEPS[id].fills.every((n) => (w.nodes[n] ?? "none") !== "none")) {
        return "names a filled step";
      }
      return view.state === "on" ? null : "names a step and is not on";
    }
    if (switched?.kind !== "started") return null;
    const running = view.steps.some((s) => s.state === "running");
    if (running !== liveIn(w).length > 0) return "a live claim does not read as running";
    // On for the run's own work only: its live claim, or a step it takes without the person's claims.
    const theirs = new Set(
      liveIn(w)
        .filter((c) => c.by === "person")
        .map((c) => c.id),
    );
    const events = w.events.filter((e) => e.kind !== "claimed" || !theirs.has(e.id));
    // The world once the person's live steps have filled their nodes.
    const landed: World = {
      ...w,
      events: [
        ...w.events,
        ...liveIn(w)
          .filter((c) => c.by === "person")
          .map((c) => ({ ...ended(c.step, "done", { claimId: c.id }), at: w.now })),
      ],
      nodes: liveIn(w)
        .filter((c) => c.by === "person")
        .flatMap((c) => RUN_STEPS[c.step as RunStepId].fills)
        // Their own nodes only: what a rule makes beside them is not theirs to land.
        .reduce((nodes, node) => ({ ...nodes, [node]: nodes[node] ?? "draft" }), w.nodes),
    };
    const own =
      liveIn(w).some((c) => c.by === "run") ||
      runViewOf(look({ ...w, events })).next !== null ||
      runViewOf(look(landed)).next !== null;
    if ((view.state === "on") !== own) return "on is not the run's own work";
    const idle = !liveIn(w).some((c) => c.by === "run");
    const left = view.steps.find((s) => s.state === "ready" && !byRun.some((c) => c.step === s.id));
    return idle && left ? "stops with a ready step it never claimed" : null;
  }

  it(
    "never lets the run pay twice, pay for a filled step or stop by itself",
    () => {
      let worlds: World[] = [{ events: [started()], nodes: {}, now: NOW }];
      let seen = 0;
      for (let depth = 0; depth < 6; depth += 1) {
        worlds = worlds.flatMap((w) => [...movesOf(w)]);
        for (const w of worlds) {
          const wrong = check(w);
          if (wrong !== null) expect({ wrong, events: w.events, nodes: w.nodes }).toBeNull();
          seen += 1;
        }
      }
      expect(seen).toBeGreaterThan(10_000);
    },
    HEAVY_TIMEOUT,
  );
});

describe("the work of one view (review SEC-1)", () => {
  /** How often an event is looked at while the view of `claims` claims is worked out. */
  const reads = (claims: number) => {
    let count = 0;
    const counted = (event: RunEvent): RunEvent =>
      new Proxy(event, {
        get(target, key) {
          count += 1;
          return Reflect.get(target, key) as unknown;
        },
      });
    const events = [started()];
    for (let i = 0; i < claims; i += 1) {
      events.push(claimed("positioning", { id: `c${i}`, by: "person" }));
      events.push(ended("positioning", "done", { claimId: `c${i}` }));
    }
    runViewOf(input({ events: events.map(counted) }));
    return count / events.length;
  };

  it("grows no faster than the number of events", () => {
    expect(reads(5_000)).toBeLessThan(reads(500) * 1.5);
    expect(reads(5_000)).toBeLessThan(200);
  });

  it("counts the events it was given as read, not the ones it holds", () => {
    expect(runViewOf({ ...input({ events: [started()] }), count: 20_000 }).events).toBe(20_000);
  });
});

/** ORV-374 D32: a limit ends with its time, a used-up budget with the month in Bangkok. */
describe("a failure that ends with time (D32)", () => {
  // 2026-12-30 20:00 in Bangkok is 13:00 UTC; the next month starts 2026-12-31 17:00 UTC.
  const AT = Date.UTC(2026, 11, 30, 13);
  const NEXT = Date.UTC(2026, 11, 31, 17);
  const failedAt = (outcome: RunOutcome, now: number, retryAt: number | null = null, at = AT) =>
    stateOf(
      input({
        now,
        events: [
          claimed("positioning", { at: at - 1_000 }),
          { kind: "ended", claimId: "claim-positioning", outcome, retryAt, at },
        ],
      }),
      "positioning",
    );

  it("keeps a used-up budget until the first of the next month in Bangkok, and names the time", () => {
    expect(failedAt("ai-spend-cap", NEXT - 1)).toMatchObject({
      state: "failed",
      reason: "ai-spend-cap",
      retryAt: NEXT,
    });
  });

  it("reads as failed from that moment on", () => {
    expect(failedAt("ai-spend-cap", NEXT)).toMatchObject({
      state: "failed",
      reason: "failed",
      retryAt: null,
    });
  });

  it("takes the month from Bangkok, not from UTC: 17:30 UTC on the last day is already the next", () => {
    const late = Date.UTC(2026, 11, 31, 17, 30);
    expect(failedAt("ai-spend-cap", late + 1, null, late)).toMatchObject({
      reason: "ai-spend-cap",
      retryAt: Date.UTC(2027, 0, 31, 17),
    });
  });

  it("keeps a limit until its time, then reads as failed", () => {
    expect(failedAt("ai-rate-limited", AT + 4, AT + 5)).toMatchObject({
      reason: "ai-rate-limited",
      retryAt: AT + 5,
    });
    expect(failedAt("ai-rate-limited", AT + 5, AT + 5)).toMatchObject({
      reason: "failed",
      retryAt: null,
    });
  });

  it("keeps a limit with no time, and AI not set up, whatever the date", () => {
    expect(failedAt("ai-rate-limited", NEXT * 2)?.reason).toBe("ai-rate-limited");
    expect(failedAt("ai-not-configured", NEXT * 2)?.reason).toBe("ai-not-configured");
  });
});

/** ORV-374 D31: whether what a step rests on would let a press of it be taken. */
describe("a step held by an earlier one (D31)", () => {
  const events = [claimed("logo"), ended("logo", "ai-failed")];
  const nodes: Standings = { "core-idea": "person", name: "person", "logo-type": "person" };

  it("is held while what it rests on is missing or out of date, also when it failed", () => {
    expect(stateOf(input({ events, nodes }), "logo")).toMatchObject({ held: false });
    for (const is of ["none", "changed"] as const) {
      const now = stateOf(input({ events, nodes: { ...nodes, "core-idea": is } }), "logo");
      expect(now).toMatchObject({ state: "failed", held: true });
    }
  });

  it("is not held while it runs", () => {
    expect(stateOf(input({ events: [claimed("logo")] }), "logo")).toMatchObject({
      state: "running",
      held: false,
    });
  });
});

/** ORV-374 D24: the step the person asked for, while it is being made. */
describe("the step the person asked for (D24)", () => {
  const asked = (events: RunEvent[]) => runViewOf(input({ events })).asked;

  it("names a running step the person claimed", () => {
    expect(asked([claimed("brand", { by: "person" })])).toBe("brand");
  });

  it("names none for the run's own claim, an ended one, or a silent one", () => {
    expect(asked([])).toBeNull();
    expect(asked([claimed("brand")])).toBeNull();
    expect(asked([claimed("brand", { by: "person" }), ended("brand", "done")])).toBeNull();
    expect(asked([claimed("brand", { by: "person", at: NOW - RUN_CLAIM_LIVE_MS })])).toBeNull();
  });
});
