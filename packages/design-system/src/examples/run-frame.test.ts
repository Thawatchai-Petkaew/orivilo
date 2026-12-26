import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type RunHeld, stepsUnderWay } from "./node-mark";
import { runFixture, type RunMoment } from "./run-fixtures";
import { fillOrder, GLIDE_MS, heldForMarks, RunFrame, runFrameIds, runPhaseOf } from "./run-frame";

/** The board as far as `RunFrame` asks it: a view it can read and set. */
const board = vi.hoisted(() => ({
  width: 1000,
  view: { x: 0, y: 0, zoom: 1 },
  set: [] as Array<{ x: number; y: number; zoom: number }>,
  durations: [] as number[],
  /** No animation frame comes, as in a hidden tab: a glide stays where it is and never ends. */
  frozen: false,
  hidden: false,
  focusin: null as null | ((event: unknown) => void),
}));
const domNode = vi.hoisted(() => ({
  addEventListener: (type: string, heard: (event: unknown) => void) => {
    if (type === "focusin") board.focusin = heard;
  },
  removeEventListener: () => {},
  querySelector: () => null,
  ownerDocument: {
    get hidden() {
      return board.hidden;
    },
  },
}));
vi.mock("@xyflow/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@xyflow/react")>()),
  useNodesInitialized: () => true,
  useReactFlow: () => ({
    viewportInitialized: true,
    getViewport: () => ({ ...board.view }),
    setViewport: (next: { x: number; y: number; zoom: number }, how: { duration: number }) => {
      board.set.push({ ...next });
      board.durations.push(how.duration);
      if (how.duration === 0) {
        board.view = { ...next };
        return Promise.resolve(true);
      }
      if (board.frozen) return new Promise(() => {});
      board.view = { ...next };
      return new Promise((done) => setTimeout(done, how.duration));
    },
  }),
  useStore: (pick: (state: unknown) => unknown) =>
    pick({
      width: board.width,
      height: 700,
      domNode,
    }),
  useStoreApi: () => ({ getState: () => ({ nodeLookup: new Map() }) }),
}));
vi.mock("./frame-view", () => ({
  useFontCount: () => 0,
  // What a person does is heard on the drawn board, in the stories.
  useHandTrace: () => {},
  usePersonMoves: () => {},
  // No card is in hand; the rule itself runs on the drawn board in the stories.
  whenHandsFree: (_dom: unknown, _wait: number, move: () => void) => (move(), () => {}),
  // Another place for each set of cards, so a glide shows.
  findView: ({ ids }: { ids: readonly string[] }) => ({
    view: { x: ids.length * 100, y: 0, zoom: 1 },
    all: false,
  }),
}));

/** ORV-374, ORV-368 design sections 3 and 4: what the board frames and the order of a fill. */

const FREE: RunHeld = { halted: null, pending: null };

