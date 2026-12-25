import { randomUUID } from "node:crypto";
import { type Limit, type NewMoodPictures, type Subject } from "@orivilo/auth";
import { captureLines, expectLineShape } from "@orivilo/auth/log-testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// ORV-370 tech notes sections 5, 7 and 15: `drawMoodPictures`, the door of the mood board. The
// services, Storage, the limiter and the spend cap are fakes that keep what they were given; the
// model is a fake `fetch`. No test reaches a model, Storage or the internet. `picture-round.ts`,
// the engine's round runner and the frame are the real ones.

const state = vi.hoisted(() => ({
  session: null as {
    user: { id: string; email?: string };
    session: { activeOrganizationId: string | null };
  } | null,
  order: [] as string[],
  limiter: "ok" as "ok" | "limited" | "unavailable" | "throws",
  consumed: [] as string[],
  cap: "ok" as "ok" | "capped" | "unavailable" | "throws",
  estimates: [] as number[],
  usage: [] as { job: string; model: string; costMicroUsd: number | null }[],
  intake: null as unknown,
  foundation: [] as unknown[],
  brandDraft: null as unknown,
  pictures: [] as unknown[],
  openThrows: null as unknown,
  objects: new Map<string, Uint8Array>(),
  failPut: false,
  saveThrows: false,
  now: 1_798_000_000_000,
  saved: [] as { workspaceId: string; record: NewMoodPictures }[],
}));

const PROJECT = "11111111-1111-4111-8111-111111111111";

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
vi.mock("./rate-limit", () => ({
  subjectFromHeaders: () => "ip-1",
  limiter: () => ({
    async consume(limit: Limit, subject: Subject) {
      state.order.push("consume");
      if (state.limiter === "throws") throw new Error("the store is down");
      if (state.limiter === "unavailable") return { ok: false, reason: "unavailable" };
      if (state.limiter === "limited") return { ok: false, reason: "limited", retryAfter: 42 };
      state.consumed.push(`${limit.name}:${"ip" in subject ? subject.ip : subject.user}`);
      return { ok: true };
    },
  }),
}));
vi.mock("./spend-cap", () => ({
  spendCap: () => ({
    async check(_h: Headers, workspaceId: string, estimate = 0) {
      state.order.push("spend-check");
      state.estimates.push(estimate);
      if (state.cap === "throws") throw new Error("the database is down");
      if (state.cap !== "ok") return { ok: false, reason: state.cap };
      return { ok: true, charge: { workspaceId, userId: "P" } };
    },
    async record(_charge: unknown, entries: typeof state.usage) {
      state.order.push("usage");
      state.usage.push(...entries);
    },
  }),
}));
vi.mock("./logo-storage", async (importOriginal) => {
  const real = await importOriginal<typeof import("./logo-storage")>();
  return {
    ...real,
    logoStorage: () => ({
      async put(key: string, bytes: Uint8Array) {
        state.order.push("store");
        if (state.failPut) throw new Error("storage is down");
        state.objects.set(key, bytes);
      },
    }),
  };
});
vi.mock("@orivilo/auth", async (importOriginal) => {
  const real = await importOriginal<typeof import("@orivilo/auth")>();
  return {
    ...real,
    businessService: () => ({
      async open(_h: Headers, workspaceId: string, projectId: string) {
        state.order.push("open");
        if (state.openThrows !== null) throw state.openThrows;
        if (workspaceId !== "ws-1" || projectId !== PROJECT) {
          throw new real.BusinessError("not-found");
        }
        return {
          project: { id: projectId, name: "ร้านชา", createdAt: new Date(0) },
          intake: state.intake,
          foundation: state.foundation,
          brandDraft: state.brandDraft,
          mood: { pictures: state.pictures, picks: [] },
          run: { events: [], count: 0, now: state.now },
        };
      },
    }),
    moodService: () => ({
      async savePictures(_h: Headers, workspaceId: string, record: NewMoodPictures) {
        state.order.push("save");
        if (state.saveThrows) throw new real.BusinessError("not-saved");
        state.saved.push({ workspaceId, record });
        return { pictureIds: record.pictures.map(() => randomUUID()) };
      },
    }),
  };
});

const fetchSpy = vi.fn<(url: string, init: { body: string }) => Promise<Response>>();
vi.stubGlobal("fetch", fetchSpy);

