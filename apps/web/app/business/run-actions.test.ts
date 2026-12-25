import { type Limit, LIMITS, type Subject } from "@orivilo/auth";
import { captureLines, expectLineShape } from "@orivilo/auth/log-testing";
import {
  newestByNode,
  personalityNow,
  STAND_IN_LINEUP,
  storedEntrySchema,
  storedIntakeSchema,
} from "@orivilo/intent-engine";
import { AsyncResource } from "node:async_hooks";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// ORV-368 tech notes sections 3, 4 and 13 (rows 2, 5, 6, 7, 10, 12 and 13) at the three run actions.
// The services are fakes (the claim's own rules are proven in `run.integration.test.ts`), the three
// doors are fakes (each proven beside itself), `after` keeps its callbacks until a test runs them,
// and the view is the real engine's.

const state = vi.hoisted(() => ({
  session: null as {
    user: { id: string; email?: string };
    session: { activeOrganizationId: string | null };
  } | null,
  order: [] as string[],
  mode: "count" as "count" | "limited" | "unavailable",
  opened: null as unknown,
  openThrows: null as unknown,
  claim: { status: "claimed", claimId: "c-1" } as unknown,
  claimThrows: null as unknown,
  claims: [] as unknown[],
  ends: [] as unknown[],
  sets: [] as unknown[],
  setThrows: null as unknown,
  set: { status: "set" } as unknown,
  events: 0,
  readThrows: null as unknown,
  /** The callbacks `after` was given, bound to the request's context as Next binds them. */
  later: [] as Array<() => unknown>,
  door: (async () => ({ ok: true, value: {} })) as (input: unknown) => Promise<unknown>,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/server", () => ({
  after: (task: () => unknown) => {
    state.order.push("after");
    state.later.push(AsyncResource.bind(task));
  },
}));
vi.mock("../../server/auth", () => ({
  accessDeps: () => ({}),
  auth: () => ({
    api: {
      getSession: async () => {
        state.order.push("session");
        return state.session;
      },
    },
  }),
}));
vi.mock("../../server/rate-limit", () => ({
  subjectFromHeaders: () => "ip-1",
  limiter: () => ({
    async consume(limit: Limit, subject: Subject) {
      state.order.push("user" in subject ? `consume ${limit.name}:u` : `consume ${limit.name}:ip`);
      if (state.mode === "unavailable") return { ok: false, reason: "unavailable" };
      if (state.mode === "limited") return { ok: false, reason: "limited", retryAfter: 60 };
      return { ok: true };
    },
  }),
}));
const door = (name: string) => async (input: unknown) => {
  state.order.push(`door ${name}`);
  return state.door(input);
};
vi.mock("../../server/positioning-door", () => ({ draftPositioning: door("positioning") }));
vi.mock("../../server/brand-door", () => ({ draftBrand: door("brand") }));
vi.mock("../../server/color-door", () => ({ draftColors: door("color") }));
vi.mock("../../server/logo-door", () => ({ drawLogoDrafts: door("logo") }));
vi.mock("@orivilo/auth", async (importOriginal) => {
  const real = await importOriginal<typeof import("@orivilo/auth")>();
  return {
    ...real,
    businessService: () => ({
      async open() {
        state.order.push("open");
        if (state.openThrows !== null) throw state.openThrows;
        return state.opened;
      },
    }),
    runService: () => ({
      async claim(_h: Headers, workspaceId: string, input: unknown) {
        state.order.push("claim");
        if (state.claimThrows !== null) throw state.claimThrows;
        state.claims.push({ workspaceId, input });
        return state.claim;
      },
      async end(_h: Headers, workspaceId: string, input: unknown) {
        state.order.push("end");
        state.ends.push({ workspaceId, input });
      },
      async set(_h: Headers, workspaceId: string, input: unknown) {
        state.order.push("set");
        if (state.setThrows !== null) throw state.setThrows;
        state.sets.push({ workspaceId, input });
        return state.set;
      },
      async read() {
        state.order.push("read");
        if (state.readThrows !== null) throw state.readThrows;
        return { events: state.events };
      },
    }),
  };
});

