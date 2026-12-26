import { createHash, randomUUID } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { AI_SPEND_CAP_MICRO_USD, type Limit, type NewLogoRound, type Subject } from "@orivilo/auth";
import { captureLines, expectLineShape } from "@orivilo/auth/log-testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// ORV-340 rows 11 to 13, 15 to 18 and 31 (T11 to T13, T16 to T19, T22, T23 and row 31): the
// actions `drawLogoDrafts` and `pickLogoDraft`. The services, Storage, the limiter and the spend cap
// are fakes that keep what they were given and refuse as the real ones do (the real service and
// tables are proven against a database in `business.integration.test.ts`); the network is a fake
// `fetch` answering typed bodies. No test reaches a model, Storage or the internet, and none waits
// on a timer. A call-order spy names each step of `logo-round-1` as the parent spec's W7 does.

const state = vi.hoisted(() => ({
  session: null as {
    user: { id: string; email?: string };
    session: { activeOrganizationId: string | null };
  } | null,
  order: [] as string[],
  /** Limit names whose store is down. */
  down: new Set<string>(),
  /** Limit names whose store throws instead of answering. */
  throwing: new Set<string>(),
  checkedIn: [] as string[],
  counts: new Map<string, number>(),
  /** Units counted, by `limit:subject`, in order; a refused call is not counted. */
  consumed: [] as string[],
  /** What `spendCap().check` was given, and the month's total it reads. */
  estimates: [] as number[],
  monthTotal: 0 as number | "unavailable" | "throws",
  usage: [] as { job: string; model: string; costMicroUsd: number | null }[],
  recordThrows: false,
  /** The projects the fake service knows, by id: the workspace each sits in and whether it has a lineup. */
  projects: new Map<string, { workspaceId: string; lineup: boolean; waiting: boolean }>(),
  openThrows: null as unknown,
  /** The session read itself throws (a failure before the round). */
  sessionThrows: false,
  noPrice: false,
  /** The objects Storage holds, by key, and the n-th put (from 1) that fails. */
  objects: new Map<string, { bytes: Uint8Array; mediaType: string }>(),
  failPut: new Set<number>(),
  puts: 0,
  saveThrows: false,
  pickThrows: null as unknown,
  roundThrows: false,
  rounds: [] as {
    id: string;
    workspaceId: string;
    createdBy: string;
    returned: number;
    round: NewLogoRound;
    draftIds: string[];
  }[],
  drafts: [] as { id: string; roundId: string; projectId: string; storageKey: string }[],
  picks: [] as { id: string; projectId: string; draftId: string; frame: unknown }[],
  /** The first argument `runLogoRound` was given, one entry per round: the frame (row 32). */
  frames: [] as unknown[],
  /** The `brandDraft` each build of the view was given (ORV-362). */
  viewDrafts: [] as unknown[],
  /** The stored colour draft the project opens with (ORV-363). */
  colorDraft: null as unknown,
}));

const PROJECT = "11111111-1111-4111-8111-111111111111";
const PROJECT_2 = "33333333-3333-4333-8333-333333333333";
const FOREIGN = "22222222-2222-4222-8222-222222222222";
const UNKNOWN = "99999999-9999-4999-8999-999999999999";

const keyOf = (limit: Limit, subject: Subject) =>
  "user" in subject ? `${limit.name}:u:${subject.user}` : `${limit.name}:ip:${subject.ip}`;

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@aws-sdk/client-s3", () => ({
  S3Client: class {},
  PutObjectCommand: class {},
  GetObjectCommand: class {},
}));
vi.mock("../../server/auth", () => ({
  accessDeps: () => ({}),
  auth: () => ({
    api: {
      getSession: async () => {
        state.order.push("session");
        if (state.sessionThrows) throw new Error("the session store is down");
        return state.session;
      },
    },
  }),
}));
vi.mock("../../server/read-access", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../server/read-access")>();
  return {
    mayRead: (email: string | null | undefined) => {
      state.order.push("allow-list");
      return real.mayRead(email);
    },
  };
});
vi.mock("../../server/rate-limit", () => ({
  subjectFromHeaders: () => "ip-1",
  limiter: () => ({
    async consume(limit: Limit, subject: Subject) {
      state.order.push("consume");
      if (state.throwing.has(limit.name)) throw new Error("the store is down");
      if (state.down.has(limit.name)) return { ok: false, reason: "unavailable" };
      for (const w of limit.windows) {
        if ((state.counts.get(`${keyOf(limit, subject)}@${w.seconds}`) ?? 0) >= w.max) {
          return { ok: false, reason: "limited", retryAfter: w.seconds };
        }
      }
      for (const w of limit.windows) {
        const k = `${keyOf(limit, subject)}@${w.seconds}`;
        state.counts.set(k, (state.counts.get(k) ?? 0) + 1);
      }
      state.consumed.push(keyOf(limit, subject));
      return { ok: true };
    },
  }),
}));
vi.mock("../../server/spend-cap", async () => {
  const { AI_SPEND_CAP_MICRO_USD: cap } = await import("@orivilo/auth");
  return {
    spendCap: () => ({
      async check(_h: Headers, workspaceId: string, estimate = 0) {
        state.order.push("spend-check");
        state.checkedIn.push(workspaceId);
        state.estimates.push(estimate);
        if (state.monthTotal === "throws") throw new Error("the database is down");
        if (state.monthTotal === "unavailable") return { ok: false, reason: "unavailable" };
        // `logo-estimate-1`, W2: at the cap, or the total plus the estimate past it.
        if (state.monthTotal >= cap || state.monthTotal + estimate > cap) {
          return { ok: false, reason: "capped" };
        }
        return { ok: true, charge: { workspaceId: "ws-1", userId: "P" } };
      },
      async record(_charge: unknown, entries: typeof state.usage) {
        state.order.push("usage");
        if (state.recordThrows) throw new Error("insert into ai_usage");
        state.usage.push(...entries);
      },
    }),
  };
});
vi.mock("../../server/logo-storage", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../server/logo-storage")>();
  return {
    ...real,
    logoStorageConfigured: () => {
      state.order.push("key");
      return real.logoStorageConfigured();
    },
    logoStorage: () => ({
      async put(key: string, bytes: Uint8Array, mediaType: string) {
        state.order.push("store");
        state.puts += 1;
        if (state.failPut.has(state.puts)) throw new Error("storage is down");
        state.objects.set(key, { bytes, mediaType });
      },
    }),
  };
});
vi.mock("@orivilo/intent-engine", async (importOriginal) => {
  const real = await importOriginal<typeof import("@orivilo/intent-engine")>();
  return {
    ...real,
    toBusinessView: (saved: Parameters<typeof real.toBusinessView>[0]) => {
      state.viewDrafts.push(saved.brandDraft);
      return real.toBusinessView(saved);
    },
    logoFrameOf: (view: Parameters<typeof real.logoFrameOf>[0]) => {
      state.order.push("frame");
      return real.logoFrameOf(view);
    },
    estimateRound: (...args: Parameters<typeof real.estimateRound>) => {
      state.order.push("estimate");
      return state.noPrice
        ? { ok: false as const, reason: "no-price" as const }
        : real.estimateRound(...args);
    },
    runLogoRound: (...args: Parameters<typeof real.runLogoRound>) => {
      state.frames.push(args[0]);
      if (state.roundThrows) throw new Error("the round broke");
      return real.runLogoRound(...args);
    },
  };
});
vi.mock("@orivilo/auth", async (importOriginal) => {
  const real = await importOriginal<typeof import("@orivilo/auth")>();
  const engine = await import("@orivilo/intent-engine");
  return {
    ...real,
    businessService: () => ({
      async open(_h: Headers, workspaceId: string, projectId: string) {
        state.order.push("open");
        if (state.openThrows !== null) throw state.openThrows;
        const known = state.projects.get(projectId);
        if (!known || known.workspaceId !== workspaceId) throw new real.BusinessError("not-found");
        return openedProject(projectId, known);
      },
    }),
    logoService: () => ({
      async saveRound(_h: Headers, workspaceId: string, round: NewLogoRound) {
        state.order.push("save");
        if (state.saveThrows) throw new real.BusinessError("not-saved");
        // As the service: the frame is parsed again and every key starts with the workspace.
        engine.logoFrameSchema.parse(round.frame);
        if (round.drafts.some((d) => d.storageKey.split("/")[0] !== workspaceId)) {
          throw new real.BusinessError("invalid-input");
        }
        if (!state.projects.has(round.projectId)) throw new real.BusinessError("not-found");
        const id = randomUUID();
        const draftIds = round.drafts.map(() => randomUUID());
        state.rounds.push({
          id,
          workspaceId,
          createdBy: "P",
          returned: round.drafts.length,
          round,
          draftIds,
        });
        round.drafts.forEach((d, i) =>
          state.drafts.push({
            id: draftIds[i] ?? "",
            roundId: id,
            projectId: round.projectId,
            storageKey: d.storageKey,
          }),
        );
        return { roundId: id, draftIds };
      },
      async pick(
        _h: Headers,
        _workspaceId: string,
        input: { projectId: string; draftId: string; frame: unknown },
      ) {
        state.order.push("pick");
        if (state.pickThrows !== null) throw state.pickThrows;
        const found = state.drafts.find(
          (d) => d.id === input.draftId && d.projectId === input.projectId,
        );
        if (!found) throw new real.BusinessError("not-found");
        const id = randomUUID();
        state.picks.push({
          id,
          projectId: input.projectId,
          draftId: found.id,
          frame: input.frame,
        });
        return { pickId: id };
      },
    }),
  };
});