const { drawMoodPictures } = await import("./mood-round");
const engine = await import("@orivilo/intent-engine");
const { BusinessError, Denied } = await import("@orivilo/auth");

const person = {
  user: { id: "P", email: "reader@example.com" },
  session: { activeOrganizationId: "ws-1" },
};
const INTAKE = engine.storedIntakeSchema.parse({
  version: "intake-1",
  idea: "ชาอู่หลงจากไร่บนดอย",
});
const entry = (node: string, kind: string, payload: unknown) =>
  engine.storedEntrySchema.parse({
    id: randomUUID(),
    node,
    kind,
    payload,
    createdAt: "2026-12-25T00:00:00.000Z",
  });
const ANSWERED = [
  entry("identity-frame", "given", {
    axes: { playful: 50, expressive: 0, structured: 50, warm: 100, premium: 100 },
  }),
  entry("core-idea", "written", { statement: "เวลาเงียบสิบนาที" }),
];
const frameNow = () => {
  const frame = engine.moodFrameOf(
    engine.moodFactsOf(INTAKE, engine.newestByNode(state.foundation as never), null),
  );
  if (frame.status !== "ready") throw new Error("waiting");
  return frame;
};
type Shot = "place" | "making" | "light";
const picture = (shot: Shot, change: object = {}) => ({
  id: randomUUID(),
  shot,
  alone: false,
  frame: frameNow(),
  createdAt: "2026-12-25T00:00:00.000Z",
  modelId: "m",
  promptVersion: "mood-image-1",
  mediaType: "image/png",
  ...change,
});

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const imageReply = () =>
  new Response(
    JSON.stringify({
      data: [{ b64_json: Buffer.from([...PNG_SIGNATURE, 1]).toString("base64") }],
      usage: { cost: 0.046 },
    }),
    { status: 200 },
  );
const failedReply = () => new Response("leaked-provider-message", { status: 500 });
const network = (...replies: Array<() => Response>) => {
  let n = 0;
  fetchSpy.mockImplementation(async () => {
    state.order.push("fetch");
    const reply = replies[n++];
    if (!reply) throw new Error("no reply left");
    return reply();
  });
};
const prompts = () =>
  fetchSpy.mock.calls.map(([, init]) => (JSON.parse(init.body) as { prompt: string }).prompt);
const ALL = ["place", "making", "light"];
const draw = (input: object = { projectId: PROJECT, shots: ALL }) => drawMoodPictures(input);

let capture: ReturnType<typeof captureLines>;
const written = () => capture.lines.map((line) => expectLineShape(line));
const stepLines = () => written().filter((line) => line["step"] === "mood-round");

beforeEach(() => {
  vi.stubEnv("READ_ALLOWED_EMAILS", "reader@example.com");
  vi.stubEnv("OPENROUTER_API_KEY", "sk-or-test-not-a-real-key");
  vi.stubEnv("SUPABASE_S3_ENDPOINT", "https://storage.example.test/s3");
  vi.stubEnv("SUPABASE_S3_REGION", "test-region-1");
  vi.stubEnv("SUPABASE_S3_ACCESS_KEY_ID", "id-not-real");
  vi.stubEnv("SUPABASE_S3_SECRET_ACCESS_KEY", "secret-not-real");
  Object.assign(state, {
    session: person,
    order: [],
    limiter: "ok",
    consumed: [],
    cap: "ok",
    estimates: [],
    usage: [],
    intake: INTAKE,
    foundation: ANSWERED,
    brandDraft: null,
    pictures: [],
    openThrows: null,
    objects: new Map(),
    failPut: false,
    saveThrows: false,
    saved: [],
  });
  fetchSpy.mockReset();
  capture = captureLines();
});
afterEach(() => {
  capture.restore();
  vi.unstubAllEnvs();
});

