import { describe, expect, it } from "vitest";
import type { StoredBrandDraft } from "./brand-draft";
import { type StoredEntry } from "./foundation";
import * as fx from "./guidebook-fixtures";
import { logoFrameOf } from "./logo-image";
import type { StoredChoice, StoredDraft } from "./positioning";
import {
  RUN_CLAIM_LIVE_MS,
  RUN_OUTCOMES,
  RUN_STEP_IDS,
  RUN_STEPS,
  type RunEvent,
  type RunNodeId,
  type RunStep,
  type RunStepId,
} from "./run";
import { stepOffered } from "./standing";
import { toBusinessView, type BusinessView, type SavedBusiness } from "./view";

// ORV-368 reviews R1, R6 and SEC-1: every step in every state, over the short form, a skipped
// positioning, a skipped personality and an own colour. A press the view offers is one a claim
// takes (the step is neither running nor held), and no failed step is left without a way on.
// Stand-in words only; some combinations no person can reach, and they hold the same rules.

const NOW = 1_000_000_000;
const made = {
  intakeId: fx.NEWEST,
  modelId: "stand-in/model",
  adapter: { id: "a", version: "1" },
  promptVersion: "p",
};
const positioningDraft: StoredDraft = {
  ...made,
  id: "pd",
  job: "positioning-draft",
  options: [{ statement: "A", quotes: [] }],
};
const brandDraft = (positioning: string | null): StoredBrandDraft => ({
  ...made,
  id: "bd",
  job: "brand-draft",
  options: ["one", "two", "three"].map((statement) => ({ statement, quotes: [] })),
  brand: {
    personality: {
      words: ["calm", "clear", "warm"],
      never: "loud",
      axes: fx.AXES as StoredBrandDraft["brand"]["personality"]["axes"],
    },
    on: { positioning, personality: null },
  },
});
const agreed: StoredChoice = {
  id: "c",
  intakeId: fx.NEWEST,
  createdAt: fx.at,
  kind: "written",
  statement: "A",
  draftId: null,
  option: null,
};
const OWN = fx.entry({
  id: "o",
  node: "color",
  kind: "own",
  payload: { hex: "#123ABC" },
  createdAt: fx.at,
});

const VALUE = [
  ["a value answer", { idea: "i", value: "v" }],
  ["the short form", { idea: "i" }],
] as const;
const POSITIONING = [
  ["none", null, null],
  ["drafted", null, positioningDraft],
  ["agreed", agreed, null],
  ["skipped", fx.choice("skipped", fx.NEWEST), null],
  ["from older answers", fx.choice("written", fx.OLDER), null],
] as const;
const PERSONALITY = [null, fx.PERSONALITY_SKIPPED(), fx.PERSONALITY()];
const IDEA = [null, fx.IDEA("skipped"), fx.IDEA("written")];
const BRAND = ["none", "current", "out of date"] as const;

const claim = (step: RunStepId, at: number, by: "run" | "person"): RunEvent => ({
  kind: "claimed",
  id: "c1",
  step,
  by,
  at,
});
const eventsOf = (step: RunStepId, by: "run" | "person"): Array<[string, RunEvent[]]> => {
  const start: RunEvent = { kind: "started", steps: [...RUN_STEP_IDS], at: 1 };
  return [
    ["none", [start]],
    ["running", [start, claim(step, NOW - 1_000, by)]],
    ["no end past its live time", [start, claim(step, NOW - RUN_CLAIM_LIVE_MS - 1, by)]],
    ...RUN_OUTCOMES.map((outcome): [string, RunEvent[]] => [
      `ended ${outcome}`,
      [
        start,
        claim(step, NOW - 2_000, by),
        { kind: "ended", claimId: "c1", outcome, retryAt: null, at: NOW - 1_000 },
      ],
    ]),
  ];
};

const WITH_A_ROUND = ["none", "running", "ended ai-failed", "ended done"];

