import { messagesFor } from "@orivilo/design-system";
import {
  ANSWER_MAX_CHARS,
  CORE_IDEA_MAX,
  INTAKE_VERSION,
  POSITIONING_STATEMENT_MAX,
  toBusinessView,
} from "@orivilo/intent-engine";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { webMessages } from "../../../i18n/messages";

/**
 * ORV-285 tech notes T18 (spec rows 2, 3, 4, 7, 8 and 9 at the wrapper) and, from ORV-292, the draft
 * request and row 29 (a late failure after the viewer closed). There is no DOM in this project's
 * tests, so the hooks `ProjectBoard` uses are given a store, as `IntakeForm.test.tsx` does:
 * `useState` for its one outcome (the only state that starts as null), `useRef` for the count of
 * viewer closings, `useTransition` that runs the async function and holds `pending` until it
 * settles, `useMessages` for the locale and `useRouter` for a spy. The wrapper is called as a
 * function and its element's props are what it asks the screen for. ORV-374: a press of a paid step
 * goes through `runStep`, its outcome is a third state, and `useBrandRun` (proven in its own file)
 * is a stand-in. What the screen draws from
 * those props is the stories' proof (`business-board.stories.tsx`, the `Positioning` plays).
 * ORV-291 T22: the wrapper holds a second outcome and a second transition for the foundation
 * entries; the hooks are given two slots, in the order the wrapper calls them (the positioning
 * slot first), and a render starts at slot one. ORV-341: the logo mark's calls run in a third
 * transition, which holds `pending` until the test says the transition ended (the page's refresh
 * arrived), a second ref for the calls waiting for it, and `useEffect` runs when the test says so.
 */
const seed = vi.hoisted(() => ({
  locale: "en" as "en" | "th",
  last: null as unknown,
  pending: false,
  running: Promise.resolve() as Promise<unknown>,
  entered: null as unknown,
  entering: false,
  enteringRun: Promise.resolve() as Promise<unknown>,
  /** The press of a step from its slot, and why it was not taken. */
  asked: null as unknown,
  /** Which `useState(null)` and `useTransition` of the current render comes next. */
  states: 0,
  transitions: 0,
  /** The refs of the current render, in the order the wrapper takes them. */
  refs: [] as Array<{ current: unknown }>,
  refCalls: 0,
  /** The logo transition: pending until the test ends it, and the call it is running. */
  logoPending: false,
  logoRun: Promise.resolve() as Promise<unknown>,
  /** The effects of the current render, run by the test. */
  effects: [] as Array<() => void>,
}));
vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof import("react")>();
  return {
    ...react,
    useState: (initial: unknown) => {
      if (initial !== null) return react.useState(initial);
      const slot = seed.states++;
      if (slot === 2)
        return [
          seed.asked,
          (next: unknown) => {
            seed.asked = typeof next === "function" ? next(seed.asked) : next;
          },
        ] as const;
      return slot === 0
        ? ([
            seed.last,
            (next: unknown) => {
              seed.last = next;
            },
          ] as const)
        : ([
            seed.entered,
            (next: unknown) => {
              seed.entered = typeof next === "function" ? next(seed.entered) : next;
            },
          ] as const);
    },
    useRef: (initial: unknown) => (seed.refs[seed.refCalls++] ??= { current: initial }),
    useEffect: (run: () => void) => {
      seed.effects.push(run);
    },
    useTransition: () => {
      const slot = seed.transitions++;
      if (slot === 0)
        return [
          seed.pending,
          (run: () => Promise<void>) => {
            seed.pending = true;
            seed.running = run().finally(() => {
              seed.pending = false;
            });
          },
        ] as const;
      if (slot === 1)
        return [
          seed.entering,
          (run: () => Promise<void>) => {
            seed.entering = true;
            seed.enteringRun = run().finally(() => {
              seed.entering = false;
            });
          },
        ] as const;
      return [
        seed.logoPending,
        (run: () => Promise<void>) => {
          seed.logoPending = true;
          seed.logoRun = run();
        },
      ] as const;
    },
  };
});
vi.mock("@orivilo/design-system", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@orivilo/design-system")>()),
  useMessages: () => messagesFor(seed.locale),
  useLocale: () => seed.locale,
}));
const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
const canvas = vi.hoisted(() => ({
  theme: null as null | { theme: "dark" | "light"; setTheme: (theme: string) => void },
}));
vi.mock("../../ShellTheme", () => ({ useCanvasTheme: () => canvas.theme }));
const setLocale = vi.hoisted(() => vi.fn());
vi.mock("../../../i18n/actions", () => ({ setLocale }));
const choosePositioning = vi.hoisted(() => vi.fn());
vi.mock("../positioning-actions", () => ({ choosePositioning }));
const enterFoundation = vi.hoisted(() => vi.fn());
vi.mock("../foundation-actions", () => ({ enterFoundation }));
const pickLogoDraft = vi.hoisted(() => vi.fn());
vi.mock("../logo-actions", () => ({ pickLogoDraft }));
const runStep = vi.hoisted(() => vi.fn());
vi.mock("../run-actions", () => ({ runStep, readRun: vi.fn(), setRun: vi.fn() }));
/** What the board handed the hook on each render (F7: the wiring). */
const hookArgs = vi.hoisted(
  () => [] as Array<{ projectId: string; run: unknown; refresh(): void }>,
);
const brandRun = vi.hoisted(() => ({
  halted: null as "unreachable" | "refused" | null,
  stopLost: false,
  again: null as "retry" | "go" | "stop" | null,
  looking: false,
  pending: null as "stop" | "go" | null,
  stop: vi.fn(),
  goOn: vi.fn(),
  offer: vi.fn(),
}));
vi.mock("./useBrandRun", () => ({
  useBrandRun: (args: (typeof hookArgs)[number]) => {
    hookArgs.push(args);
    return brandRun;
  },
}));

const { ProjectBoard } = await import("./ProjectBoard");
const { ChatStopped } = await import("../../../client/ask-chat");

const PROJECT = "9a8b7c6d-1111-4222-8333-444455556666";
const GUIDEBOOK = `/business/${PROJECT}/guidebook`;
const ID = "5f0c6f7e-2b1d-4c3a-9e8f-0a1b2c3d4e5f";
const VIEW = toBusinessView({
  run: { events: [], now: 0 },
  project: { id: PROJECT, name: "ร้านกาแฟคั่วเอง", createdAt: "2026-11-18T03:15:00.000Z" },
  intake: { version: INTAKE_VERSION, idea: "ขายกาแฟคั่วสด" },
});
const STATEMENT = "กาแฟคั่วสดทุกเช้าสำหรับคนทำงานย่านเมืองเก่า";
/** What `runStep` answers when it claimed the step. */
const STARTED = { ok: true, value: { status: "started" } };
const pressOf = (step: string) => ({ projectId: PROJECT, step, by: "person", seen: 0 });
const failed = (extra: Record<string, unknown>) => ({
  ok: false,
  requestId: ID,
  retryable: false,
  ...extra,
});