const { readRun, runStep, setRun } = await import("./run-actions");
const { loadProject } = await import("./data");
const { BusinessError, Denied } = await import("@orivilo/auth");
const { MissingEnvError } = await import("@orivilo/db");

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const INTAKE_ID = "22222222-2222-4222-8222-222222222222";
const SAVED_AT = new Date("2026-11-19T03:15:00Z");
const NOW = 1_800_000_000_000;
// Fixtures only: addresses under example.com (ORV-268).
const person = {
  user: { id: "P", email: "reader@example.com" },
  session: { activeOrganizationId: "ws-1" },
};
const started = {
  kind: "started" as const,
  steps: ["positioning", "brand", "logo"],
  at: NOW - 1000,
};

const written = (statement: string) => ({
  id: "c",
  intakeId: INTAKE_ID,
  createdAt: "2026-11-19T04:00:00.000Z",
  kind: "written" as const,
  statement,
  draftId: null,
  option: null,
});
const entry = (node: string, kind: string, payload: object) =>
  storedEntrySchema.parse({
    id: `e-${node}`,
    createdAt: "2026-11-19T05:00:00.000Z",
    node,
    kind,
    payload,
  });
/** A core idea written on a positioning the person has since replaced. */
const staleIdea = entry("core-idea", "written", {
  statement: "An older idea",
  on: { positioning: "Old", personality: null },
});

type Over = {
  events?: unknown[];
  choice?: unknown;
  foundation?: unknown[];
  brandDraft?: unknown;
  colorDraft?: unknown;
  noValue?: boolean;
};
const opened = (over: Over = {}) => ({
  project: { id: PROJECT_ID, name: "Shop", createdAt: SAVED_AT },
  intakeId: INTAKE_ID,
  intake: storedIntakeSchema.parse({
    version: "intake-1",
    idea: "Roasted coffee",
    ...(over.noValue ? {} : { value: "Fresh every week" }),
  }),
  savedAt: SAVED_AT,
  reading: null,
  positioning: { intakeId: INTAKE_ID, choice: over.choice ?? null, draft: null },
  brandDraft: over.brandDraft ?? null,
  colorDraft: over.colorDraft ?? null,
  draftModels: {},
  foundation: over.foundation ?? [],
  logo: { newest: null, picked: null },
  run: { events: over.events ?? [], count: (over.events ?? []).length, now: NOW },
});

/** A page that has read the project as it is now: `view.run.events` of the opened fixture. */
const seenNow = () => (state.opened as { run: { count: number } }).run.count;
const press = (step: string, by = "person", seen = seenNow()) =>
  runStep({ projectId: PROJECT_ID, step, by, seen });
const auto = (step: string) => press(step, "run");
const STARTED = { ok: true, value: { status: "started" } };
const NOT_NOW = { ok: true, value: { status: "not-now" } };
const runLater = async () => {
  for (const task of state.later.splice(0)) await task();
};

let capture: ReturnType<typeof captureLines>;
const lines = () => capture.lines.map((line) => expectLineShape(line));
beforeEach(() => {
  capture = captureLines();
  vi.stubEnv("READ_ALLOWED_EMAILS", "reader@example.com");
  state.session = person;
  state.order = [];
  state.mode = "count";
  state.opened = opened({ events: [started] });
  state.openThrows = null;
  state.claim = { status: "claimed", claimId: "c-1" };
  state.claimThrows = null;
  state.claims = [];
  state.ends = [];
  state.sets = [];
  state.setThrows = null;
  state.set = { status: "set" };
  state.events = 0;
  state.readThrows = null;
  state.later = [];
  state.door = async () => ({ ok: true, value: {} });
});
afterEach(() => {
  capture.restore();
  vi.unstubAllEnvs();
});