type World = { name: string; saved: SavedBusiness };
type Positioning = (typeof POSITIONING)[number];
type Value = (typeof VALUE)[number];
function* worlds(
  [valueName, intake]: Value,
  [positioningName, choice, draft]: Positioning,
): Generator<World> {
  for (const personality of PERSONALITY) {
    for (const idea of IDEA) {
      for (const brand of BRAND) {
        for (const own of [false, true]) {
          const entries = [personality, idea, own ? OWN : null].filter(
            (e): e is StoredEntry => e !== null,
          );
          const statement = choice?.kind === "written" ? "A" : draft ? "A" : null;
          const base = fx.project("open", entries, intake);
          yield {
            name: `${valueName}, positioning ${positioningName}, personality ${personality?.kind ?? "none"}, core idea ${idea?.kind ?? "none"}, brand draft ${brand}, own colour ${own}`,
            saved: {
              ...base,
              positioning: { intakeId: fx.NEWEST, choice, draft },
              brandDraft:
                brand === "none" ? null : brandDraft(brand === "current" ? statement : "Old"),
            },
          };
        }
      }
    }
  }
}

/** The logo's own states: none, a round with no picture, one of the frame of now, one out of date. */
function* withRounds(world: World): Generator<World> {
  yield world;
  const frame = logoFrameOf(toBusinessView(world.saved));
  if (frame.status !== "ready") return;
  const round = fx.logoRound(frame);
  const other = fx.logoRound({ ...frame, name: "Another" });
  const rounds: Array<[string, NonNullable<SavedBusiness["logo"]>]> = [
    ["no picture", { newest: { ...round, drafts: [] }, picked: null }],
    ["a round", { newest: round, picked: null }],
    ["a pick out of date", { newest: other, picked: fx.logoPick(other, 1) }],
  ];
  for (const [name, logo] of rounds) {
    yield { name: `${world.name}, ${name}`, saved: { ...world.saved, logo } };
  }
}

const view = (saved: SavedBusiness, events: RunEvent[]) =>
  toBusinessView({ ...saved, run: { events, now: NOW } });
const found = <T>(value: T | undefined): T => {
  if (value === undefined) throw new Error("the view does not hold it");
  return value;
};
const stateOf = (v: BusinessView, step: RunStepId) =>
  found(v.run?.steps.find((s) => s.id === step));
const nodeOf = (v: BusinessView, id: RunNodeId) =>
  id === "positioning" ? v.positioning : found(v.foundation.find((n) => n.id === id));
/** What a person can do on a node without the run. */
const byHand = (v: BusinessView, id: RunNodeId) =>
  (nodeOf(v, id).controls as readonly string[]).length > 0;

/**
 * Whether all the step lacks is what the run alone waits for (`runOnly`, ORV-364): the run waits,
 * and a person may still press. The logo's colour is the one such node.
 */
function runAloneWaits(v: BusinessView, step: RunStepId): boolean {
  const { restsOn, runOnly = [] }: RunStep = RUN_STEPS[step];
  const lacked = restsOn.filter((id) => ["none", "changed"].includes(nodeOf(v, id).standing.is));
  return lacked.length > 0 && lacked.every((id) => runOnly.includes(id));
}

/** The faults of one step of one view; `free` is the same world with no claim. */
function faults(v: BusinessView, free: BusinessView, step: RunStepId): string[] {
  const found: string[] = [];
  const { state, reason } = stateOf(v, step);
  const held = stateOf(free, step).state === "waiting" && !runAloneWaits(free, step);
  const offered = stepOffered(v, step);
  if (offered && state === "running") found.push("a press offered while it runs");
  if (offered && held) found.push("a press offered while it is held");
  if (state === "failed" && !held && !offered) found.push("failed, not held, no press");
  if (state === "failed" && held) {
    const before: readonly RunNodeId[] = ["positioning", ...RUN_STEPS[step].restsOn];
    if (!before.some((id) => byHand(v, id))) found.push("failed, held, nothing to do");
  }
  // A node left out of date after a failed second try still has a press.
  const stale = RUN_STEPS[step].fills.some((id) => nodeOf(v, id).standing.is === "changed");
  if (state === "filled" && reason !== null && stale && !offered) {
    if (!RUN_STEPS[step].fills.some((id) => byHand(v, id))) found.push("out of date, no press");
  }
  return found;
}