/** The logo mark's controls as the wrapper hands them to the screen (spec rows 21, 24 and 25). */
type LogoControls = {
  sources: Readonly<Record<string, string>>;
  onDraw: () => Promise<{ kind: string; retryAt?: string }>;
  onPick: (draftId: string) => Promise<{ kind: string }>;
};
const LOGO_SOURCES = {
  "d-1": "/api/logo-drafts/d-1",
  "d-2": "/api/logo-drafts/d-2",
} as const;
type RunControls = {
  stopLost?: boolean;
  again?: string | null;
  looking?: boolean;
  held: { halted: string | null; pending: string | null };
  busy?: string | null;
  failure?: { step: string; line: string };
  onStop: () => void;
  onGo: () => void;
  onOffer: (steps: string[]) => void;
  onStep: (step: string) => void;
  onClosed?: (step: string) => void;
};
type Controls = {
  pending: "saving" | "drafting" | null;
  problem: "required" | "too-long" | null;
  failure: string | undefined;
  onChoose: (request: unknown) => void;
  onDraft: () => void;
  onDismiss: () => void;
};
type Outcome = {
  problems: { path: string; kind: string }[] | null;
  failure: string | undefined;
};
type BoardFoundation = {
  pending: "saving" | "drafting" | null;
  outcomes: Partial<Record<string, Outcome>>;
  onDraft: (from: string) => void;
  onEnter: (request: unknown, from: string) => void;
  onDismiss: (step?: string) => void;
};
type ChatControls = {
  model: string | undefined;
  onAsk: (
    request: { text: string; mentions: readonly string[]; scope?: string | null },
    signal: AbortSignal,
  ) => AsyncIterable<{ text: string }>;
  failureLine: (cause: unknown) => string | undefined;
  canRetry: (cause: unknown) => boolean;
};
const BRANDS = [{ id: "b-2", name: "Second brand", href: "/business/b-2" }];
/** The element `ProjectBoard` returns, with the hooks above: its props are what it asks the screen for. */
const elementOf = (locale: "en" | "th", chatModel?: string) => {
  seed.locale = locale;
  seed.states = 0;
  seed.transitions = 0;
  seed.refCalls = 0;
  seed.effects = [];
  // The wrapper gives the screen the window's height (ORV-379): the screen is its one child.
  const box = ProjectBoard({
    view: VIEW,
    logoSources: LOGO_SOURCES,
    projectId: PROJECT,
    chatModel,
    guidebookHref: GUIDEBOOK,
    brands: BRANDS,
    errors: webMessages[locale].saved.errors,
    wait: webMessages[locale].wait,
    failure: webMessages[locale].failure,
  }) as ReactElement<{ className: string; children: ReactElement }>;
  expect(box.props.className).toBe("h-dvh");
  const element = box.props.children as ReactElement<{
    view: unknown;
    guidebookHref: string;
    positioning: Controls;
    foundation: BoardFoundation;
    logo: LogoControls;
    run: RunControls;
    brands: unknown;
    theme?: { mode: string; onToggle: () => void };
    onLanguage: (locale: "en" | "th") => void;
    chat: ChatControls;
  }>;
  expect(element.props.view).toBe(VIEW);
  // ORV-302: the wrapper passes the address of the guidebook to the screen as it is given.
  expect(element.props.guidebookHref).toBe(GUIDEBOOK);
  return element.props;
};
const controlsOf = (locale: "en" | "th"): Controls => elementOf(locale).positioning;
const press = (locale: "en" | "th", request: unknown) => controlsOf(locale).onChoose(request);

beforeEach(() => {
  seed.locale = "en";
  canvas.theme = null;
  setLocale.mockReset().mockResolvedValue(undefined);
  seed.last = null;
  seed.pending = false;
  seed.running = Promise.resolve();
  seed.entered = null;
  seed.entering = false;
  seed.enteringRun = Promise.resolve();
  seed.refs = [];
  seed.logoPending = false;
  seed.logoRun = Promise.resolve();
  seed.asked = null;
  runStep.mockReset();
  brandRun.halted = null;
  brandRun.pending = null;
  brandRun.stopLost = false;
  brandRun.again = null;
  brandRun.looking = false;
  brandRun.stop.mockReset();
  brandRun.goOn.mockReset();
  brandRun.offer.mockReset();
  pickLogoDraft.mockReset();
  choosePositioning.mockReset();
  enterFoundation.mockReset();
  refresh.mockReset();
});

// Row 3 (the check before the call): an empty statement and one past its bound make no server call.
describe("a statement the wrapper refuses before any call", () => {
  it.each([
    ["empty", "", "required"],
    ["only spaces", "   \n ", "required"],
    ["one past its bound", "ก".repeat(POSITIONING_STATEMENT_MAX + 1), "too-long"],
  ] as const)("%s makes no call and shows the field's problem", (_name, statement, problem) => {
    press("en", { kind: "written", statement });
    expect(choosePositioning).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
    const next = controlsOf("en");
    expect(next.problem).toBe(problem);
    expect(next.failure).toBeUndefined();
    expect(next.pending).toBeNull();
  });

  it("calls once for a statement at its bound", async () => {
    choosePositioning.mockResolvedValue({ ok: true, value: { kind: "written" } });
    press("en", { kind: "written", statement: "ก".repeat(POSITIONING_STATEMENT_MAX) });
    await seed.running;
    expect(choosePositioning).toHaveBeenCalledTimes(1);
  });
});

// Row 3: while the call runs the screen is told it is saving; a second press is ignored.
describe("a save that is running", () => {
  it("is pending, and a second press makes no second call", async () => {
    let finish: (outcome: unknown) => void = () => {};
    choosePositioning.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    press("en", { kind: "written", statement: STATEMENT });
    expect(controlsOf("en").pending).toBe("saving");
    press("en", { kind: "written", statement: STATEMENT });
    press("en", { kind: "skipped" });
    expect(choosePositioning).toHaveBeenCalledTimes(1);
    expect(choosePositioning).toHaveBeenCalledWith({
      kind: "written",
      projectId: PROJECT,
      statement: STATEMENT,
    });
    expect(refresh).not.toHaveBeenCalled();
    finish({ ok: true, value: { kind: "written" } });
    await seed.running;
    expect(controlsOf("en").pending).toBeNull();
  });

  it("asks for the skip with the project id and nothing else", async () => {
    choosePositioning.mockResolvedValue({ ok: true, value: { kind: "skipped" } });
    press("th", { kind: "skipped" });
    await seed.running;
    expect(choosePositioning).toHaveBeenCalledExactlyOnceWith({
      kind: "skipped",
      projectId: PROJECT,
    });
  });
});

// Row 2: a saved choice asks the page to build the view again, once, with no line of failure.
describe("a choice that was saved", () => {
  it("refreshes the page once and shows no failure", async () => {
    choosePositioning.mockResolvedValue({ ok: true, value: { kind: "written" } });
    press("en", { kind: "written", statement: STATEMENT });
    await seed.running;
    expect(refresh).toHaveBeenCalledTimes(1);
    const next = controlsOf("en");
    expect(next.failure).toBeUndefined();
    expect(next.problem).toBeNull();
  });
});

// Row 3: a refusal keeps the person's text (the screen holds it) and says what went wrong, once.
describe("a choice that was refused", () => {
  it.each(["en", "th"] as const)(
    "rate-limited shows the line with the wait in %s and refreshes nothing",
    async (locale) => {
      choosePositioning.mockResolvedValue(
        failed({ error: "rate-limited", code: "RATE_LIMITED", retryAfter: 1200, retryable: true }),
      );
      press(locale, { kind: "written", statement: STATEMENT });
      await seed.running;
      const next = controlsOf(locale);
      expect(next.failure).toBe(
        webMessages[locale].saved.errors["rate-limited"].replace(
          "{wait}",
          locale === "en" ? "20 minutes" : "20 นาที",
        ),
      );
      expect(next.problem).toBeNull();
      expect(next.pending).toBeNull();
      expect(refresh).not.toHaveBeenCalled();
      expect(choosePositioning).toHaveBeenCalledTimes(1);
    },
  );

  it("a refusal of the statement shows on the field and has no line of its own", async () => {
    choosePositioning.mockResolvedValue(
      failed({
        error: "invalid-input",
        code: "INVALID_INPUT",
        problems: [{ path: "statement", kind: "too-long" }],
      }),
    );
    press("en", { kind: "written", statement: STATEMENT });
    await seed.running;
    const next = controlsOf("en");
    expect(next.problem).toBe("too-long");
    expect(next.failure).toBeUndefined();
  });

  it.each(["en", "th"] as const)(
    "a rejected call is saved.errors.failed in %s, never retried",
    async (locale) => {
      choosePositioning.mockRejectedValue(new Error("network"));
      press(locale, { kind: "written", statement: STATEMENT });
      await seed.running;
      const next = controlsOf(locale);
      expect(next.failure).toBe(webMessages[locale].saved.errors.failed);
      expect(next.pending).toBeNull();
      expect(choosePositioning).toHaveBeenCalledTimes(1);
      expect(refresh).not.toHaveBeenCalled();
    },
  );
});