const fetchSpy =
  vi.fn<
    (
      url: string,
      init: { body: string; headers: Record<string, string>; signal?: unknown },
    ) => Promise<Response>
  >();
vi.stubGlobal("fetch", fetchSpy);

const { pickLogoDraft } = await import("./logo-actions");
const { drawLogoDrafts } = await import("../../server/logo-door");
const engine = await import("@orivilo/intent-engine");
const { BusinessError, Denied } = await import("@orivilo/auth");
const { MissingEnvError } = await import("@orivilo/db");

// Fixtures only: addresses under example.com and example.test (ORV-268); stand-in names.
const LIST = "reader@example.com,second@example.test";
const person = {
  user: { id: "P", email: "reader@example.com" },
  session: { activeOrganizationId: "ws-1" },
};
const FAKE_KEY = "sk-or-test-not-a-real-key";
const WORKING_NAME = "บ้านสวนคอฟฟี่";
const IDEA_STATEMENT = "ทำให้ง่ายที่สุดสำหรับคนทำงาน";
const PROJECT_NAME = "คลินิกฟันตัวอย่าง";
const PROVIDER_MESSAGE = "upstream said: leaked-provider-message";
const COST_USD = 0.0113;
const COST_MICRO = 11_300;
const ENV = {
  SUPABASE_S3_ENDPOINT: "https://storage.example.test/s3",
  SUPABASE_S3_REGION: "test-region-1",
  SUPABASE_S3_ACCESS_KEY_ID: "id-not-real",
  SUPABASE_S3_SECRET_ACCESS_KEY: "secret-not-real",
} as const;

const entry = (e: Record<string, unknown>) => engine.storedEntrySchema.parse(e);
// The project that draws in one colour has no lineup, so the rules decide no signature and nothing
// is carried (`colour-carry-2`). It skips the personality too.
const ENTRIES = (lineup: boolean) => [
  entry({
    id: "p",
    node: "identity-frame",
    ...(lineup
      ? {
          kind: "given",
          payload: { axes: { playful: 75, expressive: 75, structured: 75, warm: 75, premium: 75 } },
        }
      : { kind: "skipped", payload: {} }),
    createdAt: "2026-11-19T04:00:00.000Z",
  }),
  entry({
    id: "a",
    node: "architecture",
    kind: "answered",
    payload: { subBrands: false },
    createdAt: "2026-11-19T05:00:00.000Z",
  }),
  entry({
    id: "n",
    node: "name",
    kind: "given",
    payload: { name: WORKING_NAME },
    createdAt: "2026-11-19T06:00:00.000Z",
  }),
  entry({
    id: "i",
    node: "core-idea",
    kind: "written",
    payload: { statement: IDEA_STATEMENT, remember: "ง่ายและอบอุ่น" },
    createdAt: "2026-11-19T07:00:00.000Z",
  }),
  ...(lineup
    ? [
        entry({
          id: "l",
          node: "competitive-frame",
          kind: "lineup",
          payload: { lineup: engine.STAND_IN_LINEUP },
          createdAt: "2026-11-19T07:30:00.000Z",
        }),
      ]
    : []),
  entry({
    id: "t",
    node: "typography",
    kind: "answered",
    payload: { scripts: "thai-latin" },
    createdAt: "2026-11-19T08:00:00.000Z",
  }),
  entry({
    id: "g",
    node: "logo-type",
    kind: "answered",
    payload: { appIcon: false },
    createdAt: "2026-11-19T09:00:00.000Z",
  }),
];
const SAVED_AT = new Date("2026-11-19T03:15:00Z");
const NEWEST = "intake-b";
/** What `businessService.open` gives: the newest intake, the agreed positioning and the foundation. */
function openedProject(id: string, known: { lineup: boolean; waiting: boolean }) {
  return {
    project: { id, name: PROJECT_NAME, createdAt: SAVED_AT },
    intakeId: NEWEST,
    intake: engine.storedIntakeSchema.parse({ version: "intake-1", idea: "i", value: "v" }),
    savedAt: SAVED_AT,
    reading: null,
    brandDraft: null,
    colorDraft: state.colorDraft as import("@orivilo/intent-engine").StoredColorDraft | null,
    positioning: {
      intakeId: NEWEST,
      choice: {
        id: "c",
        intakeId: NEWEST,
        createdAt: "2026-11-18T03:04:05.000Z",
        kind: "written" as const,
        statement: "คั่วสดส่งถึงบ้าน",
        draftId: null,
        option: null,
      },
      draft: null,
    },
    foundation: known.waiting ? [] : ENTRIES(known.lineup),
    logo: { newest: null, picked: null },
  };
}
/** The saved project as the action hands it to the view, for the expected frame and prompts. */
const savedOf = (lineup: boolean) => {
  const opened = openedProject(PROJECT, { lineup, waiting: false });
  return {
    project: { id: PROJECT, name: PROJECT_NAME, createdAt: SAVED_AT.toISOString() },
    intake: opened.intake,
    reading: opened.reading,
    positioning: opened.positioning,
    foundation: opened.foundation,
  };
};
const expectedFrame = (lineup: boolean) =>
  engine.logoFrameOf(engine.toBusinessView(savedOf(lineup)));
const expectedPrompts = (lineup: boolean) => engine.logoPromptsOf(expectedFrame(lineup));
/** The prompts of every request the fake `fetch` received, in the order sent. */
const sentPrompts = () =>
  fetchSpy.mock.calls.map(([, init]) => (JSON.parse(init.body) as { prompt: string }).prompt);

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const imageOf = (n: number) => new Uint8Array([...PNG_SIGNATURE, 0, 0, 0, n]);
const b64 = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64");
/** What the Image API answers: one image and the cost it reports (US dollars). */
const imageReply = (n: number, cost: number | null = COST_USD) =>
  new Response(
    JSON.stringify({
      created: 1,
      data: [{ b64_json: b64(imageOf(n)) }],
      ...(cost === null ? {} : { usage: { cost } }),
    }),
    { status: 200 },
  );
const failedReply = () => new Response(PROVIDER_MESSAGE, { status: 500 });
/** The n-th request of a round (from 0) is answered by `replies[n]`; the call is recorded in the order spy. */
const network = (replies: Array<() => Response>) => {
  let n = 0;
  fetchSpy.mockImplementation(async () => {
    state.order.push("fetch");
    const reply = replies[n++];
    if (!reply) throw new Error("no reply left");
    return reply();
  });
};
const four = () => [0, 1, 2, 3].map((n) => () => imageReply(n));
const times = (name: string, count: number) => Array.from({ length: count }, () => name);
const ROUND_ORDER = [
  "session",
  "allow-list",
  "open",
  "frame",
  "key",
  "estimate",
  "consume",
  "spend-check",
];

let capture: ReturnType<typeof captureLines>;
const written = () => capture.lines.map((line) => expectLineShape(line));
const everything = (...outcomes: unknown[]) =>
  JSON.stringify([outcomes, capture.lines.map((l) => l.args)]);
