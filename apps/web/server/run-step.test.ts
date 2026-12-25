import { LIMITS } from "@orivilo/auth";
import { captureLines, expectLineShape } from "@orivilo/auth/log-testing";
import { RUN_STEP_IDS, type RunStepId } from "@orivilo/intent-engine";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// ORV-368 tech notes sections 2 and 3: `runClaimedStep`, the work done after the answer. The doors
// are fakes (their own checks of session, limit, cap and preconditions are proven beside them), so
// these tests prove that an end is written whatever the door does, with a closed word.

const state = vi.hoisted(() => ({
  order: [] as string[],
  answer: null as unknown,
  throws: null as unknown,
  ends: [] as unknown[],
  endThrows: null as unknown,
}));

vi.mock("server-only", () => ({}));
vi.mock("./auth", () => ({ accessDeps: () => ({}) }));
const door = (name: string) => async (input: unknown) => {
  state.order.push(`${name} ${JSON.stringify(input)}`);
  if (state.throws !== null) throw state.throws;
  return state.answer;
};
vi.mock("./positioning-door", () => ({ draftPositioning: door("positioning") }));
vi.mock("./brand-door", () => ({ draftBrand: door("brand") }));
vi.mock("./color-door", () => ({ draftColors: door("color") }));
vi.mock("./verbal-door", () => ({ draftVerbal: door("verbal") }));
vi.mock("./logo-door", () => ({ drawLogoDrafts: door("logo") }));
vi.mock("@orivilo/auth", async (importOriginal) => {
  const real = await importOriginal<typeof import("@orivilo/auth")>();
  return {
    ...real,
    runService: () => ({
      async end(_h: Headers, workspaceId: string, input: unknown) {
        state.order.push("end");
        if (state.endThrows !== null) throw state.endThrows;
        state.ends.push({ workspaceId, input });
      },
    }),
  };
});

const { RUN_DOORS, runClaimedStep } = await import("./run-step");

const NOW = 1_800_000_000_000;
let capture: ReturnType<typeof captureLines>;
beforeEach(() => {
  capture = captureLines();
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  state.order = [];
  state.answer = { ok: true, value: { draftId: "d" } };
  state.throws = null;
  state.ends = [];
  state.endThrows = null;
});
afterEach(() => {
  capture.restore();
  vi.useRealTimers();
});

const work = (step: RunStepId = "brand") =>
  runClaimedStep(new Headers(), "ws-1", { projectId: "p-1", step, claimId: "c-1" });
const ended = (outcome: string, retryAt: number | null = null) => [
  { workspaceId: "ws-1", input: { projectId: "p-1", claimId: "c-1", outcome, retryAt } },
];
const lines = () => capture.lines.map((line) => expectLineShape(line));
const failure = (error: string, over: object = {}) => ({ ok: false, error, ...over });

describe("RUN_DOORS", () => {
  it("has one door for each step", () => {
    expect(Object.keys(RUN_DOORS)).toEqual([...RUN_STEP_IDS]);
  });

  it.each(RUN_STEP_IDS)("calls the %s door with the project alone, then ends", async (step) => {
    await work(step);
    expect(state.order).toEqual([`${step} {"projectId":"p-1"}`, "end"]);
    expect(state.ends).toEqual(ended("done"));
    expect(lines()).toMatchObject([{ step: "brand-run", outcome: "done", level: "info" }]);
  });
});

describe("row 7: how the end reads", () => {
  it.each([
    ["ai-failed", failure("ai-failed"), "ai-failed", null],
    ["ai-not-configured", failure("ai-not-configured"), "ai-not-configured", null],
    ["ai-spend-cap", failure("ai-spend-cap"), "ai-spend-cap", null],
    [
      "ai-rate-limited",
      failure("ai-rate-limited", { retryAfter: 3600 }),
      "ai-rate-limited",
      NOW + 3_600_000,
    ],
    ["a signed-out limit", failure("rate-limited", { retryAfter: 60 }), "failed", null],
    ["a person signed out", failure("signed-out"), "failed", null],
    ["a store that cannot count", failure("unavailable"), "failed", null],
    ["a failed save", failure("failed"), "failed", null],
    [
      "a round of no pictures",
      { ok: true, value: { roundId: "r", draftIds: [], returned: 0, status: "failed" } },
      "ai-failed",
      null,
    ],
    [
      "a round of some pictures",
      { ok: true, value: { roundId: "r", draftIds: ["d"], returned: 1, status: "partial" } },
      "done",
      null,
    ],
  ])("ends %s", async (_name, answer, outcome, retryAt) => {
    state.answer = answer;
    await work("logo");
    expect(state.ends).toEqual(ended(outcome, retryAt));
    expect(state.order.filter((o) => o.startsWith("logo"))).toHaveLength(1);
    expect(lines()).toMatchObject([
      { step: "brand-run", outcome, level: outcome === "done" ? "info" : "warn" },
    ]);
  });

  it("writes `failed` when the door throws, and no error text reaches a line", async () => {
    state.throws = new TypeError("secret text");
    await expect(work()).resolves.toBeUndefined();
    expect(state.ends).toEqual(ended("failed"));
    expect(JSON.stringify(capture.lines.map((l) => l.args))).not.toContain("secret text");
  });

  it("says `save-failed` when the end cannot be written, and does not throw", async () => {
    state.endThrows = new Error("secret text");
    await expect(work()).resolves.toBeUndefined();
    expect(lines()).toMatchObject([{ step: "brand-run", outcome: "save-failed", level: "warn" }]);
    expect(JSON.stringify(capture.lines.map((l) => l.args))).not.toContain("secret text");
  });
});

// Tech notes section 9: one run never takes more than half of an hourly window, so a person can
// finish a brand and still try again. A new step fails to typecheck until it names its limit.
describe("one run and the hourly limits", () => {
  const UNITS = {
    positioning: "ai-read",
    brand: "ai-read",
    verbal: "ai-read",
    color: "ai-read",
    logo: "logo-image",
  } satisfies Record<RunStepId, keyof typeof LIMITS>;

  it.each(["ai-read", "logo-image"] as const)("takes at most half of an hour of %s", (name) => {
    // The form's own reading counts one `ai-read` unit before the run starts.
    const units =
      RUN_STEP_IDS.filter((step) => UNITS[step] === name).length + (name === "ai-read" ? 1 : 0);
    const hour = LIMITS[name].windows.find((w) => w.seconds === 3600);
    expect(units).toBeGreaterThan(0);
    expect(units * 2).toBeLessThanOrEqual(hour!.max);
  });
});
