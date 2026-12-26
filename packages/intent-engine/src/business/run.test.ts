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
  centsRoundedUp,
  paysAgain,
  runEstimate,
  type RunInput,
  type RunNodeId,
  type RunOutcome,
  type RunStepId,
  runStepHeld,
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
  over: {
    events?: RunEvent[];
    nodes?: Standings;
    hasValueAnswer?: boolean;
    now?: number;
    byRules?: RunNodeId[];
    savedAt?: RunInput["savedAt"];
  } = {},
): RunInput => ({
  events: over.events ?? [],
  standings: standings(over.nodes),
  hasValueAnswer: over.hasValueAnswer ?? true,
  now: over.now ?? NOW,
  ...(over.byRules === undefined ? {} : { byRules: new Set(over.byRules) }),
  ...(over.savedAt === undefined ? {} : { savedAt: over.savedAt }),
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
  // The words are filled here, so the tests of the other steps read them; their own are below.
  verbal: "draft",
};
const AFTER_LOGO: Standings = { ...AFTER_BRAND, "logo-mark": "draft" };

const AFTER_LOGO_BEFORE_WORDS: Standings = { ...AFTER_LOGO, verbal: "none" };

const stateOf = (i: RunInput, id: RunStepId) => runViewOf(i).steps.find((s) => s.id === id);

/** For the every-order test, which walks every world six events deep. */
const HEAVY_TIMEOUT = 60_000;

describe("run-steps-1", () => {
  it("is the closed list of five paid steps in run order, with no step held", () => {
    expect(RUN_STEP_IDS).toEqual(["positioning", "brand", "verbal", "color", "logo"]);
    expect(RUN_STEP_IDS.map((id) => RUN_STEPS[id])).toEqual([
      { id: "positioning", fills: ["positioning"], restsOn: [], holdFor: [] },
      {
        id: "brand",
        fills: ["identity-frame", "core-idea"],
        restsOn: ["positioning"],
        holdFor: [],
      },
      {
        id: "verbal",
        fills: ["verbal"],
        restsOn: ["identity-frame", "core-idea"],
        holdFor: [],
      },
      {
        id: "color",
        fills: ["color"],
        restsOn: ["identity-frame", "core-idea"],
        runOnly: ["core-idea"],
        holdFor: [],
      },
      {
        id: "logo",
        fills: ["logo-mark"],
        restsOn: ["core-idea", "name", "logo-type", "color"],
        runOnly: ["color"],
        holdFor: [],
      },
    ]);
  });

  it("counts ten nodes and six outcomes", () => {
    expect(RUN_NODES).toEqual([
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

  const FILLED = {
    positioning: AFTER_POSITIONING,
    brand: AFTER_BRAND,
    verbal: AFTER_BRAND,
    color: AFTER_BRAND,
    logo: AFTER_LOGO,
  };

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
    ["logo", "color"],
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

// ORV-364 tech notes section 7: the colour holds the run, never a person's own press on Draw.
describe("what holds a person's press on the logo", () => {
  const held = (nodes: Standings) =>
    runStepHeld(RUN_STEPS.logo, input({ nodes: { ...AFTER_BRAND, ...nodes } }));

  it.each(["none", "changed"] as const)("is not a colour that is %s, which holds the run", (is) => {
    const i = input({ events: [started()], nodes: { ...AFTER_BRAND, color: is } });
    expect(runStepHeld(RUN_STEPS.logo, i)).toBe(false);
    expect(stateOf(i, "logo")?.state).toBe("waiting");
    expect(runViewOf(i).next).not.toBe("logo");
  });

  it.each(["core-idea", "name", "logo-type"] as const)("is %s empty or out of date", (node) => {
    expect(held({ [node]: "none" })).toBe(true);
    expect(held({ [node]: "changed", color: "none" })).toBe(true);
  });

  it("is a live claim of the step, with no colour too", () => {
    const events = [claimed("logo", { by: "person" })];
    const i = input({ events, nodes: { ...AFTER_BRAND, color: "none" } });
    expect(runStepHeld(RUN_STEPS.logo, i)).toBe(true);
  });
});

describe("the run", () => {
  it.each([
    ["nothing", {}, "positioning"],
    ["positioning", AFTER_POSITIONING, "brand"],
    ["brand", { ...AFTER_BRAND, color: "none" }, "color"],
    ["colour", AFTER_BRAND, "logo"],
  ] as const)("row 2: after %s the next step is %s", (_after, nodes, next) => {
    const view = runViewOf(input({ events: [started()], nodes }));
    expect(view.next).toBe(next);
    expect(view.state).toBe("on");
  });

  it("row 2: no step while a step of the run is running", () => {
    const nodes = {
      "core-idea": "person",
      name: "person",
      "logo-type": "person",
      color: "person",
    } as const;
    const view = runViewOf(input({ events: [started(), claimed("positioning")], nodes }));
    expect(view.next).toBeNull();
    expect(view.state).toBe("on");
  });

  it("a person's own press on one step does not hold back another", () => {
    const events = [started(), claimed("positioning", { by: "person" })];
    const nodes = {
      "core-idea": "person",
      name: "person",
      "logo-type": "person",
      color: "person",
    } as const;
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
    expect(alone.steps.map((s) => s.state)).toEqual([
      "filled",
      "failed",
      "waiting",
      "waiting",
      "waiting",
    ]);
    expect(alone.filled).toBe(4);
    expect(alone.state).toBe("ended");
    const nodes: Standings = { ...AFTER_POSITIONING, "core-idea": "person", color: "person" };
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
    [AFTER_LOGO, 10],
    [{ positioning: "person", name: "changed" }, 2],
  ] as const)("counts the filled nodes of ten (%#)", (nodes, filled) => {
    expect(runViewOf(input({ nodes }))).toMatchObject({ filled, total: 10 });
  });
});

describe("the offer", () => {
  it("row 12: a project with no run is offered every step, with the cost and no form reading", () => {
    expect(runViewOf(input()).offer).toEqual({
      steps: ["positioning", "brand", "verbal", "color", "logo"],
      microUsd: 283_680,
      cents: 29,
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
    expect(runViewOf(input({ nodes: AFTER_POSITIONING })).offer?.steps).toEqual([
      "brand",
      "verbal",
      "color",
      "logo",
    ]);
    const by = "person" as const;
    const running = [claimed("positioning", { by })];
    expect(runViewOf(input({ events: running })).offer?.steps).toEqual([
      "brand",
      "verbal",
      "color",
      "logo",
    ]);
    // What waits for a positioning no offered step will fill is not offered (review S2).
    const failed = [...running, ended("positioning", "ai-failed")];
    expect(runViewOf(input({ events: failed })).offer).toBeNull();
    const nodes = AFTER_POSITIONING;
    expect(runViewOf(input({ events: failed, nodes })).offer?.steps).toEqual([
      "brand",
      "verbal",
      "color",
      "logo",
    ]);
    const ran = [claimed("positioning"), ended("positioning", "done")];
    expect(runViewOf(input({ events: ran, nodes })).offer?.steps).toEqual([
      "brand",
      "verbal",
      "color",
      "logo",
    ]);
  });

  it("row 12: leaves out a positioning that cannot be drafted", () => {
    expect(runViewOf(input({ hasValueAnswer: false })).offer?.steps).toEqual([
      "brand",
      "verbal",
      "color",
      "logo",
    ]);
  });

  it("row 12: a step added after `started` is offered and never taken by itself", () => {
    const events = [started(["positioning", "brand"])];
    const view = runViewOf(input({ events, nodes: AFTER_BRAND }));
    expect(view.offer).toEqual({ steps: ["logo"], microUsd: 223_680, cents: 23 });
    expect(view.next).toBeNull();
  });

  it("is null when the logo has no price for the pinned model", () => {
    const prices = { "logo-image": { ...AI_IMAGE_PRICES["logo-image"], model: "other/model" } };
    expect(runViewOf(input(), prices).offer).toBeNull();
  });
});

describe("centsRoundedUp", () => {
  // The one rounding of a cost a person reads (review R1-5): no line says less than the cap counts.
  it.each([
    [0, 0],
    [1, 1],
    [220_000, 22],
    [220_001, 23],
    [223_680, 23],
  ])("counts %i millionths of a dollar as %i cents", (microUsd, cents) => {
    expect(centsRoundedUp(microUsd)).toBe(cents);
  });
});

describe("runEstimate", () => {
  it("row 1: the six parts give 294,680 and about US$0.30", () => {
    expect(RUN_TEXT_ESTIMATES.formRead.microUsd).toBe(11_000);
    expect(RUN_TEXT_ESTIMATES.positioning.microUsd).toBe(10_000);
    expect(RUN_TEXT_ESTIMATES.brand.microUsd).toBe(15_000);
    expect(RUN_TEXT_ESTIMATES.verbal.microUsd).toBe(20_000);
    expect(runEstimate(["logo"])).toEqual({ ok: true, microUsd: 223_680, cents: 23 });
    expect(runEstimate(RUN_STEP_IDS, { formRead: true })).toEqual({
      ok: true,
      microUsd: 294_680,
      cents: 30,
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
    expect(view).toMatchObject({ state: "ended", next: null, offer: null, filled: 10 });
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
    // The run has tried the words, the colour and the logo: it claims the logo only once the colour
    // is over.
    const rest = [
      claimed("verbal"),
      ended("verbal", "ai-failed"),
      claimed("color"),
      ended("color", "ai-failed"),
      claimed("logo"),
      ended("logo", "ai-failed"),
    ];
    for (const events of [
      [started(["positioning", "brand"]), ...byRun, person],
      [started(), ...byRun, ...rest, person],
    ]) {
      expect(runViewOf(input({ events, nodes: AFTER_POSITIONING })).state).toBe("ended");
    }
  });

  it("is on while the person tries the brand step, when the colour is still to draft", () => {
    const events = [started(), claimed("brand"), ended("brand", "ai-failed"), person];
    expect(runViewOf(input({ events, nodes: AFTER_POSITIONING })).state).toBe("on");
    const landed = [...events, ended("brand", "done", { claimId: "again" })];
    const nodes: Standings = {
      ...AFTER_POSITIONING,
      "identity-frame": "draft",
      "core-idea": "draft",
    };
    // The words come first, and the colour once they hold something.
    expect(runViewOf(input({ events: landed, nodes }))).toMatchObject({
      state: "on",
      next: "verbal",
    });
    const worded: Standings = { ...nodes, verbal: "draft" };
    expect(runViewOf(input({ events: landed, nodes: worded }))).toMatchObject({
      state: "on",
      next: "color",
    });
  });

  it("stays on while the person makes the step the run would have taken", () => {
    const view = runViewOf(input({ events: [started(), person], nodes: AFTER_POSITIONING }));
    expect(view).toMatchObject({ state: "on", next: null });
  });

  it("stays on beside the person's step while the run has another to take", () => {
    // The run takes the logo once the colour holds something too (ORV-364).
    const nodes: Standings = { ...AFTER_POSITIONING, "core-idea": "person", color: "draft" };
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
    expect(view.filled).toBe(9);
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
    verbal: { verbal: "draft" },
    color: { color: "draft" },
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

// ORV-363 U1, tech notes section 7: the colour step.
describe("the colour step (ORV-363 U1)", () => {
  const WITH_BRAND: Standings = {
    ...AFTER_POSITIONING,
    verbal: "draft",
    "identity-frame": "draft",
    "core-idea": "draft",
  };

  it("comes after the words and before logo, on the personality and the core idea", () => {
    expect(RUN_STEP_IDS).toEqual(["positioning", "brand", "verbal", "color", "logo"]);
    expect(RUN_STEPS.color).toEqual({
      id: "color",
      fills: ["color"],
      restsOn: ["identity-frame", "core-idea"],
      runOnly: ["core-idea"],
      holdFor: [],
    });
    const run = runViewOf(input({ events: [started()], nodes: WITH_BRAND }));
    expect(run.next).toBe("color");
    expect(run.steps.map((s) => s.state)).toEqual([
      "filled",
      "filled",
      "filled",
      "ready",
      "waiting",
    ]);
  });

  it("is a person's to press with no core idea, and waits with no personality", () => {
    const nodes: Standings = { ...AFTER_POSITIONING, "identity-frame": "person" };
    expect(runStepHeld(RUN_STEPS.color, input({ nodes }))).toBe(false);
    expect(runStepStateOf(RUN_STEPS.color, input({ nodes })).state).toBe("waiting");
    expect(runStepHeld(RUN_STEPS.color, input({ nodes: AFTER_POSITIONING }))).toBe(true);
  });

  it("is never paid by a run agreed before it, whose logo waits, and is offered with its cost", () => {
    const events = [started(["positioning", "brand", "logo"])];
    const run = runViewOf(input({ events, nodes: WITH_BRAND }));
    expect(run.next).toBeNull();
    // The press sets the waiting logo free, so its cost is in the sum (ORV-363 row 8).
    expect(run.offer).toEqual({ steps: ["color", "logo"], microUsd: 238_680, cents: 24 });
  });

  it("does not sell again what a step under way already fills", () => {
    const events = [started(["positioning", "brand", "logo"]), claimed("color", { by: "person" })];
    expect(runViewOf(input({ events, nodes: WITH_BRAND })).offer).toBeNull();
  });

  it("offers a step alone when no step waits for what it fills, or when its wait is over", () => {
    const events = [started(["positioning", "brand"])];
    expect(runViewOf(input({ events, nodes: WITH_BRAND })).offer?.steps).toEqual(["color", "logo"]);
    // Agreed and not waiting for the colour: nothing the press would set free.
    const drawn = [started(["positioning", "brand", "logo"])];
    const has: Standings = { ...WITH_BRAND, color: "person" };
    expect(runViewOf(input({ events: drawn, nodes: has })).offer).toBeNull();
    // Claimed by the run already: it is never paid twice.
    const claimedLogo = [...drawn, claimed("logo"), ended("logo", "failed")];
    expect(runViewOf(input({ events: claimedLogo, nodes: WITH_BRAND })).offer?.steps).toEqual([
      "color",
    ]);
    // Still waiting for something no offered step gives: the core idea is out of date.
    const stale: Standings = { ...WITH_BRAND, "core-idea": "changed" };
    expect(runViewOf(input({ events: drawn, nodes: stale })).offer).toBeNull();
  });

  it("is one text call of the pinned model, 30 cents with the form and the rest", () => {
    expect(RUN_TEXT_ESTIMATES.color).toEqual({
      job: "color-draft",
      model: "anthropic/claude-sonnet-5.5",
      microUsd: 15_000,
    });
    expect(runEstimate(RUN_STEP_IDS, { formRead: true })).toEqual({
      ok: true,
      microUsd: 294_680,
      cents: 30,
    });
  });
});

// ORV-363 row 8: a colour the rules worked out is not the colour step's result, in a run that agreed
// to the step, until the newest claim of the step is over.
describe("a colour the rules made, in a run that agreed to the colour step", () => {
  const nodes: Standings = {
    ...AFTER_POSITIONING,
    verbal: "draft",
    "identity-frame": "draft",
    "core-idea": "draft",
    color: "draft",
  };
  const ruled = (events: RunEvent[], some: Standings = {}) =>
    input({ events, nodes: { ...nodes, ...some }, byRules: ["color"] });
  const DONE_BRAND = [claimed("brand"), ended("brand", "done")];
  const colorClaim = (by: "run" | "person", at?: number) =>
    claimed("color", { by, ...(at === undefined ? {} : { at }) });

  it.each(["draft", "person"] as const)("does not fill the step while it stands as %s", (is) => {
    const view = runViewOf(ruled([started(), ...DONE_BRAND], { color: is }));
    expect(view.next).toBe("color");
    expect(view.steps.map((s) => s.state)).toEqual([
      "filled",
      "filled",
      "filled",
      "ready",
      "waiting",
    ]);
    // The progress line counts what the board holds.
    expect(view.filled).toBe(8);
  });

  it("holds the logo while a person's own claim of the colour is live", () => {
    const view = runViewOf(ruled([started(), ...DONE_BRAND, colorClaim("person")]));
    expect(view.next).toBeNull();
    expect(view.steps.map((s) => s.state)).toEqual([
      "filled",
      "filled",
      "filled",
      "running",
      "waiting",
    ]);
  });

  it("holds the logo while a newer claim is live, after one that failed", () => {
    const events = [
      started(),
      ...DONE_BRAND,
      colorClaim("run"),
      ended("color", "ai-failed"),
      claimed("color", { id: "again", by: "person" }),
    ];
    expect(runViewOf(ruled(events)).next).toBeNull();
  });

  it.each([
    ["the run's claim failed", [colorClaim("run"), ended("color", "ai-failed")]],
    ["a person's press failed", [colorClaim("person"), ended("color", "ai-failed")]],
    ["a claim went silent", [colorClaim("run", NOW - RUN_CLAIM_LIVE_MS)]],
  ])("lets the logo go on in the rules' colour once %s", (_name, after) => {
    const view = runViewOf(ruled([started(), ...DONE_BRAND, ...after]));
    expect(view.next).toBe("logo");
    expect(view.steps[3]).toMatchObject({ state: "filled" });
  });

  it("says why the run's claim failed, over a colour made from the person's own answers", () => {
    const events = [started(), colorClaim("run"), ended("color", "ai-spend-cap")];
    expect(stateOf(ruled(events, { color: "person" }), "color")).toMatchObject({
      state: "filled",
      reason: "ai-spend-cap",
    });
  });

  it("stays as it is in a run that did not agree to the step, and with no run", () => {
    const old = [started(["positioning", "brand", "logo"]), ...DONE_BRAND];
    expect(runViewOf(ruled(old)).next).toBe("logo");
    expect(stateOf(ruled(old), "color")?.state).toBe("filled");
    expect(stateOf(ruled([]), "color")?.state).toBe("filled");
    expect(runViewOf(ruled([])).offer?.steps).toEqual(["logo"]);
  });
});

// ORV-363 row 6: a failed press beside a colour of the person's says why.
describe("a failed press on a brand that has a colour", () => {
  const nodes: Standings = { ...AFTER_BRAND, color: "person" };
  const after = (by: "run" | "person", outcome: RunOutcome, retryAt?: number) =>
    stateOf(
      input({
        events: [
          claimed("color", { by }),
          ended("color", outcome, retryAt === undefined ? {} : { retryAt }),
        ],
        nodes,
      }),
      "color",
    );

  it("gives the reason and the time to try again", () => {
    expect(after("person", "ai-failed")).toMatchObject({ state: "filled", reason: "ai-failed" });
    expect(after("person", "ai-rate-limited", NOW + 5)).toMatchObject({
      reason: "ai-rate-limited",
      retryAt: NOW + 5,
    });
  });

  it("says nothing of a done press, or of the run's own claim over the person's colour", () => {
    expect(after("person", "done")).toMatchObject({ reason: null });
    expect(after("run", "ai-failed")).toMatchObject({ reason: null });
  });
});

// ORV-381: the reason of a person's press stands only until something newer than the press does.
describe("a failed press and what was saved since (ORV-381)", () => {
  const nodes: Standings = { ...AFTER_BRAND, "identity-frame": "person", "core-idea": "person" };
  const reasonOf = (savedAt: RunInput["savedAt"], by: "run" | "person" = "person", some = nodes) =>
    stateOf(
      input({
        events: [claimed("brand", { by, at: 100 }), ended("brand", "ai-failed")],
        nodes: some,
        ...(savedAt === undefined ? {} : { savedAt }),
      }),
      "brand",
    )?.reason;

  it("shows no reason once an answer or a draft newer than the press stands, on any node of the step", () => {
    expect(reasonOf({ "identity-frame": 101 })).toBeNull();
    expect(reasonOf({ "identity-frame": 50, "core-idea": 101 })).toBeNull();
    expect(reasonOf({ "core-idea": 101 }, "person", AFTER_BRAND)).toBeNull();
  });

  it("keeps the reason of a press made after the answer, and beside another step's answer", () => {
    expect(reasonOf({ "identity-frame": 50, "core-idea": 100 })).toBe("ai-failed");
    expect(reasonOf({ positioning: 101, color: 101 })).toBe("ai-failed");
    expect(reasonOf(undefined)).toBe("ai-failed");
  });

  it("leaves the rule of the run's own claim as it was", () => {
    expect(reasonOf({ "core-idea": 101 }, "run", AFTER_BRAND)).toBe("ai-failed");
    expect(reasonOf({ "core-idea": 50 }, "run")).toBeNull();
  });

  it("keeps the step failed while a node of it is empty, whatever was saved", () => {
    const some: Standings = { ...AFTER_POSITIONING, "identity-frame": "person" };
    expect(reasonOf({ "identity-frame": 101 }, "person", some)).toBe("ai-failed");
  });
});

describe("paysAgain, `draft-again-1` (ORV-381)", () => {
  const pays = (events: RunEvent[], now = NOW) => paysAgain("brand", { events, now });

  it("is true for the person's live claim alone", () => {
    expect(pays([claimed("brand", { by: "person" })])).toBe(true);
    expect(pays([claimed("brand", { by: "run" })])).toBe(false);
    expect(pays([])).toBe(false);
    expect(pays([claimed("color", { by: "person" })])).toBe(false);
  });

  it("is over with the claim's end, whatever it was, and once its time has passed", () => {
    for (const outcome of RUN_OUTCOMES) {
      expect(pays([claimed("brand", { by: "person" }), ended("brand", outcome)])).toBe(false);
    }
    const at = NOW - RUN_CLAIM_LIVE_MS;
    expect(pays([claimed("brand", { by: "person", at })])).toBe(false);
    expect(pays([claimed("brand", { by: "person", at: at + 1 })])).toBe(true);
  });

  it("reads the newest claim of the step", () => {
    const own = claimed("brand", { id: "a", by: "person" });
    const run = claimed("brand", { id: "b", by: "run" });
    expect(pays([own, run])).toBe(false);
    expect(pays([run, ended("brand", "done", { claimId: "b" }), own])).toBe(true);
  });
});

// ORV-374 F1 for the colour step: Stop stands while the run has a step to take after the person's
// colour, and only then.
describe("a colour the person tries again", () => {
  // The words stand, so the run's steps left are the colour and the logo.
  const BRANDED: Standings = {
    ...AFTER_POSITIONING,
    verbal: "draft",
    "identity-frame": "draft",
    "core-idea": "draft",
  };
  const RULED: Standings = { ...BRANDED, color: "draft" };
  const tried = [started(), claimed("brand"), ended("brand", "done")];
  const byRun = [claimed("color"), ended("color", "ai-failed")];
  const retry = claimed("color", { id: "again", by: "person" });
  const view = (events: RunEvent[], nodes: Standings, byRules: RunNodeId[] = []) =>
    runViewOf(input({ events, nodes, byRules }));

  it.each([
    ["no colour", BRANDED, []],
    ["the rules' colour", RULED, ["color"]],
  ] as const)("is on, over %s, with the logo still to come", (_name, nodes, byRules) => {
    // With no stop at all, after a stop and "go on", and where the run never tried the colour.
    for (const events of [
      [...tried, ...byRun, retry],
      [...tried, ...byRun, stopped, retry, started()],
      [...tried, stopped, retry, started()],
    ]) {
      expect(view(events, nodes, [...byRules])).toMatchObject({
        state: "on",
        next: null,
        asked: "color",
      });
    }
    // What the press said Stop would hold: the run draws once the colour is over.
    const after = [...tried, ...byRun, retry, ended("color", "done", { claimId: "again" })];
    expect(view(after, RULED)).toMatchObject({ state: "on", next: "logo" });
  });

  it.each([
    ["no colour", BRANDED, []],
    ["the rules' colour", RULED, ["color"]],
  ] as const)("is ended, over %s, once the run has tried the logo", (_name, nodes, byRules) => {
    const logo = [claimed("logo"), ended("logo", "ai-failed")];
    const events = [...tried, ...byRun, ...logo, retry];
    expect(view(events, nodes, [...byRules]).state).toBe("ended");
  });

  it("is ended over the rules' colour the run never tried, with the logo already drawn", () => {
    // The person drew the logo while the run was stopped: after their colour nothing is left.
    const drawn: Standings = { ...RULED, "logo-mark": "draft" };
    const events = [...tried, stopped, retry, started()];
    expect(view(events, drawn, ["color"]).state).toBe("ended");
    const after = [...events, ended("color", "done", { claimId: "again" })];
    expect(view(after, drawn, ["color"])).toMatchObject({ state: "ended", next: null });
  });

  it("is on over the rules' colour while the person makes another step and it is untried", () => {
    // The colour is not theirs here, so the run still has it to take, and to pay for.
    const events = [...tried, claimed("logo", { id: "draw", by: "person" })];
    expect(view(events, RULED, ["color"])).toMatchObject({ state: "on", next: "color" });
  });
});

// ORV-374 F1 for the step of the brand words: Stop stands while the run has a step to take after the
// person's words, and only then.
describe("brand words the person tries again", () => {
  const BRANDED: Standings = {
    ...AFTER_POSITIONING,
    "identity-frame": "draft",
    "core-idea": "draft",
  };
  const tried = [started(), claimed("brand"), ended("brand", "done")];
  const byRun = [claimed("verbal"), ended("verbal", "ai-failed")];
  const retry = claimed("verbal", { id: "again", by: "person" });

  it("is on with the colour and the logo still to come", () => {
    for (const events of [
      [...tried, ...byRun, retry],
      [...tried, ...byRun, stopped, retry, started()],
    ]) {
      expect(runViewOf(input({ events, nodes: BRANDED }))).toMatchObject({
        state: "on",
        asked: "verbal",
      });
    }
  });

  it("is ended once the run has tried the colour and the logo", () => {
    const rest = [
      claimed("color"),
      ended("color", "ai-failed"),
      claimed("logo"),
      ended("logo", "ai-failed"),
    ];
    const events = [...tried, ...byRun, ...rest, retry];
    expect(runViewOf(input({ events, nodes: BRANDED })).state).toBe("ended");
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

// ORV-376 tech notes section 8: the step of the brand words.
describe("the step of the brand words (ORV-376 U1)", () => {
  const WITH_BRAND: Standings = {
    ...AFTER_POSITIONING,
    "identity-frame": "draft",
    "core-idea": "draft",
  };

  it("is taken by itself right after the brand draft, before colour and logo", () => {
    expect(RUN_STEP_IDS.indexOf("verbal")).toBe(RUN_STEP_IDS.indexOf("brand") + 1);
    const run = runViewOf(input({ events: [started()], nodes: WITH_BRAND }));
    expect(run.next).toBe("verbal");
  });

  it.each(["identity-frame", "core-idea"] as const)(
    "waits, and takes no press, while %s holds nothing or is out of date",
    (node) => {
      for (const is of ["none", "changed"] as const) {
        const i = input({ nodes: { ...WITH_BRAND, [node]: is } });
        expect(runStepStateOf(RUN_STEPS.verbal, i).state).toBe("waiting");
        expect(runStepHeld(RUN_STEPS.verbal, i)).toBe(true);
      }
    },
  );

  it.each(["ai-failed", "ai-spend-cap"] as const)(
    "that ended %s holds no colour and no logo, and is not taken again by the run",
    (outcome) => {
      const events = [started(), claimed("verbal"), ended("verbal", outcome)];
      expect(runViewOf(input({ events, nodes: WITH_BRAND })).next).toBe("color");
      const drawn = input({ events, nodes: { ...WITH_BRAND, color: "draft" } });
      expect(runViewOf(drawn).next).toBe("logo");
      expect(stateOf(drawn, "verbal")).toMatchObject({ state: "failed", reason: outcome });
    },
  );

  it("is never paid by a run agreed before it, and is offered with its cost", () => {
    const events = [started(["positioning", "brand", "color", "logo"])];
    const run = runViewOf(input({ events, nodes: AFTER_LOGO_BEFORE_WORDS }));
    expect(run.next).toBeNull();
    expect(run.offer).toEqual({ steps: ["verbal"], microUsd: 20_000, cents: 2 });
    expect([run.filled, run.total]).toEqual([9, 10]);
  });

  it("is one text call of the pinned model", () => {
    expect(RUN_TEXT_ESTIMATES.verbal).toEqual({
      job: "verbal-draft",
      model: "anthropic/claude-sonnet-5.5",
      microUsd: 20_000,
    });
  });
});
