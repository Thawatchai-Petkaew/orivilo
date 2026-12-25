import { describe, expect, it } from "vitest";
import type { RunHeld } from "./node-mark";
import { runFixture, type RunMoment } from "./run-fixtures";
import { fillOrder, runFrameIds, runPhaseOf } from "./run-frame";

/** ORV-374, ORV-368 design sections 3 and 4: what the board frames and the order of a fill. */

const FREE: RunHeld = { halted: null, pending: null };

describe("the step the board frames", () => {
  it.each<[RunMoment, string]>([
    ["start", "positioning"],
    ["brand", "brand"],
    ["logo", "logo"],
    ["done", "logo"],
    ["stopped", "brand"],
    ["failed", "brand"],
    // Positioning waits for an answer the form did not get: the end, not that step.
    ["part", "logo"],
  ])("%s frames %s", (moment, phase) => {
    expect(runPhaseOf(runFixture("th", moment), FREE)).toBe(phase);
  });

  it.each([
    ["positioning", 5, "positioning"],
    ["brand", 3, "identity-frame"],
    ["color", 6, "logo-mark"],
    ["logo", 6, "logo-mark"],
  ] as const)("%s frames %d cards wide and %s on a phone", (step, many, one) => {
    expect(runFrameIds(step, false)).toHaveLength(many);
    expect(runFrameIds(step, true)).toEqual([one]);
  });
});

describe("the order of a fill", () => {
  const before = {
    "identity-frame": "making",
    "core-idea": "making",
    name: "plain",
    color: "plain",
    positioning: "draft:ai",
  };
  // Listed out of board order: the order comes from where each node stands.
  const now = {
    color: "draft:rules",
    name: "draft:form",
    "core-idea": "draft:ai",
    "identity-frame": "draft:ai",
    positioning: "draft:ai",
  };

  it("fills left to right, 200 ms apart, with no glide to come", () => {
    expect(fillOrder(before, now, false)).toEqual([
      { id: "identity-frame", delay: 0 },
      { id: "core-idea", delay: 200 },
      { id: "name", delay: 400 },
      { id: "color", delay: 600 },
    ]);
  });

  it("holds what AI did not make until the view has arrived", () => {
    expect(fillOrder(before, now, true)).toEqual([
      { id: "identity-frame", delay: 0 },
      { id: "core-idea", delay: 200 },
      { id: "name", delay: 2_600 },
      { id: "color", delay: 2_800 },
    ]);
  });

  it("fades nothing that was there before, or that the person settled", () => {
    expect(fillOrder(now, now, false)).toEqual([]);
    expect(fillOrder({ name: "making" }, { name: "settled" }, false)).toEqual([]);
  });
});