describe("runStep: the order, and a claim before a door", () => {
  it("checks, claims and answers, then calls the door and writes the end", async () => {
    expect(await auto("positioning")).toEqual(STARTED);
    expect(state.order).toEqual(["session", "consume write:u", "open", "claim", "after"]);
    expect(state.claims).toEqual([
      {
        workspaceId: "ws-1",
        input: { projectId: PROJECT_ID, step: "positioning", by: "run", seen: 1 },
      },
    ]);
    await runLater();
    expect(state.order.slice(5)).toEqual(["door positioning", "end"]);
    expect(state.ends).toEqual([
      {
        workspaceId: "ws-1",
        input: { projectId: PROJECT_ID, claimId: "c-1", outcome: "done", retryAt: null },
      },
    ]);
    expect(lines()).toMatchObject([
      { route: "business/runStep", outcome: "ok" },
      { route: "business/runStep", step: "brand-run", outcome: "done" },
    ]);
  });

  // Row 2: the action answers in the time of a few queries, so a save does not wait behind a step.
  it("answers before the door has ended", async () => {
    let finish = () => {};
    state.door = () =>
      new Promise((resolve) => {
        finish = () => resolve({ ok: true, value: {} });
      });
    expect(await press("positioning")).toEqual(STARTED);
    const work = runLater();
    await vi.waitFor(() => expect(state.order).toContain("door positioning"));
    expect(state.ends).toEqual([]);
    finish();
    await work;
    expect(state.ends).toHaveLength(1);
  });

  // Rows 5 and 13.
  it("calls no door when the claim is refused", async () => {
    state.claim = { status: "not-now" };
    expect(await press("positioning")).toEqual(NOT_NOW);
    expect(state.later).toEqual([]);
    expect(state.order).not.toContain("door positioning");
    expect(state.ends).toEqual([]);
  });

  it("writes the end when the door throws", async () => {
    state.door = async () => {
      throw new Error("boom");
    };
    await press("positioning");
    await runLater();
    expect(state.ends).toMatchObject([{ input: { claimId: "c-1", outcome: "failed" } }]);
  });

  // Row 7: each reason is stored after one door call.
  it("stores the limit with its retry time after one call", async () => {
    state.door = async () => ({ ok: false, error: "ai-rate-limited", retryAfter: 60 });
    const before = Date.now();
    await press("positioning");
    await runLater();
    expect(state.order.filter((o) => o.startsWith("door"))).toHaveLength(1);
    const [end] = state.ends as Array<{ input: { outcome: string; retryAt: number } }>;
    expect(end!.input.outcome).toBe("ai-rate-limited");
    expect(end!.input.retryAt).toBeGreaterThanOrEqual(before + 60_000);
    expect(end!.input.retryAt).toBeLessThanOrEqual(Date.now() + 60_000);
  });
});

