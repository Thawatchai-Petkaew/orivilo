import type { RunStepId, RunStepView, RunView } from "@orivilo/intent-engine";
import { act, StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { runStep as runStepAction, setRun as setRunAction } from "../run-actions";
import { type BrandRun, useBrandRun } from "./useBrandRun";

/**
 * ORV-368 tech notes section 3 (The client), rows 4, 5 and 13. This project's tests have no DOM, so
 * the real React client renderer mounts a component that renders nothing into the smallest object it
 * accepts as a container: effects, cleanups, Strict Mode and batching are React's own. Time is fake.
 */

type StepState = RunStepView["state"];
/** A view as the server sends it: every call builds a new object, as every page read does. */
function view(
  state: RunView["state"],
  next: RunStepId | null,
  steps: Partial<Record<RunStepId, StepState>> = {},
  events = 0,
): RunView {
  return {
    events,
    state,
    filled: 0,
    total: 9,
    steps: (["positioning", "brand", "logo"] as const).map((id) => ({
      id,
      state: steps[id] ?? (id === next ? "ready" : "waiting"),
      reason: null,
      retryAt: null,
      held: false,
    })),
    next,
    asked: null,
    offer: null,
  };
}
const ready = (step: RunStepId = "positioning") => view("on", step);
const running = (step: RunStepId = "positioning", state: RunView["state"] = "on") =>
  view(state, null, { [step]: "running" });
const stopped = (steps: Partial<Record<RunStepId, StepState>> = {}) => view("stopped", null, steps);

/** What the two actions answer: the step or the switch taken, or a refusal. */
type StepAnswer = Awaited<ReturnType<typeof runStepAction>>;
type SetAnswer = Awaited<ReturnType<typeof setRunAction>>;
const STARTED: StepAnswer = { ok: true, value: { status: "started" } };
const SWITCHED: SetAnswer = { ok: true, value: { to: "on" } };
const REFUSED = {
  ok: false,
  error: "forbidden",
  code: "FORBIDDEN",
  requestId: "r1",
  retryable: false,
} as const satisfies StepAnswer & SetAnswer;
/** A refusal a later ask may not meet: one passing database error is enough. */
const FAILED = {
  ok: false,
  error: "failed",
  code: "INTERNAL_ERROR",
  requestId: "r2",
  retryable: false,
} as const satisfies StepAnswer & SetAnswer;
function deferred<Answer>() {
  let resolve!: (answer: Answer) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<Answer>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

const roots: Root[] = [];

function mount(first: RunView, { strict = false } = {}) {
  const calls: Array<ReturnType<typeof deferred<StepAnswer>>> = [];
  const presses: Array<ReturnType<typeof deferred<SetAnswer>>> = [];
  const runStep = vi.fn(
    (input: { projectId: string; step: RunStepId; by: "run"; seen: number }) => {
      void input;
      calls.push(deferred<StepAnswer>());
      return calls.at(-1)!.promise;
    },
  );
  const setRun = vi.fn(
    (input: { projectId: string; to: "on" | "stopped"; offered?: RunStepId[] }) => {
      void input;
      presses.push(deferred<SetAnswer>());
      return presses.at(-1)!.promise;
    },
  );
  const refresh = vi.fn();
  /** What `readRun` finds: the number of events, or no answer at all, or a refusal. */
  const server = { events: 0, answers: "yes" as "yes" | "no" | "refuses" | "fails" };
  const readRun = vi.fn(async (input: { projectId: string }) => {
    void input;
    if (server.answers === "no") throw new Error("no answer");
    if (server.answers === "fails") return FAILED;
    return server.answers === "refuses" ? REFUSED : ({ ok: true, events: server.events } as const);
  });
  let hook!: BrandRun;
  let current = first;

  function Probe({ run }: { run: RunView }) {
    hook = useBrandRun({ projectId: "p1", run, runStep, setRun, readRun, refresh });
    return null;
  }
  const container = {
    nodeType: 1,
    nodeName: "DIV",
    tagName: "DIV",
    namespaceURI: "http://www.w3.org/1999/xhtml",
    ownerDocument: { nodeType: 9, addEventListener() {}, removeEventListener() {} },
    addEventListener() {},
    removeEventListener() {},
  };
  const root = createRoot(container as unknown as Element);
  roots.push(root);
  const draw = () => {
    const probe = <Probe run={current} />;
    act(() => root.render(strict ? <StrictMode>{probe}</StrictMode> : probe));
  };
  draw();

  return {
    calls,
    presses,
    runStep,
    setRun,
    refresh,
    readRun,
    server,
    steps: () => runStep.mock.calls.map(([input]) => input.step),
    hook: () => hook,
    show(next: RunView) {
      current = next;
      draw();
    },
    async answer(i: number, answer: StepAnswer = STARTED) {
      await act(async () => calls[i]!.resolve(answer));
    },
    async lose(i: number) {
      await act(async () => calls[i]!.reject(new Error("no answer")));
    },
    async answerPress(i: number, answer: SetAnswer = SWITCHED) {
      await act(async () => presses[i]!.resolve(answer));
    },
    async losePress(i: number) {
      await act(async () => presses[i]!.reject(new Error("no answer")));
    },
    stop: () => act(() => hook.stop()),
    goOn: () => act(() => hook.goOn()),
    offer: (steps: RunStepId[]) => act(() => hook.offer(steps)),
    unmount: () => act(() => root.unmount()),
  };
}

const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

/** `n` turns of 3 s, one at a time: each answer is drawn before the next timer is set. */
const turns = async (n: number) => {
  for (let i = 0; i < n; i += 1) await wait(3_000);
};

beforeEach(() => {
  vi.useFakeTimers();
  // The window and the document the hook listens to (D20), with the one name React reads.
  vi.stubGlobal("window", Object.assign(new EventTarget(), { HTMLIFrameElement: class {} }));
  vi.stubGlobal("document", Object.assign(new EventTarget(), { visibilityState: "visible" }));
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
});
afterEach(() => {
  act(() => roots.splice(0).forEach((root) => root.unmount()));
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("useBrandRun starts the ready step", () => {
  it("calls the step the view names as next, once, by the run, then reads the page again", async () => {
    const page = mount(ready("brand"));
    expect(page.runStep.mock.calls).toEqual([
      [{ projectId: "p1", step: "brand", by: "run", seen: 0 }],
    ]);
    expect(page.refresh).not.toHaveBeenCalled();
    await page.answer(0);
    expect(page.refresh).toHaveBeenCalledTimes(1);
    expect(page.runStep).toHaveBeenCalledTimes(1);
  });

  it("calls once under Strict Mode, which runs every effect twice", () => {
    expect(mount(ready(), { strict: true }).steps()).toEqual(["positioning"]);
  });

  it("goes on to the next step as the new views arrive", async () => {
    const page = mount(ready("positioning"));
    await page.answer(0);
    page.show(running("positioning"));
    page.show(ready("brand"));
    await page.answer(1);
    page.show(running("brand"));
    page.show(ready("logo"));
    expect(page.steps()).toEqual(["positioning", "brand", "logo"]);
  });

  it.each([
    ["no run", view("none", null)],
    ["an ended run", view("ended", null)],
    ["a stopped run (row 5)", stopped()],
    ["a failed step only", view("ended", null, { brand: "failed" })],
    // The engine names no next step here; the hook does not rest on that alone.
    ["a stopped run that names a step", view("stopped", "brand")],
    ["an ended run that names a step", view("ended", "brand")],
  ])("does nothing on %s: no call and no read", async (_, run) => {
    const page = mount(run);
    await wait(60_000);
    expect(page.runStep).not.toHaveBeenCalled();
    expect(page.setRun).not.toHaveBeenCalled();
    expect(page.refresh).not.toHaveBeenCalled();
  });

  it("goes past a step that failed to the one the view names", () => {
    const page = mount(view("on", "logo", { brand: "failed" }));
    expect(page.steps()).toEqual(["logo"]);
  });

  it("does not call again while the views keep naming an answered step, and keeps asking", async () => {
    const page = mount(ready());
    await page.answer(0);
    page.show(ready());
    page.show(ready());
    await turns(3);
    expect(page.runStep).toHaveBeenCalledTimes(1);
    expect(page.readRun).toHaveBeenCalledTimes(3);
    expect(page.refresh).toHaveBeenCalledTimes(1);
  });

  it("stops at a refused call, says so, and calls again only on go on", async () => {
    const page = mount(ready());
    await page.answer(0, REFUSED);
    page.show(ready());
    await wait(60_000);
    expect(page.runStep).toHaveBeenCalledTimes(1);
    expect(page.hook().halted).toBe("refused");
    expect(page.hook().again).toBe("go");
    // D22: a refused answer was not taken, so the page is not read again.
    expect(page.refresh).not.toHaveBeenCalled();
    page.goOn();
    expect(page.steps()).toEqual(["positioning", "positioning"]);
    expect(page.hook().halted).toBeNull();
    // The run is already on, so going on agrees to nothing new.
    expect(page.setRun).not.toHaveBeenCalled();
  });

  it("drops a refusal once the view names another step", async () => {
    const page = mount(ready("positioning"));
    await page.answer(0, REFUSED);
    page.show(ready("brand"));
    expect(page.hook().halted).toBeNull();
    await wait(3_000);
    page.show(ready("brand"));
    expect(page.steps()).toEqual(["positioning", "brand"]);
  });
});

describe("a view that changes under a call", () => {
  it("makes no second call while one is under way, whatever the views name", async () => {
    const page = mount(ready("positioning"));
    page.show(ready("positioning"));
    page.show(ready("brand"));
    page.show(view("on", "logo"));
    await wait(30_000);
    expect(page.steps()).toEqual(["positioning"]);
  });

  it("does not call on a view that was there before the answer, but on the one read after it", async () => {
    const page = mount(ready("positioning"));
    page.show(ready("brand"));
    await page.answer(0);
    expect(page.steps()).toEqual(["positioning"]);
    page.show(ready("brand"));
    expect(page.steps()).toEqual(["positioning", "brand"]);
  });
});

describe("a running step (rows 2 and 13)", () => {
  it("row 13: with the step running elsewhere, asks every 3 s and calls nothing", async () => {
    const page = mount(running());
    await wait(2_999);
    expect(page.readRun).not.toHaveBeenCalled();
    await wait(1);
    expect(page.readRun.mock.calls).toEqual([[{ projectId: "p1" }]]);
    await wait(3_000);
    page.show(running());
    await wait(3_000);
    expect(page.readRun).toHaveBeenCalledTimes(3);
    expect(page.runStep).not.toHaveBeenCalled();
    // The same number of events: the page is not read again.
    expect(page.refresh).not.toHaveBeenCalled();
  });

  it("reads the page again once the number of events has changed, and only then", async () => {
    const page = mount(running());
    await wait(3_000);
    page.server.events = 1;
    await wait(3_000);
    expect(page.refresh).toHaveBeenCalledTimes(1);
    page.show(view("on", null, { positioning: "running" }, 1));
    await wait(9_000);
    expect(page.refresh).toHaveBeenCalledTimes(1);
  });

  it("asks one at a time while an answer is slow", async () => {
    const page = mount(running());
    page.readRun.mockImplementationOnce(() => new Promise(() => {}));
    await wait(3_000);
    page.show(running());
    await wait(30_000);
    expect(page.readRun).toHaveBeenCalledTimes(1);
  });

  it("gives up after three asks with no answer, never reads the page, and asks again on a press", async () => {
    const page = mount(running());
    page.server.answers = "no";
    await turns(2);
    expect(page.hook().halted).toBeNull();
    await turns(1);
    expect(page.hook().halted).toBe("unreachable");
    await turns(5);
    expect(page.readRun).toHaveBeenCalledTimes(3);
    expect(page.refresh).not.toHaveBeenCalled();
    expect(page.hook().again).toBe("retry");
    page.server.answers = "yes";
    await act(async () => page.hook().goOn());
    expect(page.readRun).toHaveBeenCalledTimes(4);
    expect(page.hook().halted).toBeNull();
    expect(page.hook().again).toBeNull();
    // It reads, and starts nothing.
    expect(page.setRun).not.toHaveBeenCalled();
    expect(page.runStep).not.toHaveBeenCalled();
    await wait(3_000);
    expect(page.readRun).toHaveBeenCalledTimes(5);
  });

  it("counts asks with no answer in a row only", async () => {
    const page = mount(running());
    for (const answers of ["no", "no", "yes", "no", "no"] as const) {
      page.server.answers = answers;
      await wait(3_000);
    }
    expect(page.hook().halted).toBeNull();
  });

  it("stops asking at signed out, not allowed or not found, and says so", async () => {
    const page = mount(running());
    page.server.answers = "refuses";
    await wait(30_000);
    expect(page.hook().halted).toBe("refused");
    expect(page.hook().again).toBe("retry");
    expect(page.readRun).toHaveBeenCalledTimes(1);
  });

  it.each(["none", "stopped", "ended"] as const)(
    "D19: an ask answered failed counts as one with no answer, also with the run %s",
    async (state) => {
      const page = mount(running("logo", state));
      page.server.answers = "fails";
      await turns(2);
      expect(page.hook().halted).toBeNull();
      await turns(1);
      expect(page.hook().halted).toBe("unreachable");
      await turns(3);
      expect(page.readRun).toHaveBeenCalledTimes(3);
    },
  );

  it("D19: the button after a lost ask only looks: it loads, and with no answer nothing changes", async () => {
    const page = mount(running("brand", "stopped"));
    page.server.answers = "no";
    await turns(3);
    let lose!: () => void;
    page.readRun.mockImplementationOnce(
      () => new Promise((_, no) => (lose = () => no(new Error("no answer")))),
    );
    page.goOn();
    expect(page.hook().looking).toBe(true);
    await act(async () => lose());
    expect(page.hook().looking).toBe(false);
    expect(page.hook().halted).toBe("unreachable");
    // The stop is not lifted.
    expect(page.setRun).not.toHaveBeenCalled();
  });

  it("D19: a page that was read again clears it, and the asks go on", async () => {
    const page = mount(running("logo", "ended"));
    page.server.answers = "no";
    await turns(3);
    page.server.answers = "yes";
    page.show(running("logo", "ended"));
    expect(page.hook().halted).toBeNull();
    await turns(1);
    expect(page.readRun).toHaveBeenCalledTimes(4);
  });

  it("stops asking once the step ends", async () => {
    const page = mount(running());
    page.show(view("ended", null, { positioning: "filled" }));
    await wait(30_000);
    expect(page.readRun).not.toHaveBeenCalled();
  });

  it.each(["none", "stopped", "ended"] as const)(
    "asks about a step that a person started while the run is %s",
    async (state) => {
      const page = mount(running("logo", state));
      await wait(3_000);
      expect(page.readRun).toHaveBeenCalledTimes(1);
      expect(page.runStep).not.toHaveBeenCalled();
    },
  );
});

describe("a reload and a second hook (row 5)", () => {
  it("a reload during a call, with the claim written, reads and does not call", async () => {
    const first = mount(ready());
    first.unmount();
    const second = mount(running());
    await wait(9_000);
    expect(second.runStep).not.toHaveBeenCalled();
    expect(second.readRun).toHaveBeenCalled();
    await first.answer(0);
    expect(first.refresh).not.toHaveBeenCalled();
  });

  it("a second hook given the same view does not call, and asks for a newer one", async () => {
    const run = ready();
    const first = mount(run);
    const second = mount(run);
    expect(first.runStep).toHaveBeenCalledTimes(1);
    expect(second.runStep).not.toHaveBeenCalled();
    second.server.events = 1;
    await wait(3_000);
    expect(second.refresh).toHaveBeenCalledTimes(1);
  });
});

describe("stop and go on (row 4)", () => {
  it("a stop during a step: the step is read to its end and no next one starts", async () => {
    const page = mount(ready("positioning"));
    await page.answer(0);
    page.show(running("positioning"));
    page.stop();
    expect(page.setRun.mock.calls).toEqual([[{ projectId: "p1", to: "stopped" }]]);
    expect(page.hook().pending).toBe("stop");
    // A read made before the stop was written still says the run is on.
    page.show(ready("brand"));
    await page.answerPress(0);
    page.show(ready("brand"));
    await wait(30_000);
    expect(page.steps()).toEqual(["positioning"]);
    page.show(stopped({ positioning: "filled" }));
    expect(page.hook().pending).toBeNull();
    expect(page.steps()).toEqual(["positioning"]);
  });

  it("lets go of its own stop once a view shows it, so a go on from another tab drives again", async () => {
    const page = mount(running());
    page.stop();
    await page.answerPress(0);
    page.show(stopped());
    page.show(ready("brand"));
    expect(page.steps()).toEqual(["brand"]);
  });

  it("go on writes on, waits for the answer, then starts from the view that names a step", async () => {
    const page = mount(stopped());
    page.goOn();
    expect(page.setRun.mock.calls).toEqual([[{ projectId: "p1", to: "on" }]]);
    expect(page.hook().pending).toBe("go");
    await page.answerPress(0);
    expect(page.hook().pending).toBeNull();
    expect(page.refresh).toHaveBeenCalledTimes(1);
    expect(page.runStep).not.toHaveBeenCalled();
    page.show(ready("brand"));
    expect(page.steps()).toEqual(["brand"]);
  });

  it("go on with a run that is on and not held writes on, for the offer of row 12", async () => {
    const page = mount(ready());
    await page.answer(0);
    page.goOn();
    expect(page.setRun.mock.calls).toEqual([[{ projectId: "p1", to: "on" }]]);
    // The view already called on starts nothing more, also after the answer.
    await page.answerPress(0);
    expect(page.steps()).toEqual(["positioning"]);
  });

  it("calls again after giving up, a stop and a go on", async () => {
    const page = mount(ready());
    for (const i of [0, 1, 2]) {
      await page.lose(i);
      await wait(3_000);
    }
    page.stop();
    await page.answerPress(0);
    page.show(stopped());
    page.goOn();
    await page.answerPress(1);
    page.show(ready());
    expect(page.runStep).toHaveBeenCalledTimes(4);
  });

  it("a second press while one is under way is ignored", () => {
    const page = mount(stopped());
    act(() => {
      page.hook().goOn();
      page.hook().goOn();
    });
    page.goOn();
    expect(page.setRun).toHaveBeenCalledTimes(1);
    page.stop();
    page.stop();
    expect(page.setRun.mock.calls.map(([input]) => input.to)).toEqual(["on", "stopped"]);
  });

  it("a stop pressed after go on is not undone by the answer to go on", async () => {
    const page = mount(stopped());
    page.goOn();
    page.stop();
    await page.answerPress(0);
    page.show(ready("brand"));
    expect(page.hook().pending).toBe("stop");
    expect(page.runStep).not.toHaveBeenCalled();
  });

  it("D21: a stop with no answer is sent three times, 3 s apart, and never more", async () => {
    const page = mount(running());
    page.stop();
    for (const i of [0, 1]) {
      await page.losePress(i);
      // Still being sent: it reads as stopping, and a second press adds nothing.
      expect(page.hook()).toMatchObject({ pending: "stop", stopLost: false });
      page.stop();
      await wait(2_999);
      expect(page.setRun).toHaveBeenCalledTimes(i + 1);
      await wait(1);
      expect(page.setRun).toHaveBeenCalledTimes(i + 2);
    }
    await page.answerPress(2, FAILED);
    expect(page.hook()).toMatchObject({ stopLost: true, pending: null, halted: null });
    expect(page.hook().again).toBe("stop");
    await wait(60_000);
    expect(page.setRun.mock.calls.map(([input]) => input.to)).toEqual([
      "stopped",
      "stopped",
      "stopped",
    ]);
    expect(page.refresh).not.toHaveBeenCalled();
  });

  it("D21: a refused stop is not sent again, and this page starts no step", async () => {
    const page = mount(running());
    page.stop();
    await page.answerPress(0, REFUSED);
    expect(page.hook()).toMatchObject({ stopLost: true, pending: null, halted: null });
    page.show(ready("brand"));
    await wait(30_000);
    expect(page.setRun).toHaveBeenCalledTimes(1);
    expect(page.runStep).not.toHaveBeenCalled();
    // D22: not taken, so the page is not read again.
    expect(page.refresh).not.toHaveBeenCalled();
    // Stop stays the button, and a new press sends again.
    page.stop();
    expect(page.setRun).toHaveBeenCalledTimes(2);
    expect(page.hook()).toMatchObject({ stopLost: false, pending: "stop" });
  });

  it("D21: a second try that is taken ends it", async () => {
    const page = mount(running());
    page.stop();
    await page.losePress(0);
    await wait(3_000);
    await page.answerPress(1);
    expect(page.refresh).toHaveBeenCalledTimes(1);
    await wait(30_000);
    expect(page.setRun).toHaveBeenCalledTimes(2);
    expect(page.hook().stopLost).toBe(false);
  });

  it("D21: an unmount between two tries leaves no timer", async () => {
    const page = mount(ready());
    page.stop();
    await page.losePress(0);
    page.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("D21: the button after a lost ask never lifts a stop the server did not take", async () => {
    const page = mount(running());
    page.stop();
    await page.answerPress(0, REFUSED);
    page.server.answers = "no";
    await turns(3);
    // The lost stop has the say over the lost ask.
    expect(page.hook()).toMatchObject({ stopLost: true, halted: null });
    page.goOn();
    expect(page.setRun).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["no answer", "unreachable"],
    ["a refusal", "refused"],
  ] as const)(
    "a go on that gets %s says %s, reads nothing, and writes on again",
    async (kind, why) => {
      const page = mount(stopped());
      page.goOn();
      if (kind === "no answer") await page.losePress(0);
      else await page.answerPress(0, REFUSED);
      expect(page.hook()).toMatchObject({ halted: why, pending: null });
      expect(page.hook().again).toBe("go");
      expect(page.refresh).not.toHaveBeenCalled();
      page.goOn();
      expect(page.setRun.mock.calls.map(([input]) => input.to)).toEqual(["on", "on"]);
    },
  );

  it("D21: a run that ended has no lost stop to say, and starts nothing if it is on again", async () => {
    const page = mount(running());
    page.stop();
    await page.answerPress(0, REFUSED);
    page.show(view("ended", null));
    expect(page.hook()).toMatchObject({
      stopLost: false,
      halted: null,
      again: null,
      pending: null,
    });
    page.server.answers = "no";
    await act(async () => void window.dispatchEvent(new Event("online")));
    await act(async () => void window.dispatchEvent(new Event("online")));
    await act(async () => void window.dispatchEvent(new Event("online")));
    // A look that gets no answer is said again: the lost stop no longer has the say over it.
    expect(page.hook().halted).toBe("unreachable");
    page.server.answers = "yes";
    await act(async () => void window.dispatchEvent(new Event("online")));
    page.show(ready("logo"));
    await wait(30_000);
    // The person's stop still holds, and is said again while the run is on.
    expect(page.hook()).toMatchObject({ stopLost: true, again: "stop" });
    expect(page.runStep).not.toHaveBeenCalled();
  });

  it("D19: a go on the server took, with its answer lost, goes on once a view reads on", async () => {
    const page = mount(stopped());
    page.goOn();
    await page.losePress(0);
    expect(page.hook()).toMatchObject({ halted: "unreachable", again: "go" });
    page.server.events = 1;
    await act(async () => void window.dispatchEvent(new Event("online")));
    expect(page.refresh).toHaveBeenCalledTimes(1);
    page.show(view("on", "brand", {}, 1));
    expect(page.hook()).toMatchObject({ halted: null, again: null, pending: null });
    expect(page.steps()).toEqual(["brand"]);
    expect(page.setRun).toHaveBeenCalledTimes(1);
  });

  it("D19: a go on whose answer is lost after a view already read on goes on too", async () => {
    const page = mount(stopped());
    page.goOn();
    page.show(view("on", "brand", {}, 1));
    expect(page.steps()).toEqual([]);
    await page.losePress(0);
    expect(page.hook()).toMatchObject({ halted: null, again: null, pending: null });
    expect(page.steps()).toEqual(["brand"]);
    expect(page.setRun).toHaveBeenCalledTimes(1);
  });

  it("D19: a lost go on stays said while the views read stopped", async () => {
    const page = mount(stopped());
    page.goOn();
    await page.losePress(0);
    page.show(stopped());
    expect(page.hook()).toMatchObject({ halted: "unreachable", again: "go" });
  });

  it("forgets a stop the server did not take once a view shows the run stopped", async () => {
    const page = mount(running());
    page.stop();
    await page.answerPress(0, REFUSED);
    page.show(stopped());
    expect(page.hook()).toMatchObject({ stopLost: false, halted: null, pending: null });
  });
});

describe("the page asks once when it is looked at again (D20)", () => {
  const online = () => act(async () => void window.dispatchEvent(new Event("online")));
  const seen = (state: string) =>
    act(async () => {
      Object.assign(document, { visibilityState: state });
      document.dispatchEvent(new Event("visibilitychange"));
    });

  it.each(["none", "stopped", "ended"] as const)(
    "online again and back in view, with the run %s",
    async (state) => {
      const page = mount(view(state, null));
      await online();
      expect(page.readRun).toHaveBeenCalledTimes(1);
      expect(page.refresh).not.toHaveBeenCalled();
      page.server.events = 2;
      await seen("hidden");
      expect(page.readRun).toHaveBeenCalledTimes(1);
      await seen("visible");
      expect(page.readRun).toHaveBeenCalledTimes(2);
      expect(page.refresh).toHaveBeenCalledTimes(1);
    },
  );

  it("clears a server that could not be reached", async () => {
    const page = mount(running("logo", "ended"));
    page.server.answers = "no";
    await turns(3);
    page.server.answers = "yes";
    await online();
    expect(page.hook().halted).toBeNull();
  });

  it("listens to nothing once unmounted", async () => {
    const page = mount(view("ended", null));
    page.unmount();
    await online();
    await seen("visible");
    expect(page.readRun).not.toHaveBeenCalled();
  });
});

describe("a call with no answer", () => {
  it("is tried again after 3 s, without reading the page meanwhile", async () => {
    const page = mount(ready());
    await page.lose(0);
    expect(page.refresh).not.toHaveBeenCalled();
    page.show(ready());
    await wait(2_999);
    expect(page.runStep).toHaveBeenCalledTimes(1);
    await wait(1);
    expect(page.runStep).toHaveBeenCalledTimes(2);
  });

  it("gives up after three in a row, and go on starts over", async () => {
    const page = mount(ready());
    for (const i of [0, 1, 2]) {
      expect(page.hook().halted).toBeNull();
      await page.lose(i);
      await wait(3_000);
    }
    await wait(60_000);
    expect(page.runStep).toHaveBeenCalledTimes(3);
    expect(page.hook().halted).toBe("unreachable");
    expect(page.hook().again).toBe("retry");
    expect(page.refresh).not.toHaveBeenCalled();
    // The button only looks; the run, still on, then goes on by itself.
    await act(async () => page.hook().goOn());
    expect(page.readRun).toHaveBeenCalledTimes(1);
    expect(page.setRun).not.toHaveBeenCalled();
    expect(page.runStep).toHaveBeenCalledTimes(4);
    expect(page.hook().halted).toBeNull();
    await page.lose(3);
    await wait(3_000);
    expect(page.runStep).toHaveBeenCalledTimes(5);
  });

  it("counts in a row only: an answer starts the count again", async () => {
    const page = mount(ready("positioning"));
    await page.lose(0);
    await wait(3_000);
    await page.lose(1);
    await wait(3_000);
    await page.answer(2);
    page.show(ready("brand"));
    await page.lose(3);
    await wait(3_000);
    expect(page.hook().halted).toBeNull();
    expect(page.runStep).toHaveBeenCalledTimes(5);
  });

  it("is not tried again when a newer view shows the step running", async () => {
    const page = mount(ready());
    await page.lose(0);
    page.show(running());
    await wait(30_000);
    expect(page.runStep).toHaveBeenCalledTimes(1);
  });

  it("a stop during the wait keeps it from being tried again", async () => {
    const page = mount(ready());
    await page.lose(0);
    page.stop();
    await wait(30_000);
    expect(page.runStep).toHaveBeenCalledTimes(1);
  });

  it("an unmount during the wait leaves no timer and makes no call", async () => {
    const page = mount(ready());
    await page.lose(0);
    page.unmount();
    expect(vi.getTimerCount()).toBe(0);
    await wait(30_000);
    expect(page.runStep).toHaveBeenCalledTimes(1);
  });

  it("an unmount during a read leaves no timer", async () => {
    const page = mount(running());
    page.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("an answer after unmount reads nothing and tries nothing", async () => {
    const page = mount(ready());
    page.unmount();
    await page.lose(0);
    await wait(30_000);
    expect(page.refresh).not.toHaveBeenCalled();
    expect(page.runStep).toHaveBeenCalledTimes(1);
  });
});

describe("a step that goes silent (D7)", () => {
  it("reads the page once after 120 s of running with no new event, and not again", async () => {
    const page = mount(running());
    await turns(39);
    expect(page.refresh).not.toHaveBeenCalled();
    await turns(1);
    expect(page.refresh).toHaveBeenCalledTimes(1);
    page.show(running());
    await turns(60);
    expect(page.refresh).toHaveBeenCalledTimes(1);
  });

  it("goes on once the page reads the claim as failed", async () => {
    const page = mount(running("brand"));
    await turns(40);
    page.show(view("on", "logo", { brand: "failed" }));
    expect(page.steps()).toEqual(["logo"]);
  });

  it("counts anew for another step, and after the step has ended", async () => {
    const page = mount(running("positioning"));
    await turns(30);
    page.show(running("brand"));
    await turns(39);
    expect(page.refresh).not.toHaveBeenCalled();
    await turns(1);
    expect(page.refresh).toHaveBeenCalledTimes(1);
    page.show(view("ended", null));
    page.show(running("brand"));
    await turns(39);
    expect(page.refresh).toHaveBeenCalledTimes(1);
    await turns(1);
    expect(page.refresh).toHaveBeenCalledTimes(2);
  });

  it("waits for an answer from the server, so a lost connection never reads the page", async () => {
    const page = mount(running());
    await turns(38);
    page.server.answers = "no";
    await turns(2);
    expect(page.refresh).not.toHaveBeenCalled();
    page.server.answers = "yes";
    await turns(1);
    expect(page.refresh).toHaveBeenCalledTimes(1);
  });
});

describe("what the server takes (ORV-368 S1, row 12)", () => {
  it("sends the number of events of the view it calls on", async () => {
    const page = mount(view("on", "brand", {}, 7));
    expect(page.runStep.mock.calls[0]?.[0].seen).toBe(7);
  });

  it("calls again after not-now once the events have moved, with their new number", async () => {
    const page = mount(view("on", "brand", {}, 2));
    await page.answer(0, { ok: true, value: { status: "not-now" } });
    page.show(view("on", "brand", {}, 3));
    expect(page.runStep.mock.calls.map(([input]) => input.seen)).toEqual([2, 3]);
  });

  it("does not call again after not-now while the events stand", async () => {
    const page = mount(view("on", "brand", {}, 2));
    await page.answer(0, { ok: true, value: { status: "not-now" } });
    page.show(view("on", "brand", {}, 2));
    await turns(2);
    expect(page.runStep).toHaveBeenCalledTimes(1);
  });

  it("does not call a started step again, whatever the events say", async () => {
    const page = mount(view("on", "brand", {}, 2));
    await page.answer(0);
    page.show(view("on", "brand", {}, 3));
    expect(page.runStep).toHaveBeenCalledTimes(1);
  });

  it("the offer's press sends the steps whose cost was shown, and reads the page after it", async () => {
    const page = mount(view("none", null));
    page.offer(["positioning", "logo"]);
    expect(page.setRun.mock.calls).toEqual([
      [{ projectId: "p1", to: "on", offered: ["positioning", "logo"] }],
    ]);
    expect(page.hook().pending).toBe("go");
    await page.answerPress(0);
    expect(page.refresh).toHaveBeenCalledTimes(1);
    expect(page.hook().pending).toBeNull();
  });

  it("a second press of the offer while one is under way is ignored", () => {
    const page = mount(view("none", null));
    page.offer(["brand"]);
    page.offer(["brand"]);
    expect(page.setRun).toHaveBeenCalledTimes(1);
  });
});