describe("mood-chain-1", () => {
  it("draws one request for each shot with no picture: three at first", async () => {
    network(imageReply, imageReply, imageReply);
    const out = await draw();
    expect(out).toMatchObject({ ok: true, value: { status: "drawn" } });
    expect(out.ok && out.value.pictureIds).toHaveLength(3);
    expect(prompts()).toEqual(
      engine.moodPromptsOf(frameNow(), ["place", "making", "light"]).map((p) => p.prompt),
    );
    expect(state.order).toEqual([
      "session",
      "open",
      "consume",
      "spend-check",
      "fetch",
      "fetch",
      "fetch",
      "store",
      "store",
      "store",
      "save",
      "usage",
    ]);
    expect(state.consumed).toEqual(["mood-image:P"]);
    expect(state.estimates).toEqual([156_960]);
    expect(state.saved).toHaveLength(1);
    expect(state.saved[0]).toMatchObject({
      workspaceId: "ws-1",
      record: {
        projectId: PROJECT,
        alone: false,
        frame: frameNow(),
        modelId: "google/gemini-nano-banana-2.1",
        promptVersion: "mood-image-1",
        estimateMicroUsd: 52_320,
      },
    });
    expect(state.saved[0]?.record.pictures.map((p) => [p.shot, p.costMicroUsd])).toEqual([
      ["place", 46_000],
      ["making", 46_000],
      ["light", 46_000],
    ]);
    expect(state.usage).toHaveLength(3);
    expect(state.usage[0]).toMatchObject({ job: "mood-image", costMicroUsd: 46_000 });
    expect(stepLines()).toMatchObject([{ outcome: "drawn", route: "business/drawMoodPictures" }]);
  });

  it("asks only for the shots that have none from what holds now", async () => {
    const place = picture("place");
    state.pictures = [place, picture("light", { frame: { ...frameNow(), offer: "กาแฟ" } })];
    network(imageReply, imageReply);
    await draw();
    expect(prompts()).toEqual(
      engine.moodPromptsOf(frameNow(), ["making", "light"]).map((p) => p.prompt),
    );
    expect(state.estimates).toEqual([104_640]);
    expect(state.saved[0]?.record.pictures.map((p) => p.shot)).toEqual(["making", "light"]);
  });

  it("never pays for a shot the press did not name, though it has none", async () => {
    network(imageReply);
    const out = await draw({ projectId: PROJECT, shots: ["making"] });
    expect(out).toMatchObject({ ok: true, value: { status: "drawn" } });
    expect(prompts()).toEqual(engine.moodPromptsOf(frameNow(), ["making"]).map((p) => p.prompt));
    expect(state.estimates).toEqual([52_320]);
    expect(state.saved[0]?.record).toMatchObject({ alone: false, pictures: [{ shot: "making" }] });
    expect(state.saved[0]?.record.pressedAt).toBeUndefined();
  });

  it("is held when each named shot has one, though another has none", async () => {
    const place = picture("place");
    state.pictures = [place];
    expect(await draw({ projectId: PROJECT, shots: ["place"] })).toEqual({
      ok: true,
      value: { status: "held", pictureIds: [place.id] },
    });
    expect(state.consumed).toEqual([]);
  });

  it("is held when every shot has one: no unit, no request and no row", async () => {
    const all = [picture("light"), picture("place"), picture("making")];
    state.pictures = all;
    expect(await draw()).toEqual({
      ok: true,
      value: { status: "held", pictureIds: [all[1]?.id, all[2]?.id, all[0]?.id] },
    });
    expect(state.order).toEqual(["session", "open"]);
    expect(state.consumed).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(state.saved).toEqual([]);
  });

  it("draws the shot named by again alone, even over a current picture, from its press", async () => {
    state.pictures = [picture("place"), picture("making"), picture("light")];
    network(imageReply);
    await draw({ projectId: PROJECT, again: "making" });
    expect(prompts()).toEqual(engine.moodPromptsOf(frameNow(), ["making"]).map((p) => p.prompt));
    expect(state.consumed).toEqual(["mood-image:P"]);
    expect(state.estimates).toEqual([52_320]);
    expect(state.saved[0]?.record).toMatchObject({
      alone: true,
      pressedAt: state.now,
      pictures: [{ shot: "making" }],
    });
  });

  it("refuses a waiting frame as invalid-input and counts nothing", async () => {
    state.foundation = [];
    for (const input of [
      { projectId: PROJECT, shots: ALL },
      { projectId: PROJECT, again: "place" },
    ]) {
      expect(await draw(input)).toMatchObject({ ok: false, error: "invalid-input" });
    }
    expect(state.consumed).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("the door's refusals", () => {
  it("answers signed out, the approved list, a bad input and an unknown project", async () => {
    state.session = null;
    expect(await draw()).toMatchObject({ ok: false, error: "signed-out" });
    expect(state.consumed).toEqual(["signed-out:ip-1"]);
    state.session = { ...person, user: { id: "P", email: "other@example.com" } };
    expect(await draw()).toMatchObject({ ok: false, error: "forbidden" });
    state.session = person;
    for (const input of [
      {},
      { projectId: "x", shots: ALL },
      { projectId: PROJECT },
      { projectId: PROJECT, shot: "place" },
      { projectId: PROJECT, shots: [] },
      { projectId: PROJECT, shots: ["portrait"] },
      { projectId: PROJECT, shots: ["place", "place"] },
      { projectId: PROJECT, again: "portrait" },
      { projectId: PROJECT, again: ["place"] },
      { projectId: PROJECT, shots: ALL, again: "place" },
      { projectId: PROJECT, shots: ALL, prompt: "a" },
      { projectId: PROJECT, again: "place", prompt: "a" },
    ]) {
      expect(await draw(input)).toMatchObject({ ok: false, error: "invalid-input" });
    }
    expect(await draw({ projectId: randomUUID(), shots: ALL })).toMatchObject({
      ok: false,
      error: "not-found",
    });
    state.openThrows = new BusinessError("invalid-stored");
    expect(await draw()).toMatchObject({ ok: false, error: "unavailable" });
    state.openThrows = new Denied(404, "not-a-member");
    expect(await draw()).toMatchObject({ ok: false, error: "workspace-not-found" });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(state.consumed).toEqual(["signed-out:ip-1"]);
  });

  it.each([
    ["the limit is met", { limiter: "limited" }, "ai-rate-limited"],
    ["the store cannot count", { limiter: "unavailable" }, "unavailable"],
    ["the store throws", { limiter: "throws" }, "unavailable"],
    ["the month is at the cap", { cap: "capped" }, "ai-spend-cap"],
    ["the sum cannot be read", { cap: "unavailable" }, "unavailable"],
    ["the cap check throws", { cap: "throws" }, "unavailable"],
  ] as const)("sends no request when %s", async (_, change, error) => {
    Object.assign(state, change);
    const out = await draw();
    expect(out).toMatchObject({ ok: false, error });
    if (error === "ai-rate-limited") expect(out).toMatchObject({ retryAfter: 42 });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("sends none and counts none without a key", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "");
    expect(await draw()).toMatchObject({ ok: false, error: "ai-not-configured" });
    expect(state.consumed).toEqual([]);
  });
});

describe("what comes back", () => {
  it("stores one or two and says partial", async () => {
    network(imageReply, failedReply, imageReply);
    const out = await draw();
    expect(out).toMatchObject({ ok: true, value: { status: "partial" } });
    expect(state.saved[0]?.record.pictures.map((p) => p.shot)).toEqual(["place", "light"]);
    expect(state.usage).toHaveLength(3);
    expect(stepLines()).toMatchObject([{ outcome: "partial" }]);
  });

  it("stores no row when none came back and says failed, with no provider text", async () => {
    network(failedReply, failedReply, failedReply);
    expect(await draw()).toEqual({ ok: true, value: { status: "failed", pictureIds: [] } });
    expect(state.order).not.toContain("save");
    expect(state.usage).toHaveLength(3);
    expect(stepLines()).toMatchObject([{ outcome: "failed" }]);
    expect(capture.lines.join("\n")).not.toContain("leaked");
  });

  it("answers failed when the save fails, and still records the usage", async () => {
    state.saveThrows = true;
    network(imageReply, imageReply, imageReply);
    expect(await draw()).toMatchObject({ ok: false, error: "failed" });
    expect(state.usage).toHaveLength(3);
    expect(stepLines()).toMatchObject([{ outcome: "save-failed" }]);
  });

  it("puts no answer, frame word, key or prompt on a line", async () => {
    network(imageReply, imageReply, imageReply);
    await draw();
    const lines = capture.lines.join("\n");
    for (const secret of ["ชาอู่หลง", "BEGIN_BRAND_DATA", "sk-or-test", "ws-1/", PROJECT]) {
      expect(lines).not.toContain(secret);
    }
  });
});
