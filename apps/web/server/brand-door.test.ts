import { type Limit, LIMITS, type Subject } from "@orivilo/auth";
import { captureLines, expectLineShape } from "@orivilo/auth/log-testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// ORV-362 tech notes sections 3 and 11 (spec rows 1, 6 and 9): `draftBrand`, the door of the brand
// draft, under `draft-chain-1`. The services are fakes that keep what they were given (the real save
// is proven in `brand-draft.integration.test.ts`), the limiter counts in memory and the network is a
// fake `fetch`, so no test reaches a database, a model or the internet.

const state = vi.hoisted(() => ({
  session: null as {
    user: { id: string; email?: string };
    session: { activeOrganizationId: string | null };
  } | null,
  order: [] as string[],
  mode: "count" as "count" | "unavailable" | "throws",
  counts: new Map<string, number>(),
  consumed: [] as string[],
  /** What `businessService.open` answers, or throws. */
  opened: null as unknown,
  openThrows: null as unknown,
  /** The workspace `open` and `save` were asked for. */
  workspaces: [] as string[],
  saveThrows: null as unknown,
  /** The records `save` accepted, in order. */
  saved: [] as unknown[],
  cap: "ok" as "ok" | "capped" | "unavailable" | "throws",
  usage: [] as { job: string; model: string; costMicroUsd: number | null }[],
}));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("./auth", () => ({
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
// The real check, wrapped so a test sees when it runs.
vi.mock("./read-access", async (importOriginal) => {
  const real = await importOriginal<typeof import("./read-access")>();
  return {
    mayRead: (email: string | null | undefined) => {
      state.order.push("allow-list");
      return real.mayRead(email);
    },
  };
});
vi.mock("./rate-limit", () => ({
  subjectFromHeaders: () => "ip-1",
  limiter: () => ({
    async consume(limit: Limit, subject: Subject) {
      const key =
        "user" in subject ? `${limit.name}:u:${subject.user}` : `${limit.name}:ip:${subject.ip}`;
      state.consumed.push(key);
      state.order.push("consume");
      if (state.mode === "throws") throw new Error("the store is down");
      if (state.mode === "unavailable") return { ok: false, reason: "unavailable" };
      for (const w of limit.windows) {
        if ((state.counts.get(`${key}@${w.seconds}`) ?? 0) >= w.max) {
          return { ok: false, reason: "limited", retryAfter: w.seconds };
        }
      }
      for (const w of limit.windows) {
        state.counts.set(`${key}@${w.seconds}`, (state.counts.get(`${key}@${w.seconds}`) ?? 0) + 1);
      }
      return { ok: true };
    },
  }),
}));
vi.mock("./spend-cap", () => ({
  spendCap: () => ({
    async check() {
      state.order.push("spend-check");
      if (state.cap === "throws") throw new Error("the database is down");
      if (state.cap !== "ok") return { ok: false, reason: state.cap };
      return { ok: true, charge: { workspaceId: "ws-1", userId: "P" } };
    },
    async record(_charge: unknown, entries: typeof state.usage) {
      state.order.push("usage");
      state.usage.push(...entries);
    },
  }),
}));
vi.mock("@orivilo/auth", async (importOriginal) => {
  const real = await importOriginal<typeof import("@orivilo/auth")>();
  return {
    ...real,
    businessService: () => ({
      async open(_h: Headers, workspaceId: string) {
        state.order.push("open");
        state.workspaces.push(workspaceId);
        if (state.openThrows !== null) throw state.openThrows;
        return state.opened;
      },
    }),
    brandDraftService: () => ({
      async save(_h: Headers, workspaceId: string, record: unknown) {
        state.order.push("save-draft");
        state.workspaces.push(workspaceId);
        if (state.saveThrows !== null) throw state.saveThrows;
        state.saved.push(record);
        return { draftId: SAVED_DRAFT_ID };
      },
    }),
  };
});

const fetchSpy =
  vi.fn<(url: string, init: { body: string; signal?: AbortSignal }) => Promise<Response>>();
vi.stubGlobal("fetch", fetchSpy);

const { draftBrand } = await import("./brand-door");
const { BusinessError, Denied } = await import("@orivilo/auth");
const { MissingEnvError } = await import("@orivilo/db");

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const INTAKE_ID = "22222222-2222-4222-8222-222222222222";
const SAVED_DRAFT_ID = "44444444-4444-4444-8444-444444444444";
const STORED_DRAFT_ID = "55555555-5555-4555-8555-555555555555";
const SAVED_AT = new Date("2026-11-19T03:15:00Z");
// Fixtures only: addresses under example.com (ORV-268).
const person = {
  user: { id: "P", email: "reader@example.com" },
  session: { activeOrganizationId: "ws-1" },
};
const IDEA = "ขายกาแฟคั่วสดให้คนทำงานในย่านอารีย์";
const VALUE = "คั่วสดทุกสัปดาห์และส่งถึงบ้านภายในสองวัน";
const AGREED = "กาแฟคั่วสดที่ส่งถึงออฟฟิศทุกเช้า";
const OPTION_1 = "กาแฟคั่วสดสำหรับคนทำงานในย่านอารีย์";
const OPTION_2 = "ส่งถึงบ้านภายในสองวัน";
const FAKE_KEY = "sk-or-test-not-a-real-key";
const PINNED = "anthropic/claude-sonnet-5.5";

const quotes = [{ answer: "value", text: "คั่วสดทุกสัปดาห์" }];
const TYPED = {
  personality: {
    words: ["อบอุ่น", "ตรงไปตรงมา", "ใส่ใจ"],
    never: "เร่งรีบ",
    scales: { playful: 1, expressive: 2, structured: 3, warm: 4, premium: 5 },
  },
  ideas: [
    { statement: "ความสดที่มาถึงบ้าน", quotes },
    { statement: "กาแฟของคนย่านอารีย์", quotes },
    { statement: "สองวันจากเตาถึงแก้ว", quotes },
  ],
};
const modelReply = (content: string, status = 200) =>
  new Response(
    JSON.stringify(
      status === 200
        ? {
            model: PINNED,
            choices: [{ message: { content } }],
            usage: { is_byok: false, cost: 0.0113 },
          }
        : { error: { message: content } },
    ),
    { status },
  );

const base = { id: "c-1", intakeId: INTAKE_ID, createdAt: "2026-11-18T04:00:00.000Z" };
const written = {
  ...base,
  kind: "written",
  statement: AGREED,
  draftId: null,
  option: null,
};
const picked = { ...written, kind: "picked", draftId: "d-1", option: 2 };
const skipped = { ...base, kind: "skipped", statement: null, draftId: null, option: null };
const older = { ...written, intakeId: "33333333-3333-4333-8333-333333333333" };
const positioningDraft = {
  id: "d-1",
  intakeId: INTAKE_ID,
  options: [{ statement: OPTION_1 }, { statement: OPTION_2 }],
};

const axes = { playful: 0, expressive: 25, structured: 50, warm: 75, premium: 100 };
const scales = { playful: 1, expressive: 2, structured: 3, warm: 4, premium: 5 };
const identity = (kind: "given" | "skipped", payload: object) => ({
  id: "e-1",
  createdAt: "2026-11-18T05:00:00.000Z",
  node: "identity-frame",
  kind,
  payload,
});

function openedProject(
  over: {
    choice?: unknown;
    draft?: unknown;
    brandDraft?: unknown;
    foundation?: unknown[];
    noValue?: boolean;
  } = { choice: written },
) {
  const { choice = null, draft = null, brandDraft = null, foundation = [] } = over;
  return {
    project: { id: PROJECT_ID, name: "Shop Name Not Sent", createdAt: SAVED_AT },
    intakeId: INTAKE_ID,
    intake: {
      version: "intake-1",
      idea: IDEA,
      ...(over.noValue ? {} : { value: VALUE }),
      website: "https://not-sent.example.com",
    },
    savedAt: SAVED_AT,
    reading: null,
    positioning: { intakeId: INTAKE_ID, choice, draft },
    brandDraft,
    draftModels: {},
    foundation,
    run: { events: [], count: 0, now: 0 },
  };
}

/** A stored brand draft and what it rested on. */
const storedOn = (positioning: string | null, personality: object | null = null) => ({
  id: STORED_DRAFT_ID,
  brand: { on: { positioning, personality } },
});
const draft = () => draftBrand({ projectId: PROJECT_ID });
/** The user message of the one call. */
const sent = () =>
  (JSON.parse(fetchSpy.mock.calls[0]![1].body) as { messages: { content: string }[] }).messages[1]!
    .content;
const userMessage = (
  positioning: { status: string; statement: string } | null,
  personality: object | null = null,
) => JSON.stringify({ answers: { idea: IDEA, value: VALUE }, positioning, personality });

let capture: ReturnType<typeof captureLines>;
const lines = () => capture.lines.map((line) => expectLineShape(line));
const steps = () => lines().filter((l) => l["step"] === "brand-draft");
const everything = (outcome: unknown) =>
  JSON.stringify([outcome, capture.lines.map((l) => l.args)]);

beforeEach(() => {
  capture = captureLines();
  vi.stubEnv("READ_ALLOWED_EMAILS", "reader@example.com");
  vi.stubEnv("OPENROUTER_API_KEY", FAKE_KEY);
  state.session = person;
  state.order = [];
  state.mode = "count";
  state.counts.clear();
  state.consumed = [];
  state.opened = openedProject();
  state.openThrows = null;
  state.workspaces = [];
  state.saveThrows = null;
  state.saved = [];
  state.cap = "ok";
  state.usage = [];
  fetchSpy.mockReset();
  fetchSpy.mockImplementation(async () => {
    state.order.push("fetch");
    return modelReply(JSON.stringify(TYPED));
  });
});
afterEach(() => {
  capture.restore();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("row 1: a draft", () => {
  it("makes one call and saves one row, in the fixed order, with the 20 second limit", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const outcome = await draft();
    expect(outcome).toEqual({ ok: true, value: { draftId: SAVED_DRAFT_ID } });
    expect(state.order).toEqual([
      "session",
      "allow-list",
      "open",
      "consume",
      "spend-check",
      "fetch",
      "usage",
      "save-draft",
    ]);
    expect(state.consumed).toEqual(["ai-read:u:P"]);
    expect(state.workspaces).toEqual(["ws-1", "ws-1"]);
    expect(timeout).toHaveBeenCalledWith(20_000);
    expect(state.saved).toMatchObject([
      {
        job: "brand-draft",
        intakeId: INTAKE_ID,
        modelId: PINNED,
        brand: { on: { positioning: AGREED } },
      },
    ]);
    expect(state.usage).toEqual([{ job: "brand-draft", model: PINNED, costMicroUsd: 11300 }]);
    expect(steps()).toMatchObject([{ outcome: "drafted", level: "info" }]);
    const all = everything(outcome);
    for (const secret of [IDEA, VALUE, AGREED, PROJECT_ID, "reader@example.com", FAKE_KEY]) {
      expect(all).not.toContain(secret);
    }
  });

  it("pressed again answers the stored draft with no limit, cap or call", async () => {
    state.opened = openedProject({ choice: written, brandDraft: storedOn(AGREED) });
    expect(await draft()).toEqual({ ok: true, value: { draftId: STORED_DRAFT_ID } });
    expect(state.consumed).toEqual([]);
    expect(state.order).toEqual(["session", "allow-list", "open"]);
  });

  it("answers a stored brand draft even while the positioning is open", async () => {
    state.opened = openedProject({ brandDraft: storedOn(AGREED) });
    expect(await draft()).toEqual({ ok: true, value: { draftId: STORED_DRAFT_ID } });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

// ORV-368 row 10 (tech notes section 8): one brand draft per basis.
describe("row 10: draft again", () => {
  const settled = { axes, person: "calm, plain", never: "rushed" };
  const given = identity("given", settled);

  it.each([
    ["the same statement", { choice: written, brandDraft: storedOn(AGREED) }],
    [
      "the same statement, still a draft",
      { draft: positioningDraft, brandDraft: storedOn(OPTION_1) },
    ],
    ["a skip it rested on", { choice: skipped, brandDraft: storedOn(null) }],
    [
      "the same personality",
      { choice: written, foundation: [given], brandDraft: storedOn(AGREED, settled) },
    ],
  ])("answers the stored draft with no call for %s", async (_name, over) => {
    state.opened = openedProject(over);
    expect(await draft()).toEqual({ ok: true, value: { draftId: STORED_DRAFT_ID } });
    expect(state.order).toEqual(["session", "allow-list", "open"]);
  });

  it.each([
    ["another positioning", { choice: written, brandDraft: storedOn("Old") }],
    ["a skip after a statement", { choice: skipped, brandDraft: storedOn(AGREED) }],
    [
      "a personality the person has since given",
      { choice: written, foundation: [given], brandDraft: storedOn(AGREED) },
    ],
    [
      "another personality",
      {
        choice: written,
        foundation: [given],
        brandDraft: storedOn(AGREED, { ...settled, never: "loud" }),
      },
    ],
  ])("makes one call and saves for %s", async (_name, over) => {
    state.opened = openedProject(over);
    expect(await draft()).toEqual({ ok: true, value: { draftId: SAVED_DRAFT_ID } });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(state.saved).toHaveLength(1);
  });

  // Review R5: a draft made with no personality rests on its own.
  it("answers the draft made with no personality once its own is given word for word", async () => {
    const personality = { words: ["warm", "plain", "steady"], never: "rushed", axes };
    const own = { axes, person: "warm, plain, steady", never: "rushed" };
    const brand = { on: { positioning: AGREED, personality: null }, personality };
    state.opened = openedProject({
      choice: written,
      foundation: [identity("given", own)],
      brandDraft: { ...storedOn(AGREED), brand },
    });
    expect(await draft()).toEqual({ ok: true, value: { draftId: STORED_DRAFT_ID } });
    expect(state.order).toEqual(["session", "allow-list", "open"]);
  });

  // Review R3: an older app stored a tab from a paste, in the entry and in what the draft rested on.
  it("makes no second call for a stored personality that holds a tab", async () => {
    const tabbed = { axes, person: "calm\tplain", never: "ru\tshed" };
    state.opened = openedProject({
      choice: written,
      foundation: [identity("given", tabbed)],
      brandDraft: storedOn(AGREED, tabbed),
    });
    expect(await draft()).toEqual({ ok: true, value: { draftId: STORED_DRAFT_ID } });
    expect(state.order).toEqual(["session", "allow-list", "open"]);
  });

  it("that could not be saved is `failed`, not the draft of the older basis", async () => {
    state.opened = openedProject({ choice: written, brandDraft: storedOn("Old") });
    state.saveThrows = new BusinessError("not-saved");
    expect(await draft()).toMatchObject({ ok: false, error: "failed" });
    expect(steps()).toMatchObject([{ outcome: "save-failed" }]);
  });
});

describe("what stops before the limit and the call", () => {
  const stoppedEarly = async () => {
    const outcome = await draft();
    expect(state.consumed).toEqual([]);
    expect(state.order).toEqual(["session", "allow-list", "open"]);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(state.saved).toEqual([]);
    return outcome;
  };

  // Security SEC-1: `brand` would be past what the database takes.
  it("a settled personality that cannot be stored is `invalid-input`", async () => {
    const long = "\u0001".repeat(2000);
    state.opened = openedProject({
      choice: written,
      foundation: [identity("given", { axes, person: long, never: long })],
    });
    expect(await stoppedEarly()).toMatchObject({ ok: false, error: "invalid-input" });
  });
});

describe("draft-chain-1: what is sent", () => {
  it.each([
    ["a written positioning", { choice: written }, { status: "agreed", statement: AGREED }],
    [
      "a picked positioning, over option 1 of its draft",
      { choice: picked, draft: positioningDraft },
      { status: "agreed", statement: AGREED },
    ],
    [
      "a stored draft and no pick",
      { draft: positioningDraft },
      { status: "draft", statement: OPTION_1 },
    ],
    [
      "a new draft after an older choice",
      { choice: older, draft: positioningDraft },
      { status: "draft", statement: OPTION_1 },
    ],
    ["a skip", { choice: skipped }, null],
    ["a skip beside a stored draft", { choice: skipped, draft: positioningDraft }, null],
  ])("sends for %s", async (_name, over, positioning) => {
    state.opened = openedProject(over);
    expect(await draft()).toMatchObject({ ok: true });
    expect(sent()).toBe(userMessage(positioning));
    expect(state.saved).toMatchObject([
      { brand: { on: { positioning: positioning?.statement ?? null } } },
    ]);
  });

  it.each([
    ["no draft and no choice", {}],
    ["a choice on an older intake and no draft", { choice: older }],
  ])("refuses %s as invalid-input, with no limit counted", async (_name, over) => {
    state.opened = openedProject(over);
    expect(await draft()).toMatchObject({ ok: false, error: "invalid-input" });
    expect(state.consumed).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(state.saved).toEqual([]);
  });

  /** A reply that quotes `idea` alone, for a project with no `value` answer. */
  const quotingIdea = async () =>
    modelReply(
      JSON.stringify({
        ...TYPED,
        ideas: TYPED.ideas.map((i) => ({ ...i, quotes: [{ answer: "idea", text: "กาแฟ" }] })),
      }),
    );

  it.each([
    ["no draft and no choice", {}],
    ["a choice on an older intake", { choice: older }],
  ])("draft-chain-2: with no value answer and %s, sends null and drafts", async (_name, over) => {
    state.opened = openedProject({ ...over, noValue: true });
    fetchSpy.mockImplementation(quotingIdea);
    expect(await draft()).toMatchObject({ ok: true });
    expect(sent()).toBe(
      JSON.stringify({ answers: { idea: IDEA }, positioning: null, personality: null }),
    );
  });

  it("sends an agreed statement even with no value answer", async () => {
    state.opened = openedProject({ choice: written, noValue: true });
    fetchSpy.mockImplementation(quotingIdea);
    expect(await draft()).toMatchObject({ ok: true });
    expect(JSON.parse(sent())).toMatchObject({
      positioning: { status: "agreed", statement: AGREED },
    });
  });

  it.each([
    [
      "a given answer",
      identity("given", { axes, person: "calm, plain", never: "rushed" }),
      { words: "calm, plain", never: "rushed", scales },
      { axes, person: "calm, plain", never: "rushed" },
    ],
    ["a skip", identity("skipped", {}), null, null],
  ])("sends and records the settled personality of %s", async (_name, entry, message, on) => {
    state.opened = openedProject({ choice: written, foundation: [entry] });
    expect(await draft()).toMatchObject({ ok: true });
    expect(sent()).toBe(userMessage({ status: "agreed", statement: AGREED }, message));
    expect(state.saved).toMatchObject([{ brand: { on: { personality: on } } }]);
  });

  it("never takes a statement from the client", async () => {
    const outcome = await draftBrand({ projectId: PROJECT_ID, statement: "mine" });
    expect(outcome).toMatchObject({ ok: false, error: "invalid-input" });
    expect(state.order).toEqual(["session", "allow-list"]);
  });
});

describe("row 6: a stopped draft stores no row and never calls twice", () => {
  const stopped = async () => {
    const outcome = await draft();
    expect(state.saved).toEqual([]);
    expect(fetchSpy.mock.calls.length).toBeLessThanOrEqual(1);
    return outcome;
  };

  it("with no key counts and records nothing", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "");
    expect(await stopped()).toMatchObject({ ok: false, error: "ai-not-configured" });
    expect(state.consumed).toEqual([]);
    expect(steps()).toMatchObject([{ outcome: "not-configured" }]);
  });

  it("over the `ai-read` limit says how long to wait", async () => {
    for (const w of LIMITS["ai-read"].windows) state.counts.set(`ai-read:u:P@${w.seconds}`, w.max);
    const [first] = LIMITS["ai-read"].windows;
    expect(await stopped()).toMatchObject({
      ok: false,
      error: "ai-rate-limited",
      code: "RATE_LIMITED",
      retryAfter: first!.seconds,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(steps()).toMatchObject([{ outcome: "limited", limit: "ai-read" }]);
  });

  it("at the spend cap makes no call", async () => {
    state.cap = "capped";
    expect(await stopped()).toMatchObject({
      ok: false,
      error: "ai-spend-cap",
      code: "AI_SPEND_CAP",
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(steps()).toMatchObject([{ outcome: "spend-cap" }]);
  });

  it.each([
    ["the limit store answers unavailable", () => (state.mode = "unavailable")],
    ["the limit store throws", () => (state.mode = "throws")],
    ["the cap cannot be read", () => (state.cap = "unavailable")],
    ["the cap check throws", () => (state.cap = "throws")],
  ])("fails closed when %s", async (_name, arrange) => {
    arrange();
    expect(await stopped()).toMatchObject({
      ok: false,
      error: "ai-failed",
      code: "SERVICE_UNAVAILABLE",
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(steps()).toMatchObject([{ outcome: "unavailable" }]);
  });

  it.each([
    [
      "times out",
      "failed",
      () => Promise.reject(new DOMException("The operation timed out.", "TimeoutError")),
    ],
    ["errors", "failed", async () => modelReply("provider down", 500)],
    ["is refused", "refused", async () => modelReply(JSON.stringify({ ideas: [] }))],
  ])("when the call %s", async (_name, word, reply) => {
    fetchSpy.mockImplementation(reply);
    const outcome = await stopped();
    expect(outcome).toMatchObject({ ok: false, error: "ai-failed", code: "UPSTREAM_FAILED" });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(steps()).toMatchObject([{ outcome: word }]);
    expect(everything(outcome)).not.toContain("provider down");
  });
});

describe("the save", () => {
  it("that failed is `failed`, and the project is not read again", async () => {
    state.saveThrows = new BusinessError("not-saved");
    expect(await draft()).toMatchObject({ ok: false, error: "failed" });
    expect(steps()).toMatchObject([{ outcome: "save-failed" }]);
    expect(state.order.filter((step) => step === "open")).toHaveLength(1);
  });
});

// ORV-381 row 12 (`draft-again-1`, ADR 0031): a person's press pays for a new set on the same
// answers, and the run never does.
describe("draft again on the same answers", () => {
  const AT = Date.parse("2026-12-25T03:00:00Z");
  const claim = (by: "run" | "person", step = "brand") => ({
    kind: "claimed",
    id: "claim-1",
    step,
    by,
    at: AT,
  });
  const opened = (events: object[], now = AT + 1000) => ({
    ...openedProject({ choice: written, brandDraft: storedOn(AGREED) }),
    run: { events, count: events.length, now },
  });

  it("a person's live claim makes one call and saves a second row", async () => {
    state.opened = opened([claim("person")]);
    expect(await draft()).toEqual({ ok: true, value: { draftId: SAVED_DRAFT_ID } });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(state.saved).toHaveLength(1);
    expect(state.consumed).toEqual(["ai-read:u:P"]);
    expect(state.order).toContain("spend-check");
  });

  it.each([
    ["the run's claim", [claim("run")], undefined],
    ["no claim, a direct call of the door", [], undefined],
    ["a person's claim of another step", [claim("person", "logo")], undefined],
    [
      "a person's claim that has ended",
      [
        claim("person"),
        { kind: "ended", claimId: "claim-1", outcome: "done", retryAt: null, at: AT },
      ],
      undefined,
    ],
    ["a person's claim past its time", [claim("person")], AT + 120_000],
  ])("%s answers the stored draft with no limit, cap or call", async (_name, events, now) => {
    state.opened = opened(events, now);
    expect(await draft()).toEqual({ ok: true, value: { draftId: STORED_DRAFT_ID } });
    expect(state.order).toEqual(["session", "allow-list", "open"]);
  });
});

describe("who may ask", () => {
  it("counts the signed-out limit by address and reads nothing", async () => {
    state.session = null;
    expect(await draft()).toMatchObject({ ok: false, error: "signed-out" });
    expect(state.consumed).toEqual(["signed-out:ip:ip-1"]);
    expect(state.order).not.toContain("open");
  });

  it.each([
    ["limited", "rate-limited", "RATE_LIMITED"],
    ["unavailable", "failed", "SERVICE_UNAVAILABLE"],
  ])("answers a signed-out caller when the store is %s", async (mode, error, code) => {
    state.session = null;
    if (mode === "unavailable") state.mode = "unavailable";
    for (const w of LIMITS["signed-out"].windows) {
      state.counts.set(`signed-out:ip:ip-1@${w.seconds}`, w.max);
    }
    expect(await draft()).toMatchObject({ ok: false, error, code });
  });

  it("refuses an address that is not on the list before anything is opened", async () => {
    vi.stubEnv("READ_ALLOWED_EMAILS", "other@example.com");
    expect(await draft()).toMatchObject({ ok: false, error: "forbidden" });
    expect(state.order).toEqual(["session", "allow-list"]);
  });

  it.each([
    ["an unknown project", () => new BusinessError("not-found"), "not-found"],
    ["a row that no longer parses", () => new BusinessError("invalid-stored"), "failed"],
    ["no membership", () => new Denied(404, "not-a-member"), "workspace-not-found"],
    ["a missing variable", () => new MissingEnvError("DATABASE_URL"), "not-configured"],
    ["anything else", () => new TypeError("secret text"), "failed"],
  ])("answers %s with its closed word", async (_name, thrown, error) => {
    state.openThrows = thrown();
    const outcome = await draft();
    expect(outcome).toMatchObject({ ok: false, error });
    expect(state.consumed).toEqual([]);
    expect(everything(outcome)).not.toContain("secret text");
    expect(lines()).toMatchObject([{ route: "business/draftBrand" }]);
  });
});