// One test per step, positioning and form, so none is long on a slow machine.
const CASES = RUN_STEP_IDS.flatMap((step) =>
  POSITIONING.flatMap((positioning) =>
    VALUE.map((value) => [step, positioning[0], value[0], positioning, value] as const),
  ),
);

describe("every step in every state", () => {
  it.each(CASES)(
    "%s, positioning %s, %s: each offered press is one a claim takes, and no failure is a dead end",
    (step, _positioning, _value, positioning, value) => {
      const found = new Map<string, string>();
      const seen = new Set<string>();
      let empty = false;
      const all = function* () {
        for (const world of worlds(value, positioning)) {
          if (step === "logo") yield* withRounds(world);
          else yield world;
        }
      };
      for (const world of all()) {
        const free = view(world.saved, []);
        empty ||= stateOf(free, step).state !== "filled";
        // A round changes what a filled or a ready logo shows, not how a claim ended, so the worlds
        // with one take a person's claim and one failure.
        const round = world.saved.logo !== undefined;
        for (const by of round ? (["person"] as const) : (["run", "person"] as const)) {
          const lists = eventsOf(step, by).filter(
            ([name]) => !round || WITH_A_ROUND.includes(name),
          );
          for (const [events, list] of lists) {
            const v = view(world.saved, list);
            seen.add(stateOf(v, step).state);
            for (const fault of faults(v, free, step)) {
              if (!found.has(fault)) found.set(fault, `${world.name}, ${events} by ${by}`);
            }
          }
        }
      }
      expect(Object.fromEntries(found)).toEqual({});
      // Not a walk over nothing: a claim is seen live, and seen failed where the step has something
      // left to make.
      expect([...seen]).toContain("running");
      expect(seen.has("failed")).toBe(empty);
    },
    240_000,
  );
});

describe("a failed brand step on a short form (review R6)", () => {
  const short = (entries: StoredEntry[] = []): SavedBusiness => ({
    ...fx.project("open", entries, { idea: "i" }),
    positioning: { intakeId: fx.NEWEST, choice: null, draft: null },
  });
  const [, failed] = found(eventsOf("brand", "run").find(([name]) => name === "ended ai-failed"));

  it("offers draft on personality and core idea, with positioning still open", () => {
    const v = view(short(), failed);
    expect(stateOf(v, "brand").state).toBe("failed");
    expect(nodeOf(v, "identity-frame").controls).toEqual(["draft"]);
    expect(nodeOf(v, "core-idea").controls).toEqual(["draft"]);
    expect(nodeOf(v, "positioning").controls).toContain("writeOwn");
    expect(stepOffered(v, "brand")).toBe(true);
  });

  it("adds none to a node that already holds the person's answer", () => {
    const given: SavedBusiness = {
      ...fx.project("open", [fx.PERSONALITY()]),
      positioning: { intakeId: fx.NEWEST, choice: agreed, draft: null },
    };
    const v = view(given, failed);
    expect(stateOf(v, "brand").state).toBe("failed");
    expect(nodeOf(v, "identity-frame").controls).toEqual(["edit"]);
    expect(nodeOf(v, "core-idea").controls).toContain("draft");
  });

  it("offers none before a failure, so a waiting node still only waits", () => {
    const v = view(short(), []);
    expect(nodeOf(v, "identity-frame").controls).toEqual([]);
    expect(nodeOf(v, "core-idea").controls).toEqual([]);
  });
});