/** The body of a refusal without the request id, which is made for each call. */
const body = (outcome: unknown) =>
  Object.fromEntries(Object.entries(outcome as object).filter(([key]) => key !== "requestId"));
const unitsOf = (limit: string) => state.consumed.filter((k) => k.startsWith(`${limit}:`));
const draw = (projectId = PROJECT) => drawLogoDrafts({ projectId });
// ORV-362 tech notes section 10, S4: every build of the view is given the opened brand draft.
describe("the view of a round", () => {
  it("is built with the brand draft the project was opened with", async () => {
    await draw();
    expect(state.viewDrafts).toEqual([null]);
  });
});
const storageSet = () => {
  for (const [name, value] of Object.entries(ENV)) vi.stubEnv(name, value);
};

beforeEach(() => {
  capture = captureLines();
  vi.stubEnv("READ_ALLOWED_EMAILS", LIST);
  vi.stubEnv("OPENROUTER_API_KEY", FAKE_KEY);
  storageSet();
  state.session = person;
  state.order = [];
  state.down.clear();
  state.throwing.clear();
  state.checkedIn = [];
  state.counts.clear();
  state.consumed = [];
  state.estimates = [];
  state.monthTotal = 0;
  state.usage = [];
  state.recordThrows = false;
  state.projects = new Map([
    [PROJECT, { workspaceId: "ws-1", lineup: true, waiting: false }],
    [PROJECT_2, { workspaceId: "ws-1", lineup: true, waiting: false }],
    [FOREIGN, { workspaceId: "ws-2", lineup: true, waiting: false }],
  ]);
  state.openThrows = null;
  state.sessionThrows = false;
  state.noPrice = false;
  state.colorDraft = null;
  state.objects = new Map();
  state.failPut = new Set();
  state.puts = 0;
  state.saveThrows = false;
  state.pickThrows = null;
  state.roundThrows = false;
  state.rounds = [];
  state.drafts = [];
  state.picks = [];
  state.frames = [];
  state.viewDrafts = [];
  fetchSpy.mockReset();
  network(four());
});
afterEach(() => {
  capture.restore();
  vi.unstubAllEnvs();
});

// T11, row 11.
describe("a round, in order", () => {
  it("runs the steps of W7's last case in order and stores four objects, one round, four drafts and four usage rows", async () => {
    const outcome = await draw();
    expect(state.order).toEqual([
      ...ROUND_ORDER,
      ...times("fetch", 4),
      ...times("store", 4),
      "save",
      "usage",
    ]);
    expect(outcome).toMatchObject({ ok: true, value: { returned: 4, status: "drawn" } });
    if (!outcome.ok) throw new Error("the round did not run");
    const [round] = state.rounds;
    expect(state.rounds).toHaveLength(1);
    expect(outcome.value).toEqual({
      roundId: round?.id,
      draftIds: round?.draftIds,
      returned: 4,
      status: "drawn",
    });
    expect(round?.draftIds).toHaveLength(4);

    // One unit of `logo-image` before the first `fetch`, and the spend check given 223,680.
    expect(state.consumed).toEqual(["logo-image:u:P"]);
    expect(state.order.indexOf("consume")).toBeLessThan(state.order.indexOf("fetch"));
    expect(state.estimates).toEqual([223_680]);
    expect(state.checkedIn).toEqual(["ws-1"]);

    // The round row: requested 4, returned 4, the estimate, the reported sum, the frame, the model,
    // the adapter and the prompt version.
    expect(round?.round).toMatchObject({
      projectId: PROJECT,
      modelId: engine.AI_MODELS["logo-image"],
      adapter: { id: "openrouter-image", version: "1" },
      promptVersion: "logo-image-2",
      requested: 4,
      estimateMicroUsd: 223_680,
      reportedMicroUsd: 4 * COST_MICRO,
    });
    expect(round?.returned).toBe(4);
    expect(round?.round.frame).toEqual(engine.logoFrameOf(engine.toBusinessView(savedOf(true))));
    // ORV-364 rows 2 and 5: the frame holds the hex, and each draft's number names its idea.
    const frame = engine.logoFrameSchema.parse(round?.round.frame);
    expect(frame.colour).toMatch(/^#[0-9A-F]{6}$/);
    const ideas = engine.logoIdeasOf(frame);
    expect(new Set(round?.round.drafts.map((d) => ideas[d.variation])).size).toBe(4);

    // Four objects under `<workspaceId>/<random id>`, each with its row, hash, size and type.
    const keys = round?.round.drafts.map((d) => d.storageKey) ?? [];
    expect(new Set(keys).size).toBe(4);
    for (const key of keys) {
      expect(key).toMatch(
        /^ws-1\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
    }
    expect([...state.objects.keys()].sort()).toEqual([...keys].sort());
    round?.round.drafts.forEach((draft, i) => {
      const stored = state.objects.get(draft.storageKey);
      expect(draft.variation).toBe(i);
      expect(stored?.bytes).toEqual(imageOf(i));
      expect(stored?.mediaType).toBe("image/png");
      expect(draft).toMatchObject({
        mediaType: "image/png",
        byteCount: imageOf(i).byteLength,
        sha256: createHash("sha256").update(imageOf(i)).digest("hex"),
        costMicroUsd: COST_MICRO,
      });
    });

    // Four usage rows with the job, the pinned model and the cost each request reported.
    expect(state.usage).toEqual(
      times("x", 4).map(() => ({
        job: "logo-image",
        model: engine.AI_MODELS["logo-image"],
        costMicroUsd: COST_MICRO,
      })),
    );
    expect(written().filter((l) => l["step"] === "logo-round")).toMatchObject([
      { outcome: "drawn", level: "info" },
    ]);
  });

  it("sends the key in the Authorization header of each request and nowhere else", async () => {
    await draw();
    for (const [, init] of fetchSpy.mock.calls) {
      expect(init.headers["Authorization"]).toBe(`Bearer ${FAKE_KEY}`);
      expect(init.body).not.toContain(FAKE_KEY);
    }
  });

  it("frees a request the deadline reached, stores the three that came back and records four", async () => {
    const deadline = new AbortController();
    vi.spyOn(AbortSignal, "timeout").mockReturnValue(deadline.signal);
    const replies = [() => imageReply(0), () => imageReply(1), () => imageReply(2)];
    let n = 0;
    fetchSpy.mockImplementation(async () => {
      state.order.push("fetch");
      const reply = replies[n++];
      // The fourth request never answers: only the deadline frees it.
      return reply ? reply() : new Promise<Response>(() => undefined);
    });
    const pending = draw();
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(4));
    for (const [, init] of fetchSpy.mock.calls) expect(init.signal).toBe(deadline.signal);
    deadline.abort();
    const outcome = await pending;
    expect(outcome).toMatchObject({ ok: true, value: { returned: 3, status: "partial" } });
    expect(state.usage).toHaveLength(4);
    expect(state.usage.map((u) => u.costMicroUsd).sort()).toEqual([
      COST_MICRO,
      COST_MICRO,
      COST_MICRO,
      null,
    ]);
    vi.restoreAllMocks();
  }, 2_000);

  it("gives the round one deadline of 67.466 seconds", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    await draw();
    expect(timeout.mock.calls).toEqual([[67_466]]);
    expect(engine.LOGO_ROUND_ABORT_MS).toBe(67_466);
    timeout.mockRestore();
  });

  it("keeps the server modules server-only", () => {
    for (const file of ["logo-round.ts", "logo-storage.ts", "logo-door.ts", "logo-answers.ts"]) {
      expect(readFileSync(path.join(here, "../../server", file), "utf8")).toMatch(
        /^import "server-only";$/m,
      );
    }
  });

  it("sends the four requests to the one pinned model and provider, with no other body key", async () => {
    await draw();
    expect(fetchSpy).toHaveBeenCalledTimes(4);
    for (const [url, init] of fetchSpy.mock.calls) {
      expect(url).toBe("https://openrouter.ai/api/v1/images");
      const sent = JSON.parse(init.body) as Record<string, unknown>;
      expect(Object.keys(sent).sort()).toEqual(
        ["aspect_ratio", "model", "n", "prompt", "provider", "resolution"].sort(),
      );
      expect(sent["model"]).toBe(engine.AI_MODELS["logo-image"]);
    }
  });

  it("writes the workspace of the session into every key, whatever the project says", async () => {
    await draw();
    for (const key of state.objects.keys()) expect(key.startsWith("ws-1/")).toBe(true);
  });

  it("answers the same round again as a new round, and takes a new unit", async () => {
    network([...four(), ...four()]);
    await draw();
    await draw();
    expect(state.rounds).toHaveLength(2);
    expect(state.consumed).toEqual(["logo-image:u:P", "logo-image:u:P"]);
  });
});