// Row 9: the outcome is kept, not its text, so the other language redraws with no second call.
describe("a language switch after a refusal", () => {
  it("redraws the line in the other language and makes no second call", async () => {
    choosePositioning.mockResolvedValue(
      failed({ error: "rate-limited", code: "RATE_LIMITED", retryAfter: 1200, retryable: true }),
    );
    press("en", { kind: "written", statement: STATEMENT });
    await seed.running;
    const english = controlsOf("en").failure;
    const thai = controlsOf("th").failure;
    expect(english).toContain("20 minutes");
    expect(thai).toContain("20 นาที");
    expect(thai).not.toBe(english);
    expect(choosePositioning).toHaveBeenCalledTimes(1);
  });
});

// Cancel and closing the viewer both call `onDismiss`: the last outcome goes, so no failure line
// outlives the editor it came from (spec row 3, positioning-choice-1 "The editors").
describe("leaving the gate without deciding", () => {
  it("drops the failure of a refused save", async () => {
    choosePositioning.mockResolvedValue(
      failed({ error: "rate-limited", code: "RATE_LIMITED", retryAfter: 1200, retryable: true }),
    );
    press("en", { kind: "written", statement: STATEMENT });
    await seed.running;
    expect(controlsOf("en").failure).toBeDefined();
    controlsOf("en").onDismiss();
    expect(controlsOf("en").failure).toBeUndefined();
    expect(choosePositioning).toHaveBeenCalledTimes(1);
  });

  it("drops the failure of a rejected call", async () => {
    choosePositioning.mockRejectedValue(new Error("network"));
    press("en", { kind: "skipped" });
    await seed.running;
    expect(controlsOf("en").failure).toBe(webMessages.en.saved.errors.failed);
    controlsOf("en").onDismiss();
    expect(controlsOf("en").failure).toBeUndefined();
  });

  it("drops the field's problem too", () => {
    press("en", { kind: "written", statement: "" });
    expect(controlsOf("en").problem).toBe("required");
    controlsOf("en").onDismiss();
    expect(controlsOf("en").problem).toBeNull();
  });

  it("changes nothing when there was nothing to drop", () => {
    controlsOf("en").onDismiss();
    const next = controlsOf("en");
    expect(next.failure).toBeUndefined();
    expect(next.problem).toBeNull();
    expect(choosePositioning).not.toHaveBeenCalled();
  });
});

const rateLimited = () =>
  failed({ error: "rate-limited", code: "RATE_LIMITED", retryAfter: 1200, retryable: true });
/** An action stub that answers only when the test releases it. */
const held = (action: ReturnType<typeof vi.fn>) => {
  let release: (outcome: unknown) => void = () => {};
  action.mockReturnValue(new Promise((resolve) => (release = resolve)));
  return (outcome: unknown) => release(outcome);
};

// ORV-292 row 29: a save whose answer arrives after the viewer closed leaves no failure and no
// field problem, so the reopened view is the one before the press (row 24's rule for a draft).
describe("late failure after the viewer closed", () => {
  const ANSWERS = [
    ["failed", () => failed({ error: "failed", code: "INTERNAL_ERROR" })],
    ["rate-limited", rateLimited],
  ] as const;
  const PRESSES = [
    ["Agree on a written statement", { kind: "written", statement: STATEMENT }],
    ["Skip for now", { kind: "skipped" }],
  ] as const;

  for (const [press_, request] of PRESSES) {
    for (const [name, answer] of ANSWERS) {
      it(`${press_}, then ${name} after the viewer closed: no failure on the reopened view`, async () => {
        const release = held(choosePositioning);
        press("th", request);
        expect(controlsOf("th").pending).toBe("saving");
        controlsOf("th").onDismiss(); // the viewer closes while the save runs
        release(answer());
        await seed.running;
        const reopened = controlsOf("th"); // they open Positioning again
        expect(reopened.failure).toBeUndefined();
        expect(reopened.problem).toBeNull();
        expect(reopened.pending).toBeNull();
        expect(choosePositioning).toHaveBeenCalledTimes(1);
        expect(refresh).not.toHaveBeenCalled();
      });
    }
  }

  it("a draft still running when the viewer closes shows as drafting on the reopened view", async () => {
    const release = held(runStep);
    controlsOf("th").onDraft();
    controlsOf("th").onDismiss();
    expect(controlsOf("th").pending).toBe("drafting");
    release(failed({ error: "failed", code: "INTERNAL_ERROR" }));
    await seed.running;
    expect(controlsOf("th").pending).toBeNull();
    expect(controlsOf("th").failure).toBeUndefined();
  });

  it("a late refusal of the statement leaves no field problem either", async () => {
    const release = held(choosePositioning);
    press("th", { kind: "written", statement: STATEMENT });
    controlsOf("th").onDismiss();
    release(
      failed({
        error: "invalid-input",
        code: "INVALID_INPUT",
        problems: [{ path: "statement", kind: "too-long" }],
      }),
    );
    await seed.running;
    const reopened = controlsOf("th");
    expect(reopened.problem).toBeNull();
    expect(reopened.failure).toBeUndefined();
  });

  it("a late rejected call leaves no failure", async () => {
    let reject: (error: Error) => void = () => {};
    choosePositioning.mockReturnValue(new Promise((_done, no) => (reject = no)));
    press("th", { kind: "skipped" });
    controlsOf("th").onDismiss();
    reject(new Error("network"));
    await seed.running;
    expect(controlsOf("th").failure).toBeUndefined();
  });

  it("a late answer that saved the choice still refreshes the page, once", async () => {
    const release = held(choosePositioning);
    press("th", { kind: "written", statement: STATEMENT });
    controlsOf("th").onDismiss();
    release({ ok: true, value: { kind: "written" } });
    await seed.running;
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(controlsOf("th").failure).toBeUndefined();
  });

  it("a failure of the next request shows, so only the closed view's answer is dropped", async () => {
    const release = held(choosePositioning);
    press("en", { kind: "skipped" });
    controlsOf("en").onDismiss();
    release(rateLimited());
    await seed.running;
    choosePositioning.mockResolvedValue(rateLimited());
    press("en", { kind: "skipped" });
    await seed.running;
    expect(controlsOf("en").failure).toContain("20 minutes");
    expect(choosePositioning).toHaveBeenCalledTimes(2);
  });

  it("a late refused draft shows nothing on the reopened view", async () => {
    const release = held(runStep);
    controlsOf("th").onDraft();
    expect(controlsOf("th").pending).toBe("drafting");
    controlsOf("th").onDismiss();
    release(failed({ error: "forbidden", code: "FORBIDDEN" }));
    await seed.running;
    const reopened = controlsOf("th");
    expect(reopened.failure).toBeUndefined();
    expect(reopened.pending).toBeNull();
  });
});

