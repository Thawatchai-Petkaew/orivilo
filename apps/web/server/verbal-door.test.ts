import { type Limit, LIMITS, type Subject } from "@orivilo/auth";
import { captureLines, expectLineShape } from "@orivilo/auth/log-testing";
import { fingerprintOf, VERBAL_DRAFT_TIMEOUT_MS } from "@orivilo/intent-engine";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// ORV-376 tech notes section 8 (spec rows 1, 5 and 6): `draftVerbal`, the door of the verbal draft,
// under `verbal-chain-1`. The services are fakes that keep what they were given (the real save is
// proven in `verbal-draft.integration.test.ts`), the limiter counts in memory and the network is a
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
    verbalDraftService: () => ({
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

const { draftVerbal } = await import("./verbal-door");
const { BusinessError, Denied } = await import("@orivilo/auth");
const { MissingEnvError } = await import("@orivilo/db");

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const INTAKE_ID = "22222222-2222-4222-8222-222222222222";
const SAVED_DRAFT_ID = "44444444-4444-4444-8444-444444444444";
const STORED_DRAFT_ID = "55555555-5555-4555-8555-555555555555";
const SAVED_AT = new Date("2026-12-25T03:15:00Z");
// Fixtures only: addresses under example.com (ORV-268).
const person = {
  user: { id: "P", email: "reader@example.com" },
  session: { activeOrganizationId: "ws-1" },
};
const IDEA = "ขายกาแฟคั่วสดให้คนทำงานในย่านอารีย์";
const VALUE = "คั่วสดทุกสัปดาห์และส่งถึงบ้านภายในสองวัน";
const AGREED = "กาแฟคั่วสดที่ส่งถึงออฟฟิศ";
const OPTION_1 = "กาแฟคั่วสดสำหรับคนทำงาน";
const IDEA_1 = "ความสดที่มาถึงบ้าน";
const WRITTEN = "กาแฟของคนย่านอารีย์";
const PROJECT_NAME = "ร้านกาแฟหมอกเช้า";
const FAKE_KEY = "sk-or-test-not-a-real-key";
const PINNED = "anthropic/claude-sonnet-5.5";

const quote = { answer: "value", text: "คั่วสดทุกสัปดาห์" };
const TYPED = {
  vision: "โต๊ะทำงานที่มีกาแฟดีรออยู่แล้ว",
  mission: "คั่วกาแฟให้คนทำงานในย่านอารีย์",
  values: [
    { title: "คั่วก่อนรีบ", line: "คั่วเป็นรอบเล็ก", quotes: [quote] },
    { title: "บอกตรง", line: "บอกว่าในถุงมีอะไร", quotes: [quote] },
  ],
  voice: { lines: [], samples: { hello: "", offer: "", doubt: "", mistake: "" } },
  messages: [
    { text: "คั่วสดทุกสัปดาห์", quotes: [quote] },
    { text: "ส่งถึงบ้าน", quotes: [quote] },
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
const idea = entry("core-idea", "written", { statement: WRITTEN });
const skippedPersonality = entry("identity-frame", "skipped", {});
const skippedIdea = entry("core-idea", "skipped", {});
const brandDraft = {
  id: "b-1",
  intakeId: INTAKE_ID,
  options: [{ statement: IDEA_1 }],
  brand: { personality: { words: ["calm", "plain", "kind"], never: "rushed", axes } },
};

type Over = {
  choice?: unknown;
  draft?: unknown;
  brandDraft?: unknown;
  verbalDraft?: unknown;
  foundation?: unknown[];
};

function openedProject(over: Over = { choice: written, foundation: [given, idea] }) {
  const { choice = null, draft = null, foundation = [] } = over;
  return {
    project: { id: PROJECT_ID, name: PROJECT_NAME, createdAt: SAVED_AT },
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
    verbalDraft: over.verbalDraft ?? null,
    draftModels: {},
    foundation,
    run: { events: [], count: 0, now: 0 },
  };
}

const ANSWERS_PRINT = fingerprintOf({ idea: IDEA, value: VALUE });

/** A stored verbal draft and what it rested on; `text` is one of its texts. */
const storedOn = (over: object = {}, text = "ข้อความ") => ({
  id: STORED_DRAFT_ID,
  options: [{ part: "vision", vision: text }],
  brand: {
    on: {
      answers: ANSWERS_PRINT,
      name: PROJECT_NAME,
      positioning: AGREED,
      personality: settled,
      coreIdea: WRITTEN,
      ...over,
    },
  },
});

const draft = () => draftVerbal({ projectId: PROJECT_ID });
/** The user message of the one call. */
const sent = () =>
  JSON.parse(
    (JSON.parse(fetchSpy.mock.calls[0]![1].body) as { messages: { content: string }[] })
      .messages[1]!.content,
  ) as Record<string, unknown>;

let capture: ReturnType<typeof captureLines>;
const lines = () => capture.lines.map((line) => expectLineShape(line));
const steps = () => lines().filter((l) => l["step"] === "verbal-draft");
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
  it("makes one call with its 60 s and saves one row, in the fixed order", async () => {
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
    expect(VERBAL_DRAFT_TIMEOUT_MS).toBe(60_000);
    expect(timeout.mock.calls).toEqual([[60_000]]);
    expect(JSON.parse(fetchSpy.mock.calls[0]![1].body)).toMatchObject({
      model: PINNED,
      max_tokens: 4000,
    });
    expect(state.saved).toMatchObject([
      {
        job: "verbal-draft",
        intakeId: INTAKE_ID,
        modelId: PINNED,
        options: [{ part: "vision" }, { part: "values" }, { part: "messages" }],
        brand: {
          on: {
            answers: ANSWERS_PRINT,
            name: PROJECT_NAME,
            positioning: AGREED,
            personality: settled,
            coreIdea: WRITTEN,
          },
        },
      },
    ]);
    expect(state.usage).toEqual([{ job: "verbal-draft", model: PINNED, costMicroUsd: 11300 }]);
    expect(steps()).toMatchObject([{ outcome: "drafted", level: "info" }]);
    const all = everything(outcome);
    for (const secret of [IDEA, VALUE, AGREED, PROJECT_NAME, PROJECT_ID, FAKE_KEY]) {
      expect(all).not.toContain(secret);
    }
  });

  // What was just saved rests on what holds now, so the next press finds it.
  it("then answers the stored draft with no call", async () => {
    await draft();
    const record = state.saved[0] as object;
    state.opened = openedProject({
      choice: written,
      foundation: [given, idea],
      verbalDraft: { ...record, id: STORED_DRAFT_ID },
    });
    state.order = [];
    expect(await draft()).toEqual({ ok: true, value: { draftId: STORED_DRAFT_ID } });
    expect(state.order).toEqual(["session", "allow-list", "open"]);
  });
});

describe("verbal-chain-1: another basis makes one call", () => {
  it.each([
    ["other answers", storedOn({ answers: "00000000" })],
    ["another positioning", storedOn({ positioning: "Old" })],
    ["another personality", storedOn({ personality: { ...settled, never: "loud" } })],
    ["another core idea", storedOn({ coreIdea: "Old" })],
    ["another name that stands in a text", storedOn({ name: "Old" }, "Old is here")],
  ])("for %s, and leaves the entries as they are", async (_name, verbalDraft) => {
    const opened = openedProject({ choice: written, foundation: [given, idea], verbalDraft });
    state.opened = opened;
    expect(await draft()).toEqual({ ok: true, value: { draftId: SAVED_DRAFT_ID } });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(opened.foundation).toEqual([given, idea]);
  });

  it("but none for another name that stands in none of its texts", async () => {
    state.opened = openedProject({
      choice: written,
      foundation: [given, idea],
      verbalDraft: storedOn({ name: "Old" }),
    });
    expect(await draft()).toEqual({ ok: true, value: { draftId: STORED_DRAFT_ID } });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

// A project name nobody has saved is recorded like a saved one, also when it is one of the owner's
// own words (tech notes section 6).
describe("verbal-chain-1: an ordinary word as the project name", () => {
  it("makes no second call when the first brand name is saved and the word is in no text", async () => {
    const word = IDEA.split(" ")[0]!;
    const opened = openedProject({
      choice: written,
      foundation: [given, idea, entry("name", "given", { name: "หมอก" })],
      verbalDraft: storedOn({ name: word }, "ข้อความ"),
    });
    state.opened = { ...opened, project: { ...opened.project, name: word } };
    expect(await draft()).toEqual({ ok: true, value: { draftId: STORED_DRAFT_ID } });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("records the name in the draft it pays for", async () => {
    const word = IDEA.split(" ")[0]!;
    const opened = openedProject();
    state.opened = { ...opened, project: { ...opened.project, name: word } };
    expect(await draft()).toMatchObject({ ok: true });
    expect(state.saved).toMatchObject([{ brand: { on: { name: word } } }]);
    expect(sent()).toMatchObject({ name: { status: "draft", text: word } });
  });
});

describe("verbal-chain-1: what is sent", () => {
  it("all agreed, with the saved name", async () => {
    state.opened = openedProject({
      choice: written,
      foundation: [given, idea, entry("name", "given", { name: "หมอก" })],
    });
    expect(await draft()).toMatchObject({ ok: true });
    expect(sent()).toEqual({
      answers: { idea: IDEA, value: VALUE },
      name: { status: "agreed", text: "หมอก" },
      positioning: { status: "agreed", statement: AGREED },
      personality: { status: "agreed", words: "calm, plain", never: "rushed", scales },
      coreIdea: { status: "agreed", statement: WRITTEN },
    });
  });

  it("all drafted", async () => {
    state.opened = openedProject({ draft: positioningDraft, brandDraft });
    expect(await draft()).toMatchObject({ ok: true });
    expect(sent()).toMatchObject({
      name: { status: "draft", text: PROJECT_NAME },
      personality: { status: "draft", words: "calm, plain, kind" },
      positioning: { status: "draft", statement: OPTION_1 },
      coreIdea: { status: "draft", statement: IDEA_1 },
    });
  });

  it("all skipped: each source is null", async () => {
    state.opened = openedProject({
      choice: skipped,
      brandDraft,
      foundation: [skippedPersonality, skippedIdea],
    });
    expect(await draft()).toMatchObject({ ok: true });
    expect(sent()).toMatchObject({ personality: null, positioning: null, coreIdea: null });
  });

  it("a missing name and positioning do not stop it", async () => {
    state.opened = openedProject({ foundation: [given, idea] });
    state.opened = {
      ...(state.opened as ReturnType<typeof openedProject>),
      project: { id: PROJECT_ID, name: "n".repeat(61), createdAt: SAVED_AT },
    };
    expect(await draft()).toMatchObject({ ok: true });
    expect(sent()).toMatchObject({ name: null, positioning: null });
  });

  it("never takes anything but the project from the client", async () => {
    for (const extra of [{ name: "mine" }, { as: "picked" }, { on: {} }]) {
      state.order = [];
      const outcome = await draftVerbal({ projectId: PROJECT_ID, ...extra });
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

  it.each([
    ["no personality and no draft of one", { choice: written, foundation: [idea] }],
    ["no core idea and no draft of one", { choice: written, foundation: [given] }],
  ])("%s is `invalid-input`", async (_name, over) => {
    state.opened = openedProject(over);
    expect(await stoppedEarly()).toMatchObject({ ok: false, error: "invalid-input" });
  });

  it("a record that would not fit is `invalid-input`", async () => {
    const long = "\u0001".repeat(2000);
    state.opened = openedProject({
      foundation: [entry("identity-frame", "given", { axes, person: long, never: long }), idea],
    });
    expect(await stoppedEarly()).toMatchObject({ ok: false, error: "invalid-input" });
  });
});

// Tech notes section 8: only the run's table of doors calls it, after a claim, so no press pays
// twice. The guard reads for the module's name as a text, so it blocks every form an import takes.
describe("only the run calls the door", () => {
  const root = join(import.meta.dirname, "..");
  const DOOR = /verbal-door|server\/verbal-draft|\.\/verbal-draft["']/;
  // Walked by hand: a recursive read would go through `node_modules` and the build first.
  const sources = (dir = ""): string[] =>
    readdirSync(join(root, dir), { withFileTypes: true }).flatMap((found) => {
      const file = join(dir, found.name);
      if (found.isDirectory()) {
        return ["node_modules", ".next", ".turbo"].includes(found.name) ? [] : sources(file);
      }
      return /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file) ? [file] : [];
    });

  it.each([
    ["a single-line import", 'import { draftVerbal } from "./verbal-door";'],
    ["a multi-line import", 'import {\n  draftVerbal,\n} from "../../server/verbal-door";'],
    ["a side-effect import", 'import "../../server/verbal-draft";'],
    ["a dynamic import()", 'await import("./verbal-door");'],
    ["an export ... from", 'export { draftVerbal } from "./verbal-door";'],
  ])("the guard sees %s", (_form, sample) => {
    expect(sample).toMatch(DOOR);
  });

  it("no source file but the run's table and the door itself names it or its server module", () => {
    const files = sources();
    expect(files.length).toBeGreaterThan(20);
    const named = files.filter((file) => DOOR.test(readFileSync(join(root, file), "utf8")));
    expect(named.sort()).toEqual(["server/run-step.ts", "server/verbal-door.ts"]);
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
    ["is refused", "refused", async () => modelReply(JSON.stringify({ words: [] }))],
    [
      "keeps too few",
      "refused",
      async () =>
        modelReply(JSON.stringify({ ...TYPED, values: [], messages: [], vision: "", mission: "" })),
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
  const claim = (by: "run" | "person", step = "verbal") => ({
    kind: "claimed",
    id: "claim-1",
    step,
    by,
    at: AT,
  });
  const opened = (events: object[], now = AT + 1000) => ({
    ...openedProject({ choice: written, foundation: [given, idea], verbalDraft: storedOn() }),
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
    expect(lines()).toMatchObject([{ route: "business/draftVerbal" }]);
  });
});