// T12, row 12.
describe("round stopped", () => {
  type Stopped = {
    name: string;
    setup: () => void;
    input?: unknown;
    answer: Record<string, unknown>;
    /** The spy's order up to the stop. */
    order: string[];
    /** Units of `logo-image` counted. */
    units: number;
    line: Record<string, unknown>;
    /** The `logo-round` step lines, none before step 5. */
    steps: Record<string, unknown>[];
  };
  const stops: Stopped[] = [
    {
      name: "signed out",
      setup: () => (state.session = null),
      answer: { ok: false, error: "signed-out", code: "UNAUTHENTICATED", retryable: false },
      order: ["session", "consume"],
      units: 0,
      line: { outcome: "refused", reason: "signed-out", level: "info" },
      steps: [],
    },
    {
      name: "an email not on the approved list",
      setup: () =>
        (state.session = { ...person, user: { id: "P", email: "stranger@example.com" } }),
      answer: { ok: false, error: "forbidden", code: "FORBIDDEN", retryable: false },
      order: ["session", "allow-list"],
      units: 0,
      line: { outcome: "refused", reason: "forbidden", level: "info" },
      steps: [],
    },
    {
      name: "an unknown id",
      setup: () => undefined,
      input: { projectId: UNKNOWN },
      answer: { ok: false, error: "not-found", code: "NOT_FOUND", retryable: false },
      order: ["session", "allow-list", "open"],
      units: 0,
      line: { outcome: "refused", reason: "not-found", level: "info" },
      steps: [],
    },
    {
      name: "another workspace's project",
      setup: () => undefined,
      input: { projectId: FOREIGN },
      answer: { ok: false, error: "not-found", code: "NOT_FOUND", retryable: false },
      order: ["session", "allow-list", "open"],
      units: 0,
      line: { outcome: "refused", reason: "not-found", level: "info" },
      steps: [],
    },
    {
      name: "a waiting frame",
      setup: () =>
        state.projects.set(PROJECT, { workspaceId: "ws-1", lineup: true, waiting: true }),
      answer: { ok: false, error: "invalid-input", code: "INVALID_INPUT", retryable: false },
      order: ["session", "allow-list", "open", "frame"],
      units: 0,
      line: { outcome: "refused", reason: "invalid-input", level: "info" },
      steps: [],
    },
    {
      name: "no key",
      setup: () => vi.stubEnv("OPENROUTER_API_KEY", ""),
      answer: { ok: false, error: "ai-not-configured", code: "INTERNAL_ERROR", retryable: false },
      order: ["session", "allow-list", "open", "frame", "key"],
      units: 0,
      line: { outcome: "failed", reason: "ai-not-configured", level: "error" },
      steps: [{ outcome: "not-configured", level: "warn" }],
    },
    {
      name: "the limit used up",
      setup: () => state.counts.set("logo-image:u:P@86400", 5),
      answer: { ok: false, error: "ai-rate-limited", code: "RATE_LIMITED", retryable: true },
      order: [...ROUND_ORDER.slice(0, 7)],
      units: 0,
      line: { outcome: "limited", reason: "ai-rate-limited", level: "warn" },
      steps: [{ outcome: "limited", level: "warn", limit: "logo-image" }],
    },
    {
      name: "the limiter store down",
      setup: () => state.down.add("logo-image"),
      answer: { ok: false, error: "unavailable", code: "SERVICE_UNAVAILABLE", retryable: true },
      order: [...ROUND_ORDER.slice(0, 7)],
      units: 0,
      line: { outcome: "unavailable", reason: "rate-limit", level: "error" },
      steps: [{ outcome: "unavailable", level: "warn" }],
    },
    {
      name: "the month's total at the cap",
      setup: () => (state.monthTotal = AI_SPEND_CAP_MICRO_USD),
      answer: { ok: false, error: "ai-spend-cap", code: "AI_SPEND_CAP", retryable: false },
      order: ROUND_ORDER,
      units: 1,
      line: { outcome: "limited", reason: "ai-spend-cap", level: "warn" },
      steps: [{ outcome: "spend-cap", level: "warn" }],
    },
    {
      name: "a total of 4,776,321 (W2)",
      setup: () => (state.monthTotal = 4_776_321),
      answer: { ok: false, error: "ai-spend-cap", code: "AI_SPEND_CAP", retryable: false },
      order: ROUND_ORDER,
      units: 1,
      line: { outcome: "limited", reason: "ai-spend-cap", level: "warn" },
      steps: [{ outcome: "spend-cap", level: "warn" }],
    },
    {
      name: "the spend store down",
      setup: () => (state.monthTotal = "unavailable"),
      answer: { ok: false, error: "unavailable", code: "SERVICE_UNAVAILABLE", retryable: true },
      order: ROUND_ORDER,
      units: 1,
      line: { outcome: "unavailable", reason: "spend-cap", level: "error" },
      steps: [{ outcome: "unavailable", level: "warn" }],
    },
  ];

  it.each(stops)(
    "$name: answers its word, calls no fetch, stores no object and no row",
    async (stop) => {
      stop.setup();
      const outcome = await drawLogoDrafts(stop.input ?? { projectId: PROJECT });
      expect(outcome).toMatchObject(stop.answer);
      expect(state.order).toEqual(stop.order);
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(state.objects.size).toBe(0);
      expect(state.rounds).toEqual([]);
      expect(state.drafts).toEqual([]);
      expect(state.usage).toEqual([]);
      expect(unitsOf("logo-image")).toHaveLength(stop.units);
      expect(written().filter((l) => l["step"] === undefined)).toMatchObject([
        { route: "business/drawLogoDrafts", ...stop.line },
      ]);
      const steps = written().filter((l) => l["step"] === "logo-round");
      expect(steps).toMatchObject(stop.steps);
      expect(steps).toHaveLength(stop.steps.length);
    },
  );

  it.each([
    ["the limiter", "logo-image", "rate-limit", 7],
    ["the spend cap", "spend", "spend-cap", 8],
  ])(
    "fails closed with unavailable when %s throws instead of answering",
    async (_name, which, store, length) => {
      if (which === "spend") state.monthTotal = "throws";
      else state.throwing.add("logo-image");
      const outcome = await draw();
      expect(outcome).toMatchObject({
        ok: false,
        error: "unavailable",
        code: "SERVICE_UNAVAILABLE",
      });
      expect(state.order).toEqual(ROUND_ORDER.slice(0, length));
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(written().filter((l) => l["step"] === undefined)).toMatchObject([
        { outcome: "unavailable", reason: store },
      ]);
      expect(written().filter((l) => l["step"] === "logo-round")).toMatchObject([
        { outcome: "unavailable" },
      ]);
      expect(unitsOf("logo-image")).toHaveLength(which === "spend" ? 1 : 0);
    },
  );

  it("answers the unknown id and another workspace's project with one body", async () => {
    const unknown = await drawLogoDrafts({ projectId: UNKNOWN });
    const foreign = await drawLogoDrafts({ projectId: FOREIGN });
    expect(body(unknown)).toEqual(body(foreign));
    expect(body(unknown)).toEqual({
      ok: false,
      error: "not-found",
      code: "NOT_FOUND",
      retryable: false,
    });
  });

  it("answers the limit with how long to wait, as a number of seconds", async () => {
    state.counts.set("logo-image:u:P@86400", 5);
    const outcome = await draw();
    expect(outcome).toMatchObject({ ok: false, error: "ai-rate-limited", retryAfter: 86_400 });
  });

  it.each(Object.keys(ENV))(
    "answers ai-not-configured, counting nothing, without %s",
    async (name) => {
      vi.stubEnv(name, "");
      const outcome = await draw();
      expect(outcome).toMatchObject({ ok: false, error: "ai-not-configured" });
      expect(state.order).toEqual([...ROUND_ORDER.slice(0, 5)]);
      expect(unitsOf("logo-image")).toEqual([]);
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(written().filter((l) => l["step"] === "logo-round")).toMatchObject([
        { outcome: "not-configured" },
      ]);
    },
  );

  it("answers ai-failed, counting nothing, when the job has no price", async () => {
    state.noPrice = true;
    const outcome = await draw();
    expect(outcome).toMatchObject({ ok: false, error: "ai-failed", code: "INTERNAL_ERROR" });
    expect(state.order).toEqual([...ROUND_ORDER.slice(0, 6)]);
    expect(unitsOf("logo-image")).toEqual([]);
    expect(written().filter((l) => l["step"] === "logo-round")).toMatchObject([
      { outcome: "no-price" },
    ]);
  });

  it.each([
    ["no project id", {}],
    ["an empty project id", { projectId: "" }],
    ["a project id of 65 characters", { projectId: "a".repeat(65) }],
    ["a number", { projectId: 1 }],
    ["another key beside it", { projectId: PROJECT, workspaceId: "ws-2" }],
    ["no object", "text"],
    ["nothing", undefined],
  ])("refuses %s as invalid-input before the project is opened", async (_name, input) => {
    const outcome = await drawLogoDrafts(input);
    expect(outcome).toMatchObject({ ok: false, error: "invalid-input" });
    expect(state.order).toEqual(["session", "allow-list"]);
  });

  it("answers a signed-out call over the limit with the wait, and fails closed when the store is down", async () => {
    state.session = null;
    state.counts.set("signed-out:ip:ip-1@600", 30);
    expect(await draw()).toMatchObject({ ok: false, error: "rate-limited", code: "RATE_LIMITED" });
    state.down.add("signed-out");
    expect(await draw()).toMatchObject({ ok: false, error: "unavailable" });
  });

  it.each([
    ["no active workspace", new Denied(404, "no-workspace"), "workspace-not-found", "NOT_FOUND"],
    ["a non-member", new Denied(403, "not-a-member"), "forbidden", "FORBIDDEN"],
    ["no session in the helper", new Denied(401, "no-session"), "signed-out", "UNAUTHENTICATED"],
  ])("words %s from the helper as %s", async (_name, denied, word, code) => {
    state.openThrows = denied;
    expect(await draw()).toMatchObject({ ok: false, error: word, code, retryable: false });
  });

  it("fails closed when the signed-out limit's store throws", async () => {
    state.session = null;
    state.throwing.add("signed-out");
    expect(await draw()).toMatchObject({ ok: false, error: "unavailable" });
    expect(written()).toMatchObject([{ outcome: "unavailable", reason: "rate-limit" }]);
  });

  it("answers unavailable when the stored project no longer parses, and nothing of it", async () => {
    state.openThrows = new BusinessError("invalid-stored");
    const outcome = await draw();
    expect(outcome).toMatchObject({
      ok: false,
      error: "unavailable",
      code: "SERVICE_UNAVAILABLE",
      retryable: true,
    });
    expect(everything(outcome)).not.toContain("invalid-stored");
    expect(written()).toMatchObject([
      { route: "business/drawLogoDrafts", outcome: "failed", reason: "failed", level: "error" },
    ]);
  });
});