describe("runStep: which step may be claimed", () => {
  const refusedState = async (answer: Promise<unknown>) => {
    expect(await answer).toEqual(NOT_NOW);
    expect(state.order).toEqual(["session", "consume write:u", "open"]);
  };

  // Review S1: a press on an old view pays for nothing, a person's like the run's.
  it.each(["run", "person"])("claims nothing for a press of the %s on an old view", async (by) => {
    await refusedState(press("positioning", by, 0));
    state.order = [];
    await refusedState(press("positioning", by, 2));
    state.order = [];
    expect(await press("positioning", by)).toEqual(STARTED);
    expect(state.claims).toMatchObject([{ input: { by, seen: 1 } }]);
  });

  it("claims nothing for a second press while a filled step is made again", async () => {
    state.opened = opened({
      choice: written("Ours"),
      events: [{ kind: "claimed", id: "x", step: "positioning", by: "person", at: NOW - 900 }],
    });
    await refusedState(press("positioning"));
  });

  // A claim on a step that waits would end `failed`, and the run would then never take the step.
  it.each([
    ["brand, with the positioning not yet drafted", "brand", {}],
    ["logo, with no core idea", "logo", { choice: written("Ours") }],
    ["positioning, with no value answer", "positioning", { noValue: true }],
  ])("claims nothing for a press on a step that waits: %s", async (_name, step, over) => {
    state.opened = opened({ events: [started], ...over });
    await refusedState(press(step));
  });

  it("lets the run claim the next step only", async () => {
    // Positioning is first, so the run takes no other step, though `logo` would draw.
    await refusedState(auto("logo"));
  });

  it("lets the run claim nothing while it is stopped or was never started", async () => {
    state.opened = opened({ events: [started, { kind: "stopped", at: NOW - 500 }] });
    await refusedState(auto("positioning"));
    state.order = [];
    state.opened = opened();
    await refusedState(auto("positioning"));
  });

  // Row 5: a failed step waits for a press.
  it("lets a person, and not the run, claim a failed step again", async () => {
    state.opened = opened({
      events: [
        started,
        { kind: "claimed", id: "x", step: "positioning", by: "run", at: NOW - 900 },
        { kind: "ended", claimId: "x", outcome: "ai-failed", retryAt: null, at: NOW - 800 },
      ],
    });
    await refusedState(auto("positioning"));
    state.order = [];
    expect(await press("positioning")).toEqual(STARTED);
  });

  it("claims nothing for a step that is running", async () => {
    state.opened = opened({
      events: [{ kind: "claimed", id: "x", step: "positioning", by: "person", at: NOW - 900 }],
    });
    await refusedState(press("positioning"));
  });

  it("lets a person work while the run is stopped, and starts no run", async () => {
    state.opened = opened({ events: [started, { kind: "stopped", at: NOW - 500 }] });
    expect(await press("positioning")).toEqual(STARTED);
    expect(state.sets).toEqual([]);
  });

  // Review SEC-1: a press claims only what the view offers. A settled step offers the person a new
  // set (`draft-again-1`), where one can be drafted, and never the run.
  it("claims a settled step for a person who asks for a new set, and never for the run", async () => {
    state.opened = opened({ events: [started], choice: written("Ours") });
    await refusedState(auto("positioning"));
    state.order = [];
    expect(await press("positioning")).toEqual(STARTED);
    expect(state.claims).toMatchObject([{ input: { step: "positioning", by: "person" } }]);
  });

  it("claims nothing for a settled step that offers no draft, with no value answer", async () => {
    state.opened = opened({ choice: written("Ours"), noValue: true });
    await refusedState(press("positioning"));
  });

  // Row 10: a logo is not drawn on a core idea that is out of date.
  it("claims no logo while the drafted core idea is out of date, by a person or the run", async () => {
    state.opened = opened({
      events: [started],
      choice: written("Ours"),
      brandDraft: draftOn("Old"),
    });
    await refusedState(press("logo"));
    state.order = [];
    await refusedState(auto("logo"));
    state.order = [];
    // The brand can be drafted again: what it rests on is not out of date.
    expect(await press("brand")).toEqual(STARTED);
  });

  // Review R1.
  it("draws over a core idea of the person's own that is out of date", async () => {
    state.opened = opened({ events: [started], choice: written("Ours"), foundation: [staleIdea] });
    expect(await press("logo")).toEqual(STARTED);
  });

  // ORV-364 spec row 3: the colour holds the run alone. The personality is skipped and no
  // competitors' colours are given, so the brand has none.
  it("draws for a person with no colour, and never for the run", async () => {
    state.opened = opened({
      events: [started],
      choice: written("Ours"),
      foundation: [
        entry("identity-frame", "skipped", {}),
        entry("core-idea", "written", {
          statement: "My own idea",
          on: { positioning: "Ours", personality: null },
        }),
      ],
    });
    await refusedState(auto("logo"));
    state.order = [];
    expect(await press("logo")).toEqual(STARTED);
  });

  // ORV-363 tech notes section 7.
  it("claims the colour step for a person with a personality and no core idea, not for the run", async () => {
    const over = {
      choice: written("Ours"),
      foundation: [entry("identity-frame", "skipped", {})],
    };
    state.opened = opened({ events: [{ ...started, steps: ["color"] }], ...over });
    await refusedState(auto("color"));
    state.order = [];
    expect(await press("color")).toEqual(STARTED);
  });

  it("claims the colour step for the run once the personality and core idea are there", async () => {
    state.opened = opened({
      events: [{ ...started, steps: ["color"] }],
      choice: written("Ours"),
      brandDraft: draftOn("Ours"),
    });
    expect(await auto("color")).toEqual(STARTED);
  });

  it("claims no colour step with no personality at all", async () => {
    state.opened = opened({ events: [started], choice: written("Ours") });
    await refusedState(press("color"));
  });

  it("claims the brand for the run with no value answer, and never the positioning", async () => {
    state.opened = opened({ events: [started], noValue: true });
    await refusedState(auto("positioning"));
    state.order = [];
    expect(await auto("brand")).toEqual(STARTED);
  });
});