describe("the step the board frames", () => {
  it.each<[RunMoment, string]>([
    ["start", "positioning"],
    ["brand", "brand"],
    ["words", "verbal"],
    ["logo", "logo"],
    ["done", "logo"],
    ["stopped", "brand"],
    ["failed", "brand"],
    // Positioning waits for an answer the form did not get: the end, not that step.
    ["part", "logo"],
  ])("%s frames %s", (moment, phase) => {
    expect(runPhaseOf(runFixture("th", moment), FREE)).toBe(phase);
  });

  it("puts the words' card first while they are drafted", () => {
    expect(runFrameIds("verbal", false)).toEqual(["verbal", "core-idea", "identity-frame"]);
  });

  it.each([
    ["positioning", 5, "positioning"],
    ["brand", 3, "identity-frame"],
    ["verbal", 3, "verbal"],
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
      { id: "name", delay: 200 },
      { id: "core-idea", delay: 400 },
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

describe("what the marks go by", () => {
  const running = runFixture("th", "brand");

  it("D26: draws no working mark after the server refused", () => {
    expect(stepsUnderWay(running, FREE)).toEqual(["brand"]);
    expect(stepsUnderWay(running, heldForMarks({ halted: "refused", pending: null }))).toEqual([]);
  });

  it("D21: keeps the ring of the step under way, and gives no other one, after a lost stop", () => {
    expect(stepsUnderWay(running, heldForMarks(FREE, true))).toEqual(["brand"]);
    const next = runFixture("th", "start");
    const run = next.run;
    if (run === undefined) throw new Error("the fixture holds a run");
    const steps = run.steps.map((s) => ({ ...s, state: "ready" as const }));
    const waiting = { ...next, run: { ...run, steps } };
    expect(stepsUnderWay(waiting, FREE)).toEqual(["positioning"]);
    expect(stepsUnderWay(waiting, heldForMarks(FREE, true))).toEqual([]);
  });

  it("says what the hook says otherwise", () => {
    const lost: RunHeld = { halted: "unreachable", pending: null };
    expect(heldForMarks(lost)).toBe(lost);
    expect(heldForMarks(FREE)).toBe(FREE);
  });
});

describe("the camera leaves a person's view alone (ORV-374 D37)", () => {
  const theirs = { current: false };
  /** The smallest object the React client renderer takes as a container. */
  const nothing = () => {};
  const listens = { addEventListener: nothing };
  const container = {
    ...listens,
    nodeType: 1,
    nodeName: "DIV",
    tagName: "DIV",
    namespaceURI: "http://www.w3.org/1999/xhtml",
    ownerDocument: { ...listens, nodeType: 9 },
  };
  let root: ReturnType<typeof createRoot>;
  const frame = (phase: "brand" | "logo" | "positioning") =>
    act(() =>
      root.render(
        createElement(RunFrame, {
          phase,
          step: { kind: "done", state: "D1", skipped: 0 },
          working: true,
          marks: {},
          theirs,
          mayMove: true,
          end: false,
          failed: undefined,
          free: { x: 0, y: 0, w: 1000, h: 700 },
          overview: { foot: 776, under: [] },
          screen: { w: board.width, h: 700 },
        }),
      ),
    );
  const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.stubGlobal("window", {
      // The one name of the browser the renderer reads on a commit: a frame of none.
      HTMLIFrameElement: Function,
      matchMedia: () => ({ matches: false }),
    });
    vi.stubGlobal("requestAnimationFrame", (run: () => void) => setTimeout(run, 16));
    vi.stubGlobal("cancelAnimationFrame", (id: number) => clearTimeout(id));
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    board.view = { x: 0, y: 0, zoom: 1 };
    board.set = [];
    board.width = 1000;
    board.durations = [];
    board.frozen = false;
    board.hidden = false;
    theirs.current = false;
    root = createRoot(container as unknown as Element);
    frame("positioning");
    // Two frames of 16 ms: a card is measured after the first.
    await wait(40);
  });
  afterEach(() => {
    act(() => root.unmount());
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("glides to the next step while the view stands where the last frame set it", async () => {
    frame("brand");
    await wait(2_000);
    await wait(600);
    frame("logo");
    await wait(2_000);
    expect(board.set.map((v) => v.x)).toEqual([500, 300, 600]);
    expect(theirs.current).toBe(false);
  });

  it("compares nothing while its own glide is still on the way", async () => {
    frame("brand");
    await wait(2_000);
    await wait(GLIDE_MS / 2);
    // Partway there: not where the glide will end, and not the person's doing.
    board.view = { x: 400, y: 0, zoom: 1 };
    // A pane of another size takes its place at once, inside the glide.
    board.width = 900;
    frame("brand");
    await wait(40);
    expect(theirs.current).toBe(false);
    expect(board.set.map((v) => v.x)).toEqual([500, 300, 300]);
  });

  it("counts a glide as ended when it has ended, not when the clock says so", async () => {
    board.frozen = true;
    frame("brand");
    await wait(2_000);
    // Long past the time it had: the board has not moved, and nobody moved it.
    await wait(10_000);
    board.frozen = false;
    frame("logo");
    await wait(2_000);
    expect(theirs.current).toBe(false);
    expect(board.set.map((v) => v.x)).toEqual([500, 300, 600]);
  });

  it("sets the frame with no glide in a hidden tab", async () => {
    board.hidden = true;
    frame("brand");
    await wait(2_000);
    expect(board.durations).toEqual([0, 0]);
  });

  it("leaves the view to a person who tabs to a card during a glide", async () => {
    board.frozen = true;
    frame("brand");
    await wait(2_000);
    board.focusin?.({ target: { closest: () => null } });
    expect(theirs.current).toBe(true);
  });

  // ORV-394 row 5: the map's button stands on a floating part.
  it("keeps its say when a control of a floating part takes the focus during a glide", async () => {
    board.frozen = true;
    frame("brand");
    await wait(2_000);
    board.focusin?.({ target: { closest: (s: string) => s === ".react-flow__panel" || null } });
    expect(theirs.current).toBe(false);
  });

  it.each([
    ["moved along", { x: 40, y: 0, zoom: 1 }],
    ["moved down", { x: 500, y: -30, zoom: 1 }],
    ["zoomed", { x: 500, y: 0, zoom: 0.8 }],
  ])("does not glide from a view the person %s, however they did it", async (_, view) => {
    board.view = view;
    frame("brand");
    await wait(2_000);
    expect(board.set).toHaveLength(1);
    expect(board.view).toEqual(view);
    // The view is theirs from then on.
    expect(theirs.current).toBe(true);
  });
});