// Row 24, `logo-round-1` "The counted line" (W12): a failure before step 7 is never `failed`, since
// `failed` makes the board say the round counted. Two causes: the project cannot be opened for a
// reason other than not found, and the session read throws; each answers `unavailable` and counts
// nothing, sends nothing, stores nothing.
describe("a failure before the round is not counted", () => {
  it.each([
    ["a project that cannot be opened", () => (state.openThrows = new BusinessError("not-saved"))],
    ["a session read that throws", () => (state.sessionThrows = true)],
  ])("answers unavailable and counts nothing for %s", async (_name, cause) => {
    cause();
    const outcome = await draw();
    expect(outcome).toMatchObject({ ok: false, error: "unavailable", code: "SERVICE_UNAVAILABLE" });
    expect(state.consumed).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(state.objects.size).toBe(0);
    expect(state.rounds).toEqual([]);
    expect(state.drafts).toEqual([]);
    expect(state.usage).toEqual([]);
  });
});

describe("a failure nobody planned for", () => {
  it("answers failed with the error's name only when the round runner breaks, counted, with no usage rows", async () => {
    state.roundThrows = true;
    const outcome = await draw();
    expect(outcome).toMatchObject({ ok: false, error: "failed", code: "INTERNAL_ERROR" });
    expect(unitsOf("logo-image")).toHaveLength(1);
    expect(state.usage).toEqual([]);
    expect(state.rounds).toEqual([]);
    expect(written().filter((l) => l["step"] === "logo-round")).toMatchObject([
      { outcome: "failed" },
    ]);
    expect(everything(outcome)).not.toContain("the round broke");
  });

  it.each([
    [
      "drawLogoDrafts",
      () => draw(),
      { ok: false, error: "unavailable", code: "SERVICE_UNAVAILABLE" },
    ],
    [
      "pickLogoDraft",
      () => pickLogoDraft({ projectId: PROJECT, draftId: UNKNOWN }),
      { ok: false, error: "failed", code: "INTERNAL_ERROR" },
    ],
  ])(
    "answers %s with the answer of its kind, the error's name and no text of it, on an unexpected throw",
    async (name, run, answer) => {
      state.openThrows = new TypeError("secret detail of the failure");
      state.pickThrows = new TypeError("secret detail of the failure");
      const outcome = await run();
      expect(outcome).toMatchObject(answer);
      expect(written().filter((l) => l["step"] === undefined)).toMatchObject([
        {
          route: `business/${name}`,
          outcome: "failed",
          reason: "unexpected",
          errorName: "TypeError",
        },
      ]);
      expect(everything(outcome)).not.toContain("secret detail");
    },
  );

  it.each([
    ["drawLogoDrafts", () => draw()],
    ["pickLogoDraft", () => pickLogoDraft({ projectId: PROJECT, draftId: UNKNOWN })],
  ])("answers %s not-configured when a variable of the database is missing", async (_name, run) => {
    state.openThrows = new MissingEnvError("DATABASE_URL");
    state.pickThrows = new MissingEnvError("DATABASE_URL");
    expect(await run()).toMatchObject({
      ok: false,
      error: "not-configured",
      code: "INTERNAL_ERROR",
    });
  });
});