// Review R6: the form asks for the name and the idea alone. Without a "value" answer a failed brand
// step is tried again by a press, and the run goes on to the logo.
describe("a failed brand step on a short form", () => {
  const failed = (outcome: string) => [
    started,
    { kind: "claimed", id: "x", step: "brand", by: "run", at: NOW - 900 },
    { kind: "ended", claimId: "x", outcome, retryAt: null, at: NOW - 800 },
  ];

  it.each(["ai-failed", "ai-rate-limited", "ai-spend-cap", "failed"])(
    "takes the press after %s",
    async (outcome) => {
      state.opened = opened({ noValue: true, events: failed(outcome) });
      expect(await press("brand")).toEqual(STARTED);
    },
  );

  // ORV-363 tech notes section 7: the logo also waits for the brand's colour.
  it("goes on to the colour, then to the logo, once the press has drafted the brand", async () => {
    const consent = { ...started, steps: ["positioning", "brand", "color", "logo"] };
    const events = [
      consent,
      ...failed("ai-failed").slice(1),
      { kind: "claimed", id: "c-1", step: "brand", by: "person", at: NOW - 100 },
      { kind: "ended", claimId: "c-1", outcome: "done", retryAt: null, at: NOW - 50 },
    ];
    state.opened = opened({ noValue: true, events: [consent, ...failed("ai-failed").slice(1)] });
    state.door = async () => {
      state.opened = opened({ noValue: true, events, brandDraft: draftOn(null) });
      return { ok: true, value: {} };
    };
    await press("brand");
    await runLater();
    expect(await auto("logo")).toEqual(NOT_NOW);
    expect(await auto("color")).toEqual(STARTED);
    state.opened = opened({
      noValue: true,
      events,
      brandDraft: draftOn(null),
      colorDraft: colorDraftOfNow(),
    });
    expect(await auto("logo")).toEqual(STARTED);
  });
});

/** A stored colour draft, which is all the logo step needs of the Colour node. */
const colorDraftOfNow = () => ({
  id: "co",
  intakeId: INTAKE_ID,
  createdAt: "2026-11-19T06:00:00.000Z",
  modelId: "stand-in/model",
  adapter: { id: "a", version: "1" },
  promptVersion: "p",
  job: "color-draft",
  options: ["#2F6B4F", "#2E3A87"].map((hex) => ({
    hex,
    name: "Tea green",
    reason: "A reason.",
    quote: { answer: "idea", start: 0, end: 7, text: "Roasted" },
  })),
  // Made from what `draftOn(null)` holds, so the draft is up to date.
  brand: {
    on: {
      positioning: null,
      personality: personalityNow(newestByNode([]), draftOn(null) as never),
      coreIdea: "one",
    },
  },
});

