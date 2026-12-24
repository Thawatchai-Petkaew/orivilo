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

  it("filled wins over a live claim and over a failed one", () => {
    const nodes = AFTER_POSITIONING;
    expect(stateOf(input({ nodes, events: [claimed("positioning")] }), "positioning")?.state).toBe(
      "filled",
    );
    const events = [claimed("positioning"), ended("positioning", "ai-failed")];
    expect(stateOf(input({ nodes, events }), "positioning")).toEqual({
      id: "positioning",
      state: "filled",
      reason: null,
      retryAt: null,
    });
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

  it("row 12: leaves out what is filled, running, failed or already claimed by the run", () => {
    expect(runViewOf(input({ nodes: AFTER_POSITIONING })).offer?.steps).toEqual(["brand", "logo"]);
    const by = "person" as const;
    const running = [claimed("positioning", { by })];
    expect(runViewOf(input({ events: running })).offer?.steps).toEqual(["brand", "logo"]);
    const failed = [...running, ended("positioning", "ai-failed")];
    expect(runViewOf(input({ events: failed })).offer?.steps).toEqual(["brand", "logo"]);
    const ran = [claimed("positioning"), ended("positioning", "done")];
    expect(runViewOf(input({ events: ran })).offer?.steps).toEqual(["brand", "logo"]);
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
  // FOLLOW-UP ORV-368 brand-draft pin: `AI_MODELS["brand-draft"]` arrives with ORV-362 on another
  // branch. Until then the brand row has no pin to compare with; once the key exists it is checked
  // by the same line. After that merge, drop the fallback and type the model as that pin.
  it.each(Object.entries(RUN_TEXT_ESTIMATES))("the %s number names the pin", (name, estimate) => {
    const pin = (AI_MODELS as Readonly<Record<string, string>>)[estimate.job];
    expect(name === "brand" ? (pin ?? estimate.model) : pin).toBe(estimate.model);
  });
});