// T13, row 13.
describe("a round that comes back short", () => {
  it("stores what came back from two valid and two HTTP 500, and records four usage rows", async () => {
    network([() => imageReply(0), failedReply, () => imageReply(2), failedReply]);
    const outcome = await draw();
    expect(outcome).toMatchObject({ ok: true, value: { returned: 2, status: "partial" } });
    expect(state.rounds[0]?.returned).toBe(2);
    expect(state.rounds[0]?.round.drafts.map((d) => d.variation)).toEqual([0, 2]);
    expect(state.drafts).toHaveLength(2);
    expect(unitsOf("logo-image")).toHaveLength(1);
    // One entry per request, written as each answer settles: the order is not the variation's.
    expect(state.usage.map((u) => u.costMicroUsd).sort()).toEqual([
      COST_MICRO,
      COST_MICRO,
      null,
      null,
    ]);
    expect(state.rounds[0]?.round.reportedMicroUsd).toBe(2 * COST_MICRO);
    expect(state.objects.size).toBe(2);
    expect(written().filter((l) => l["step"] === "logo-round")).toMatchObject([
      { outcome: "partial", level: "info" },
    ]);
  });

  it("stores a round of none from four HTTP 500, with a null sum and four usage rows of null cost", async () => {
    network(times("x", 4).map(() => failedReply));
    const outcome = await draw();
    expect(outcome).toMatchObject({
      ok: true,
      value: { returned: 0, status: "failed", draftIds: [] },
    });
    expect(state.rounds).toHaveLength(1);
    expect(state.rounds[0]?.returned).toBe(0);
    expect(state.rounds[0]?.round.drafts).toEqual([]);
    expect(state.rounds[0]?.round.reportedMicroUsd).toBeNull();
    expect(state.drafts).toEqual([]);
    expect(state.objects.size).toBe(0);
    expect(unitsOf("logo-image")).toHaveLength(1);
    expect(state.usage).toHaveLength(4);
    for (const row of state.usage) expect(row.costMicroUsd).toBeNull();
    expect(state.usage.map((u) => u.costMicroUsd)).not.toContain(0);
    expect(written().filter((l) => l["step"] === "logo-round")).toMatchObject([
      { outcome: "failed", level: "warn" },
    ]);
    expect(written().filter((l) => l["step"] === undefined)).toMatchObject([
      { outcome: "failed", reason: "ai-failed", level: "warn" },
    ]);
  });

  it("stores 3 of 4 when the third Storage write fails, with no object without its draft row", async () => {
    state.failPut = new Set([3]);
    const outcome = await draw();
    expect(outcome).toMatchObject({ ok: true, value: { returned: 3, status: "partial" } });
    expect(state.rounds[0]?.returned).toBe(3);
    expect(state.drafts).toHaveLength(3);
    expect(state.rounds[0]?.round.drafts.map((d) => d.variation)).toEqual([0, 1, 3]);
    expect([...state.objects.keys()].sort()).toEqual(state.drafts.map((d) => d.storageKey).sort());
    expect(state.usage).toHaveLength(4);
    expect(state.usage.map((u) => u.costMicroUsd)).toEqual(times("c", 4).map(() => COST_MICRO));
    expect(unitsOf("logo-image")).toHaveLength(1);
    expect(written().filter((l) => l["step"] === "logo-storage")).toMatchObject([
      { outcome: "put-failed" },
    ]);
  });

  it("stores a null cost as null, never 0, in the draft, the round and the usage", async () => {
    network([0, 1, 2, 3].map((n) => () => imageReply(n, null)));
    await draw();
    expect(state.rounds[0]?.round.reportedMicroUsd).toBeNull();
    expect(state.rounds[0]?.round.drafts.map((d) => d.costMicroUsd)).toEqual([
      null,
      null,
      null,
      null,
    ]);
    expect(state.usage.map((u) => u.costMicroUsd)).toEqual([null, null, null, null]);
    expect(written().filter((l) => l["step"] === "ai-usage")).toHaveLength(4);
  });

  it("stores a zero cost the model reported as 0, and a sum of the costs reported", async () => {
    network([0, 1, 2, 3].map((n) => () => imageReply(n, n === 0 ? 0 : COST_USD)));
    await draw();
    expect(state.rounds[0]?.round.drafts.map((d) => d.costMicroUsd)).toEqual([
      0,
      COST_MICRO,
      COST_MICRO,
      COST_MICRO,
    ]);
    expect(state.rounds[0]?.round.reportedMicroUsd).toBe(3 * COST_MICRO);
  });

  it("keeps the objects, writes the usage and answers failed, counted, when the save fails", async () => {
    state.saveThrows = true;
    const outcome = await draw();
    expect(outcome).toMatchObject({ ok: false, error: "failed", code: "INTERNAL_ERROR" });
    expect(state.rounds).toEqual([]);
    expect(state.drafts).toEqual([]);
    expect(state.objects.size).toBe(4);
    expect(state.usage).toHaveLength(4);
    expect(unitsOf("logo-image")).toHaveLength(1);
    expect(state.order.slice(-2)).toEqual(["save", "usage"]);
    expect(written().filter((l) => l["step"] === "logo-round")).toMatchObject([
      { outcome: "save-failed" },
    ]);
  });

  it("answers the round and writes one line when recording the usage fails", async () => {
    state.recordThrows = true;
    const outcome = await draw();
    expect(outcome).toMatchObject({ ok: true, value: { status: "drawn" } });
    expect(written().filter((l) => l["step"] === "ai-usage")).toMatchObject([
      { outcome: "record-failed" },
    ]);
    expect(everything(outcome)).not.toContain("insert into ai_usage");
  });
});

// T16, row 16.
describe("the limit counts rounds", () => {
  it("refuses a sixth round in a day, with the wait, no fetch and no unit counted", async () => {
    state.counts.set("logo-image:u:P@86400", 5);
    const outcome = await draw();
    expect(outcome).toMatchObject({ ok: false, error: "ai-rate-limited", code: "RATE_LIMITED" });
    expect((outcome as { retryAfter: number }).retryAfter).toBeGreaterThan(0);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(state.consumed).toEqual([]);
    expect(state.counts.get("logo-image:u:P@86400")).toBe(5);
  });

  it("refuses a third round in an hour, with the wait, no fetch and no unit counted", async () => {
    state.counts.set("logo-image:u:P@3600", 2);
    const outcome = await draw();
    expect(outcome).toMatchObject({ ok: false, error: "ai-rate-limited", retryAfter: 3600 });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(state.consumed).toEqual([]);
    expect(state.counts.get("logo-image:u:P@3600")).toBe(2);
  });

  it("runs two rounds in an hour and refuses the third, as the windows of logo-limit-1 count", async () => {
    network([...four(), ...four(), ...four()]);
    expect(await draw()).toMatchObject({ ok: true });
    expect(await draw()).toMatchObject({ ok: true });
    expect(await draw()).toMatchObject({ ok: false, error: "ai-rate-limited" });
    expect(fetchSpy).toHaveBeenCalledTimes(8);
    expect(state.rounds).toHaveLength(2);
    expect(unitsOf("logo-image")).toHaveLength(2);
  });

  it("counts a round per person, not per project", async () => {
    network([...four(), ...four()]);
    await draw(PROJECT);
    await draw(PROJECT_2);
    expect(state.consumed).toEqual(["logo-image:u:P", "logo-image:u:P"]);
  });
});