const draftOn = (positioning: string | null) => ({
  id: "bd",
  intakeId: INTAKE_ID,
  modelId: "stand-in/model",
  adapter: { id: "a", version: "1" },
  promptVersion: "p",
  job: "brand-draft",
  options: ["one", "two", "three"].map((statement) => ({ statement, quotes: [] })),
  brand: {
    personality: {
      words: ["calm", "clear", "warm"],
      never: "loud",
      axes: { playful: 50, expressive: 50, structured: 50, warm: 50, premium: 50 },
    },
    on: { positioning, personality: null },
  },
});

// Row 6: the run writes events only, so what the person saved while a step ran stays.
describe("an answer saved while a step runs", () => {
  it("stays the node's value after the step ends", async () => {
    state.opened = opened({ events: [started], choice: written("Ours") });
    const mine = entry("core-idea", "written", { statement: "My own idea" });
    state.door = async () => {
      state.opened = opened({
        events: [started],
        choice: written("Ours"),
        foundation: [mine, entry("competitive-frame", "lineup", { lineup: STAND_IN_LINEUP })],
        brandDraft: draftOn("Ours"),
      });
      return { ok: true, value: {} };
    };
    await press("brand");
    await runLater();
    const loaded = await loadProject(PROJECT_ID);
    if (loaded.access !== "ready") throw new Error("not ready");
    const idea = loaded.view.foundation.find((n) => n.id === "core-idea");
    expect(idea).toMatchObject({ statement: { text: "My own idea" }, standing: { is: "person" } });
  });
});

describe("who may ask", () => {
  const actions = [
    ["runStep", () => press("positioning"), "business/runStep"],
    ["setRun", () => setRun({ projectId: PROJECT_ID, to: "on" }), "business/setRun"],
    ["readRun", () => readRun({ projectId: PROJECT_ID }), "business/readRun"],
  ] as const;

  it.each(actions)("%s refuses an address off the list first", async (_name, call, route) => {
    vi.stubEnv("READ_ALLOWED_EMAILS", "other@example.com");
    expect(await call()).toMatchObject({ ok: false, error: "forbidden" });
    expect(state.order).toEqual(["session"]);
    expect(lines()).toMatchObject([{ route, outcome: "refused" }]);
  });

  it.each(actions.slice(0, 2))("%s counts a signed-out caller by address", async (_n, call) => {
    state.session = null;
    expect(await call()).toMatchObject({ ok: false, error: "signed-out" });
    expect(state.order).toEqual(["session", "consume signed-out:ip"]);
  });

  it("readRun refuses a signed-out caller and counts nothing", async () => {
    state.session = null;
    expect(await readRun({ projectId: PROJECT_ID })).toMatchObject({ error: "signed-out" });
    expect(state.order).toEqual(["session"]);
  });

  it.each(actions.slice(0, 2))("%s stops at the `write` limit", async (_name, call) => {
    state.mode = "limited";
    expect(await call()).toMatchObject({ ok: false, error: "rate-limited", retryAfter: 60 });
    expect(state.order).toEqual(["session", "consume write:u"]);
    state.mode = "unavailable";
    expect(await call()).toMatchObject({ ok: false, code: "SERVICE_UNAVAILABLE" });
    expect(LIMITS.write.name).toBe("write");
  });

  it("runStep refuses a press with no count", async () => {
    const input = { projectId: PROJECT_ID, step: "brand", by: "person" };
    expect(await runStep(input)).toMatchObject({ ok: false, error: "invalid-input" });
    expect(state.order).toEqual(["session", "consume write:u"]);
  });

  it.each([
    ["no project", { step: "brand", by: "run" }],
    ["a project id of another form", { projectId: "p", step: "brand", by: "run" }],
    ["an unknown step", { projectId: PROJECT_ID, step: "colour", by: "run" }],
    ["an unknown by", { projectId: PROJECT_ID, step: "brand", by: "cron" }],
    ["a key too many", { projectId: PROJECT_ID, step: "brand", by: "run", workspaceId: "w" }],
    [
      "a count that is no whole number",
      { projectId: PROJECT_ID, step: "brand", by: "run", seen: 0.5 },
    ],
    ["a count below nothing", { projectId: PROJECT_ID, step: "brand", by: "run", seen: -1 }],
  ])("runStep refuses %s, before anything is opened", async (_name, input) => {
    expect(await runStep({ seen: 0, ...input })).toMatchObject({
      ok: false,
      error: "invalid-input",
    });
    expect(state.order).toEqual(["session", "consume write:u"]);
  });

  it.each([
    ["an unknown way", { projectId: PROJECT_ID, to: "paused" }],
    ["a key too many", { projectId: PROJECT_ID, to: "on", steps: [] }],
    ["an offer of no step", { projectId: PROJECT_ID, to: "on", offered: [] }],
    ["an offer of an unknown step", { projectId: PROJECT_ID, to: "on", offered: ["colour"] }],
    ["an offer with a stop", { projectId: PROJECT_ID, to: "stopped", offered: ["brand"] }],
  ])("setRun refuses %s, and writes nothing", async (_name, input) => {
    expect(await setRun(input)).toMatchObject({ ok: false, error: "invalid-input" });
    expect(state.order).not.toContain("set");
  });

  it("readRun refuses a key too many, and reads nothing", async () => {
    expect(await readRun({ projectId: PROJECT_ID, by: "run" })).toMatchObject({
      error: "invalid-input",
    });
    expect(state.order).toEqual(["session"]);
  });

  it.each([
    ["an unknown project", () => new BusinessError("not-found"), "not-found"],
    ["a row that no longer parses", () => new BusinessError("invalid-stored"), "failed"],
    ["no membership", () => new Denied(404, "not-a-member"), "workspace-not-found"],
    ["a missing variable", () => new MissingEnvError("DATABASE_URL"), "not-configured"],
    ["anything else", () => new TypeError("secret text"), "failed"],
  ])("answers %s with its closed word", async (_name, thrown, error) => {
    state.openThrows = thrown();
    state.setThrows = thrown();
    state.readThrows = thrown();
    for (const [, call] of actions) {
      const outcome = await call();
      expect(outcome).toMatchObject({ ok: false, error });
      expect(JSON.stringify(outcome)).not.toContain("secret text");
    }
    expect(state.claims).toEqual([]);
    expect(state.later).toEqual([]);
  });

  it("claims nothing when the claim itself fails", async () => {
    state.claimThrows = new BusinessError("not-found");
    expect(await press("positioning")).toMatchObject({ ok: false, error: "not-found" });
    expect(state.later).toEqual([]);
  });
});

