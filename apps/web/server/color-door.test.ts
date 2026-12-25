import { type Limit, LIMITS, type Subject } from "@orivilo/auth";
import { captureLines, expectLineShape } from "@orivilo/auth/log-testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// ORV-363 tech notes section 7 (spec rows 1 and 6): `draftColors`, the door of the colour draft,
// under `color-chain-1`. The services are fakes that keep what they were given (the real save is
// proven in `color-draft.integration.test.ts`), the limiter counts in memory and the network is a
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
    colorDraftService: () => ({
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

const { draftColors } = await import("./color-door");
const { BusinessError, Denied } = await import("@orivilo/auth");
const { MissingEnvError } = await import("@orivilo/db");

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const INTAKE_ID = "22222222-2222-4222-8222-222222222222";
const SAVED_DRAFT_ID = "44444444-4444-4444-8444-444444444444";
const STORED_DRAFT_ID = "55555555-5555-4555-8555-555555555555";
const SAVED_AT = new Date("2026-12-24T03:15:00Z");
// Fixtures only: addresses under example.com (ORV-268).
const person = {
  user: { id: "P", email: "reader@example.com" },
  session: { activeOrganizationId: "ws-1" },
};
const IDEA = "ขายกาแฟคั่วสดให้คนทำงานในย่านอารีย์";
const VALUE = "คั่วสดทุกสัปดาห์และส่งถึงบ้านภายในสองวัน";
const AGREED = "กาแฟคั่วสดที่ส่งถึงออฟฟิศทุกเช้า";
const OPTION_1 = "กาแฟคั่วสดสำหรับคนทำงานในย่านอารีย์";
const IDEA_1 = "ความสดที่มาถึงบ้าน";
const WRITTEN = "กาแฟของคนย่านอารีย์";
const FAKE_KEY = "sk-or-test-not-a-real-key";
const PINNED = "anthropic/claude-sonnet-5.5";

const offer = (hex: string, name: string) => ({
  hex,
  name,
  reason: "มาจากการคั่วสด",
  quote: { answer: "value", text: "คั่วสดทุกสัปดาห์" },
});
const TYPED = {
  offers: [
    offer("#2F6B4F", "เขียวใบชา"),
    offer("#2E3A87", "น้ำเงินกลางคืน"),
    offer("#A65A3A", "ส้มอิฐ"),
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
const written = { ...base, kind: "written", statement: AGREED, draftId: null, option: null };
const skipped = { ...base, kind: "skipped", statement: null, draftId: null, option: null };
const positioningDraft = { id: "d-1", intakeId: INTAKE_ID, options: [{ statement: OPTION_1 }] };

const axes = { playful: 0, expressive: 25, structured: 50, warm: 75, premium: 100 };
const scales = { playful: 1, expressive: 2, structured: 3, warm: 4, premium: 5 };
const settled = { axes, person: "calm, plain", never: "rushed" };
const entry = (node: string, kind: string, payload: object) => ({
  id: `e-${node}`,
  createdAt: "2026-11-18T05:00:00.000Z",
  node,
  kind,
  payload,
});
const given = entry("identity-frame", "given", settled);
const skippedPersonality = entry("identity-frame", "skipped", {});
const brandDraft = {
  id: "b-1",
  intakeId: INTAKE_ID,
  options: [{ statement: IDEA_1 }],
  brand: { personality: { words: ["calm", "plain", "kind"], never: "rushed", axes } },
};
const DRAFTED = { axes, person: "calm, plain, kind", never: "rushed" };

type Over = {
  choice?: unknown;
  draft?: unknown;
  brandDraft?: unknown;
  colorDraft?: unknown;
  foundation?: unknown[];
};

function openedProject(over: Over = { choice: written, foundation: [given] }) {
  const { choice = null, draft = null, foundation = [] } = over;
  return {
    project: { id: PROJECT_ID, name: "Shop Name Not Sent", createdAt: SAVED_AT },
    intakeId: INTAKE_ID,
    intake: {
      version: "intake-1",
      idea: IDEA,
      value: VALUE,
      website: "https://not-sent.example.com",
    },
    savedAt: SAVED_AT,
    reading: null,
    positioning: { intakeId: INTAKE_ID, choice, draft },
    brandDraft: over.brandDraft ?? null,
    colorDraft: over.colorDraft ?? null,
    draftModels: {},
    foundation,
    run: { events: [], count: 0, now: 0 },
  };
}

/** A stored colour draft and what it rested on. */
const storedOn = (
  positioning: string | null,
  personality: object | null = settled,
  coreIdea: string | null = null,
) => ({ id: STORED_DRAFT_ID, brand: { on: { positioning, personality, coreIdea } } });

const draft = () => draftColors({ projectId: PROJECT_ID });
/** The user message of the one call. */
const sent = () =>
  JSON.parse(
    (JSON.parse(fetchSpy.mock.calls[0]![1].body) as { messages: { content: string }[] })
      .messages[1]!.content,
  ) as Record<string, unknown>;

let capture: ReturnType<typeof captureLines>;
const lines = () => capture.lines.map((line) => expectLineShape(line));
const steps = () => lines().filter((l) => l["step"] === "color-draft");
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
  it("makes one call and saves one row, in the fixed order, with the 45 second limit", async () => {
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
    expect(timeout.mock.calls).toEqual([[45_000]]);
    expect(state.saved).toMatchObject([
      {
        job: "color-draft",
        intakeId: INTAKE_ID,
        modelId: PINNED,
        options: [{ hex: "#2F6B4F" }, { hex: "#2E3A87" }, { hex: "#A65A3A" }],
        brand: { on: { positioning: AGREED, personality: settled, coreIdea: null } },
      },
    ]);
    expect(state.usage).toEqual([{ job: "color-draft", model: PINNED, costMicroUsd: 11300 }]);
    expect(steps()).toMatchObject([{ outcome: "drafted", level: "info" }]);
    const all = everything(outcome);
    for (const secret of [IDEA, VALUE, AGREED, PROJECT_ID, "reader@example.com", FAKE_KEY]) {
      expect(all).not.toContain(secret);
    }
  });
});

describe("color-chain-1: a draft for the basis that holds now is answered with no call", () => {
  it.each([
    ["the same basis", { choice: written, foundation: [given], colorDraft: storedOn(AGREED) }],
    [
      "a drafted basis",
      {
        draft: positioningDraft,
        brandDraft,
        colorDraft: storedOn(OPTION_1, DRAFTED, IDEA_1),
      },
    ],
  ])("for %s", async (_name, over) => {
    state.opened = openedProject(over);
    expect(await draft()).toEqual({ ok: true, value: { draftId: STORED_DRAFT_ID } });
    expect(state.order).toEqual(["session", "allow-list", "open"]);
  });

  it.each([
    ["another positioning", storedOn("Old")],
    ["another personality", storedOn(AGREED, { ...settled, never: "loud" })],
    ["another core idea", storedOn(AGREED, settled, "Old")],
  ])("makes one call for %s", async (_name, colorDraft) => {
    state.opened = openedProject({ choice: written, foundation: [given], colorDraft });
    expect(await draft()).toEqual({ ok: true, value: { draftId: SAVED_DRAFT_ID } });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });
});

describe("color-chain-1: what is sent", () => {
  it("all agreed", async () => {
    state.opened = openedProject({
      choice: written,
      foundation: [given, entry("core-idea", "written", { statement: WRITTEN })],
    });
    expect(await draft()).toMatchObject({ ok: true });
    expect(sent()).toEqual({
      answers: { idea: IDEA, value: VALUE },
      personality: { status: "agreed", words: "calm, plain", never: "rushed", scales },
      positioning: { status: "agreed", statement: AGREED },
      coreIdea: { status: "agreed", statement: WRITTEN },
    });
  });

  it("all drafted", async () => {
    state.opened = openedProject({ draft: positioningDraft, brandDraft });
    expect(await draft()).toMatchObject({ ok: true });
    expect(sent()).toMatchObject({
      personality: { status: "draft", words: "calm, plain, kind" },
      positioning: { status: "draft", statement: OPTION_1 },
      coreIdea: { status: "draft", statement: IDEA_1 },
    });
  });

  it("all skipped, also with a brand draft stored: every source is null", async () => {
    state.opened = openedProject({
      choice: skipped,
      brandDraft,
      foundation: [skippedPersonality, entry("core-idea", "skipped", {})],
    });
    expect(await draft()).toMatchObject({ ok: true });
    expect(sent()).toEqual({
      answers: { idea: IDEA, value: VALUE },
      personality: null,
      positioning: null,
      coreIdea: null,
    });
  });

  it("a missing positioning and core idea do not stop it", async () => {
    state.opened = openedProject({ foundation: [given] });
    expect(await draft()).toMatchObject({ ok: true });
    expect(sent()).toMatchObject({ positioning: null, coreIdea: null });
  });

  it("never takes anything but the project from the client", async () => {
    for (const extra of [{ name: "mine" }, { as: "picked" }, { on: {} }]) {
      state.order = [];
      const outcome = await draftColors({ projectId: PROJECT_ID, ...extra });
      expect(outcome).toMatchObject({ ok: false, error: "invalid-input" });
      expect(state.order).toEqual(["session", "allow-list"]);
    }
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

  it("no personality and no draft of one is `invalid-input`", async () => {
    state.opened = openedProject({ choice: written });
    expect(await stoppedEarly()).toMatchObject({ ok: false, error: "invalid-input" });
  });

  it("a record that would not fit is `invalid-input`", async () => {
    const long = "\u0001".repeat(2000);
    state.opened = openedProject({
      foundation: [entry("identity-frame", "given", { axes, person: long, never: long })],
    });
    expect(await stoppedEarly()).toMatchObject({ ok: false, error: "invalid-input" });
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
    ["is refused", "refused", async () => modelReply(JSON.stringify({ colours: [] }))],
    [
      "keeps too few",
      "refused",
      async () => modelReply(JSON.stringify({ offers: [TYPED.offers[0]] })),
    ],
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
  const claim = (by: "run" | "person", step = "color") => ({
    kind: "claimed",
    id: "claim-1",
    step,
    by,
    at: AT,
  });
  const opened = (events: object[], now = AT + 1000) => ({
    ...openedProject({ choice: written, foundation: [given], colorDraft: storedOn(AGREED) }),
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
    expect(lines()).toMatchObject([{ route: "business/draftColors" }]);
  });
});