// T17, row 15.
describe("pick, draw again, pick", () => {
  const pick = (projectId: string, draftId: string) => pickLogoDraft({ projectId, draftId });
  const newest = () => state.picks[state.picks.length - 1];

  it("picks R1 draft 2, keeps it through R2, then takes R2 draft 1 as the newest, each for one write unit", async () => {
    network([...four(), ...four()]);
    await draw();
    const r1 = state.rounds[0];
    const r1Second = r1?.draftIds[1] ?? "";

    const first = await pick(PROJECT, r1Second);
    expect(first).toMatchObject({ ok: true });
    expect(first).toEqual({ ok: true, value: { pickId: state.picks[0]?.id } });
    expect(state.picks).toHaveLength(1);
    expect(newest()).toMatchObject({ projectId: PROJECT, draftId: r1Second });
    expect(unitsOf("write")).toEqual(["write:u:P"]);

    await draw();
    const r2 = state.rounds[1];
    expect(state.rounds).toHaveLength(2);
    expect(state.picks).toHaveLength(1);
    expect(newest()?.draftId).toBe(r1Second);

    const second = await pick(PROJECT, r2?.draftIds[0] ?? "");
    expect(second).toMatchObject({ ok: true });
    expect(state.picks).toHaveLength(2);
    expect(newest()?.draftId).toBe(r2?.draftIds[0]);
    expect(unitsOf("write")).toHaveLength(2);
  });

  it("answers a draft of another project and an unknown id with one 404 body and writes no row", async () => {
    network([...four(), ...four()]);
    await draw(PROJECT);
    await draw(PROJECT_2);
    const otherProjectsDraft = state.rounds[1]?.draftIds[0] ?? "";
    const before = state.picks.length;
    const fetches = fetchSpy.mock.calls.length;
    const wrongProject = await pick(PROJECT, otherProjectsDraft);
    const unknown = await pick(PROJECT, UNKNOWN);
    expect(body(wrongProject)).toEqual(body(unknown));
    expect(body(unknown)).toEqual({
      ok: false,
      error: "not-found",
      code: "NOT_FOUND",
      retryable: false,
    });
    expect(state.picks).toHaveLength(before);
    expect(fetchSpy.mock.calls).toHaveLength(fetches);
  });

  it("calls no model on a pick", async () => {
    await draw();
    fetchSpy.mockClear();
    await pick(PROJECT, state.rounds[0]?.draftIds[0] ?? "");
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(unitsOf("logo-image")).toHaveLength(1);
  });

  it("checks the session, the list, the write limit, the input, reads the board's frame, then saves", async () => {
    await draw();
    state.order = [];
    await pick(PROJECT, state.rounds[0]?.draftIds[0] ?? "");
    expect(state.order).toEqual(["session", "allow-list", "consume", "open", "frame", "pick"]);
  });

  // ORV-381 (`keep-1`): what a pick is held against is the project's frame of that moment.
  it("saves the frame of the project's board now, and none while it waits", async () => {
    await draw();
    const draftId = state.rounds[0]?.draftIds[0] ?? "";
    state.projects.set(PROJECT, { workspaceId: "ws-1", lineup: false, waiting: false });
    await pick(PROJECT, draftId);
    expect(newest()?.frame).toEqual(expectedFrame(false));
    state.projects.set(PROJECT, { workspaceId: "ws-1", lineup: true, waiting: false });
    await pick(PROJECT, draftId);
    expect(newest()?.frame).toEqual(expectedFrame(true));
    state.projects.set(PROJECT, { workspaceId: "ws-1", lineup: true, waiting: true });
    await pick(PROJECT, draftId);
    expect(newest()?.frame).toBeNull();
  });

  it("answers another workspace's project as an unknown id, before the pick", async () => {
    state.projects.set(FOREIGN, { workspaceId: "ws-2", lineup: true, waiting: false });
    expect(body(await pick(FOREIGN, UNKNOWN))).toEqual(body(await pick(UNKNOWN, UNKNOWN)));
    expect(state.order).not.toContain("pick");
  });

  it.each([
    ["signed out", () => (state.session = null), "signed-out"],
    [
      "not on the list",
      () => (state.session = { ...person, user: { id: "P", email: "stranger@example.com" } }),
      "forbidden",
    ],
  ])("answers %s with %s and saves no row", async (_name, setup, word) => {
    setup();
    expect(await pick(PROJECT, UNKNOWN)).toMatchObject({ ok: false, error: word });
    expect(state.picks).toEqual([]);
  });

  it("refuses over the write limit, and fails closed when its store is down", async () => {
    state.counts.set("write:u:P@600", 60);
    expect(await pick(PROJECT, UNKNOWN)).toMatchObject({ ok: false, error: "rate-limited" });
    state.counts.clear();
    state.down.add("write");
    expect(await pick(PROJECT, UNKNOWN)).toMatchObject({ ok: false, error: "unavailable" });
    state.down.clear();
    state.throwing.add("write");
    expect(await pick(PROJECT, UNKNOWN)).toMatchObject({ ok: false, error: "unavailable" });
    expect(state.order.filter((s) => s === "pick")).toEqual([]);
  });

  it.each([
    ["no draft id", { projectId: PROJECT }],
    ["an empty draft id", { projectId: PROJECT, draftId: "" }],
    ["an empty project id", { projectId: "", draftId: UNKNOWN }],
    ["a project id of 65 characters", { projectId: "a".repeat(65), draftId: UNKNOWN }],
    ["a draft id of 65 characters", { projectId: PROJECT, draftId: "a".repeat(65) }],
    ["another key beside them", { projectId: PROJECT, draftId: UNKNOWN, extra: 1 }],
    ["a frame of the caller's own", { projectId: PROJECT, draftId: UNKNOWN, frame: null }],
    ["no object", 5],
  ])("refuses %s as invalid-input", async (_name, input) => {
    expect(await pickLogoDraft(input)).toMatchObject({ ok: false, error: "invalid-input" });
    expect(state.picks).toEqual([]);
  });

  it.each([
    ["a pick the database refused", new BusinessError("not-saved"), "failed"],
    ["a refusal of the input by the service", new BusinessError("invalid-input"), "invalid-input"],
    ["no active workspace", new Denied(404, "no-workspace"), "workspace-not-found"],
    ["a non-member", new Denied(403, "not-a-member"), "forbidden"],
  ])("words %s as %s", async (_name, thrown, word) => {
    state.pickThrows = thrown;
    expect(await pick(PROJECT, UNKNOWN)).toMatchObject({ ok: false, error: word });
    expect(state.picks).toEqual([]);
  });
});

// ORV-341 row 33 (`logo-ids-1`): an id that is not a UUID is refused at the action, before the
// project is opened, a `logo-image` unit is counted or a request is made.
describe("ids that are not UUIDs", () => {
  const BAD = [
    ["a UUID with a NUL character after it", `${PROJECT}\u0000`],
    ["not-a-uuid", "not-a-uuid"],
    ["a text of 100,000 characters a", "a".repeat(100_000)],
  ] as const;
  const stoppedBeforeAnyWork = () => {
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(unitsOf("logo-image")).toEqual([]);
    for (const step of [
      "open",
      "frame",
      "key",
      "estimate",
      "spend-check",
      "save",
      "pick",
      "store",
    ]) {
      expect(state.order).not.toContain(step);
    }
    expect(state.rounds).toEqual([]);
    expect(state.picks).toEqual([]);
    expect(state.objects.size).toBe(0);
  };

  it.each(BAD)("drawLogoDrafts answers invalid-input for a project id of %s", async (_name, id) => {
    const outcome = await drawLogoDrafts({ projectId: id });
    expect(outcome).toMatchObject({ ok: false, error: "invalid-input", code: "INVALID_INPUT" });
    expect(state.order).toEqual(["session", "allow-list"]);
    stoppedBeforeAnyWork();
  });

  it.each(BAD)("pickLogoDraft answers invalid-input for a project id of %s", async (_name, id) => {
    const outcome = await pickLogoDraft({ projectId: id, draftId: UNKNOWN });
    expect(outcome).toMatchObject({ ok: false, error: "invalid-input", code: "INVALID_INPUT" });
    expect(state.order).toEqual(["session", "allow-list", "consume"]);
    stoppedBeforeAnyWork();
  });

  it.each(BAD)("pickLogoDraft answers invalid-input for a draft id of %s", async (_name, id) => {
    const outcome = await pickLogoDraft({ projectId: PROJECT, draftId: id });
    expect(outcome).toMatchObject({ ok: false, error: "invalid-input", code: "INVALID_INPUT" });
    expect(state.order).toEqual(["session", "allow-list", "consume"]);
    stoppedBeforeAnyWork();
  });
});

// ORV-363 (early review STORE-1): the door draws in the colour the board shows.
describe("a round of a brand whose colour is an offer", () => {
  it("is drawn in offer 1 of the stored colour draft, in the frame and in every prompt", async () => {
    network(four());
    state.projects.set(PROJECT, { workspaceId: "ws-1", lineup: false, waiting: false });
    state.colorDraft = {
      id: "0c000000-0000-4000-8000-000000000001",
      intakeId: NEWEST,
      job: "color-draft",
      modelId: "stand-in/model",
      adapter: { id: "color-draft", version: "1" },
      promptVersion: "color-prompt-1",
      options: ["#2F6B4F", "#2E3A87"].map((hex) => ({
        hex,
        name: "n",
        reason: "r",
        quote: { answer: "idea", start: 0, end: 1, text: "i" },
      })),
      brand: { on: { positioning: null, personality: null, coreIdea: null } },
    };
    await draw();
    expect(state.rounds[0]?.round.frame).toMatchObject({ colour: "#2F6B4F" });
    expect(sentPrompts()).toHaveLength(4);
    for (const prompt of sentPrompts()) expect(prompt).toContain("#2F6B4F");
  });
});

// T22, row 17.
describe("a round after colour", () => {
  it("keeps R1's frame with madeWithout color, and gives R2 the signature family and no one-colour sentence", async () => {
    network([...four(), ...four()]);
    state.projects.set(PROJECT, { workspaceId: "ws-1", lineup: false, waiting: false });
    await draw();
    const r1Frame = structuredClone(state.rounds[0]?.round.frame);
    expect(r1Frame).toMatchObject({ signature: null, madeWithout: ["color"] });
    for (const prompt of sentPrompts()) expect(prompt).toContain("Use one colour only");

    // Colour is decided: the lineup is saved. The next round is a new row; nothing earlier changes.
    state.projects.set(PROJECT, { workspaceId: "ws-1", lineup: true, waiting: false });
    await draw();
    expect(state.rounds).toHaveLength(2);
    expect(state.rounds[0]?.round.frame).toEqual(r1Frame);
    expect(state.rounds[1]?.round.frame).toMatchObject({ signature: "lime", madeWithout: [] });
    const second = sentPrompts().slice(4);
    expect(second).toHaveLength(4);
    for (const prompt of second) expect(prompt).not.toContain("Use one colour only");
    expect(second).toEqual(expectedPrompts(true).map((p) => p.prompt));
    expect(state.frames[1]).toEqual(expectedFrame(true));
    expect(unitsOf("logo-image")).toHaveLength(2);
  });
});