describe("setRun and readRun", () => {
  it.each(["on", "stopped"])("writes %s as one event", async (to) => {
    expect(await setRun({ projectId: PROJECT_ID, to })).toEqual({ ok: true, value: { to } });
    expect(state.sets).toEqual([{ workspaceId: "ws-1", input: { projectId: PROJECT_ID, to } }]);
    expect(state.order).toEqual(["session", "consume write:u", "set"]);
  });

  // Review SEC-2: the offer's steps are consent only while the view still offers the same ones.
  it("adds the offered steps when the view offers the same now, in any order", async () => {
    state.opened = opened();
    const offered = ["logo", "color", "verbal", "brand", "positioning"];
    await setRun({ projectId: PROJECT_ID, to: "on", offered });
    expect(state.sets).toEqual([
      { workspaceId: "ws-1", input: { projectId: PROJECT_ID, to: "on", add: offered, seen: 0 } },
    ]);
  });

  // Review SEC-3: an offer that no longer holds writes nothing. With the positioning agreed the view
  // offers `brand` and `logo`.
  it.each([
    ["fewer steps than the view offers", {}, ["positioning", "brand"]],
    ["a step repeated in place of another", {}, ["positioning", "brand", "brand"]],
    [
      "a step more than the view offers",
      { choice: written("Ours") },
      ["positioning", "brand", "logo"],
    ],
    ["as many steps, but another one", { choice: written("Ours") }, ["positioning", "brand"]],
    [
      "an offer on a run that has since stopped",
      {
        events: [
          { ...started, steps: ["positioning", "brand"] },
          { kind: "stopped", at: NOW - 500 },
        ],
      },
      ["logo"],
    ],
  ])("answers not-now and writes nothing for %s", async (_name, over, offered) => {
    state.opened = opened(over);
    expect(await setRun({ projectId: PROJECT_ID, to: "on", offered })).toEqual(NOT_NOW);
    expect(state.sets).toEqual([]);
  });

  it("answers not-now when an event lands between the view and the write", async () => {
    state.opened = opened();
    state.set = { status: "not-now" };
    const offered = ["positioning", "brand", "logo"];
    expect(await setRun({ projectId: PROJECT_ID, to: "on", offered })).toEqual(NOT_NOW);
  });

  it("opens no project for a press with no offer", async () => {
    await setRun({ projectId: PROJECT_ID, to: "on" });
    expect(state.order).toEqual(["session", "consume write:u", "set"]);
  });

  it("answers the number of events, with no limit counted and nothing written", async () => {
    state.events = 4;
    expect(await readRun({ projectId: PROJECT_ID })).toEqual({ ok: true, events: 4 });
    expect(state.order).toEqual(["session", "read"]);
  });

  it("gives the page the same number as `view.run.events`", async () => {
    state.opened = opened({ events: [started] });
    const loaded = await loadProject(PROJECT_ID);
    if (loaded.access !== "ready") throw new Error("not ready");
    expect(loaded.view.run).toMatchObject({ events: 1, state: "on", next: "positioning" });
  });
});