// ORV-374 D8: the Draft button claims the step through `runStep`, by the person, and the AI's own
// outcome is read from the view, not from this answer.
describe("a draft request", () => {
  it("is pending as drafting, claims positioning once by the person, and refreshes once", async () => {
    const release = held(runStep);
    controlsOf("en").onDraft();
    expect(controlsOf("en").pending).toBe("drafting");
    controlsOf("en").onDraft();
    press("en", { kind: "skipped" });
    expect(runStep).toHaveBeenCalledExactlyOnceWith(pressOf("positioning"));
    expect(choosePositioning).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
    release(STARTED);
    await seed.running;
    expect(refresh).toHaveBeenCalledTimes(1);
    const next = controlsOf("en");
    expect(next.pending).toBeNull();
    expect(next.failure).toBeUndefined();
  });

  it("an answer of not-now reads the page again, since the view was old", async () => {
    runStep.mockResolvedValue({ ok: true, value: { status: "not-now" } });
    controlsOf("en").onDraft();
    await seed.running;
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(controlsOf("en").failure).toBeUndefined();
  });

  it("a refusal shows as the page's line of failure, with no refresh", async () => {
    runStep.mockResolvedValue(failed({ error: "signed-out", code: "UNAUTHENTICATED" }));
    controlsOf("en").onDraft();
    await seed.running;
    expect(controlsOf("en").failure).toBe(webMessages.en.saved.errors["signed-out"]);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("a rejected call says it did not work and is never retried", async () => {
    runStep.mockRejectedValue(new Error("network"));
    controlsOf("en").onDraft();
    await seed.running;
    expect(controlsOf("en").failure).toBe(webMessages.en.saved.errors.failed);
    expect(runStep).toHaveBeenCalledTimes(1);
  });
});

// A pick and an edit go through the same one door as a write: the check, then one call.
describe("a pick or an edit", () => {
  it.each([
    [{ kind: "picked", draftId: ID, option: 2 }],
    [{ kind: "edited", draftId: ID, option: 1, statement: STATEMENT }],
  ] as const)("%o makes one call with the project id and refreshes once", async (request) => {
    choosePositioning.mockResolvedValue({ ok: true, value: { kind: request.kind } });
    press("en", request);
    await seed.running;
    expect(choosePositioning).toHaveBeenCalledExactlyOnceWith({ ...request, projectId: PROJECT });
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("an edit past its bound makes no call and shows the field's problem", () => {
    press("en", {
      kind: "edited",
      draftId: ID,
      option: 1,
      statement: "ก".repeat(POSITIONING_STATEMENT_MAX + 1),
    });
    expect(choosePositioning).not.toHaveBeenCalled();
    expect(controlsOf("en").problem).toBe("too-long");
  });
});

// ORV-291 T22 (spec rows 3 and 10): the foundation entries at the wrapper.
const boardOf = (locale: "en" | "th") => elementOf(locale).foundation;
/** What one step of the board reads: the step of the last entry asked, unless a test names one. */
let lastStep = "identity-frame";
const foundationOf = (locale: "en" | "th", step = lastStep) => {
  const board = boardOf(locale);
  return {
    pending: board.pending,
    problems: board.outcomes[step]?.problems ?? null,
    failure: board.outcomes[step]?.failure,
    onEnter: (request: unknown, from = (request as { node: string }).node) => {
      lastStep = from;
      board.onEnter(request, from);
    },
    onDismiss: () => board.onDismiss(step),
  };
};
const AXES = { playful: 25, expressive: 75, structured: 50, warm: 0, premium: 100 };
const given = (payload: Record<string, unknown> = {}) => ({
  node: "identity-frame",
  kind: "given",
  payload: { axes: AXES, ...payload },
});
const enter = (locale: "en" | "th", request: unknown) => foundationOf(locale).onEnter(request);

describe("a foundation entry the wrapper refuses before any call", () => {
  it("a scale with no point makes no call and names that scale", () => {
    const four = { ...AXES, warm: undefined };
    enter("en", given({ axes: four }));
    expect(enterFoundation).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
    const next = foundationOf("en");
    expect(next.problems?.map((p) => p.path)).toEqual(["payload.axes.warm"]);
    expect(next.failure).toBeUndefined();
    expect(next.pending).toBeNull();
  });

  it("an answer one past its bound makes no call and names that answer", () => {
    enter("en", given({ never: "ก".repeat(ANSWER_MAX_CHARS + 1) }));
    expect(enterFoundation).not.toHaveBeenCalled();
    expect(foundationOf("en").problems).toEqual([{ path: "payload.never", kind: "too-long" }]);
  });

  it("calls once for an answer at its bound, with the project id", async () => {
    enterFoundation.mockResolvedValue({
      ok: true,
      value: { node: "identity-frame", kind: "given" },
    });
    enter("en", given({ person: "ก".repeat(ANSWER_MAX_CHARS) }));
    await seed.enteringRun;
    expect(enterFoundation).toHaveBeenCalledExactlyOnceWith({
      projectId: PROJECT,
      ...given({ person: "ก".repeat(ANSWER_MAX_CHARS) }),
    });
  });
});

describe("a foundation entry that is running", () => {
  it("is pending; a second press, and a Positioning press, make no second call", async () => {
    let finish: (outcome: unknown) => void = () => {};
    enterFoundation.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    enter("en", given());
    expect(foundationOf("en").pending).toBe("saving");
    enter("en", given());
    enter("en", { node: "identity-frame", kind: "skipped", payload: {} });
    controlsOf("en").onChoose({ kind: "skipped" });
    expect(enterFoundation).toHaveBeenCalledTimes(1);
    expect(choosePositioning).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
    finish({ ok: true, value: { node: "identity-frame", kind: "given" } });
    await seed.enteringRun;
    expect(foundationOf("en").pending).toBeNull();
  });

  it("a Positioning save that is running blocks an entry", async () => {
    let finish: (outcome: unknown) => void = () => {};
    choosePositioning.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    controlsOf("en").onChoose({ kind: "skipped" });
    enter("en", given());
    expect(enterFoundation).not.toHaveBeenCalled();
    finish({ ok: true, value: { kind: "skipped" } });
    await seed.running;
  });

  it("asks for the skip with the project id and nothing else", async () => {
    enterFoundation.mockResolvedValue({
      ok: true,
      value: { node: "identity-frame", kind: "skipped" },
    });
    enter("th", { node: "identity-frame", kind: "skipped", payload: {} });
    await seed.enteringRun;
    expect(enterFoundation).toHaveBeenCalledExactlyOnceWith({
      projectId: PROJECT,
      node: "identity-frame",
      kind: "skipped",
      payload: {},
    });
  });
});

// ORV-291 T43 (spec rows 26 and 27, at the wrapper): the core idea entry, written or skipped.
const written = (payload: Record<string, unknown>) => ({
  node: "core-idea",
  kind: "written",
  payload,
});

describe("a core idea entry", () => {
  it("an empty core idea makes no call and names the statement", () => {
    enter("en", written({ statement: "   " }));
    expect(enterFoundation).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
    expect(foundationOf("en").problems).toEqual([{ path: "payload.statement", kind: "required" }]);
    expect(foundationOf("en").pending).toBeNull();
  });

  it("a core idea one past its bound makes no call and names the statement", () => {
    enter("en", written({ statement: "ก".repeat(CORE_IDEA_MAX + 1) }));
    expect(enterFoundation).not.toHaveBeenCalled();
    expect(foundationOf("en").problems).toEqual([{ path: "payload.statement", kind: "too-long" }]);
  });

  it("an answer one past its bound makes no call and names the answer", () => {
    enter("en", written({ statement: STATEMENT, remember: "ก".repeat(ANSWER_MAX_CHARS + 1) }));
    expect(enterFoundation).not.toHaveBeenCalled();
    expect(foundationOf("en").problems).toEqual([{ path: "payload.remember", kind: "too-long" }]);
  });

  it("calls once for a core idea and an answer at their bounds, with the project id", async () => {
    enterFoundation.mockResolvedValue({ ok: true, value: { node: "core-idea", kind: "written" } });
    const payload = {
      statement: "ก".repeat(CORE_IDEA_MAX),
      remember: "ก".repeat(ANSWER_MAX_CHARS),
    };
    enter("en", written(payload));
    await seed.enteringRun;
    expect(enterFoundation).toHaveBeenCalledExactlyOnceWith({
      projectId: PROJECT,
      ...written(payload),
    });
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("a double press makes one call", async () => {
    let finish: (outcome: unknown) => void = () => {};
    enterFoundation.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    enter("en", written({ statement: STATEMENT }));
    expect(foundationOf("en").pending).toBe("saving");
    enter("en", written({ statement: STATEMENT }));
    expect(enterFoundation).toHaveBeenCalledTimes(1);
    finish({ ok: true, value: { node: "core-idea", kind: "written" } });
    await seed.enteringRun;
    expect(foundationOf("en").pending).toBeNull();
  });

  it("asks for the skip with the project id and nothing else", async () => {
    enterFoundation.mockResolvedValue({ ok: true, value: { node: "core-idea", kind: "skipped" } });
    enter("th", { node: "core-idea", kind: "skipped", payload: {} });
    await seed.enteringRun;
    expect(enterFoundation).toHaveBeenCalledExactlyOnceWith({
      projectId: PROJECT,
      node: "core-idea",
      kind: "skipped",
      payload: {},
    });
  });
});

describe("a foundation entry that was saved or refused", () => {
  it("a saved entry refreshes the page once and shows no failure", async () => {
    enterFoundation.mockResolvedValue({
      ok: true,
      value: { node: "identity-frame", kind: "given" },
    });
    enter("en", given());
    await seed.enteringRun;
    expect(refresh).toHaveBeenCalledTimes(1);
    const next = foundationOf("en");
    expect(next.failure).toBeUndefined();
    expect(next.problems).toBeNull();
  });

  it.each(["en", "th"] as const)(
    "rate-limited shows the line with the wait in %s, names no field and refreshes nothing",
    async (locale) => {
      enterFoundation.mockResolvedValue(
        failed({ error: "rate-limited", code: "RATE_LIMITED", retryAfter: 1200, retryable: true }),
      );
      enter(locale, given());
      await seed.enteringRun;
      const next = foundationOf(locale);
      expect(next.failure).toBe(
        webMessages[locale].saved.errors["rate-limited"].replace(
          "{wait}",
          locale === "en" ? "20 minutes" : "20 นาที",
        ),
      );
      expect(next.problems).toBeNull();
      expect(next.pending).toBeNull();
      expect(refresh).not.toHaveBeenCalled();
      expect(enterFoundation).toHaveBeenCalledTimes(1);
    },
  );

  it("a refusal that names a field shows on the field and has no line of its own", async () => {
    const problems = [{ path: "payload.person", kind: "too-long" }];
    enterFoundation.mockResolvedValue(
      failed({ error: "invalid-input", code: "INVALID_INPUT", problems }),
    );
    enter("en", given());
    await seed.enteringRun;
    const next = foundationOf("en");
    expect(next.problems).toEqual(problems);
    expect(next.failure).toBeUndefined();
  });

  it("an entry the node does not allow, with no field named, says saved.errors.failed", async () => {
    enterFoundation.mockResolvedValue(failed({ error: "invalid-input", code: "INVALID_INPUT" }));
    enter("en", given());
    await seed.enteringRun;
    const next = foundationOf("en");
    expect(next.failure).toBe(webMessages.en.saved.errors.failed);
    expect(next.problems).toBeNull();
  });

  it("a rejected call is saved.errors.failed, never retried", async () => {
    enterFoundation.mockRejectedValue(new Error("network"));
    enter("en", given());
    await seed.enteringRun;
    const next = foundationOf("en");
    expect(next.failure).toBe(webMessages.en.saved.errors.failed);
    expect(next.pending).toBeNull();
    expect(enterFoundation).toHaveBeenCalledTimes(1);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("a language switch redraws the line and makes no second call", async () => {
    enterFoundation.mockResolvedValue(
      failed({ error: "rate-limited", code: "RATE_LIMITED", retryAfter: 1200, retryable: true }),
    );
    enter("en", given());
    await seed.enteringRun;
    const english = foundationOf("en").failure;
    const thai = foundationOf("th").failure;
    expect(english).toContain("20 minutes");
    expect(thai).toContain("20 นาที");
    expect(enterFoundation).toHaveBeenCalledTimes(1);
  });

  // Row 10 at the wrapper: the saved given personality is kept as an outcome, so each language reads
  // it back with no second call and no second refresh. A render that asked the page to refresh again
  // would show here, after the extra renders; the test above counts the refresh before its render.
  it("a language switch after a saved personality makes no second call and no second refresh", async () => {
    enterFoundation.mockResolvedValue({
      ok: true,
      value: { node: "identity-frame", kind: "given" },
    });
    enter("th", given({ person: STATEMENT }));
    await seed.enteringRun;
    for (const locale of ["en", "th", "en"] as const) {
      const next = foundationOf(locale);
      expect(next.failure).toBeUndefined();
      expect(next.problems).toBeNull();
      expect(next.pending).toBeNull();
    }
    expect(enterFoundation).toHaveBeenCalledExactlyOnceWith({
      projectId: PROJECT,
      ...given({ person: STATEMENT }),
    });
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("onDismiss drops the failure and the named fields, and nothing else", async () => {
    enterFoundation.mockRejectedValue(new Error("network"));
    enter("en", given());
    await seed.enteringRun;
    expect(foundationOf("en").failure).toBeDefined();
    foundationOf("en").onDismiss();
    expect(foundationOf("en").failure).toBeUndefined();
    const four = { ...AXES, warm: undefined };
    enter("en", given({ axes: four }));
    expect(foundationOf("en").problems).not.toBeNull();
    foundationOf("en").onDismiss();
    expect(foundationOf("en").problems).toBeNull();
    expect(enterFoundation).toHaveBeenCalledTimes(1);
  });
});

// ORV-367 design 5: an outcome is kept until its own step cancels or the panel closes.
describe("the outcome of each step", () => {
  const rejected = async (request: unknown) => {
    enterFoundation.mockRejectedValue(new Error("network"));
    enter("en", request);
    await seed.enteringRun;
  };
  const name = { node: "name", kind: "given", payload: { name: "Kiln" } };

  it("stays while another step saves, and while another step is dismissed", async () => {
    await rejected(name);
    enterFoundation.mockResolvedValue({ ok: true, value: {} });
    enter("en", given());
    await seed.enteringRun;
    expect(foundationOf("en", "name").failure).toBe(webMessages.en.saved.errors.failed);
    expect(foundationOf("en", "identity-frame").failure).toBeUndefined();
    boardOf("en").onDismiss("identity-frame");
    expect(foundationOf("en", "name").failure).toBeDefined();
    boardOf("en").onDismiss("name");
    expect(foundationOf("en", "name").failure).toBeUndefined();
  });

  it("goes for every step when the panel closes", async () => {
    await rejected(name);
    await rejected(given());
    boardOf("en").onDismiss();
    expect(boardOf("en").outcomes).toEqual({});
  });

  it("belongs to the step that asked, not to the entry's node", async () => {
    enterFoundation.mockRejectedValue(new Error("network"));
    boardOf("en").onEnter(name, "color");
    await seed.enteringRun;
    expect(foundationOf("en", "color").failure).toBeDefined();
    expect(foundationOf("en", "name").failure).toBeUndefined();
  });
});

// ----- the logo mark's controls (ORV-341, tech notes 7.1, spec rows 21, 24, 25 and 28) -----

const logoOf = (locale: "en" | "th" = "en") => elementOf(locale).logo;

/** The page's refresh arrived: the logo transition ended, so the effects of the next render run. */
const endLogoTransition = () => {
  seed.logoPending = false;
  elementOf("en");
  for (const run of seed.effects) run();
};

/** Lets every promise that is ready run. */
const settleMicrotasks = () => new Promise<void>((done) => setTimeout(done, 0));

const refusal = (error: string, extra: Record<string, unknown> = {}) =>
  failed({ error, code: "INTERNAL_ERROR", ...extra });

describe("the logo controls", () => {
  it("hands the screen the paths the page gave, as they are", () => {
    expect(logoOf().sources).toBe(LOGO_SOURCES);
  });

  it("claims the logo step by the person, and calls pickLogoDraft with the draft id", async () => {
    runStep.mockResolvedValue(STARTED);
    pickLogoDraft.mockResolvedValue({ ok: true, value: { pickId: "p-1" } });
    const drawn = logoOf().onDraw();
    await seed.logoRun;
    endLogoTransition();
    await drawn;
    const picked = logoOf().onPick("d-2");
    await seed.logoRun;
    endLogoTransition();
    await picked;
    expect(runStep).toHaveBeenCalledExactlyOnceWith(pressOf("logo"));
    expect(pickLogoDraft).toHaveBeenCalledExactlyOnceWith({ projectId: PROJECT, draftId: "d-2" });
  });

  it.each([
    { name: "started", outcome: STARTED, answer: { kind: "drawn" }, refreshes: 1 },
    {
      name: "not now",
      outcome: { ok: true, value: { status: "not-now" } },
      answer: { kind: "drawn" },
      refreshes: 1,
    },
    {
      name: "a failed claim",
      outcome: refusal("failed"),
      answer: { kind: "unavailable" },
      refreshes: 0,
    },
    {
      name: "a store that is down",
      outcome: refusal("unavailable"),
      answer: { kind: "unavailable" },
      refreshes: 0,
    },
    {
      name: "no session",
      outcome: refusal("signed-out"),
      answer: { kind: "unavailable" },
      refreshes: 0,
    },
    {
      name: "too many presses",
      outcome: refusal("rate-limited", { retryAfter: 60 }),
      answer: { kind: "unavailable" },
      refreshes: 0,
    },
  ])(
    "a draw that answers $name gives the view its answer and refreshes $refreshes times",
    async ({ outcome, answer, refreshes }) => {
      runStep.mockResolvedValue(outcome);
      const result = logoOf().onDraw();
      await seed.logoRun;
      endLogoTransition();
      await expect(result).resolves.toEqual(answer);
      expect(refresh).toHaveBeenCalledTimes(refreshes);
    },
  );

  it("a pick that was stored refreshes once, and every refusal gives failed with no refresh", async () => {
    pickLogoDraft.mockResolvedValue({ ok: true, value: { pickId: "p-1" } });
    const stored = logoOf().onPick("d-1");
    await seed.logoRun;
    endLogoTransition();
    await expect(stored).resolves.toEqual({ kind: "picked" });
    expect(refresh).toHaveBeenCalledTimes(1);
    for (const error of ["signed-out", "forbidden", "invalid-input", "unavailable"]) {
      pickLogoDraft.mockResolvedValue(refusal(error));
      const result = logoOf().onPick("d-1");
      await seed.logoRun;
      endLogoTransition();
      await expect(result, error).resolves.toEqual({ kind: "failed" });
    }
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("never rejects when the action throws: unavailable for a draw, failed for a pick, no refresh", async () => {
    runStep.mockRejectedValue(new Error("network"));
    pickLogoDraft.mockRejectedValue(new Error("network"));
    const drawn = logoOf().onDraw();
    await seed.logoRun;
    endLogoTransition();
    await expect(drawn).resolves.toEqual({ kind: "unavailable" });
    const picked = logoOf().onPick("d-1");
    await seed.logoRun;
    endLogoTransition();
    await expect(picked).resolves.toEqual({ kind: "failed" });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("settles the promise of a draw only after the refresh's transition has ended", async () => {
    runStep.mockResolvedValue(STARTED);
    let settled = false;
    const result = logoOf().onDraw();
    void result.then(() => {
      settled = true;
    });
    await seed.logoRun;
    await settleMicrotasks();
    // The answer is in and the page was asked for the node with the stored round, but it has not
    // arrived: the transition is still pending, so even a render with its effects settles nothing.
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(settled).toBe(false);
    elementOf("en");
    for (const run of seed.effects) run();
    await settleMicrotasks();
    expect(settled).toBe(false);
    endLogoTransition();
    await settleMicrotasks();
    expect(settled).toBe(true);
  });

  it("settles the promise of a pick only after the refresh's transition has ended", async () => {
    pickLogoDraft.mockResolvedValue({ ok: true, value: { pickId: "p-1" } });
    let settled = false;
    void logoOf()
      .onPick("d-1")
      .then(() => {
        settled = true;
      });
    await seed.logoRun;
    await settleMicrotasks();
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(settled).toBe(false);
    endLogoTransition();
    await settleMicrotasks();
    expect(settled).toBe(true);
  });
});

/**
 * No client file imports a server module (tech notes 7.1). A client import of a `server-only` module
 * fails `pnpm build`, but an import of `@orivilo/auth` or `@orivilo/db` would not, so the file is read.
 * The scan holds these five forms of an import that is not `import type` or `export type`: a
 * single-line import, a multi-line import, a side-effect import, a dynamic `import()` and an
 * `export ... from`. A `require` call and a specifier that is built at run time are not claimed.
 */
const SERVER_SPECIFIER =
  /^(?:server-only|\.\.\/data|.*\/server\/.*|@orivilo\/auth(?:\/.*)?|@orivilo\/db(?:\/.*)?)$/;

function importedSpecifiers(source: string): string[] {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
  const forms = [
    /\bimport\s+(?!type\b)[^;"']*?\bfrom\s*["']([^"']+)["']/g,
    /\bimport\s*["']([^"']+)["']/g,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
    /\bexport\s+(?!type\b)[^;"']*?\bfrom\s*["']([^"']+)["']/g,
  ];
  return forms.flatMap((form) => [...code.matchAll(form)].map((found) => found[1] as string));
}

describe("ProjectBoard imports no server module", () => {
  const board = readFileSync(path.join(import.meta.dirname, "ProjectBoard.tsx"), "utf8");

  it("holds no import of server-only, ../data, a server folder, @orivilo/auth or @orivilo/db", () => {
    const found = importedSpecifiers(board);
    expect(found).toContain("../run-actions");
    expect(found.filter((specifier) => SERVER_SPECIFIER.test(specifier))).toEqual([]);
  });

  it.each([
    ["a single-line import", 'import { x } from "@orivilo/auth";'],
    ["a multi-line import", 'import {\n  x,\n  y,\n} from "@orivilo/db";'],
    ["a side-effect import", 'import "server-only";'],
    ["a dynamic import()", 'const data = await import("../data");'],
    ["an export ... from", 'export { x } from "../../../server/auth";'],
    ["a value import that names a type", 'import { type X } from "@orivilo/auth";'],
  ])("the scan finds %s", (_form, text) => {
    expect(importedSpecifiers(text).some((specifier) => SERVER_SPECIFIER.test(specifier))).toBe(
      true,
    );
  });

  it.each([
    ["an import type", 'import type { X } from "@orivilo/auth";'],
    ["an export type", 'export type { X } from "../data";'],
    ["a word in a comment", '// import { x } from "@orivilo/auth";\n/* import "server-only"; */'],
  ])("the scan lets %s pass", (_form, text) => {
    expect(importedSpecifiers(text)).toEqual([]);
  });
});

// ORV-373 (rows 1, 6 and 9), ORV-374 D8: the brand draft is claimed through `runStep` from the step
// that asked.
describe("a brand draft", () => {
  const boardOf = (locale: "en" | "th" = "en") => elementOf(locale).foundation;

  it("claims brand once by the person, is drafting while it runs, and builds the view again", async () => {
    let finish: (outcome: unknown) => void = () => {};
    runStep.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    boardOf().onDraft("identity-frame");
    expect(boardOf().pending).toBe("drafting");
    expect(controlsOf("en").pending).toBeNull();
    boardOf().onDraft("core-idea");
    expect(runStep).toHaveBeenCalledExactlyOnceWith(pressOf("brand"));
    finish(STARTED);
    await seed.enteringRun;
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(boardOf().pending).toBeNull();
    expect(boardOf().outcomes["identity-frame"]).toBeUndefined();
  });

  it("a rejected call says it did not work, and is not tried again", async () => {
    runStep.mockRejectedValue(new Error("network"));
    boardOf().onDraft("identity-frame");
    await seed.enteringRun;
    expect(boardOf().outcomes["identity-frame"]?.failure).toBe(webMessages.en.saved.errors.failed);
    expect(runStep).toHaveBeenCalledTimes(1);
  });

  it("a signed out refusal keeps its own line", async () => {
    runStep.mockResolvedValue(failed({ error: "forbidden", code: "FORBIDDEN" }));
    boardOf().onDraft("identity-frame");
    await seed.enteringRun;
    expect(boardOf().outcomes["identity-frame"]).toEqual({
      problems: null,
      failure: messagesFor("en").business.notAllowed,
    });
  });

  // ORV-373 first review R3: a refusal is kept by its step, as a failed save is.
  it("stays drafting after the panel is closed, and keeps a refusal that arrives then", async () => {
    let finish: (outcome: unknown) => void = () => {};
    runStep.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    boardOf().onDraft("identity-frame");
    controlsOf("en").onDismiss();
    boardOf().onDismiss();
    expect(boardOf().pending).toBe("drafting");
    finish(failed({ error: "forbidden", code: "FORBIDDEN" }));
    await seed.enteringRun;
    expect(boardOf().outcomes["identity-frame"]?.failure).toBe(
      messagesFor("en").business.notAllowed,
    );
  });

  it("says a refusal that arrives after the step was closed and opened again, until it is closed", async () => {
    let finish: (outcome: unknown) => void = () => {};
    runStep.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    boardOf().onDraft("core-idea");
    // Closed, as the screen closes, and opened again: opening asks nothing of the wrapper.
    controlsOf("en").onDismiss();
    boardOf().onDismiss();
    finish(failed({ error: "forbidden", code: "FORBIDDEN" }));
    await seed.enteringRun;
    expect(boardOf().outcomes["core-idea"]?.failure).toBe(messagesFor("en").business.notAllowed);
    boardOf().onDismiss();
    expect(boardOf().outcomes["core-idea"]).toBeUndefined();
  });

  // R11: the step is drafting until the page has the view of the claimed step.
  it("is still drafting at the moment the page is asked for the new view", async () => {
    runStep.mockResolvedValue(STARTED);
    const seen: Array<string | null> = [];
    refresh.mockImplementation(() => seen.push(boardOf().pending));
    boardOf().onDraft("identity-frame");
    await seed.enteringRun;
    expect(seen).toEqual(["drafting"]);
    expect(boardOf().pending).toBeNull();
    expect(boardOf().outcomes["identity-frame"]).toBeUndefined();
  });

  it("sends the draft key of a pick to the entry action", async () => {
    enterFoundation.mockResolvedValue({ ok: true, value: {} });
    const draft = { id: ID, option: 2 as const };
    boardOf().onEnter(
      { node: "core-idea", kind: "written", payload: { statement: "a", draft } },
      "core-idea",
    );
    await seed.enteringRun;
    expect(enterFoundation).toHaveBeenCalledExactlyOnceWith({
      projectId: PROJECT,
      node: "core-idea",
      kind: "written",
      payload: { statement: "a", draft },
    });
  });
});

// ORV-374: the run's controls on the board, and a press of a step from its slot or an alert (D8).
describe("the run on the board", () => {
  const runOf = (locale: "en" | "th" = "en") => elementOf(locale).run;

  it("hands the board what the hook holds, and calls it for stop, go on and the offer", () => {
    brandRun.halted = "refused";
    brandRun.pending = "go";
    const run = runOf();
    expect(run.held).toEqual({ halted: "refused", pending: "go" });
    run.onStop();
    run.onGo();
    run.onOffer(["brand", "logo"]);
    expect(brandRun.stop).toHaveBeenCalledTimes(1);
    expect(brandRun.goOn).toHaveBeenCalledTimes(1);
    expect(brandRun.offer).toHaveBeenCalledExactlyOnceWith(["brand", "logo"]);
  });

  it.each(["positioning", "brand", "logo"])(
    "a press of %s claims it by the person, once, and reads the page again",
    async (step) => {
      const release = held(runStep);
      runOf().onStep(step);
      expect(runOf().busy).toBe(step);
      runOf().onStep(step);
      expect(runStep).toHaveBeenCalledExactlyOnceWith(pressOf(step));
      release(STARTED);
      await settleMicrotasks();
      expect(refresh).toHaveBeenCalledTimes(1);
      expect(runOf().busy).toBeNull();
      expect(runOf().failure).toBeUndefined();
    },
  );

  it.each(["en", "th"] as const)("a refused press says why in %s", async (locale) => {
    runStep.mockResolvedValue(failed({ error: "forbidden", code: "FORBIDDEN" }));
    runOf(locale).onStep("logo");
    await settleMicrotasks();
    expect(runOf(locale).failure).toEqual({
      step: "logo",
      line: messagesFor(locale).business.notAllowed,
    });
    expect(runOf(locale).busy).toBeNull();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("a press with no answer says it did not work, and the next one is sent", async () => {
    runStep.mockRejectedValueOnce(new Error("network")).mockResolvedValue(STARTED);
    runOf().onStep("brand");
    await settleMicrotasks();
    expect(runOf().failure?.line).toBe(webMessages.en.saved.errors.failed);
    runOf().onStep("brand");
    await settleMicrotasks();
    expect(runStep).toHaveBeenCalledTimes(2);
    expect(runOf().failure).toBeUndefined();
  });
});

// ORV-374 D23: a refusal stays until the step it belongs to closes.
describe("a refusal and the step that closes", () => {
  it("is dropped only when its own step closes", async () => {
    runStep.mockResolvedValue(failed({ error: "forbidden", code: "FORBIDDEN" }));
    elementOf("en").run.onStep("brand");
    await settleMicrotasks();
    elementOf("en").run.onClosed?.("positioning");
    expect(elementOf("en").run.failure?.step).toBe("brand");
    elementOf("en").run.onClosed?.("brand");
    expect(elementOf("en").run.failure).toBeUndefined();
  });
});

// ORV-374 F7: nothing else fails when the board stops handing the run to the hook that drives it.
describe("the wiring of the run", () => {
  it("gives the hook the view's own run, and the router's read of the page", () => {
    hookArgs.length = 0;
    elementOf("en");
    const args = hookArgs.at(-1)!;
    expect(args.projectId).toBe(PROJECT);
    expect(args.run).toBe(VIEW.run);
    args.refresh();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("tells the screen what the hook holds, with what did not get through", () => {
    Object.assign(brandRun, { halted: "unreachable", again: "retry", looking: true });
    const told = elementOf("en").run;
    expect(told).toMatchObject({
      held: { halted: "unreachable", pending: null },
      stopLost: false,
      again: "retry",
      looking: true,
    });
    told.onStop();
    told.onGo();
    expect([brandRun.stop.mock.calls.length, brandRun.goOn.mock.calls.length]).toEqual([1, 1]);
    Object.assign(brandRun, { halted: null, again: "stop", stopLost: true, looking: false });
    expect(elementOf("en").run).toMatchObject({ stopLost: true, again: "stop" });
  });
});

// ORV-379 design section 20, T4 (spec rows 8 and 9): the screen's theme button, brand menu and
// language switch. `ShellTheme.test.tsx` proves that `setTheme` writes the cookie.
describe("the board's own controls", () => {
  it("hands the screen the other brands as the page gave them", () => {
    expect(elementOf("en").brands).toBe(BRANDS);
  });

  it.each([
    ["dark", "light"],
    ["light", "dark"],
  ] as const)("in the %s theme, the press sets %s", (now, next) => {
    const setTheme = vi.fn();
    canvas.theme = { theme: now, setTheme };
    const { theme } = elementOf("en");
    expect(theme?.mode).toBe(now);
    theme?.onToggle();
    expect(setTheme.mock.calls).toEqual([[next]]);
  });

  it("has no theme button outside the shell that holds the theme", () => {
    expect(elementOf("en").theme).toBeUndefined();
  });

  it("calls the language action with the chosen locale", () => {
    elementOf("en").onLanguage("th");
    expect(setLocale).toHaveBeenCalledTimes(1);
    expect((setLocale.mock.calls[0]?.[0] as FormData).get("locale")).toBe("th");
  });

  it("keeps the board when the language call fails", async () => {
    setLocale.mockRejectedValue(new Error("offline"));
    elementOf("en").onLanguage("th");
    await expect(setLocale.mock.results[0]?.value).rejects.toThrow("offline");
  });
});

// ORV-376: the four parts of the brand words are sent by the same wrapper as every entry.
describe("an entry of the brand words", () => {
  it.each([
    ["verbal-vision", { vision: "A quiet desk" }],
    [
      "verbal-values",
      {
        values: [
          { title: "Shade first", line: "We dry out of the sun" },
          { title: "A known farm", line: "We say where it grew" },
        ],
      },
    ],
    ["verbal-voice", { lines: [], samples: { hello: "Hello, come in" } }],
    ["verbal-messages", { messages: [{ text: "Dried in the shade" }, { text: "One farm" }] }],
  ])("sends %s with the project to the action", async (node, payload) => {
    enterFoundation.mockResolvedValue({ ok: true, value: { node, kind: "given" } });
    enter("en", { node, kind: "given", payload });
    await vi.waitFor(() =>
      expect(enterFoundation).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ node, kind: "given", payload }),
      ),
    );
  });
});

// ORV-385 rows 3, 5 and 9: what the wrapper gives the chat's box.
describe("the chat", () => {
  const answer = () =>
    new Response(
      [
        { t: "start", pad: "" },
        { t: "text", v: "Start at " },
        { t: "node", id: "audience" },
        { t: "end", cut: false },
      ]
        .map((event) => `${JSON.stringify(event)}\n`)
        .join(""),
    );
  const asked = async (chat: ChatControls, text: string) => {
    const snapshots: string[] = [];
    const request = { text, mentions: [], scope: null };
    for await (const reply of chat.onAsk(request, new AbortController().signal))
      snapshots.push(reply.text);
    return snapshots.at(-1);
  };

  it("hands the box the model's name from the page", () => {
    expect(elementOf("en", "Claude Sonnet 5.5").chat.model).toBe("Claude Sonnet 5.5");
  });

  it("keeps one asker for the page, which names nodes in the language on screen", async () => {
    const bodies: { projectId: string; earlier: unknown[] }[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
      bodies.push(JSON.parse(init.body));
      return answer();
    });
    const first = await asked(elementOf("en").chat, "one");
    const next = elementOf("th").chat;
    for (const effect of seed.effects) effect();
    const second = await asked(next, "two");
    vi.unstubAllGlobals();
    expect(first).toBe(`Start at ${messagesFor("en").business.node.audience}`);
    expect(second).toBe(`Start at ${messagesFor("th").business.node.audience}`);
    expect(bodies.map((body) => [body.projectId, body.earlier.length])).toEqual([
      [PROJECT, 0],
      [PROJECT, 1],
    ]);
  });

  it.each([
    ["TIMEOUT", "timeout"],
    ["UPSTREAM_FAILED", "failed"],
    ["OFFLINE", "offline"],
    ["AI_SPEND_CAP", "cap"],
    ["SERVICE_UNAVAILABLE", "down"],
    ["AI_NOT_SET_UP", "notSetUp"],
    ["UNAUTHENTICATED", "signedOut"],
    ["FORBIDDEN", "gone"],
    ["NOT_FOUND", "gone"],
  ] as const)("says why it stopped with %s, in both languages", (code, key) => {
    for (const locale of ["en", "th"] as const)
      expect(elementOf(locale).chat.failureLine(new ChatStopped(code))).toBe(
        messagesFor(locale).business.chat.errors[key],
      );
  });

  it("names the clock time after which a limited question can be sent again", () => {
    const retryAt = Date.parse("2026-12-26T07:05:00.000Z");
    for (const locale of ["en", "th"] as const)
      expect(elementOf(locale).chat.failureLine(new ChatStopped("RATE_LIMITED", retryAt))).toBe(
        messagesFor(locale).business.chat.errors.limit.replace("{time}", "14:05"),
      );
  });

  it("offers Send again only where a new try can mend it", () => {
    const { canRetry } = elementOf("en").chat;
    for (const code of ["AI_SPEND_CAP", "AI_NOT_SET_UP", "FORBIDDEN", "NOT_FOUND"] as const)
      expect([code, canRetry(new ChatStopped(code))]).toEqual([code, false]);
    for (const code of [
      "TIMEOUT",
      "UPSTREAM_FAILED",
      "OFFLINE",
      "RATE_LIMITED",
      "SERVICE_UNAVAILABLE",
      "UNAUTHENTICATED",
      "OTHER",
    ] as const)
      expect([code, canRetry(new ChatStopped(code))]).toEqual([code, true]);
    expect(canRetry(new Error("x"))).toBe(true);
  });

  it("keeps the chat's own line for what it has no words for", () => {
    const { failureLine } = elementOf("en").chat;
    expect(failureLine(new ChatStopped("OTHER"))).toBeUndefined();
    expect(failureLine(new ChatStopped("RATE_LIMITED"))).toBeUndefined();
    expect(failureLine(new Error("secret"))).toBeUndefined();
  });
});