// T19, row 18.
describe("nothing in the logs", () => {
  const SEEDED = [
    WORKING_NAME,
    IDEA_STATEMENT,
    PROJECT_NAME,
    PROVIDER_MESSAGE,
    FAKE_KEY,
    "reader@example.com",
    "ws-1",
    ...Object.values(ENV),
    b64(imageOf(0)),
    "Spell the name exactly",
    PROJECT,
  ];

  const runs: Array<[string, () => Promise<unknown>]> = [
    ["a round that runs", () => draw()],
    [
      "a round that comes back short",
      async () => {
        network([() => imageReply(0), failedReply, failedReply, failedReply]);
        return draw();
      },
    ],
    [
      "a failed save",
      async () => {
        state.saveThrows = true;
        return draw();
      },
    ],
    [
      "a failed write",
      async () => {
        state.failPut = new Set([1, 2]);
        return draw();
      },
    ],
    [
      "the cap",
      async () => {
        state.monthTotal = AI_SPEND_CAP_MICRO_USD;
        return draw();
      },
    ],
    [
      "a failed record",
      async () => {
        state.recordThrows = true;
        return draw();
      },
    ],
    ["an unknown project", () => draw(UNKNOWN)],
    [
      "a pick",
      async () => {
        await draw();
        capture.lines.length = 0;
        return pickLogoDraft({ projectId: PROJECT, draftId: state.rounds[0]?.draftIds[0] ?? "" });
      },
    ],
  ];

  it.each(runs)(
    "%s writes closed words, one boundary line, and none of the seeded text",
    async (_name, run) => {
      const outcome = await run();
      const lines = written();
      expect(lines.filter((l) => l["step"] === undefined)).toHaveLength(1);
      for (const line of lines) {
        expect(["business/drawLogoDrafts", "business/pickLogoDraft"]).toContain(line["route"]);
        if (line["step"] !== undefined) {
          expect(["logo-round", "logo-storage", "ai-usage", "rate-limit"]).toContain(line["step"]);
        }
      }
      const text = everything(outcome);
      for (const seed of SEEDED) expect(text).not.toContain(seed);
      for (const key of state.objects.keys()) expect(text).not.toContain(key.split("/")[1] ?? "");
    },
  );

  it("writes one boundary line per action, with the route and an outcome word", async () => {
    await draw();
    await pickLogoDraft({ projectId: PROJECT, draftId: state.rounds[0]?.draftIds[0] ?? "" });
    expect(written().filter((l) => l["step"] === undefined)).toMatchObject([
      { route: "business/drawLogoDrafts", outcome: "ok", level: "info" },
      { route: "business/pickLogoDraft", outcome: "ok", level: "info" },
    ]);
  });
});

// T23, row 18's scan.
const here = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(here, "../..");
const SKIPPED = new Set([
  "node_modules",
  ".next",
  "dist",
  "coverage",
  "test-results",
  "playwright-report",
]);
function filesUnder(dir: string, keep: (name: string) => boolean): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return SKIPPED.has(name) ? [] : filesUnder(full, keep);
    return keep(name) ? [full] : [];
  });
}

// T23 held, until S3, that no `.tsx` file under apps/web named `logo-actions`. S3 makes the actions
// reachable on purpose (ORV-341, tech notes 7.1: `ProjectBoard.tsx` calls them), so that half is
// dropped; from here `logo-exposure-1` is held by the G3 raise condition (ADR 0018 accepted), not by
// a test. The half below stays.
describe("the board page", () => {
  it("sets the board page's maxDuration to 110", () => {
    const page = readFileSync(path.join(here, "[projectId]/page.tsx"), "utf8");
    expect(page).toMatch(/^export const maxDuration = 110;$/m);
  });
});

// Row 32, SEC-1 and SEC-4. This scan turns red on exactly these eight forms and on no form outside
// the list, which is not claimed: (a) `import { requestImage } from "@orivilo/intent-engine"`, (b)
// the same with `as draw`, (c) `const { requestImage } = await import("@orivilo/intent-engine")`,
// (d) `engine.requestImage(options, prompt)` after `import * as engine`, (e) a `runLogoRound(` call
// whose first argument starts with `[`, (f) one whose first argument starts with `{`, (g)
// `logoPromptsOf(` with an object literal, (h) the text `openrouter.ai/api/v1/images`. The engine's
// index exports no image request and `runLogoRound` takes only a ready frame, so this scan is the
// second guard.
/** The reasons a file's text breaks the rule; empty when it keeps it. */
export function breaksEngineRule(text: string): string[] {
  const found: string[] = [];
  if (/\brequestImage\b/.test(text)) found.push("names requestImage");
  if (/openrouter\.ai\/api\/v1\/images/.test(text)) found.push("names the Image API URL");
  if (/runLogoRound\(\s*\[/.test(text)) found.push("gives the round a list");
  if (/runLogoRound\(\s*\{/.test(text)) found.push("gives the round an object literal");
  if (/logoPromptsOf\(\s*\{/.test(text)) found.push("builds a frame by hand");
  return found;
}

describe("the engine builds every prompt", () => {
  const FORMS: Record<string, [text: string, reason: string]> = {
    "(a) a named import": [
      `import { requestImage } from "@orivilo/intent-engine"`,
      "names requestImage",
    ],
    "(b) a renamed import": [
      `import { requestImage as draw } from "@orivilo/intent-engine"`,
      "names requestImage",
    ],
    "(c) a dynamic import": [
      `const { requestImage } = await import("@orivilo/intent-engine")`,
      "names requestImage",
    ],
    "(d) a namespace call": [
      `import * as engine from "@orivilo/intent-engine";\nengine.requestImage(options, prompt)`,
      "names requestImage",
    ],
    "(e) a round with a hand-made list": [
      `runLogoRound([{ variation: 0, prompt: "a logo" }], deps)`,
      "gives the round a list",
    ],
    "(e) the same, broken over lines": [
      `runLogoRound(\n  [{ variation: 0, prompt: "a logo" }],\n  deps,\n)`,
      "gives the round a list",
    ],
    "(f) a round with an object literal": [
      `runLogoRound({ type: "wordmark", name }, deps)`,
      "gives the round an object literal",
    ],
    "(f) the same, broken over lines": [
      `runLogoRound(\n  { type: "wordmark", name },\n  deps,\n)`,
      "gives the round an object literal",
    ],
    "(g) a frame of an object literal": [
      `logoPromptsOf({ type: "wordmark", name })`,
      "builds a frame by hand",
    ],
    "(g) the same, broken over lines": [
      `logoPromptsOf(\n  { type: "wordmark", name },\n)`,
      "builds a frame by hand",
    ],
    "(h) the Image API URL": [
      `fetch("https://openrouter.ai/api/v1/images", init)`,
      "names the Image API URL",
    ],
  };

  it.each(Object.entries(FORMS))("the scan finds %s", (_form, [text, reason]) => {
    expect(breaksEngineRule(text)).toEqual([reason]);
  });

  it.each([
    ["the call on one line", "runLogoRound(frame, deps)"],
    ["the call broken over lines", "runLogoRound(\n  frame,\n  deps,\n)"],
    ["the call with the frame of the view", "runLogoRound(logoFrameOf(view), deps)"],
  ])("finds nothing in %s", (_name, text) => {
    expect(breaksEngineRule(text)).toEqual([]);
  });

  it("gives the round the frame of the saved view, once, and the model the prompts the engine builds of it", async () => {
    await draw();
    expect(state.frames).toHaveLength(1);
    expect(state.frames[0]).toEqual(expectedFrame(true));
    expect(sentPrompts()).toEqual(expectedPrompts(true).map((p) => p.prompt));
  });

  it("holds on the head: no file under apps/web but the tests breaks it, and the one call is there", () => {
    const files = filesUnder(
      webRoot,
      (name) => /\.(?:[cm]?[jt]sx?)$/.test(name) && !/\.test\.[cm]?[jt]sx?$/.test(name),
    );
    expect(files.length).toBeGreaterThan(50);
    const round = path.join(webRoot, "server/logo-round.ts");
    expect(files).toContain(round);
    expect(
      files
        .map(
          (file) =>
            [path.relative(webRoot, file), breaksEngineRule(readFileSync(file, "utf8"))] as const,
        )
        .filter(([, found]) => found.length > 0),
    ).toEqual([]);
    const calls = files.flatMap((file) =>
      [...readFileSync(file, "utf8").matchAll(/runLogoRound\(/g)].map(() => file),
    );
    expect(calls).toEqual([round]);
  });
});