// ORV-363 row 8: competitors' colours may be saved at any time, so the rules may work out a colour
// before the run reaches the step. That colour is not the step's result, and is never drawn with.
describe("competitors' colours given before the run reaches colour", () => {
  const consent = { ...started, steps: ["positioning", "brand", "color", "logo"] };
  const lineup = entry("competitive-frame", "lineup", { lineup: STAND_IN_LINEUP });
  const given = [
    entry("identity-frame", "given", {
      axes: { playful: 50, expressive: 50, structured: 50, warm: 50, premium: 50 },
    }),
    entry("core-idea", "written", { statement: "My own idea" }),
    lineup,
  ];
  const at = (over: Over) => opened({ events: [consent], choice: written("Ours"), ...over });
  const colorEnded = (by: "run" | "person") => [
    consent,
    { kind: "claimed", id: "k", step: "color", by, at: NOW - 900 },
    { kind: "ended", claimId: "k", outcome: "ai-failed", retryAt: null, at: NOW - 800 },
  ];

  it.each([
    ["a drafted personality", { foundation: [lineup], brandDraft: draftOn("Ours") }],
    ["a personality and core idea the person gave", { foundation: given }],
  ])("asks AI for colours, and draws no logo yet, with %s", async (_name, over) => {
    state.opened = at(over);
    expect(await auto("logo")).toEqual(NOT_NOW);
    expect(await auto("color")).toEqual(STARTED);
  });

  it.each(["run", "person"] as const)(
    "draws in the rules' colour once a claim by the %s has failed",
    async (by) => {
      state.opened = at({ events: colorEnded(by), foundation: given });
      expect(await auto("logo")).toEqual(STARTED);
    },
  );

  it("holds the run on an out-of-date drafted personality beside the person's core idea", async () => {
    const idea = entry("core-idea", "written", { statement: "My own idea" });
    state.opened = at({ foundation: [lineup, idea], brandDraft: draftOn("Before") });
    expect(await auto("logo")).toEqual(NOT_NOW);
    expect(await auto("color")).toEqual(NOT_NOW);
  });

  it("keeps the colour of a run that did not agree to the step", async () => {
    state.opened = at({ events: [started], foundation: given });
    expect(await auto("color")).toEqual(NOT_NOW);
    expect(await auto("logo")).toEqual(STARTED);
  });
});
